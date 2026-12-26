import { collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore'
import { IMPOSTOR_WORDS } from '@/games/impostor/data'
import { getDb } from '@/lib/firebase'
import { closeRound } from '@/services/closeRound'
import { fetchOnlinePlayers } from '@/services/players'
import { roomRef, roundKey } from '@/services/refs'
import { timing } from '@/services/timing'
import type { CardDoc, ImpostorConfig, ImpostorPayload, Player, Room } from '@/types'

export function defaultImpostorConfig(): ImpostorConfig {
  return { rounds: 5, clueSeconds: 60, voteSeconds: 45, categories: Object.keys(IMPOSTOR_WORDS) }
}

// ----- Impostor -----
export async function startImpostorRound(room: Room, round: number) {
  const config = room.config as ImpostorConfig
  const players = await fetchOnlinePlayers(room.code)
  const cats = config.categories.length ? config.categories : Object.keys(IMPOSTOR_WORDS)
  const category = cats[Math.floor(Math.random() * cats.length)]
  const usedKey = 'pcd.impostor.seen'
  let seen: string[] = []
  try {
    seen = JSON.parse(localStorage.getItem(usedKey) ?? '[]')
  } catch {
    /* ignora */
  }
  const options = IMPOSTOR_WORDS[category].filter((w) => !seen.includes(w))
  const list = options.length ? options : IMPOSTOR_WORDS[category]
  const word = list[Math.floor(Math.random() * list.length)]
  try {
    localStorage.setItem(usedKey, JSON.stringify([...seen, word].slice(-60)))
  } catch {
    /* ignora */
  }
  const impostor = players[Math.floor(Math.random() * players.length)]
  if (!impostor) throw new Error('Ninguém na sala para sortear')
  const gr = `${room.game}:${round}`
  const db = getDb()
  const batch = writeBatch(db)
  for (const p of players) {
    const card: CardDoc = p.id === impostor.id ? { gr, role: 'impostor', category } : { gr, role: 'player', category, word }
    batch.set(doc(db, 'rooms', room.code, 'cards', p.id), card)
  }
  batch.set(doc(db, 'rooms', room.code, 'secrets', gr), { impostorId: impostor.id, word })
  const payload: ImpostorPayload = { kind: 'impostor', category, players: players.map((p) => p.id) }
  batch.update(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    ...timing(config.clueSeconds),
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function impostorOpenVoting(room: Room) {
  if (room.status !== 'playing') return
  const config = room.config as ImpostorConfig
  await updateDoc(roomRef(room.code), { status: 'voting', ...timing(config.voteSeconds), updatedAt: serverTimestamp() })
}

/** Alguém saiu: se era o impostor, a rodada acaba. Só o anfitrião lê o segredo. */
export async function impostorCheckGone(room: Room, players: Player[]) {
  const secret = await getDoc(doc(getDb(), 'rooms', room.code, 'secrets', roundKey(room)))
  const id = secret.data()?.impostorId as string | undefined
  if (id && !players.some((p) => p.id === id)) await impostorFinalize(room, players)
}

/** Conta os votos: se o mais votado for o impostor, a turma vence. */
export async function impostorFinalize(room: Room, players: Player[]) {
  if (room.status !== 'voting' && room.status !== 'playing') return
  const gr = roundKey(room)
  const db = getDb()
  const [sec, movesSnap] = await Promise.all([
    getDoc(doc(db, 'rooms', room.code, 'secrets', gr)),
    getDocs(query(collection(db, 'rooms', room.code, 'moves'), where('gr', '==', gr))),
  ])
  const impostorId = sec.data()?.impostorId as string
  const word = sec.data()?.word as string
  const left = !players.some((p) => p.id === impostorId)
  const tally = new Map<string, number>()
  const votes = new Map<string, string>()
  movesSnap.forEach((d) => {
    const v = d.data().data?.vote as string | undefined
    if (v) {
      votes.set(d.data().playerId, v)
      tally.set(v, (tally.get(v) ?? 0) + 1)
    }
  })
  const sorted = [...tally.entries()].sort((a, b) => b[1] - a[1])
  const top = sorted[0]
  const tie = sorted.length > 1 && sorted[1][1] === top?.[1]
  const caught = !left && !!top && !tie && top[0] === impostorId

  const points = new Map<string, number>()
  for (const p of players) {
    let pts = 0
    if (left) pts = 0
    else if (p.id === impostorId) pts = caught ? 0 : 300
    else pts = (caught ? 100 : 0) + (votes.get(p.id) === impostorId ? 50 : 0)
    points.set(p.id, pts)
  }
  await closeRound(room, players, points, {
    'currentPayload.word': word,
    'currentPayload.impostorId': impostorId,
    'currentPayload.caught': caught,
    'currentPayload.left': left,
  })
}
