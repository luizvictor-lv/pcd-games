import type { Player } from '@/types'

/** Quem já acertou, na ordem de pontos. */
export function HitList({ players, hits, uid }: { players: Player[]; hits: Record<string, number>; uid: string }) {
  const rows = players.filter((p) => hits[p.id]).sort((a, b) => hits[b.id] - hits[a.id])
  if (!rows.length) return null
  return (
    <ul className="flex flex-wrap justify-center gap-1.5" aria-label="Quem já acertou">
      {rows.map((p) => (
        <li key={p.id} className="chip animate-pop bg-mint text-ink">
          {p.avatar ?? '🙂'} {p.id === uid ? 'Você' : p.nickname} acertou
        </li>
      ))}
    </ul>
  )
}
