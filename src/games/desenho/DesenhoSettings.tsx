import { SettingsCard } from '@/components/game/SettingsCard'
import { ChipPicker, Stepper } from '@/components/ui'
import { DRAW_THEMES } from '@/games/desenho/data'
import type { GameSettingsProps } from '@/games/types'
import type { DesenhoConfig } from '@/types'

const MODES: { id: DesenhoConfig['mode']; label: string }[] = [
  { id: 'ambos', label: 'Os dois' },
  { id: 'desenho', label: '✏️ Desenho' },
  { id: 'mimica', label: '🎭 Mímica' },
]

export function DesenhoSettings({ config, editable, onChange }: GameSettingsProps<DesenhoConfig>) {
  function toggle(t: string) {
    const themes = config.themes.includes(t) ? config.themes.filter((x) => x !== t) : [...config.themes, t]
    if (themes.length) onChange({ ...config, themes })
  }

  return (
    <SettingsCard
      title="Regras do Desenho e Mímica"
      description="Na sua vez, escolha uma palavra e desenhe ou faça mímica. No desenho, a turma digita os palpites. Na mímica, fala em voz alta."
    >
      <div>
        <p className="mb-2 font-semibold">Como jogar</p>
        <div className="grid grid-cols-3 gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              disabled={!editable}
              onClick={() => onChange({ ...config, mode: m.id })}
              aria-pressed={config.mode === m.id}
              className={`chip !rounded-lg !px-1 py-2 text-center text-sm ${config.mode === m.id ? 'bg-ink text-paper' : 'bg-paper text-soft'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        {config.mode !== 'desenho' && (
          <p className="mt-1.5 text-sm text-soft">A mímica é para quem está no mesmo lugar. À distância, escolha só Desenho.</p>
        )}
      </div>
      <Stepper label="Rodadas" value={config.rounds} min={2} max={30} disabled={!editable} onChange={(rounds) => onChange({ ...config, rounds })} />
      <Stepper
        label="Tempo por vez"
        value={config.seconds}
        min={40}
        max={180}
        step={20}
        suffix="s"
        disabled={!editable}
        onChange={(seconds) => onChange({ ...config, seconds })}
      />
      <ChipPicker label="Temas" options={DRAW_THEMES} selected={config.themes} onToggle={toggle} disabled={!editable} />
    </SettingsCard>
  )
}
