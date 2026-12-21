import { SettingsCard } from '@/components/game/SettingsCard'
import { Stepper, Toggle } from '@/components/ui'
import { QUIZ_QUESTIONS } from '@/games/quiz/data/quizQuestions'
import type { GameSettingsProps } from '@/games/types'
import { aiAvailable } from '@/services/aiService'
import type { QuizConfig, QuizLevel } from '@/types'

const LEVELS: { id: QuizLevel; label: string; on: string }[] = [
  { id: 'facil', label: 'Fácil', on: 'bg-mint' },
  { id: 'medio', label: 'Médio', on: 'bg-sky' },
  { id: 'dificil', label: 'Difícil', on: 'bg-sun' },
  { id: 'impossivel', label: 'Impossível 💀', on: 'bg-coral text-paper' },
  { id: 'misto', label: 'Misturado (todos os níveis)', on: 'bg-ink text-paper col-span-2' },
]
const MAX_ROUNDS = 30

export function QuizSettings({ config, editable, onChange }: GameSettingsProps<QuizConfig>) {
  const level = config.level ?? 'misto'
  const available = QUIZ_QUESTIONS.filter((q) => level === 'misto' || q.level === level).length
  return (
    <SettingsCard title="Regras do quiz">
      <Stepper
        label="Perguntas"
        value={config.rounds}
        min={3}
        max={Math.min(MAX_ROUNDS, available)}
        disabled={!editable}
        onChange={(rounds) => onChange({ ...config, rounds })}
      />
      <div>
        <p className="mb-2 font-semibold">Nível</p>
        <div className="grid grid-cols-2 gap-1.5">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              disabled={!editable}
              onClick={() => onChange({ ...config, level: l.id })}
              aria-pressed={level === l.id}
              className={`chip !rounded-lg !px-2 py-2 text-center text-sm transition ${level === l.id ? l.on : 'bg-paper text-soft'} ${l.id === 'misto' ? 'col-span-2' : ''}`}
            >
              {l.label}
            </button>
          ))}
        </div>
        {level === 'impossivel' && <p className="mt-1.5 text-sm text-soft">Só para quem lê a Bíblia de capa a capa. 😅</p>}
      </div>
      <Stepper
        label="Tempo por pergunta"
        value={config.seconds}
        min={10}
        max={60}
        step={5}
        suffix="s"
        disabled={!editable}
        onChange={(seconds) => onChange({ ...config, seconds })}
      />
      {aiAvailable && (
        <Toggle
          label="Variar o texto das perguntas"
          hint="Cada pergunta aparece escrita de um jeito diferente."
          checked={config.useAI}
          disabled={!editable}
          onChange={(useAI) => onChange({ ...config, useAI })}
        />
      )}
    </SettingsCard>
  )
}
