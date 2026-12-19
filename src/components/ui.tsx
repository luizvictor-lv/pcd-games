import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'btn btn-sun',
  secondary: 'btn btn-paper',
  ghost: 'btn btn-ghost',
  danger: 'btn btn-coral',
}

export function Button({
  variant = 'primary',
  loading,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button {...rest} disabled={disabled || loading} className={`${VARIANTS[variant]} ${className}`}>
      {loading && <Spinner small />}
      {children}
    </button>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card p-4 ${className}`}>{children}</div>
}

export function Spinner({ small }: { small?: boolean }) {
  return (
    <span
      aria-label="Carregando"
      className={`inline-block animate-spin rounded-full border-[3px] border-current border-t-transparent ${small ? 'h-4 w-4' : 'h-8 w-8'}`}
    />
  )
}

export function Logo({ size = 'lg' }: { size?: 'lg' | 'sm' }) {
  const big = size === 'lg'
  return (
    <span className={`inline-flex -rotate-3 flex-col items-start ${big ? 'gap-1' : 'gap-0.5'}`} aria-label="PCD Games">
      <span className={`tile ${big ? 'px-4 py-2 text-6xl' : 'px-2 py-1 text-xl'}`} style={{ letterSpacing: '-0.02em' }}>
        PCD
      </span>
      <span
        className={`ml-6 rotate-2 rounded-lg border-[2.5px] border-ink bg-coral font-extrabold text-paper ${big ? 'px-3 py-1 text-2xl' : 'px-1.5 text-sm'}`}
      >
        Games
      </span>
    </span>
  )
}

export function FullScreenMessage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-5 p-6 text-center">
      <h2 className="text-2xl font-extrabold">{title}</h2>
      {children}
    </div>
  )
}

export function ErrorBanner({ message, onClose }: { message: string | null; onClose?: () => void }) {
  if (!message) return null
  return (
    <div role="alert" className="animate-pop flex items-start gap-3 rounded-xl border-[2.5px] border-ink bg-coral p-3 text-sm font-semibold text-paper">
      <span className="flex-1">{message}</span>
      {onClose && (
        <button onClick={onClose} className="font-extrabold" aria-label="Fechar aviso">
          ✕
        </button>
      )}
    </div>
  )
}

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

export function Toggle({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 text-left disabled:opacity-60"
      role="switch"
      aria-checked={checked}
    >
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-sm text-soft">{hint}</span>}
      </span>
      <span className={`relative h-8 w-14 shrink-0 rounded-full border-[2.5px] border-ink transition ${checked ? 'bg-mint' : 'bg-paper-2'}`}>
        <span className={`absolute top-0.5 h-5.5 w-5.5 rounded-full border-2 border-ink bg-paper transition-all ${checked ? 'left-6.5' : 'left-0.5'}`} />
      </span>
    </button>
  )
}
