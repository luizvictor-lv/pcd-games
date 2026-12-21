import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { STOP_LETTERS } from '@/games/stop/data'
import { scoreStopRound } from '@/games/stop/scoring'
import { serverNow } from '@/lib/clock'
import { getDb } from '@/lib/firebase'
import { normalize } from '@/lib/text'
import { validateStopWord } from '@/services/aiService'
import { addPoints } from '@/services/players'
import { roomRef, roundKey } from '@/services/refs'
import { timing } from '@/services/timing'
import type { AiVerdict, Player, Room, RoundDoc, StopConfig, StopPayload, StopResult } from '@/types'

export const ROULETTE_MS = 3200

export function defaultStopConfig(themes: string[]): StopConfig {
  return { rounds: 5, seconds: 90, votingSeconds: 25, themes, useAI: true }
}

export async function startStopRound(room: Room, round: number) {
  const config = room.config as StopConfig
  const letter = config.letters?.[round - 1] ?? STOP_LETTERS[Math.floor(Math.random() * STOP_LETTERS.length)]
  // A roleta gira por alguns segundos antes de liberar a escrita; o tempo da rodada conta depois dela
  const rouletteUntil = serverNow() + ROULETTE_MS
  const payload: StopPayload = { kind: 'stop', letter, themes: config.themes, rouletteUntil }
  const durationMs = config.seconds * 1000
  await updateDoc(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    startedAt: serverTimestamp(),
    endsAt: Timestamp.fromMillis(rouletteUntil + durationMs),
    durationMs,
    updatedAt: serverTimestamp(),
  })
}

/** Tempo acabou: o anfitrião aperta o STOP pela sala. */
export async function hostTimeUp(room: Room) {
  if (room.status !== 'playing') return
  await updateDoc(roomRef(room.code), {
    status: 'stopping',
    'currentPayload.stoppedBy': '⏰ Tempo',
    endsAt: null,
    updatedAt: serverTimestamp(),
  })
}

/** Abre a votação e dispara a validação (IA ou local) em segundo plano. */
export async function openVoting(room: Room) {
  if (room.status !== 'stopping') return
  const config = room.config as StopConfig
  // Votação tema por tema: todo mundo avalia o mesmo tema ao mesmo tempo
  await updateDoc(roomRef(room.code), {
    status: 'voting',
    'currentPayload.voteIndex': 0,
    ...timing(config.votingSeconds),
    updatedAt: serverTimestamp(),
  })
  void runValidation(room).catch(() => {})
}

/** Passa para o próximo tema da votação (ou fecha a rodada no último). */
export async function nextVoteTheme(room: Room, players: Player[]) {
  if (room.status !== 'voting') return
  const payload = room.currentPayload as StopPayload
  const config = room.config as StopConfig
  const next = (payload.voteIndex ?? 0) + 1
  if (next >= payload.themes.length) {
    await finalizeStopRound(room, players)
    return
  }
  await updateDoc(roomRef(room.code), {
    'currentPayload.voteIndex': next,
    ...timing(config.votingSeconds),
    updatedAt: serverTimestamp(),
  })
}

/** Valida palavras únicas (tema + palavra) e grava em rounds/{gr}.ai aos poucos. */
async function runValidation(room: Room) {
  const payload = room.currentPayload as StopPayload
  const config = room.config as StopConfig
  const gr = roundKey(room)
  const db = getDb()
  const snap = await getDocs(query(collection(db, 'rooms', room.code, 'stopAnswers'), where('gr', '==', gr)))

  const jobs = new Map<string, { theme: string; word: string }>()
  snap.forEach((d) => {
    const answers = (d.data().answers ?? {}) as Record<string, string>
    for (const [theme, word] of Object.entries(answers)) {
      const n = normalize(word)
      if (n) jobs.set(`${theme}|${n}`, { theme, word })
    }
  })

  const list = [...jobs.entries()].slice(0, 80)
  const roundRef = doc(db, 'rooms', room.code, 'rounds', gr)
  const CONCURRENCY = 2
  let idx = 0
  let pending: Record<string, AiVerdict> = {}

  const flush = async () => {
    if (!Object.keys(pending).length) return
    const toWrite = pending
    pending = {}
    await setDoc(roundRef, { ai: toWrite }, { merge: true }).catch(() => {})
  }

  const worker = async () => {
    while (idx < list.length) {
      const [key, job] = list[idx++]
      pending[key] = await validateStopWord(job.theme, payload.letter, job.word, config.useAI)
      if (Object.keys(pending).length >= 8) await flush()
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  await flush()
}

export async function finalizeStopRound(room: Room, players: Player[]) {
  if (room.status !== 'voting') return
  const payload = room.currentPayload as StopPayload
  const gr = roundKey(room)
  const db = getDb()
  const [aSnap, vSnap, rSnap] = await Promise.all([
    getDocs(query(collection(db, 'rooms', room.code, 'stopAnswers'), where('gr', '==', gr))),
    getDocs(query(collection(db, 'rooms', room.code, 'stopVotes'), where('gr', '==', gr))),
    getDoc(doc(db, 'rooms', room.code, 'rounds', gr)),
  ])
  const answers = aSnap.docs.map((d) => ({ id: d.id, round: d.data().round, playerId: d.data().playerId, answers: d.data().answers ?? {} }))
  const votes = vSnap.docs.map((d) => ({ id: d.id, round: d.data().round, voterId: d.data().voterId, votes: d.data().votes ?? {} }))
  const ai = ((rSnap.data() as RoundDoc | undefined)?.ai ?? {}) as Record<string, AiVerdict>

  const results = scoreStopRound(payload.letter, payload.themes, answers, votes, ai)
  const totals = new Map<string, number>()
  for (const [key, r] of Object.entries(results)) {
    const pid = key.split('|')[0]
    totals.set(pid, (totals.get(pid) ?? 0) + r.points)
  }

  const batch = writeBatch(db)
  batch.set(doc(db, 'rooms', room.code, 'rounds', gr), { results }, { merge: true })
  addPoints(batch, room.code, players, totals)
  batch.update(roomRef(room.code), { status: 'reveal', endsAt: null, updatedAt: serverTimestamp() })
  await batch.commit()
}

export async function saveStopAnswers(room: Room, uid: string, answers: Record<string, string>) {
  const gr = roundKey(room)
  const clean: Record<string, string> = {}
  for (const [k, v] of Object.entries(answers)) clean[k] = v.trim().slice(0, 40)
  await setDoc(doc(getDb(), 'rooms', room.code, 'stopAnswers', `${gr}_${uid}`), {
    gr,
    round: room.currentRound,
    playerId: uid,
    answers: clean,
    updatedAt: serverTimestamp(),
  })
}

export async function pressStop(room: Room, nickname: string) {
  const ref = roomRef(room.code)
  await runTransaction(getDb(), async (tx) => {
    const s = await tx.get(ref)
    const d = s.data()
    if (!d || d.status !== 'playing' || d.currentRound !== room.currentRound) return
    tx.update(ref, { status: 'stopping', 'currentPayload.stoppedBy': nickname, updatedAt: serverTimestamp() })
  })
}

export async function saveVotes(
  room: Room,
  uid: string,
  votes: Record<string, StopResult>,
  confirmed: Record<string, boolean> = {},
) {
  const gr = roundKey(room)
  await setDoc(doc(getDb(), 'rooms', room.code, 'stopVotes', `${gr}_${uid}`), {
    gr,
    round: room.currentRound,
    voterId: uid,
    votes,
    confirmed, // temas em que a pessoa já tocou em "Avaliar"
    updatedAt: serverTimestamp(),
  })
}
