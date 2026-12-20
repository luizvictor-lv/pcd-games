import type { Player } from '../types'

export function Scoreboard({
  players,
  meId,
  hostUid,
  deltas,
  limit,
}: {
  players: Player[]
  meId: string
  hostUid?: string
  deltas?: Record<string, number>
  limit?: number
}) {
  const sorted = [...players].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt)
  const shown = limit ? sorted.slice(0, limit) : sorted
  return (
    <ol className="flex flex-col gap-1.5">
      {shown.map((p, i) => (
        <li key={p.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${p.id === meId ? 'bg-sun' : 'bg-paper-2'}`}>
          <span className="w-6 text-center font-extrabold tabular-nums">{i + 1}º</span>
          <span className="text-xl" aria-hidden>
            {p.avatar ?? '🙂'}
          </span>
          <span className="min-w-0 flex-1 truncate font-bold">
            {p.nickname}
            {p.id === meId && <span className="font-medium text-soft"> (você)</span>}
            {p.id === hostUid && <span className="ml-1" title="Anfitrião">👑</span>}
          </span>
          {deltas?.[p.id] ? <span className="text-sm font-extrabold text-[#138a4b]">+{deltas[p.id]}</span> : null}
          <span className="font-extrabold tabular-nums">{p.score}</span>
        </li>
      ))}
    </ol>
  )
}
