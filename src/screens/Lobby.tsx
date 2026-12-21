import { useEffect, useState } from 'react'
import { Button, Card, ErrorBanner, Stepper, Toggle } from '../components/ui'
import { ALL_THEMES } from '../data/stopData'
import { QUIZ_QUESTIONS } from '../data/quizQuestions'
import { aiAvailable } from '../services/aiService'
import { friendlyError, inviteLink, prefetchQuiz, startGame, updateConfig } from '../services/gameService'
import type { ImpostorConfig, QuemSouConfig, TeclaConfig, QuizConfig, QuizLevel, Room, StopConfig } from '../types'
import { isQuizLike } from '../types'
import { GAME_TITLES } from '../data/gameTitles'
import { NightBoard } from '../components/NightBoard'
import { IMPOSTOR_WORDS } from '../data/partyData'
import { VERSES } from '../data/versiculoData'

const LEVELS: { id: QuizLevel; label: string; on: string }[] = [
  { id: 'facil', label: 'Fácil', on: 'bg-mint' },
  { id: 'medio', label: 'Médio', on: 'bg-sky' },
  { id: 'dificil', label: 'Difícil', on: 'bg-sun' },
  { id: 'impossivel', label: 'Impossível 💀', on: 'bg-coral text-paper' },
  { id: 'misto', label: 'Misturado (todos os níveis)', on: 'bg-ink text-paper' },
]
import type { RoomState } from '../hooks/useRoomState'

export function Lobby({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)

  // Anfitrião: já vai gerando as perguntas da partida enquanto a galera entra (espera um pouco a configuração assentar)
  const cfgKey = JSON.stringify(room.config)
  useEffect(() => {
    if (!state.isHost) return
    const id = setTimeout(() => prefetchQuiz(room), 2500)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isHost, room.code, room.game, room.gameType, cfgKey])

  async function save(config: Room['config']) {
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
      setCopied('code')
      setTimeout(() => setCopied(null), 1500)
    } catch {
      /* sem área de transferência */
    }
  }

  const link = inviteLink(room.code)
  const gameName = GAME_TITLES[room.gameType]
  const inviteText = `Bora jogar ${gameName} no PCD Games! Entra na minha sala: ${link}`

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'PCD Games', text: inviteText })
        return
      }
    } catch {
      return // cancelou o compartilhamento
    }
    try {
      await navigator.clipboard.writeText(link)
      setCopied('link')
      setTimeout(() => setCopied(null), 1800)
    } catch {
      /* sem área de transferência */
    }
  }

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="flex flex-col gap-5">
      <section className="flex flex-col items-center gap-3 pt-2 text-center">
        <p className="font-semibold text-paper/85">Mande o link ou o código para a galera entrar</p>
        <button onClick={copy} className="flex gap-1.5 active:scale-95" aria-label={`Copiar código ${room.code}`}>
          {room.code.split('').map((ch, i) => (
            <span key={i} className={`tile h-14 w-12 text-3xl ${i % 2 ? 'rotate-2' : '-rotate-2'}`}>
              {ch}
            </span>
          ))}
        </button>
        <p className="text-sm font-semibold text-paper/75">
          {copied === 'code' ? 'Código copiado ✓' : copied === 'link' ? 'Link copiado ✓' : 'Toque no código para copiar'}
        </p>
        <div className="grid w-full max-w-md grid-cols-2 gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`}
            target="_blank"
            rel="noreferrer"
            className="btn !min-h-12 bg-mint text-base"
          >
            Chamar no WhatsApp
          </a>
          <button onClick={share} className="btn btn-paper !min-h-12 text-base">
            Compartilhar link
          </button>
        </div>
      </section>

      <Card>
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="text-lg font-extrabold">Na sala</h3>
          <span className="text-sm font-semibold text-soft">{state.players.length} de 20</span>
        </div>
        <ul className="flex flex-wrap gap-2">
          {state.players.map((p) => (
            <li key={p.id} className={`chip animate-pop ${p.id === uid ? 'bg-sun' : 'bg-paper-2'}`}>
              {p.avatar ?? '🙂'} {p.nickname}
              {p.id === room.hostUid && ' 👑'}
            </li>
          ))}
        </ul>
      </Card>

      {/* Entre partidas: soma de tudo o que já foi jogado nesta sala */}
      {room.game > 0 && <NightBoard players={state.players} meId={uid} games={room.game} includeCurrent={false} />}
      </div>

      <div className="flex flex-col gap-5 lg:sticky lg:top-4">
      {room.gameType === 'quiz' ? (
        <QuizSettings config={room.config as QuizConfig} editable={state.isHost} onChange={save} />
      ) : room.gameType === 'verdade' || room.gameType === 'versiculo' ? (
        <QuickSettings type={room.gameType} config={room.config as QuizConfig} editable={state.isHost} onChange={save} />
      ) : room.gameType === 'impostor' ? (
        <ImpostorSettings config={room.config as ImpostorConfig} editable={state.isHost} onChange={save} />
      ) : room.gameType === 'tecla' ? (
        <TeclaSettings config={room.config as TeclaConfig} editable={state.isHost} onChange={save} />
      ) : room.gameType === 'quemsou' ? (
        <QuemSouSettings config={room.config as QuemSouConfig} editable={state.isHost} onChange={save} />
      ) : (
        <StopSettings config={room.config as StopConfig} editable={state.isHost} onChange={save} />
      )}

      <ErrorBanner message={error} onClose={() => setError(null)} />

      {state.isHost ? (
        <div className="flex flex-col gap-2">
          <Button onClick={start} loading={busy} disabled={room.gameType === 'impostor' && state.players.length < 3} className="text-lg">
            {busy && isQuizLike(room.gameType) ? 'Preparando as perguntas…' : 'Começar partida'}
          </Button>
          {room.gameType === 'impostor' && state.players.length < 3 ? (
            <p className="text-center text-sm font-medium text-paper/80">O Impostor precisa de pelo menos 3 pessoas (melhor com 4 ou mais).</p>
          ) : (room.gameType === 'quemsou' || room.gameType === 'tecla') && state.players.length < 2 ? (
            <p className="text-center text-sm font-medium text-paper/80">Esse jogo precisa de pelo menos 2 pessoas (dá para testar sozinho).</p>
          ) : state.players.length < 2 && (
            <p className="text-center text-sm font-medium text-paper/80">Dá para começar sozinho e testar, mas a graça é com 2 ou mais.</p>
          )}
        </div>
      ) : (
        <p className="py-3 text-center font-semibold text-paper/85">Esperando o anfitrião começar…</p>
      )}
      </div>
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
      <h3 className="text-lg font-extrabold">Regras do quiz</h3>
      <Stepper label="Perguntas" value={config.rounds} min={3} max={Math.min(30, QUIZ_QUESTIONS.filter((q) => (config.level ?? 'misto') === 'misto' || q.level === config.level).length)} disabled={!editable} onChange={(rounds) => onChange({ ...config, rounds })} />
      <div>
        <p className="mb-2 font-semibold">Nível</p>
        <div className="grid grid-cols-2 gap-1.5">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              disabled={!editable}
              onClick={() => onChange({ ...config, level: l.id })}
              className={`chip !rounded-lg !px-2 py-2 text-center text-sm transition ${(config.level ?? 'misto') === l.id ? l.on : 'bg-paper text-soft'} ${l.id === 'misto' ? 'col-span-2' : ''}`}
            >
              {l.label}
            </button>
          ))}
        </div>
        {(config.level ?? 'misto') === 'impossivel' && <p className="mt-1.5 text-sm text-soft">Só para quem lê a Bíblia de capa a capa. 😅</p>}
      </div>
      <Stepper label="Tempo por pergunta" value={config.seconds} min={10} max={60} step={5} suffix="s" disabled={!editable} onChange={(seconds) => onChange({ ...config, seconds })} />
      {aiAvailable && (
        <Toggle
          label="Variar o texto das perguntas"
          hint="Cada pergunta aparece escrita de um jeito diferente."
          checked={config.useAI}
          disabled={!editable}
          onChange={(useAI) => onChange({ ...config, useAI })}
        />
      )}
    </Card>
  )
}

function QuickSettings({
  type,
  config,
  editable,
  onChange,
}: {
  type: 'verdade' | 'versiculo'
  config: QuizConfig
  editable: boolean
  onChange: (c: QuizConfig) => void
}) {
  const max = type === 'verdade' ? 30 : Math.min(30, VERSES.length)
  return (
    <Card className="flex flex-col gap-4">
      <h3 className="text-lg font-extrabold">Regras</h3>
      <Stepper label={type === 'verdade' ? 'Frases' : 'Versículos'} value={Math.min(config.rounds, max)} min={3} max={max} disabled={!editable} onChange={(rounds) => onChange({ ...config, rounds })} />
      <Stepper label="Tempo para responder" value={config.seconds} min={5} max={40} step={5} suffix="s" disabled={!editable} onChange={(seconds) => onChange({ ...config, seconds })} />
      {type === 'verdade' && aiAvailable && (
        <Toggle
          label="Frases novas a cada partida"
          hint="Além das frases do jogo, cria frases inéditas."
          checked={config.useAI}
          disabled={!editable}
          onChange={(useAI) => onChange({ ...config, useAI })}
        />
      )}
    </Card>
  )
}

function ImpostorSettings({
  config,
  editable,
  onChange,
}: {
  config: ImpostorConfig
  editable: boolean
  onChange: (c: ImpostorConfig) => void
}) {
  const all = Object.keys(IMPOSTOR_WORDS)
  function toggle(c: string) {
    if (!editable) return
    const has = config.categories.includes(c)
    if (has && config.categories.length <= 1) return
    onChange({ ...config, categories: has ? config.categories.filter((x) => x !== c) : [...config.categories, c] })
  }
  return (
    <Card className="flex flex-col gap-4">
      <h3 className="text-lg font-extrabold">Regras do Impostor</h3>
      <p className="text-sm text-soft">Todo mundo recebe a mesma palavra, menos o impostor. Cada um dá uma dica e depois a turma vota em quem acha que é o impostor.</p>
      <Stepper label="Rodadas" value={config.rounds} min={1} max={15} disabled={!editable} onChange={(rounds) => onChange({ ...config, rounds })} />
      <Stepper label="Tempo para a dica" value={config.clueSeconds} min={20} max={180} step={10} suffix="s" disabled={!editable} onChange={(clueSeconds) => onChange({ ...config, clueSeconds })} />
      <Stepper label="Tempo de votação" value={config.voteSeconds} min={20} max={180} step={10} suffix="s" disabled={!editable} onChange={(voteSeconds) => onChange({ ...config, voteSeconds })} />
      <div>
        <p className="mb-2 font-semibold">Temas das palavras</p>
        <div className="flex flex-wrap gap-2">
          {all.map((c) => (
            <button key={c} onClick={() => toggle(c)} disabled={!editable} className={`chip transition ${config.categories.includes(c) ? 'bg-ink text-paper' : 'border-dashed bg-paper text-soft'}`}>
              {c}
            </button>
          ))}
        </div>
      </div>
    </Card>
  )
}

function TeclaSettings({
  config,
  editable,
  onChange,
}: {
  config: TeclaConfig
  editable: boolean
  onChange: (c: TeclaConfig) => void
}) {
  function toggle(t: string) {
    if (!editable) return
    const has = config.themes.includes(t)
    if (has && config.themes.length <= 1) return
    onChange({ ...config, themes: has ? config.themes.filter((x) => x !== t) : [...config.themes, t] })
  }
  return (
    <Card className="flex flex-col gap-4">
      <h3 className="text-lg font-extrabold">Regras do Stop Relâmpago</h3>
      <p className="text-sm text-soft">
        Cada rodada tem um tema. Na sua vez, toque numa letra livre e depois fale ou digite uma palavra do tema com ela. Cada letra só pode ser usada uma vez. Se o tempo acabar, você sai da rodada. Quem ficar por último ganha +200; cada palavra aceita vale +10.
      </p>
      <Stepper label="Rodadas (temas)" value={config.rounds} min={1} max={15} disabled={!editable} onChange={(rounds) => onChange({ ...config, rounds })} />
      <Stepper label="Tempo de cada vez" value={config.seconds} min={5} max={30} step={1} suffix="s" disabled={!editable} onChange={(seconds) => onChange({ ...config, seconds })} />
      <div>
        <p className="mb-2 font-semibold">Temas sorteados</p>
        <div className="flex flex-wrap gap-2">
          {ALL_THEMES.filter((t) => t !== 'Minha sogra é…').map((t) => (
            <button key={t} onClick={() => toggle(t)} disabled={!editable} className={`chip transition ${config.themes.includes(t) ? 'bg-ink text-paper' : 'border-dashed bg-paper text-soft'}`}>
              {t}
            </button>
          ))}
        </div>
      </div>
    </Card>
  )
}

function QuemSouSettings({
  config,
  editable,
  onChange,
}: {
  config: QuemSouConfig
  editable: boolean
  onChange: (c: QuemSouConfig) => void
}) {
  return (
    <Card className="flex flex-col gap-4">
      <h3 className="text-lg font-extrabold">Regras do Quem sou eu?</h3>
      <p className="text-sm text-soft">A cada rodada uma pessoa adivinha. Todo mundo vê o personagem, menos ela, que faz perguntas de sim ou não até descobrir.</p>
      <Stepper label="Rodadas" value={config.rounds} min={1} max={20} disabled={!editable} onChange={(rounds) => onChange({ ...config, rounds })} />
      <Stepper label="Tempo por rodada" value={config.seconds} min={60} max={300} step={30} suffix="s" disabled={!editable} onChange={(seconds) => onChange({ ...config, seconds })} />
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
      <h3 className="text-lg font-extrabold">Regras do Stop</h3>
      <Stepper label="Rodadas" value={config.rounds} min={1} max={15} disabled={!editable} onChange={(rounds) => onChange({ ...config, rounds })} />
      <Stepper label="Tempo para escrever" value={config.seconds} min={30} max={180} step={15} suffix="s" disabled={!editable} onChange={(seconds) => onChange({ ...config, seconds })} />
      <Stepper label="Votação por tema" value={config.votingSeconds} min={10} max={60} step={5} suffix="s" disabled={!editable} onChange={(votingSeconds) => onChange({ ...config, votingSeconds })} />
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
        <p className="mb-2 font-semibold">Temas <span className="text-sm font-medium text-soft">({themes.length} de 10, toque para trocar)</span></p>
        <div className="flex flex-wrap gap-2">
          {options.map((t) => (
            <button
              key={t}
              onClick={() => toggle(t)}
              disabled={!editable}
              className={`chip transition ${themes.includes(t) ? 'bg-ink text-paper' : 'border-dashed bg-paper text-soft'} ${editable ? '' : 'cursor-default'}`}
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
              className="field min-w-0 flex-1 !py-2 !text-base"
            />
            <button onClick={addCustom} className="btn btn-sun !w-auto !min-h-0 px-4 !py-2" aria-label="Adicionar tema">
              +
            </button>
          </div>
        )}
      </div>
    </Card>
  )
}
