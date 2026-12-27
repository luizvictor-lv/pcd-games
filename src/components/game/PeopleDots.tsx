import type { Player } from '@/types'

/** Bolinhas com o avatar de cada um; verde = já fez. */
export function PeopleDots({ players, done, label }: { players: Player[]; done: (p: Player) => boolean; label: string }) {
  return (
    <div className="flex flex-wrap justify-center gap-1.5" role="img" aria-label={label}>
      {players.map((p) => (
        <span
          key={p.id}
          title={p.nickname}
          className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink text-base transition ${done(p) ? 'bg-mint' : 'bg-paper/40 grayscale'}`}
        >
          {p.avatar ?? '🙂'}
        </span>
      ))}
    </div>
  )
}
