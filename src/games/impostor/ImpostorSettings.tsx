import { SettingsCard } from '@/components/game/SettingsCard'
import { ChipPicker, Stepper } from '@/components/ui'
import { IMPOSTOR_WORDS } from '@/games/impostor/data'
import type { GameSettingsProps } from '@/games/types'
import type { ImpostorConfig } from '@/types'

export function ImpostorSettings({ config, editable, onChange }: GameSettingsProps<ImpostorConfig>) {
  function toggle(c: string) {
    const has = config.categories.includes(c)
    if (has && config.categories.length <= 1) return
    onChange({ ...config, categories: has ? config.categories.filter((x) => x !== c) : [...config.categories, c] })
  }
  return (
    <SettingsCard
      title="Regras do Impostor"
      description="Todo mundo recebe a mesma palavra, menos o impostor. Cada um dá uma dica e depois a turma vota em quem acha que é o impostor."
    >
      <Stepper
        label="Rodadas"
        value={config.rounds}
        min={1}
        max={15}
        disabled={!editable}
        onChange={(rounds) => onChange({ ...config, rounds })}
      />
      <Stepper
        label="Tempo para a dica"
        value={config.clueSeconds}
        min={20}
        max={180}
        step={10}
        suffix="s"
        disabled={!editable}
        onChange={(clueSeconds) => onChange({ ...config, clueSeconds })}
      />
      <Stepper
        label="Tempo de votação"
        value={config.voteSeconds}
        min={20}
        max={180}
        step={10}
        suffix="s"
        disabled={!editable}
        onChange={(voteSeconds) => onChange({ ...config, voteSeconds })}
      />
      <ChipPicker label="Temas das palavras" options={Object.keys(IMPOSTOR_WORDS)} selected={config.categories} onToggle={toggle} disabled={!editable} />
    </SettingsCard>
  )
}
