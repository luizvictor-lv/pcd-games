import { doc, getDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { DRAW_THEMES } from '@/games/desenho/data'
import { drawOptions, guessIsRight, wordLabel, wordMask } from '@/games/desenho/words'
import { serverNow } from '@/lib/clock'
import { getDb } from '@/lib/firebase'
import { shuffle } from '@/lib/random'
import { addPoints, fetchOnlinePlayers } from '@/services/players'
import { roomRef, roundKey } from '@/services/refs'
import { timing } from '@/services/timing'
import type { ActMode, CardDoc, DesenhoConfig, DesenhoPayload, MoveDoc, Player, Room } from '@/types'

const CHOOSE_SECONDS = 25
const DRAWER_PER_HIT = 50
const MIME_POINTS = 150

export function defaultDesenhoConfig(): DesenhoConfig {
  return { rounds: 8, seconds: 80, mode: 'ambos', themes: DRAW_THEMES }
}

const secretRef = (room: Room, gr = roundKey(room)) => doc(getDb(), 'rooms', room.code, 'secrets', gr)

/** Sorteia quem joga: sempre alguém entre os que tiveram menos vezes. */
export function nextPerformer(ids: string[], turns: Record<string, number>, last?: string): string | undefined {
  const least = Math.min(...ids.map((id) => turns[id] ?? 0))
  const line = shuffle(ids.filter((id) => (turns[id] ?? 0) === least))
  return line.find((id) => id !== last) ?? line[0]
}

// O segredo não muda durante a rodada: lê uma vez só
let secretCache: { key: string; entry: string } | null = null

export async function startDesenhoRound(room: Room, round: number) {
  secretCache = null
  const config = room.config as DesenhoConfig
  const players = await fetchOnlinePlayers(room.code)
  const prev = room.currentPayload?.kind === 'desenho' ? room.currentPayload : null
  const performerId = nextPerformer(players.map((p) => p.id), prev?.turns ?? {}, prev?.performerId)
  if (!performerId) throw new Error('Ninguém na sala para sortear')

  const gr = `${room.game}:${round}`
  const options = drawOptions(config.themes)
  const card: CardDoc = { gr, role: 'performer', words: options.map((o) => ({ theme: o.theme, word: wordLabel(o.entry) })) }
  const payload: DesenhoPayload = {
    kind: 'desenho',
    stage: 'choose',
    performerId,
    turns: { ...prev?.turns, [performerId]: (prev?.turns[performerId] ?? 0) + 1 },
    hits: {},
  }
  const batch = writeBatch(getDb())
  batch.set(doc(getDb(), 'rooms', room.code, 'cards', performerId), card)
  batch.set(secretRef(room, gr), { options })
  batch.update(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    ...timing(CHOOSE_SECONDS),
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

/** A pessoa escolheu a palavra (ou o tempo dela acabou): começa o desenho ou a mímica. */
export async function beginAct(room: Room, pick: number, mode: ActMode) {
  const config = room.config as DesenhoConfig
  const options = ((await getDoc(secretRef(room))).data()?.options ?? []) as { theme: string; entry: string }[]
  const chosen = options[pick] ?? options[0]
  if (!chosen) throw new Error('Palavra não encontrada')
  const batch = writeBatch(getDb())
  batch.set(secretRef(room), { options, entry: chosen.entry })
  batch.update(roomRef(room.code), {
    'currentPayload.stage': 'act',
    'currentPayload.mode': mode,
    'currentPayload.theme': chosen.theme,
    'currentPayload.mask': wordMask(chosen.entry),
    'currentPayload.letter': wordLabel(chosen.entry)[0].toUpperCase(),
    ...timing(config.seconds),
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

async function secretWord(room: Room): Promise<string> {
  const key = `${room.code}|${roundKey(room)}`
  if (secretCache?.key === key) return secretCache.entry
  const entry = ((await getDoc(secretRef(room))).data()?.entry as string | undefined) ?? ''
  if (entry) secretCache = { key, entry }
  return entry
}

/** 100 a 300 pontos, conforme o tempo que sobrou. */
function guessPoints(room: Room): number {
  const left = Math.max(0, (room.endsAt ?? 0) - serverNow())
  return 100 + Math.round(200 * Math.min(1, left / Math.max(1, room.durationMs)))
}

const guessesOf = (m: MoveDoc) => (Array.isArray(m.data.guesses) ? (m.data.guesses as string[]) : [])

function newHits(room: Room, moves: MoveDoc[], entry: string): Record<string, number> {
  const p = room.currentPayload as DesenhoPayload
  const out: Record<string, number> = {}
  for (const m of moves) {
    if (m.playerId === p.performerId || p.hits[m.playerId]) continue
    if (guessesOf(m).some((g) => guessIsRight(g, entry))) out[m.playerId] = guessPoints(room)
  }
  return out
}

/** Confere os palpites digitados. Só o anfitrião conhece a palavra. */
export async function checkGuesses(room: Room, moves: MoveDoc[]) {
  const hits = Object.entries(newHits(room, moves, await secretWord(room)))
  if (!hits.length) return
  await updateDoc(roomRef(room.code), {
    ...Object.fromEntries(hits.map(([id, pts]) => [`currentPayload.hits.${id}`, pts])),
    updatedAt: serverTimestamp(),
  })
}

/** Fecha a rodada e soma os pontos. `mimeHit`: quem acertou a mímica, marcado por quem estava na vez. */
export async function finishDesenho(room: Room, players: Player[], moves: MoveDoc[], mimeHit?: string) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as DesenhoPayload
  const entry = p.stage === 'act' ? await secretWord(room) : ''
  const hits = { ...p.hits }
  if (p.stage === 'act') {
    if (p.mode === 'mimica') {
      if (mimeHit && mimeHit !== p.performerId) hits[mimeHit] = guessPoints(room)
    } else Object.assign(hits, newHits(room, moves, entry)) // palpite de última hora
  }
  const count = Object.keys(hits).length
  const performer = p.mode === 'mimica' ? (count ? MIME_POINTS : 0) : count * DRAWER_PER_HIT
  const points = { ...hits, ...(performer ? { [p.performerId]: performer } : {}) }

  const batch = writeBatch(getDb())
  addPoints(batch, room.code, players, new Map(Object.entries(points)))
  batch.update(roomRef(room.code), {
    status: 'reveal',
    'currentPayload.word': entry ? wordLabel(entry) : '',
    'currentPayload.hits': hits,
    'currentPayload.points': points,
    endsAt: null,
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}
