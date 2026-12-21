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
