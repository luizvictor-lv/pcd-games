import { act, renderHook } from '@testing-library/react'
import { vi } from 'vitest'
import { useHostEngine } from '@/hooks/useHostEngine'
import { useRoomState, type RoomState } from '@/hooks/useRoomState'
import { RULES } from '@/games/rules'
import { toRoom } from '@/services/watch'
import type { GameType, Room } from '@/types'
import * as fs from './fakeFirestore'

export const CODE = 'TESTE'
export const player = (id: string) => fs.peek(`rooms/${CODE}/players/${id}`)
export const roomNow = (): Room => toRoom(fs.doc({}, 'rooms', CODE) && ({ id: CODE, exists: () => true, data: () => fs.peek(`rooms/${CODE}`) } as never))!

export function seedRoom(type: GameType, ids: string[], config: Partial<Room['config']> = {}) {
  fs.seed(`rooms/${CODE}`, {
    gameType: type,
    config: { ...RULES[type].defaultConfig(), useAI: false, ...config },
    status: 'lobby',
    game: 0,
    currentRound: 0,
    currentPayload: null,
    hostUid: ids[0],
    ownerUid: ids[0],
    createdAt: new fs.Timestamp(Date.now()),
  })
  ids.forEach((id, i) =>
    fs.seed(`rooms/${CODE}/players/${id}`, {
      nickname: id,
      score: 0,
      joinedAt: new fs.Timestamp(Date.now() + i),
      lastSeen: new fs.Timestamp(Date.now()),
    }),
  )
}

/** Um "celular" ligado na sala, com o motor do anfitrião. */
export function connect(uid: string) {
  const h = renderHook(() => {
    const s = useRoomState(sessions[uid] ??= { code: CODE, uid, nickname: uid })
    useHostEngine(s)
    return s
  })
  return { get state(): RoomState { return h.result.current }, off: h.unmount }
}
const sessions: Record<string, { code: string; uid: string; nickname: string }> = {}

/** Avança o relógio em passos curtos, para as telas acompanharem como na vida real. */
export async function pass(ms: number, step = 500) {
  for (let left = ms; left > 0; left -= step) await act(async () => void (await vi.advanceTimersByTimeAsync(Math.min(step, left))))
}
