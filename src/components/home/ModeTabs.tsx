export type HomeMode = 'create' | 'join'

const TABS: { id: HomeMode; label: string }[] = [
  { id: 'create', label: 'Criar sala' },
  { id: 'join', label: 'Entrar com código' },
]

export function ModeTabs({ mode, onChange }: { mode: HomeMode; onChange: (m: HomeMode) => void }) {
  return (
    <div
      className="grid grid-cols-2 gap-1 rounded-xl border-[2.5px] border-ink bg-paper-2 p-1 md:mx-auto md:w-full md:max-w-md"
      role="tablist"
    >
      {TABS.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={mode === t.id}
          onClick={() => onChange(t.id)}
          className={`rounded-lg py-2 text-sm font-bold transition ${mode === t.id ? 'bg-ink text-paper' : 'text-soft'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
