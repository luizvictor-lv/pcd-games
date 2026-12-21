import { TimerBar } from '@/components/ui'
import type { Room } from '@/types'

/** Cronômetro da rodada. Antes de liberar, mostra "Prepare-se… 3, 2, 1". */
export function RoundTimer({ room, now, waitLeft = 0 }: { room: Room; now: number; waitLeft?: number }) {
  if (waitLeft > 0) {
    return (
      <div className="flex h-11 items-center justify-center gap-2 font-extrabold text-paper" aria-live="polite">
        Prepare-se…{' '}
        <span className="chip animate-pop bg-sun text-ink" key={waitLeft}>
          {waitLeft}
        </span>
      </div>
    )
  }
  return <TimerBar endsAt={room.endsAt} durationMs={room.durationMs} now={now} />
}
