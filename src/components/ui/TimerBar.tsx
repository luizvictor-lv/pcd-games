export function TimerBar({ endsAt, durationMs, now }: { endsAt: number | null; durationMs: number; now: number }) {
  if (!endsAt || !durationMs) return null
  const left = Math.max(0, endsAt - now)
  const pct = Math.min(100, (left / durationMs) * 100)
  const secs = Math.ceil(left / 1000)
  const urgent = secs <= 5
  return (
    <div className="flex items-center gap-3" aria-label={`${secs} segundos restantes`}>
      <div className="h-4 flex-1 overflow-hidden rounded-full border-[2.5px] border-ink bg-paper">
        <div
          className={`h-full transition-[width] duration-200 ease-linear ${urgent ? 'bg-coral' : 'bg-sun'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className={`flex h-10 w-12 items-center justify-center rounded-xl border-[2.5px] border-ink text-lg font-extrabold tabular-nums ${urgent ? 'bg-coral text-paper' : 'bg-paper text-ink'}`}
      >
        {secs}
      </span>
    </div>
  )
}
