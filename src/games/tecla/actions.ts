import { serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore'
import { DEFAULT_THEMES, STOP_LETTERS } from '@/games/stop/data'
import { serverNow } from '@/lib/clock'
import { firstLetter } from '@/lib/text'
import { closeRound } from '@/services/closeRound'
import { fetchOnlinePlayers } from '@/services/players'
import { roomRef } from '@/services/refs'
import { timing, timingWithLead } from '@/services/timing'
import type { Player, Room, TeclaConfig, TeclaPayload, TeclaPlay } from '@/types'

export function defaultTeclaConfig(): TeclaConfig {
  return { rounds: 5, seconds: 10, themes: [...DEFAULT_THEMES] }
}

// ─── Stop Relâmpago ──────────────────────────────────────────────────────────
/** Letras do Stop Relâmpago (as difíceis ficam de fora). */
export const TECLA_LETTERS = STOP_LETTERS

export const TECLA_PLAY_POINTS = 10

export const TECLA_WIN_POINTS = 200

export const TECLA_SURVIVE_POINTS = 100

/** Segundos para contestar a última palavra antes de fechar a rodada. */
export const TECLA_CLOSING_MS = 6000

/** A rodada vai acabar: abre uma janela curta para alguém marcar "Não vale". */
async function teclaStartClosing(room: Room, p: TeclaPayload, reason: 'last' | 'letters', players: Player[]) {
  const lastValid = [...p.plays].reverse().find((x) => !x.vetoed)
  if (!lastValid) {
    await teclaFinalize(room, p, reason, players)
    return
  }
  const at = serverNow()
  await updateDoc(roomRef(room.code), {
    currentPayload: { ...p, closing: reason, current: '' },
    startedAt: Timestamp.fromMillis(at),
    endsAt: Timestamp.fromMillis(at + TECLA_CLOSING_MS),
    durationMs: TECLA_CLOSING_MS,
    updatedAt: serverTimestamp(),
  })
}

/** Fim da janela de contestação: fecha a rodada. */
export async function teclaCloseRound(room: Room, players: Player[]) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as TeclaPayload
  if (!p.closing) return
  const { closing, ...rest } = p
  await teclaFinalize(room, { ...rest, current: '' }, closing, players)
}

export async function startTeclaRound(room: Room, round: number) {
  const config = room.config as TeclaConfig
  const players = await fetchOnlinePlayers(room.code)
  const ids = players.map((p) => p.id)
  // Quem começa muda a cada rodada
  const shift = ids.length ? (round - 1) % ids.length : 0
  const order = [...ids.slice(shift), ...ids.slice(0, shift)]
  const theme = config.sequence?.[round - 1] ?? config.themes[(round - 1) % Math.max(1, config.themes.length)] ?? 'Nome'
  const payload: TeclaPayload = {
    kind: 'tecla',
    theme,
    order,
    alive: [...order],
    out: [],
    turn: 0,
    current: order[0] ?? '',
    used: [],
    plays: [],
  }
  await updateDoc(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    ...timingWithLead(config.seconds),
    updatedAt: serverTimestamp(),
  })
}


function nextInOrder(p: TeclaPayload, alive: string[], from: string): string {
  const start = p.order.indexOf(from)
  for (let i = 1; i <= p.order.length; i++) {
    const id = p.order[(start + i) % p.order.length]
    if (alive.includes(id)) return id
  }
  return alive[0] ?? ''
}

/** Anfitrião registra a jogada da vez e passa para o próximo. */
export async function teclaApplyPlay(room: Room, data: { letter?: unknown; word?: unknown }, players: Player[]) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as TeclaPayload
  if (p.closing) return
  const config = room.config as TeclaConfig
  const letter = String(data.letter ?? '').toUpperCase()
  const word = String(data.word ?? '').trim().slice(0, 30)
  if (!TECLA_LETTERS.includes(letter) || p.used.includes(letter)) return
  if (word && firstLetter(word) !== letter) return
  const play: TeclaPlay = { turn: p.turn, playerId: p.current, letter, word }
  const used = [...p.used, letter]
  const plays = [...p.plays, play]
  if (used.length >= TECLA_LETTERS.length) {
    await teclaStartClosing(room, { ...p, used, plays }, 'letters', players)
    return
  }
  const current = nextInOrder(p, p.alive, p.current)
  await updateDoc(roomRef(room.code), {
    currentPayload: { ...p, used, plays, turn: p.turn + 1, current },
    ...timing(config.seconds),
    updatedAt: serverTimestamp(),
  })
}

/** Tempo da vez acabou: o jogador da vez sai da rodada. */
export async function teclaTimeout(room: Room, players: Player[]) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as TeclaPayload
  if (p.closing) return
  const config = room.config as TeclaConfig
  const alive = p.alive.filter((id) => id !== p.current)
  const out = [...p.out, p.current]
  if ((alive.length <= 1 && p.order.length > 1) || !alive.length) {
    await teclaStartClosing(room, { ...p, alive, out }, 'last', players)
    return
  }
  const current = nextInOrder(p, alive, p.current)
  await updateDoc(roomRef(room.code), {
    currentPayload: { ...p, alive, out, turn: p.turn + 1, current },
    ...timing(config.seconds),
    updatedAt: serverTimestamp(),
  })
}

/** Alguém saiu da sala: sai também da rodada, sem fazer a turma esperar a vez. */
export async function teclaDropGone(room: Room, players: Player[]) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as TeclaPayload
  const here = new Set(players.map((x) => x.id))
  const alive = p.alive.filter((id) => here.has(id))
  const out = [...p.out, ...p.alive.filter((id) => !here.has(id))]
  if (p.closing) {
    await updateDoc(roomRef(room.code), { currentPayload: { ...p, alive, out }, updatedAt: serverTimestamp() })
    return
  }
  if (alive.length <= 1 && p.order.length > 1) {
    await teclaStartClosing(room, { ...p, alive, out }, 'last', players)
    return
  }
  const passTurn = !here.has(p.current)
  await updateDoc(roomRef(room.code), {
    currentPayload: { ...p, alive, out, ...(passTurn ? { turn: p.turn + 1, current: nextInOrder(p, alive, p.current) } : {}) },
    ...(passTurn ? timing((room.config as TeclaConfig).seconds) : {}),
    updatedAt: serverTimestamp(),
  })
}

/** A turma não aceitou a palavra: quem jogou sai e a letra volta. */
export async function teclaVeto(room: Room, turn: number, players: Player[]) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as TeclaPayload
  const play = p.plays.find((x) => x.turn === turn)
  if (!play || play.vetoed) return
  const plays = p.plays.map((x) => (x.turn === turn ? { ...x, vetoed: true } : x))
  const used = p.used.filter((l) => l !== play.letter)
  const alive = p.alive.filter((id) => id !== play.playerId)
  const out = p.alive.includes(play.playerId) ? [...p.out, play.playerId] : p.out
  if (alive.length <= 1 && p.order.length > 1) {
    // Sobrou só um (ou ninguém): fecha a rodada sem nova janela
    const { closing: _c, ...rest } = p
    await teclaFinalize(room, { ...rest, alive, out, used, plays, current: '' }, 'last', players)
    return
  }
  if (p.closing) {
    // A palavra derrubada liberou a letra e ainda há gente: o jogo continua
    const { closing: _c, ...rest } = p
    const current = nextInOrder(p, alive, play.playerId)
    await updateDoc(roomRef(room.code), {
      currentPayload: { ...rest, alive, out, used, plays, current, turn: p.turn + 1 },
      ...timing((room.config as TeclaConfig).seconds),
      updatedAt: serverTimestamp(),
    })
    return
  }
  let current = p.current
  const extra: Record<string, unknown> = {}
  if (current === play.playerId || !alive.includes(current)) {
    current = nextInOrder(p, alive, play.playerId)
    Object.assign(extra, timing((room.config as TeclaConfig).seconds))
  }
  await updateDoc(roomRef(room.code), {
    currentPayload: { ...p, alive, out, used, plays, current, turn: current === p.current ? p.turn : p.turn + 1 },
    ...extra,
    updatedAt: serverTimestamp(),
  })
}

async function teclaFinalize(room: Room, p: TeclaPayload, reason: 'last' | 'letters', players: Player[]) {
  const gain = new Map<string, number>()
  for (const play of p.plays) if (!play.vetoed) gain.set(play.playerId, (gain.get(play.playerId) ?? 0) + TECLA_PLAY_POINTS)
  const winners = p.order.length > 1 || reason === 'letters' ? p.alive : []
  const bonus = reason === 'last' ? TECLA_WIN_POINTS : TECLA_SURVIVE_POINTS
  for (const id of winners) gain.set(id, (gain.get(id) ?? 0) + bonus)
  await closeRound(room, players, gain, { currentPayload: { ...p, winners, reason } })
}
