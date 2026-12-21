import { SettingsCard } from '@/components/game/SettingsCard'
import { Stepper } from '@/components/ui'
import type { GameSettingsProps } from '@/games/types'
import type { QuemSouConfig } from '@/types'

export function QuemSouSettings({ config, editable, onChange }: GameSettingsProps<QuemSouConfig>) {
  return (
    <SettingsCard
      title="Regras do Quem sou eu?"
      description="A cada rodada uma pessoa adivinha. Todo mundo vê o personagem, menos ela, que faz perguntas de sim ou não até descobrir."
    >
      <Stepper
        label="Rodadas"
        value={config.rounds}
        min={1}
        max={20}
        disabled={!editable}
        onChange={(rounds) => onChange({ ...config, rounds })}
      />
      <Stepper
        label="Tempo por rodada"
        value={config.seconds}
        min={60}
        max={300}
        step={30}
        suffix="s"
        disabled={!editable}
        onChange={(seconds) => onChange({ ...config, seconds })}
      />
    </SettingsCard>
  )
}
