import { useState } from 'react'
import { SettingsCard } from '@/components/game/SettingsCard'
import { ChipPicker, Stepper, Toggle } from '@/components/ui'
import { ALL_THEMES } from '@/games/stop/data'
import type { GameSettingsProps } from '@/games/types'
import { aiAvailable } from '@/services/aiService'
import type { StopConfig } from '@/types'

const MIN_THEMES = 3
const MAX_THEMES = 10

export function StopSettings({ config, editable, onChange }: GameSettingsProps<StopConfig>) {
  const [custom, setCustom] = useState('')
  const themes = config.themes
  const options = [...new Set([...ALL_THEMES, ...themes])]

  function toggle(t: string) {
    if (themes.includes(t)) {
      if (themes.length <= MIN_THEMES) return
      onChange({ ...config, themes: themes.filter((x) => x !== t) })
    } else if (themes.length < MAX_THEMES) {
      onChange({ ...config, themes: [...themes, t] })
    }
  }

  function addCustom() {
    const t = custom.trim().slice(0, 24)
    if (!t || themes.includes(t) || themes.length > MAX_THEMES - 1) return
    onChange({ ...config, themes: [...themes, t] })
    setCustom('')
  }

  return (
    <SettingsCard title="Regras do Stop">
      <Stepper
        label="Rodadas"
        value={config.rounds}
        min={1}
        max={15}
        disabled={!editable}
        onChange={(rounds) => onChange({ ...config, rounds })}
      />
      <Stepper
        label="Tempo para escrever"
        value={config.seconds}
        min={30}
        max={180}
        step={15}
        suffix="s"
        disabled={!editable}
        onChange={(seconds) => onChange({ ...config, seconds })}
      />
      <Stepper
        label="Votação por tema"
        value={config.votingSeconds}
        min={10}
        max={60}
        step={5}
        suffix="s"
        disabled={!editable}
        onChange={(votingSeconds) => onChange({ ...config, votingSeconds })}
      />
      {aiAvailable && (
        <Toggle
          label="Dica na votação"
          hint="Mostra se cada palavra parece valer. Quem decide é a turma."
          checked={config.useAI}
          disabled={!editable}
          onChange={(useAI) => onChange({ ...config, useAI })}
        />
      )}
      <div>
        <ChipPicker
          label="Temas"
          hint={`${themes.length} de ${MAX_THEMES}, toque para trocar`}
          options={options}
          selected={themes}
          onToggle={toggle}
          disabled={!editable}
        />
        {editable && (
          <div className="mt-3 flex gap-2">
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCustom()}
              placeholder="Outro tema…"
              maxLength={24}
              className="field min-w-0 flex-1 !py-2 !text-base"
            />
            <button onClick={addCustom} className="btn btn-sun !w-auto !min-h-0 px-4 !py-2" aria-label="Adicionar tema">
              +
            </button>
          </div>
        )}
      </div>
    </SettingsCard>
  )
}
