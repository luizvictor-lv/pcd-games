import { useState } from 'react'
import { Button, Card, ErrorBanner, Stepper, Toggle } from '../components/ui'
import { ALL_THEMES } from '../data/stopData'
import { QUIZ_QUESTIONS } from '../data/quizQuestions'
import { aiAvailable } from '../services/aiService'
import { friendlyError, startGame, updateConfig } from '../services/gameService'
import type { QuizConfig, StopConfig } from '../types'
import type { RoomState } from '../hooks/useRoomState'

export function Lobby({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  async function save(config: QuizConfig | StopConfig) {
    try {
      await updateConfig(room.code, config)
    } catch (e) {
      setError(friendlyError(e))
    }
  }

  async function start() {
    setBusy(true)
    setError(null)
    try {
      await startGame(room)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(room.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* sem área de transferência */
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="text-center">
        <p className="text-sm font-bold text-muted">Código da sala</p>
        <button onClick={copy} className="mt-1 text-5xl font-black tracking-[0.25em] active:scale-95" aria-label="Copiar código">
          {room.code}
        </button>
        <p className="mt-1 text-xs text-muted">{copied ? 'Copiado! ✓' : 'Toque para copiar e mande pra galera'}</p>
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-black">Jogadores</h3>
          <span className="text-sm font-bold text-muted">{state.players.length}/20</span>
        </div>
        <ul className="flex flex-wrap gap-2">
          {state.players.map((p) => (
            <li
              key={p.id}
              className={`animate-pop rounded-full px-3 py-1.5 text-sm font-bold ${p.id === uid ? 'bg-brand/30 ring-1 ring-brand' : 'bg-panel-2'}`}
            >
              {p.id === room.hostUid && '👑 '}
              {p.nickname}
            </li>
          ))}
        </ul>
      </Card>

      {room.gameType === 'quiz' ? (
        <QuizSettings config={room.config as QuizConfig} editable={state.isHost} onChange={save} />
      ) : (
        <StopSettings config={room.config as StopConfig} editable={state.isHost} onChange={save} />
      )}

      <ErrorBanner message={error} onClose={() => setError(null)} />

      {state.isHost ? (
        <div className="flex flex-col gap-2">
          <Button onClick={start} loading={busy}>
            Começar partida
          </Button>
          {state.players.length < 2 && (
            <p className="text-center text-xs text-muted">Dá pra começar sozinho para testar, mas é melhor com 2 ou mais.</p>
          )}
        </div>
      ) : (
        <p className="py-3 text-center font-bold text-muted">Esperando o anfitrião começar…</p>
      )}
    </div>
  )
}

function QuizSettings({
  config,
  editable,
  onChange,
}: {
  config: QuizConfig
  editable: boolean
  onChange: (c: QuizConfig) => void
}) {
  return (
    <Card className="flex flex-col gap-4">
      <h3 className="font-black">📖 Quiz Bíblico</h3>
      <Stepper label="Perguntas" value={config.rounds} min={3} max={Math.min(30, QUIZ_QUESTIONS.length)} disabled={!editable} onChange={(rounds) => onChange({ ...config, rounds })} />
      <Stepper label="Tempo por pergunta" value={config.seconds} min={10} max={60} step={5} suffix="s" disabled={!editable} onChange={(seconds) => onChange({ ...config, seconds })} />
      <Toggle
        label="Reformular perguntas com IA"
        hint={aiAvailable ? 'Se a IA falhar, usa a pergunta original.' : 'IA não configurada neste app.'}
        checked={config.useAI && aiAvailable}
        disabled={!editable || !aiAvailable}
        onChange={(useAI) => onChange({ ...config, useAI })}
      />
    </Card>
  )
}

function StopSettings({
  config,
  editable,
  onChange,
}: {
  config: StopConfig
  editable: boolean
  onChange: (c: StopConfig) => void
}) {
  const [custom, setCustom] = useState('')
  const themes = config.themes
  const options = [...new Set([...ALL_THEMES, ...themes])]

  function toggle(t: string) {
    if (!editable) return
    if (themes.includes(t)) {
      if (themes.length <= 3) return
      onChange({ ...config, themes: themes.filter((x) => x !== t) })
    } else if (themes.length < 10) {
      onChange({ ...config, themes: [...themes, t] })
    }
  }

  function addCustom() {
    const t = custom.trim().slice(0, 24)
    if (!t || themes.includes(t) || themes.length >= 10) return
    onChange({ ...config, themes: [...themes, t] })
    setCustom('')
  }

  return (
    <Card className="flex flex-col gap-4">
      <h3 className="font-black">✋ Stop</h3>
      <Stepper label="Rodadas" value={config.rounds} min={1} max={15} disabled={!editable} onChange={(rounds) => onChange({ ...config, rounds })} />
      <Stepper label="Tempo para escrever" value={config.seconds} min={30} max={180} step={15} suffix="s" disabled={!editable} onChange={(seconds) => onChange({ ...config, seconds })} />
      <Stepper label="Tempo de votação" value={config.votingSeconds} min={20} max={120} step={10} suffix="s" disabled={!editable} onChange={(votingSeconds) => onChange({ ...config, votingSeconds })} />
      <Toggle
        label="Validar palavras com IA"
        hint={aiAvailable ? 'A IA dá um palpite; a turma decide no voto.' : 'IA não configurada neste app.'}
        checked={config.useAI && aiAvailable}
        disabled={!editable || !aiAvailable}
        onChange={(useAI) => onChange({ ...config, useAI })}
      />
      <div>
        <p className="mb-2 text-sm font-bold text-muted">Temas ({themes.length}/10)</p>
        <div className="flex flex-wrap gap-2">
          {options.map((t) => (
            <button
              key={t}
              onClick={() => toggle(t)}
              disabled={!editable}
              className={`rounded-full px-3 py-1.5 text-sm font-bold transition ${themes.includes(t) ? 'bg-brand text-white' : 'bg-panel-2 text-muted'} ${editable ? '' : 'cursor-default'}`}
            >
              {t}
            </button>
          ))}
        </div>
        {editable && (
          <div className="mt-3 flex gap-2">
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCustom()}
              placeholder="Outro tema…"
              maxLength={24}
              className="min-w-0 flex-1 rounded-xl border border-line bg-ink px-3 py-2 outline-none focus:border-brand"
            />
            <button onClick={addCustom} className="rounded-xl bg-panel-2 px-4 font-black">
              +
            </button>
          </div>
        )}
      </div>
    </Card>
  )
}
