import { defaultStopConfig, hostTimeUp, nextVoteTheme, openVoting, startStopRound } from './actions'
import { DEFAULT_THEMES, STOP_LETTERS } from './data'
import type { GameRules } from '@/games/types'
import { shuffle } from '@/lib/random'
import type { StopConfig, StopPayload } from '@/types'

const STOP_GRACE_MS = 3000 // tempo para todos enviarem as respostas após o STOP

export const stopRules: GameRules = {
  defaultConfig: () => defaultStopConfig(DEFAULT_THEMES),
  async prepare(room) {
    const c = room.config as StopConfig
    const rounds = Math.min(c.rounds, STOP_LETTERS.length)
    return { ...c, rounds, letters: shuffle(STOP_LETTERS).slice(0, rounds) }
  },
  startRound: startStopRound,
  tick({ state, room, players, active, gr, timeUp, run, since }) {
    if (room.status === 'playing' && timeUp) run(`timeup:${gr}`, () => hostTimeUp(room))

    if (room.status === 'stopping' && since(`stopping:${gr}`) >= STOP_GRACE_MS) run(`vote:${gr}`, () => openVoting(room))

    if (room.status === 'voting') {
      const payload = room.currentPayload as StopPayload
      const idx = payload.voteIndex ?? 0
      const theme = payload.themes[idx]
      // Todo mundo que está na sala já tocou em "Avaliar" neste tema?
      const allConfirmed =
        state.roundReady &&
        active.length > 0 &&
        active.every((p) => state.stopVotes.some((v) => v.voterId === p.id && v.confirmed?.[theme]))
      if (timeUp || allConfirmed) run(`vote:${gr}:${idx}`, () => nextVoteTheme(room, players))
    }
  },
}
