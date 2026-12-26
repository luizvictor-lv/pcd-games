import type { QuizEvent, QuizStats } from '@/types'

const EMPTY: QuizStats = { hits: 0, misses: 0, late: 0, streak: 0, best: 0, ms: 0, rushed: 0 }
/** Errar usando menos que esta parte do tempo conta como chute. */
const RUSH = 0.35

export interface Turn {
  id: string
  event: QuizEvent
  /** Quanto demorou para responder. */
  ms: number
}

/** Números de cada um na partida, somando esta pergunta. Alimentam as brincadeiras e os troféus. */
export function addTurns(prev: Record<string, QuizStats> | undefined, turns: Turn[], totalMs: number): Record<string, QuizStats> {
  const out = { ...prev }
  for (const { id, event, ms } of turns) {
    const s = { ...(out[id] ?? EMPTY) }
    if (event === 'late') s.late++
    else s.ms += Math.round(ms)
    if (event === 'hit') {
      s.hits++
      s.streak++
      s.best = Math.max(s.best, s.streak)
    } else s.streak = 0
    if (event === 'miss') {
      s.misses++
      if (ms < totalMs * RUSH) s.rushed++
    }
    out[id] = s
  }
  return out
}

/** Pergunta que vale o dobro: uma por partida, na segunda metade (dá chance a quem está atrás). 0 = não tem. */
export function pickDoubleRound(rounds: number): number {
  if (rounds < 4) return 0
  const half = Math.floor(rounds / 2)
  return half + 1 + Math.floor(Math.random() * (rounds - half))
}
