import { serverTimestamp, updateDoc } from 'firebase/firestore'
import { RULES } from '@/games/rules'
import { roomRef } from '@/services/refs'
import type { Room } from '@/types'

/** Começa uma nova partida a partir do lobby. */
export async function startGame(room: Room) {
  const game = room.game + 1
  const config = (await RULES[room.gameType].prepare?.(room)) ?? room.config
  await updateDoc(roomRef(room.code), { game, config, currentRound: 0, updatedAt: serverTimestamp() })
  await startNextRound({ ...room, game, config, currentRound: 0 })
}

/** Avança para a próxima rodada ou encerra a partida. */
export async function startNextRound(room: Room) {
  const round = room.currentRound + 1
  if (round > room.config.rounds) {
    await updateDoc(roomRef(room.code), { status: 'finished', endsAt: null, updatedAt: serverTimestamp() })
    return
  }
  await RULES[room.gameType].startRound(room, round)
}
