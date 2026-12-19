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
    <ol className="flex flex-col gap-2">
      {shown.map((p, i) => (
        <li
          key={p.id}
          className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${p.id === meId ? 'bg-brand/25 ring-1 ring-brand' : 'bg-panel-2'}`}
        >
          <span className="w-6 text-center font-black text-muted">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</span>
          <span className="min-w-0 flex-1 truncate font-bold">
            {p.nickname}
            {p.id === hostUid && <span className="ml-1 text-xs">👑</span>}
          </span>
          {deltas?.[p.id] ? <span className="text-sm font-black text-ok">+{deltas[p.id]}</span> : null}
          <span className="font-black tabular-nums">{p.score}</span>
        </li>
      ))}
    </ol>
  )
}
