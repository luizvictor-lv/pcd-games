import { defaultTeclaConfig, startTeclaRound, teclaApplyPlay, teclaCloseRound, teclaTimeout, teclaVeto } from './actions'
import type { GameRules } from '@/games/types'
import { DEFAULT_THEMES } from '@/games/stop/data'
import { shuffle } from '@/lib/random'
import type { TeclaConfig, TeclaPayload } from '@/types'

type Plays = Record<string, { letter?: string; word?: string }>

export const teclaRules: GameRules = {
  defaultConfig: defaultTeclaConfig,
  async prepare(room) {
    const c = room.config as TeclaConfig
    const pool = c.themes.length ? c.themes : [...DEFAULT_THEMES]
    const sequence: string[] = []
    while (sequence.length < c.rounds) sequence.push(...shuffle(pool))
    return { ...c, sequence: sequence.slice(0, c.rounds) }
  },
  startRound: startTeclaRound,
  tick({ state, room, players, active, now, gr, run }) {
    if (room.status !== 'playing' || !state.roundReady) return
    const p = room.currentPayload as TeclaPayload
    const mine = state.moves.find((m) => m.playerId === p.current)
    const play = (mine?.data.plays as Plays | undefined)?.[String(p.turn)]
    const lateBy = room.endsAt == null ? -1 : now - room.endsAt

    if (p.closing) {
      if (lateBy > 300) run(`tecla-close:${gr}:${p.turn}:${p.plays.length}`, () => teclaCloseRound(room, players))
    } else {
      if (play) run(`tecla-play:${gr}:${p.turn}`, () => teclaApplyPlay(room, play, players))
      // Vale também se a jogada enviada não foi aceita: a rodada nunca fica presa
      if (lateBy > (play ? 4000 : 1200)) run(`tecla-out:${gr}:${p.turn}`, () => teclaTimeout(room, players))
    }

    // Contestação da última palavra: mais da metade dos outros precisa marcar "Não vale"
    const last = [...p.plays].reverse().find((x) => !x.vetoed)
    if (!last) return
    const judges = active.filter((x) => x.id !== last.playerId)
    const votes = state.moves.filter(
      (m) => m.playerId !== last.playerId && (m.data.vetoes as Record<string, boolean> | undefined)?.[String(last.turn)] === true,
    ).length
    if (judges.length && votes > judges.length / 2) run(`tecla-veto:${gr}:${last.turn}`, () => teclaVeto(room, last.turn, players))
  },
}
