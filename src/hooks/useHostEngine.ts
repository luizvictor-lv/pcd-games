import { useEffect, useRef } from 'react'
import {
  finalizeStopRound,
  HOST_TIMEOUT_MS,
  hostTimeUp,
  openVoting,
  revealQuiz,
  roundKey,
  serverNow,
} from '../services/gameService'
import { normalize } from '../data/stopData'
import type { StopPayload } from '../types'
import type { RoomState } from './useRoomState'

const STOP_GRACE_MS = 3000 // tempo para todos enviarem as respostas após o STOP

/**
 * Roda só no aparelho do anfitrião: fecha rodadas por tempo,
 * revela respostas, abre e encerra votações.
 */
export function useHostEngine(state: RoomState) {
  const { room, isHost, players, quizAnswers, stopAnswers, stopVotes, roundReady } = state
  const locks = useRef(new Set<string>())
  const seenAt = useRef(new Map<string, number>())

  useEffect(() => {
    if (!isHost || !room) return

    const run = (key: string, fn: () => Promise<void>) => {
      if (locks.current.has(key)) return
      locks.current.add(key)
      fn().catch(() => {
        // libera para tentar de novo em alguns segundos
        setTimeout(() => locks.current.delete(key), 3000)
      })
    }

    const tick = () => {
      const gr = roundKey(room)
      const now = serverNow()
      const timeUp = room.endsAt != null && now >= room.endsAt
      const active = players.filter((p) => now - p.lastSeen < HOST_TIMEOUT_MS)

      if (room.gameType === 'quiz' && room.status === 'playing') {
        const allAnswered = roundReady && active.length > 0 && active.every((p) => quizAnswers.some((a) => a.playerId === p.id))
        if (timeUp || allAnswered) run(`reveal:${gr}`, () => revealQuiz(room))
      }

      if (room.gameType === 'stop') {
        if (room.status === 'playing' && timeUp) run(`timeup:${gr}`, () => hostTimeUp(room))

        if (room.status === 'stopping') {
          const k = `stopping:${gr}`
          if (!seenAt.current.has(k)) seenAt.current.set(k, Date.now())
          if (Date.now() - (seenAt.current.get(k) ?? 0) >= STOP_GRACE_MS) run(`vote:${gr}`, () => openVoting(room))
        }

        if (room.status === 'voting') {
          const payload = room.currentPayload as StopPayload
          const L = normalize(payload.letter)
          const allVoted =
            roundReady &&
            active.length > 1 &&
            active.every((voter) => {
              const mine = stopVotes.find((v) => v.voterId === voter.id)?.votes ?? {}
              return stopAnswers.every(
                (a) =>
                  a.playerId === voter.id ||
                  payload.themes.every((t) => {
                    const w = normalize(a.answers[t] ?? '')
                    return !w || w[0] !== L || mine[`${a.playerId}|${t}`] !== undefined
                  }),
              )
            })
          if (timeUp || allVoted) run(`final:${gr}`, () => finalizeStopRound(room))
        }
      }
    }

    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [isHost, room, players, quizAnswers, stopAnswers, stopVotes, roundReady])
}
