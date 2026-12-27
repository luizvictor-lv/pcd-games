import { useEffect, useRef } from 'react'
import { RULES } from '@/games/rules'
import { serverNow } from '@/lib/clock'
import { startNextRound } from '@/services/gameFlow'
import { onlinePlayers } from '@/services/presence'
import { roundKey } from '@/services/refs'
import { READY_TIMEOUT_MS } from '@/services/timing'
import type { RoomState } from './useRoomState'

const TICK_MS = 500
const RETRY_MS = 3000

/**
 * Roda só no celular do anfitrião. A parte comum (passar de rodada) fica aqui;
 * o que muda de jogo para jogo fica no `tick` de src/games/<jogo>/rules.ts.
 */
export function useHostEngine(state: RoomState) {
  const locks = useRef(new Set<string>())
  const seenAt = useRef(new Map<string, number>())

  useEffect(() => {
    const { room, isHost, players } = state
    if (!isHost || !room) return

    const run = (key: string, fn: () => Promise<void>) => {
      if (locks.current.has(key)) return
      locks.current.add(key)
      fn().catch((e) => {
        console.warn('[motor]', key, e)
        setTimeout(() => locks.current.delete(key), RETRY_MS)
      })
    }
    const since = (key: string) => {
      if (!seenAt.current.has(key)) seenAt.current.set(key, Date.now())
      return Date.now() - seenAt.current.get(key)!
    }

    const tick = () => {
      const gr = roundKey(room)
      const now = serverNow()
      const active = onlinePlayers(players, now)

      if (room.status === 'reveal') {
        if (RULES[room.gameType].manualNext?.(room)) return
        const allReady = active.length > 0 && active.every((p) => p.readyFor === gr)
        if (since(`reveal:${gr}`) >= READY_TIMEOUT_MS || allReady) run(`next:${gr}`, () => startNextRound(room))
        return
      }
      if (room.status === 'lobby' || room.status === 'finished') return
      const timeUp = room.endsAt != null && now >= room.endsAt
      RULES[room.gameType].tick({ state, room, players, active, now, gr, timeUp, run, since })
    }

    tick()
    const id = setInterval(tick, TICK_MS)
    return () => clearInterval(id)
  }, [state])
}
