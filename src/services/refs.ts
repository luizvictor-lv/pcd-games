import { collection, doc, Timestamp, type DocumentData, type DocumentSnapshot } from 'firebase/firestore'
import { getDb } from '@/lib/firebase'
import type { Room } from '@/types'

export function ms(v: unknown): number | null {
  if (v instanceof Timestamp) return v.toMillis()
  if (typeof v === 'number') return v
  return null
}

export function snapData(s: DocumentSnapshot<DocumentData>): DocumentData {
  return s.data({ serverTimestamps: 'estimate' }) ?? {}
}

export const roomRef = (code: string) => doc(getDb(), 'rooms', code)

export const playersCol = (code: string) => collection(getDb(), 'rooms', code, 'players')

/** Identificador de rodada único dentro da sala (partida:rodada). */
export function roundKey(room: Pick<Room, 'game' | 'currentRound'>, round = room.currentRound): string {
  return `${room.game}:${round}`
}
