export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
  disabled,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onChange: (v: number) => void
  disabled?: boolean
}) {
  const btn = 'h-9 w-9 rounded-lg border-2 border-ink bg-paper text-lg font-extrabold disabled:opacity-30'
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-semibold">{label}</span>
      <div className="flex items-center gap-1.5">
        {!disabled && (
          <button disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} className={btn} aria-label={`Diminuir ${label}`}>
            −
          </button>
        )}
        <span className="min-w-14 text-center text-lg font-extrabold tabular-nums">
          {value}
          {suffix}
        </span>
        {!disabled && (
          <button disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} className={btn} aria-label={`Aumentar ${label}`}>
            +
          </button>
        )}
      </div>
    </div>
  )
}
