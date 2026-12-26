import { defaultQuemSouConfig, guessMatches, quemSouFinalize, quemSouSecret, startQuemSouRound } from './actions'
import type { GameRules } from '@/games/types'
import type { QuemSouPayload } from '@/types'

const MAX_GUESSES = 3

export const quemSouRules: GameRules = {
  defaultConfig: defaultQuemSouConfig,
  startRound: startQuemSouRound,
  tick({ state, room, players, gr, timeUp, run }) {
    if (room.status !== 'playing' || !state.roundReady) return
    const { guesserId } = room.currentPayload as QuemSouPayload
    const mine = state.moves.find((m) => m.playerId === guesserId)?.data ?? {}
    const guesses = Array.isArray(mine.guesses) ? (mine.guesses as string[]) : []
    const confirmed = state.moves.some((m) => m.playerId !== guesserId && m.data.confirm === true)
    const guesserLeft = players.length > 0 && !players.some((p) => p.id === guesserId)
    const finish = (right: boolean) => quemSouFinalize(room, right, players)

    // Confere o palpite antes de olhar o relógio: acertar no último segundo vale
    const check = async (over: boolean) => {
      const id = guesses.length ? await quemSouSecret(room) : null
      const right = !!id && guesses.some((g) => guessMatches(g, id))
      if (right || over) await finish(right)
    }

    if (confirmed) run(`qs-ok:${gr}`, () => finish(true))
    else if (mine.giveUp === true || guesserLeft) run(`qs-end:${gr}`, () => finish(false))
    else if (timeUp) run(`qs-end:${gr}`, () => check(true))
    else if (guesses.length) run(`qs-guess:${gr}:${guesses.length}`, () => check(guesses.length >= MAX_GUESSES))
  },
}
