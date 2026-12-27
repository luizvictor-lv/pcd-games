import { SettingsCard } from '@/components/game/SettingsCard'
import { ChipPicker, Stepper } from '@/components/ui'
import { BIBLE_CATEGORIES, EXTRA_CATEGORIES } from '@/games/impostor/data'
import type { GameSettingsProps } from '@/games/types'
import type { ImpostorConfig } from '@/types'

const MODES = [
  { live: false, label: '📱 À distância' },
  { live: true, label: '👥 Presencial' },
]

export function ImpostorSettings({ config, editable, onChange }: GameSettingsProps<ImpostorConfig>) {
  function toggle(c: string) {
    const has = config.categories.includes(c)
    if (has && config.categories.length <= 1) return
    onChange({ ...config, categories: has ? config.categories.filter((x) => x !== c) : [...config.categories, c] })
  }
  return (
    <SettingsCard
      title="Regras do Impostor"
      description={
        config.live
          ? 'Todo mundo recebe a mesma palavra no celular, menos o impostor. As dicas e a votação são na conversa, sem tempo e sem pontos.'
          : 'Todo mundo recebe a mesma palavra, menos o impostor. Cada um dá uma dica e depois a turma vota em quem acha que é o impostor.'
      }
    >
      <div>
        <p className="mb-2 font-semibold">Como jogar</p>
        <div className="grid grid-cols-2 gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.label}
              disabled={!editable}
              onClick={() => onChange({ ...config, live: m.live })}
              aria-pressed={!!config.live === m.live}
              className={`chip !rounded-lg !px-1 py-2 text-center text-sm ${!!config.live === m.live ? 'bg-ink text-paper' : 'bg-paper text-soft'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {!config.live && (
        <>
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
        </>
      )}
      <ChipPicker label="Temas da Bíblia" options={BIBLE_CATEGORIES} selected={config.categories} onToggle={toggle} disabled={!editable} />
      <ChipPicker label="Outros temas" options={EXTRA_CATEGORIES} selected={config.categories} onToggle={toggle} disabled={!editable} />
    </SettingsCard>
  )
}
