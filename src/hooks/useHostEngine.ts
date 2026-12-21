import { useEffect, useRef } from 'react'
import {
  nextVoteTheme,
  impostorOpenVoting,
  impostorFinalize,
  quemSouFinalize,
  quemSouSecret,
  guessMatches,
  startNextRound,
  teclaApplyPlay,
  teclaCloseRound,
  teclaTimeout,
  teclaVeto,
  HOST_TIMEOUT_MS,
  hostTimeUp,
  openVoting,
  revealQuiz,
  roundKey,
  serverNow,
} from '../services/gameService'
import type { QuemSouPayload, StopPayload, TeclaPayload } from '../types'
import { isQuizLike } from '../types'
import { READY_TIMEOUT_MS } from '../components/ReadyBar'
import type { RoomState } from './useRoomState'

const STOP_GRACE_MS = 3000 // tempo para todos enviarem as respostas após o STOP

/**
 * Roda só no aparelho do anfitrião: fecha rodadas por tempo,
 * revela respostas, abre e encerra votações.
 */
export function useHostEngine(state: RoomState) {
  const { room, isHost, players, quizAnswers, stopAnswers, stopVotes, roundReady, moves } = state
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

      if (isQuizLike(room.gameType) && room.status === 'playing') {
        const allAnswered = roundReady && active.length > 0 && active.every((p) => quizAnswers.some((a) => a.playerId === p.id))
        if (timeUp || allAnswered) run(`reveal:${gr}`, () => revealQuiz(room))
      }

      // Entre rodadas: segue quando todos tocaram "Estou pronto" (ou depois de um tempo)
      if (room.status === 'reveal') {
        const k = `reveal:${gr}`
        if (!seenAt.current.has(k)) seenAt.current.set(k, Date.now())
        const allReady = active.length > 0 && active.every((p) => p.readyFor === gr)
        const waited = Date.now() - (seenAt.current.get(k) ?? 0) >= READY_TIMEOUT_MS
        if (allReady || waited) run(`next:${gr}`, () => startNextRound(room))
      }

      if (room.gameType === 'impostor') {
        const moveOf = (id: string) => moves.find((m) => m.playerId === id)?.data ?? {}
        if (room.status === 'playing') {
          const allClues = roundReady && active.length > 0 && active.every((p) => String(moveOf(p.id).clue ?? '').trim())
          if (timeUp || allClues) run(`imp-vote:${gr}`, () => impostorOpenVoting(room))
        }
        if (room.status === 'voting') {
          const allVoted = roundReady && active.length > 0 && active.every((p) => moveOf(p.id).vote)
          if (timeUp || allVoted) run(`imp-final:${gr}`, () => impostorFinalize(room))
        }
      }

      if (room.gameType === 'quemsou' && room.status === 'playing') {
        const payload = room.currentPayload as QuemSouPayload
        const g = moves.find((m) => m.playerId === payload.guesserId)?.data ?? {}
        const guesses = Array.isArray(g.guesses) ? (g.guesses as string[]) : []
        const confirmed = moves.some((m) => m.playerId !== payload.guesserId && m.data.confirm === true)
        if (timeUp || g.giveUp === true) run(`qs-end:${gr}`, () => quemSouFinalize(room, false))
        else if (confirmed) run(`qs-ok:${gr}`, () => quemSouFinalize(room, true))
        else if (guesses.length) {
          const k = `qs-guess:${gr}:${guesses.length}`
          run(k, async () => {
            const id = await quemSouSecret(room)
            const right = !!id && guessMatches(guesses[guesses.length - 1], id)
            if (right) await quemSouFinalize(room, true)
            else if (guesses.length >= 3) await quemSouFinalize(room, false)
          })
        }
      }

      if (room.gameType === 'tecla' && room.status === 'playing' && roundReady) {
        const p = room.currentPayload as TeclaPayload
        const mine = moves.find((m) => m.playerId === p.current)
        const play = (mine?.data.plays as Record<string, { letter?: string; word?: string }> | undefined)?.[String(p.turn)]
        if (p.closing) {
          if (room.endsAt != null && now > room.endsAt + 300) run(`tecla-close:${gr}:${p.turn}:${p.plays.length}`, () => teclaCloseRound(room))
        } else if (play) run(`tecla-play:${gr}:${p.turn}`, () => teclaApplyPlay(room, play))
        else if (room.endsAt != null && now > room.endsAt + 1200) run(`tecla-out:${gr}:${p.turn}`, () => teclaTimeout(room))

        // Contestação da última palavra: mais da metade dos outros jogadores precisa marcar "Não vale"
        const last = [...p.plays].reverse().find((x) => !x.vetoed)
        if (last) {
          const judges = active.filter((x) => x.id !== last.playerId)
          const votes = moves.filter(
            (m) => m.playerId !== last.playerId && (m.data.vetoes as Record<string, boolean> | undefined)?.[String(last.turn)] === true,
          ).length
          if (judges.length && votes > judges.length / 2) run(`tecla-veto:${gr}:${last.turn}`, () => teclaVeto(room, last.turn))
        }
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
          const idx = payload.voteIndex ?? 0
          const theme = payload.themes[idx]
          // Todo mundo que está ativo já tocou em "Avaliar" neste tema?
          const allConfirmed =
            roundReady &&
            active.length > 0 &&
            active.every((p) => stopVotes.some((v) => v.voterId === p.id && v.confirmed?.[theme]))
          if (timeUp || allConfirmed) run(`vote:${gr}:${idx}`, () => nextVoteTheme(room))
        }
      }
    }

    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [isHost, room, players, quizAnswers, stopAnswers, stopVotes, roundReady, moves])
}
