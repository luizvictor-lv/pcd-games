/** Lista de opções em que dá para marcar várias (temas, categorias…). */
export function ChipPicker({
  label,
  hint,
  options,
  selected,
  onToggle,
  disabled,
}: {
  label: string
  hint?: string
  options: string[]
  selected: string[]
  onToggle: (option: string) => void
  disabled?: boolean
}) {
  return (
    <div>
      <p className="mb-2 font-semibold">
        {label} {hint && <span className="text-sm font-medium text-soft">({hint})</span>}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = selected.includes(o)
          return (
            <button
              key={o}
              type="button"
              onClick={() => onToggle(o)}
              disabled={disabled}
              aria-pressed={on}
              className={`chip transition ${on ? 'bg-ink text-paper' : 'border-dashed bg-paper text-soft'}`}
            >
              {o}
            </button>
          )
        })}
      </div>
    </div>
  )
}
