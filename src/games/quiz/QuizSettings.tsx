import { SettingsCard } from '@/components/game/SettingsCard'
import { Stepper, Toggle } from '@/components/ui'
import { LevelPicker } from '@/games/quiz/LevelPicker'
import { QUIZ_QUESTIONS } from '@/games/quiz/data/quizQuestions'
import type { GameSettingsProps } from '@/games/types'
import { aiAvailable } from '@/services/aiService'
import type { QuizConfig } from '@/types'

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
      <LevelPicker
        level={level}
        disabled={!editable}
        impossibleHint="Só para quem lê a Bíblia de capa a capa. 😅"
        onChange={(l) => onChange({ ...config, level: l })}
      />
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
