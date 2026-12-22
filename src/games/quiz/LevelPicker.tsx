import type { QuizLevel } from '@/types'

const LEVELS: { id: QuizLevel; label: string; on: string }[] = [
  { id: 'facil', label: 'Fácil', on: 'bg-mint' },
  { id: 'medio', label: 'Médio', on: 'bg-sky' },
  { id: 'dificil', label: 'Difícil', on: 'bg-sun' },
  { id: 'impossivel', label: 'Impossível 💀', on: 'bg-coral text-paper' },
  { id: 'misto', label: 'Misturado (todos os níveis)', on: 'bg-ink text-paper col-span-2' },
]

/** Escolha do nível das perguntas. */
export function LevelPicker({
  level,
  disabled,
  impossibleHint,
  onChange,
}: {
  level: QuizLevel
  disabled: boolean
  impossibleHint: string
  onChange: (l: QuizLevel) => void
}) {
  return (
    <div>
      <p className="mb-2 font-semibold">Nível</p>
      <div className="grid grid-cols-2 gap-1.5">
        {LEVELS.map((l) => (
          <button
            key={l.id}
            disabled={disabled}
            onClick={() => onChange(l.id)}
            aria-pressed={level === l.id}
            className={`chip !rounded-lg !px-2 py-2 text-center text-sm transition ${level === l.id ? l.on : 'bg-paper text-soft'} ${l.id === 'misto' ? 'col-span-2' : ''}`}
          >
            {l.label}
          </button>
        ))}
      </div>
      {level === 'impossivel' && <p className="mt-1.5 text-sm text-soft">{impossibleHint}</p>}
    </div>
  )
}
