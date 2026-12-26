import { runTransaction, serverTimestamp, type Transaction } from 'firebase/firestore'
import { getDb } from '@/lib/firebase'
import { addPoints } from '@/services/players'
import { roomRef } from '@/services/refs'
import type { Player, Room } from '@/types'

/**
 * Fecha a rodada: soma os pontos e mostra o resultado, UMA vez só.
 * Dois celulares comandando na troca de anfitrião, ou dois motivos para fechar ao mesmo tempo,
 * somariam em dobro; aqui só vale quem chega primeiro. SEMPRE use esta função para fechar.
 */
export async function closeRound(
  room: Room,
  players: Player[],
  points: Map<string, number>,
  patch: Record<string, unknown> = {},
  also?: (tx: Transaction) => void,
) {
  const ref = roomRef(room.code)
  await runTransaction(getDb(), async (tx) => {
    const now = (await tx.get(ref)).data()
    if (!now || now.status !== room.status || now.game !== room.game || now.currentRound !== room.currentRound) return
    also?.(tx)
    addPoints(tx, room.code, players, points)
    tx.update(ref, { status: 'reveal', ...patch, endsAt: null, updatedAt: serverTimestamp() })
  })
}
