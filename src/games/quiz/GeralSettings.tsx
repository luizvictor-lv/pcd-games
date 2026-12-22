import { SettingsCard } from '@/components/game/SettingsCard'
import { ChipPicker, Stepper, Toggle } from '@/components/ui'
import { LevelPicker } from '@/games/quiz/LevelPicker'
import { GENERAL_QUESTIONS, GENERAL_THEMES } from '@/games/quiz/data/geralData'
import type { GameSettingsProps } from '@/games/types'
import { aiAvailable } from '@/services/aiService'
import type { QuizConfig } from '@/types'

const MAX_ROUNDS = 30

export function GeralSettings({ config, editable, onChange }: GameSettingsProps<QuizConfig>) {
  const themes = config.themes?.length ? config.themes : GENERAL_THEMES
  // Sem perguntas novas, o limite é o que há pronto nos temas escolhidos
  const ready = GENERAL_QUESTIONS.filter((q) => themes.includes(q.theme)).length
  const max = Math.min(MAX_ROUNDS, ready)

  function toggle(t: string) {
    const next = themes.includes(t) ? themes.filter((x) => x !== t) : [...themes, t]
    if (!next.length) return // pelo menos um tema
    const left = GENERAL_QUESTIONS.filter((q) => next.includes(q.theme)).length
    onChange({ ...config, themes: next, rounds: Math.min(config.rounds, left) })
  }

  return (
    <SettingsCard title="Regras do Quiz Geral">
      <ChipPicker
        label="Temas"
        hint={`${themes.length} de ${GENERAL_THEMES.length}, toque para trocar`}
        options={GENERAL_THEMES}
        selected={themes}
        onToggle={toggle}
        disabled={!editable}
      />
      <Stepper
        label="Perguntas"
        value={Math.min(config.rounds, max)}
        min={3}
        max={max}
        disabled={!editable}
        onChange={(rounds) => onChange({ ...config, rounds })}
      />
      <LevelPicker
        level={config.level ?? 'misto'}
        disabled={!editable}
        impossibleHint="Só para quem ganha de todo mundo no Show do Milhão. 😅"
        onChange={(level) => onChange({ ...config, level })}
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
          label="Perguntas novas a cada partida"
          hint="Além das perguntas do jogo, cria perguntas inéditas."
          checked={config.useAI}
          disabled={!editable}
          onChange={(useAI) => onChange({ ...config, useAI })}
        />
      )}
    </SettingsCard>
  )
}
