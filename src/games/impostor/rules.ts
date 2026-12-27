import { defaultImpostorConfig, impostorCheckGone, impostorFinalize, impostorOpenVoting, startImpostorRound } from './actions'
import type { GameRules } from '@/games/types'
import type { ImpostorPayload } from '@/types'

export const impostorRules: GameRules = {
  defaultConfig: defaultImpostorConfig,
  startRound: startImpostorRound,
  manualNext: (room) => !!(room.currentPayload as ImpostorPayload).live,
  tick({ state, room, players, active, gr, timeUp, run }) {
    const { live, players: dealt = [] } = room.currentPayload as ImpostorPayload
    const moveOf = (id: string) => state.moves.find((m) => m.playerId === id)?.data ?? {}
    const everyone = (done: (id: string) => boolean) => state.roundReady && active.length > 0 && active.every((p) => done(p.id))

    const gone = players.length ? dealt.filter((id) => !players.some((p) => p.id === id)) : []
    if (gone.length) run(`imp-saiu:${gr}:${room.status}:${gone.length}`, () => impostorCheckGone(room, players))

    if (live) return // presencial: quem revela é o anfitrião

    if (room.status === 'playing' && (timeUp || everyone((id) => !!String(moveOf(id).clue ?? '').trim()))) {
      run(`imp-vote:${gr}`, () => impostorOpenVoting(room))
    }
    if (room.status === 'voting' && (timeUp || everyone((id) => !!moveOf(id).vote))) {
      run(`imp-final:${gr}`, () => impostorFinalize(room, players))
    }
  },
}
