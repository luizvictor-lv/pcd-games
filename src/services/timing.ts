import { serverTimestamp, Timestamp } from 'firebase/firestore'
import { serverNow } from '@/lib/clock'
import type { Room } from '@/types'

/** Pausa antes de liberar a rodada, para ninguém tocar sem querer na troca de tela. */
export const LEAD_MS = 3000
/** Tempo máximo esperando todo mundo tocar em "Estou pronto". */
export const READY_TIMEOUT_MS = 45_000

/** Cronômetro que começa agora. */
export function timing(seconds: number) {
  const durationMs = seconds * 1000
  return { startedAt: serverTimestamp(), endsAt: Timestamp.fromMillis(serverNow() + durationMs), durationMs }
}

/** Cronômetro que começa depois de uma pausa ("Prepare-se…"). */
export function timingWithLead(seconds: number, leadMs = LEAD_MS) {
  const durationMs = seconds * 1000
  const openAt = serverNow() + leadMs
  return { startedAt: Timestamp.fromMillis(openAt), endsAt: Timestamp.fromMillis(openAt + durationMs), durationMs }
}

/** Segundos até a rodada ser liberada (0 = já pode jogar). */
export function leadSeconds(room: Room, now: number): number {
  if (room.status !== 'playing' || room.startedAt == null || now >= room.startedAt) return 0
  return Math.ceil((room.startedAt - now) / 1000)
}
