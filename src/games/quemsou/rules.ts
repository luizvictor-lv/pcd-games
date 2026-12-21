import { defaultQuemSouConfig, guessMatches, quemSouFinalize, quemSouSecret, startQuemSouRound } from './actions'
import type { GameRules } from '@/games/types'
import type { QuemSouPayload } from '@/types'

const MAX_GUESSES = 3

export const quemSouRules: GameRules = {
  defaultConfig: defaultQuemSouConfig,
  startRound: startQuemSouRound,
  tick({ state, room, players, gr, timeUp, run }) {
    if (room.status !== 'playing') return
    const { guesserId } = room.currentPayload as QuemSouPayload
    const mine = state.moves.find((m) => m.playerId === guesserId)?.data ?? {}
    const guesses = Array.isArray(mine.guesses) ? (mine.guesses as string[]) : []
    const confirmed = state.moves.some((m) => m.playerId !== guesserId && m.data.confirm === true)
    const guesserLeft = players.length > 0 && !players.some((p) => p.id === guesserId)
    const finish = (right: boolean) => quemSouFinalize(room, right, players)

    if (timeUp || mine.giveUp === true || guesserLeft) run(`qs-end:${gr}`, () => finish(false))
    else if (confirmed) run(`qs-ok:${gr}`, () => finish(true))
    else if (guesses.length) {
      run(`qs-guess:${gr}:${guesses.length}`, async () => {
        const id = await quemSouSecret(room)
        if (id && guessMatches(guesses[guesses.length - 1], id)) await finish(true)
        else if (guesses.length >= MAX_GUESSES) await finish(false)
      })
    }
  },
}
