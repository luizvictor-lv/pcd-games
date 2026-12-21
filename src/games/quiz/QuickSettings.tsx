import { SettingsCard } from '@/components/game/SettingsCard'
import { Stepper, Toggle } from '@/components/ui'
import { VERSES } from '@/games/quiz/data/versiculoData'
import type { GameSettingsProps } from '@/games/types'
import { aiAvailable } from '@/services/aiService'
import type { QuizConfig } from '@/types'

type Props = GameSettingsProps<QuizConfig>

function RoundsAndTime({ config, editable, onChange, label, max }: Props & { label: string; max: number }) {
  return (
    <>
      <Stepper
        label={label}
        value={Math.min(config.rounds, max)}
        min={3}
        max={max}
        disabled={!editable}
        onChange={(rounds) => onChange({ ...config, rounds })}
      />
      <Stepper
        label="Tempo para responder"
        value={config.seconds}
        min={5}
        max={40}
        step={5}
        suffix="s"
        disabled={!editable}
        onChange={(seconds) => onChange({ ...config, seconds })}
      />
    </>
  )
}

export function VerdadeSettings(props: Props) {
  const { config, editable, onChange } = props
  return (
    <SettingsCard title="Regras">
      <RoundsAndTime {...props} label="Frases" max={30} />
      {aiAvailable && (
        <Toggle
          label="Frases novas a cada partida"
          hint="Além das frases do jogo, cria frases inéditas."
          checked={config.useAI}
          disabled={!editable}
          onChange={(useAI) => onChange({ ...config, useAI })}
        />
      )}
    </SettingsCard>
  )
}

export function VersiculoSettings(props: Props) {
  return (
    <SettingsCard title="Regras">
      <RoundsAndTime {...props} label="Versículos" max={Math.min(30, VERSES.length)} />
    </SettingsCard>
  )
}
