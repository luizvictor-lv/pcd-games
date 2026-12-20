import { useEffect, useRef } from 'react'
import { sfx } from '../lib/sound'

/** Toca um "tic" a cada segundo nos últimos segundos do cronômetro. */
export function useCountdownTicks(endsAt: number | null, now: number, active: boolean, from = 5) {
  const last = useRef<number | null>(null)
  const secs = endsAt ? Math.ceil((endsAt - now) / 1000) : null
  useEffect(() => {
    if (!active || secs == null || secs <= 0 || secs > from) return
    if (last.current === secs) return
    last.current = secs
    sfx.tick(secs <= 3)
  }, [secs, active, from])
}
