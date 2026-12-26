import { defaultTeclaConfig, startTeclaRound, teclaApplyPlay, teclaCloseRound, teclaDropGone, teclaTimeout, teclaVeto } from './actions'
import type { GameRules } from '@/games/types'
import { ALL_THEMES, DEFAULT_THEMES } from '@/games/stop/data'
import { shuffle } from '@/lib/random'
import type { TeclaConfig, TeclaPayload } from '@/types'

type Plays = Record<string, { letter?: string; word?: string }>

/** Sorteia os temas da partida. Os que a turma criou entram sempre que couberem. */
export function themeSequence(pool: string[], rounds: number): string[] {
  const own = shuffle(pool.filter((t) => !ALL_THEMES.includes(t)))
  const ready = shuffle(pool.filter((t) => ALL_THEMES.includes(t)))
  const sequence = shuffle([...own, ...ready].slice(0, rounds))
  while (sequence.length < rounds) sequence.push(...shuffle(pool))
  return sequence.slice(0, rounds)
}

export const teclaRules: GameRules = {
  defaultConfig: defaultTeclaConfig,
  async prepare(room) {
    const c = room.config as TeclaConfig
    const pool = c.themes.length ? c.themes : [...DEFAULT_THEMES]
    return { ...c, sequence: themeSequence(pool, c.rounds) }
  },
  startRound: startTeclaRound,
  tick({ state, room, players, active, now, gr, run }) {
    if (room.status !== 'playing' || !state.roundReady) return
    const p = room.currentPayload as TeclaPayload
    const mine = state.moves.find((m) => m.playerId === p.current)
    const play = (mine?.data.plays as Plays | undefined)?.[String(p.turn)]
    const lateBy = room.endsAt == null ? -1 : now - room.endsAt

    // Uma coisa por vez, nesta ordem: duas mudanças juntas apagariam uma à outra
    if (p.closing && lateBy > 300) {
      run(`tecla-close:${gr}:${p.turn}:${p.plays.length}`, () => teclaCloseRound(room, players))
      return
    }

    // Contestação da última palavra: mais da metade dos outros precisa marcar "Não vale"
    const last = [...p.plays].reverse().find((x) => !x.vetoed)
    if (last) {
      const judges = active.filter((x) => x.id !== last.playerId)
      const votes = state.moves.filter(
        (m) => m.playerId !== last.playerId && (m.data.vetoes as Record<string, boolean> | undefined)?.[String(last.turn)] === true,
      ).length
      if (judges.length && votes > judges.length / 2) {
        run(`tecla-veto:${gr}:${last.turn}`, () => teclaVeto(room, last.turn, players))
        return
      }
    }

    if (players.length && p.alive.some((id) => !players.some((x) => x.id === id))) {
      run(`tecla-saiu:${gr}:${p.turn}:${p.alive.length}`, () => teclaDropGone(room, players))
      return
    }

    if (p.closing) return
    if (play) run(`tecla-play:${gr}:${p.turn}`, () => teclaApplyPlay(room, play, players))
    // Vale também se a jogada enviada não foi aceita: a rodada nunca fica presa
    if (lateBy > (play ? 4000 : 1200)) run(`tecla-out:${gr}:${p.turn}`, () => teclaTimeout(room, players))
  },
}
