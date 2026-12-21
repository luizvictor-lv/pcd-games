import { Scoreboard } from '@/components/game/Scoreboard'
import { Card } from '@/components/ui'
import type { RoomState } from '@/hooks/useRoomState'

/** Cartão "Placar" mostrado no fim de cada rodada. */
export function ScoreCard({
  state,
  uid,
  title = 'Placar',
  deltas,
  limit,
}: {
  state: RoomState
  uid: string
  title?: string
  deltas?: Record<string, number>
  limit?: number
}) {
  return (
    <Card>
      <h3 className="mb-3 text-lg font-extrabold">{title}</h3>
      <Scoreboard players={state.players} meId={uid} hostUid={state.room?.hostUid} deltas={deltas} limit={limit} />
    </Card>
  )
}
