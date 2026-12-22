import { beginAct, checkGuesses, defaultDesenhoConfig, finishDesenho, startDesenhoRound } from '@/games/desenho/actions'
import type { GameRules } from '@/games/types'
import type { ActMode, DesenhoConfig, DesenhoPayload } from '@/types'

export const desenhoRules: GameRules = {
  defaultConfig: defaultDesenhoConfig,
  startRound: startDesenhoRound,
  tick({ state, room, players, active, gr, timeUp, run }) {
    if (room.status !== 'playing' || !state.roundReady) return
    const p = room.currentPayload as DesenhoPayload
    const config = room.config as DesenhoConfig
    const mine = state.moves.find((m) => m.playerId === p.performerId)?.data ?? {}
    const finish = (hit?: string) => run(`dz-fim:${gr}`, () => finishDesenho(room, players, state.moves, hit))

    // Saiu da sala ou desistiu: segue para a próxima pessoa
    const left = players.length > 0 && !players.some((x) => x.id === p.performerId)
    if (left || mine.giveUp === true) return finish()

    if (p.stage === 'choose') {
      const fallback: ActMode = config.mode === 'mimica' ? 'mimica' : 'desenho'
      if (typeof mine.pick === 'number') {
        const mode = config.mode === 'ambos' && mine.mode === 'mimica' ? 'mimica' : fallback
        run(`dz-comeca:${gr}`, () => beginAct(room, mine.pick as number, mode))
      } else if (timeUp) {
        // Fora do app, não escolheu: não adianta a turma esperar um desenho
        if (!active.some((x) => x.id === p.performerId)) return finish()
        run(`dz-comeca:${gr}`, () => beginAct(room, 0, fallback))
      }
      return
    }

    if (p.mode === 'mimica') {
      if (timeUp || typeof mine.hit === 'string') finish(typeof mine.hit === 'string' ? mine.hit : undefined)
      return
    }

    const guessers = active.filter((x) => x.id !== p.performerId)
    if (timeUp || (guessers.length > 0 && guessers.every((x) => p.hits[x.id]))) return finish()
    const total = state.moves.reduce((n, m) => n + (Array.isArray(m.data.guesses) ? m.data.guesses.length : 0), 0)
    if (total) run(`dz-palpites:${gr}:${total}`, () => checkGuesses(room, state.moves))
  },
}
