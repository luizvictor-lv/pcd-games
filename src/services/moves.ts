import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { getDb } from '@/lib/firebase'
import { roundKey } from '@/services/refs'
import type { Room } from '@/types'

/** Grava (mesclando) a jogada deste jogador na rodada atual. */
export async function saveMove(room: Room, uid: string, data: Record<string, unknown>) {
  const gr = roundKey(room)
  await setDoc(
    doc(getDb(), 'rooms', room.code, 'moves', `${gr}_${uid}`),
    { gr, round: room.currentRound, playerId: uid, data, updatedAt: serverTimestamp() },
    { merge: true },
  )
}
