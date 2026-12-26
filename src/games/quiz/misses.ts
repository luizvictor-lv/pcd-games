import type { Player, QuizPayload } from '@/types'

/** Brincadeiras para quem erra muito nos jogos da Bíblia. Do maior para o menor. */
const NOTES = [
  { from: 7, emoji: '🐴', text: 'Vamos estudar a Bíblia, jumenta de Balaão!', color: 'bg-coral text-paper' },
  { from: 5, emoji: '📚', text: 'Precisa de um estudo bíblico!', color: 'bg-sun' },
  { from: 3, emoji: '📖', text: 'Estude mais a Bíblia!', color: 'bg-paper-2' },
]
const TOP = NOTES[0].from

export const missNote = (misses: number) => NOTES.find((n) => misses >= n.from)

/** Soma os erros desta pergunta. Quem não respondeu a tempo não conta como erro. */
export function addMisses(prev: Record<string, number> | undefined, wrong: string[]): Record<string, number> {
  const out = { ...prev }
  for (const id of wrong) out[id] = (out[id] ?? 0) + 1
  return out
}

export interface MissEntry {
  player: Player
  misses: number
}

/**
 * Quem ganha brincadeira. `now`: só quem errou nesta pergunta e chegou a 3, 5 ou 7
 * (de 7 em diante, a cada erro). `all`: todos com 3 ou mais, para o fim da partida.
 */
export function missEntries(payload: QuizPayload, players: Player[], when: 'now' | 'all'): MissEntry[] {
  if (payload.variant === 'geral') return []
  return players
    .map((player) => ({ player, misses: payload.misses?.[player.id] ?? 0 }))
    .filter(({ player, misses }) => {
      if (when === 'all') return !!missNote(misses)
      return !!payload.missed?.includes(player.id) && (misses >= TOP || NOTES.some((n) => n.from === misses))
    })
    .sort((a, b) => b.misses - a.misses || a.player.joinedAt - b.player.joinedAt)
}
