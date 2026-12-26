import { AddThemeField } from '@/components/game/AddThemeField'
import { SettingsCard } from '@/components/game/SettingsCard'
import { ChipPicker, Stepper } from '@/components/ui'
import { ALL_THEMES } from '@/games/stop/data'
import type { GameSettingsProps } from '@/games/types'
import type { TeclaConfig } from '@/types'

const THEMES = ALL_THEMES.filter((t) => t !== 'Minha sogra é…')

export function TeclaSettings({ config, editable, onChange }: GameSettingsProps<TeclaConfig>) {
  const options = [...new Set([...THEMES, ...config.themes])]

  function toggle(t: string) {
    const has = config.themes.includes(t)
    if (has && config.themes.length <= 1) return
    onChange({ ...config, themes: has ? config.themes.filter((x) => x !== t) : [...config.themes, t] })
  }
  return (
    <SettingsCard
      title="Regras do Stop Relâmpago"
      description="Cada rodada tem um tema. Na sua vez, toque numa letra livre e depois fale ou digite uma palavra do tema com ela. Cada letra só pode ser usada uma vez. Se o tempo acabar, você sai da rodada. Quem ficar por último ganha +200; cada palavra aceita vale +10."
    >
      <Stepper
        label="Rodadas (temas)"
        value={config.rounds}
        min={1}
        max={15}
        disabled={!editable}
        onChange={(rounds) => onChange({ ...config, rounds })}
      />
      <Stepper
        label="Tempo de cada vez"
        value={config.seconds}
        min={5}
        max={30}
        step={1}
        suffix="s"
        disabled={!editable}
        onChange={(seconds) => onChange({ ...config, seconds })}
      />
      <div>
        <ChipPicker
          label="Temas sorteados"
          hint={config.themes.length > config.rounds ? `saem ${config.rounds} dos ${config.themes.length} marcados` : undefined}
          options={options}
          selected={config.themes}
          onToggle={toggle}
          disabled={!editable}
        />
        {editable && (
          <AddThemeField
            options={options}
            selected={config.themes}
            onAdd={(t) => onChange({ ...config, themes: [...config.themes, t] })}
          />
        )}
      </div>
    </SettingsCard>
  )
}
