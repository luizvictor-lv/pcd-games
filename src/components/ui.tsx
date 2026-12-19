import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-gradient-to-r from-brand to-brand-2 text-white shadow-lg shadow-brand/30',
  secondary: 'bg-panel-2 text-white border border-line',
  ghost: 'bg-transparent text-muted',
  danger: 'bg-bad text-white',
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
    <button
      {...rest}
      disabled={disabled || loading}
      className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-extrabold transition active:scale-[.98] disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
    >
      {loading && <Spinner small />}
      {children}
    </button>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-line bg-panel/90 p-4 ${className}`}>{children}</div>
}

export function Spinner({ small }: { small?: boolean }) {
  return (
    <span
      aria-label="Carregando"
      className={`inline-block animate-spin rounded-full border-2 border-white/30 border-t-white ${small ? 'h-4 w-4' : 'h-8 w-8'}`}
    />
  )
}

export function FullScreenMessage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
    </div>
  )
}

export function ErrorBanner({ message, onClose }: { message: string | null; onClose?: () => void }) {
  if (!message) return null
  return (
    <div role="alert" className="animate-pop flex items-start gap-3 rounded-2xl border border-bad/50 bg-bad/15 p-3 text-sm">
      <span className="flex-1">{message}</span>
      {onClose && (
        <button onClick={onClose} className="font-bold text-muted" aria-label="Fechar aviso">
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
    <div className="flex items-center gap-3">
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-panel-2">
        <div
          className={`h-full rounded-full transition-[width] duration-200 ease-linear ${urgent ? 'bg-bad' : 'bg-gradient-to-r from-brand to-brand-2'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`w-10 text-right text-lg font-black tabular-nums ${urgent ? 'text-bad' : ''}`}>{secs}s</span>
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
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-bold text-muted">{label}</span>
      <div className="flex items-center gap-2">
        <button
          disabled={disabled || value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
          className="h-9 w-9 rounded-xl bg-panel-2 text-lg font-black disabled:opacity-30"
          aria-label={`Diminuir ${label}`}
        >
          −
        </button>
        <span className="w-16 text-center font-black tabular-nums">
          {value}
          {suffix}
        </span>
        <button
          disabled={disabled || value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
          className="h-9 w-9 rounded-xl bg-panel-2 text-lg font-black disabled:opacity-30"
          aria-label={`Aumentar ${label}`}
        >
          +
        </button>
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
        <span className="block text-sm font-bold text-muted">{label}</span>
        {hint && <span className="block text-xs text-muted/70">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-brand' : 'bg-panel-2'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  )
}
