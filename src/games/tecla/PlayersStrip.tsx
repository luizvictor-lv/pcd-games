import type { RoomState } from '@/hooks/useRoomState'
import type { TeclaPayload } from '@/types'

export function PlayersStrip({ state, p }: { state: RoomState; p: TeclaPayload }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {p.order.map((id) => {
        const pl = state.players.find((x) => x.id === id)
        const out = !p.alive.includes(id)
        const cur = p.current === id
        return (
          <span
            key={id}
            className={`chip ${out ? 'bg-paper/30 text-paper/70 line-through' : cur ? 'bg-mint text-ink' : 'bg-paper text-ink'}`}
          >
            {pl?.avatar ?? '🙂'} {pl?.nickname ?? '?'}
            {out ? ' ✗' : ''}
          </span>
        )
      })}
    </div>
  )
}
