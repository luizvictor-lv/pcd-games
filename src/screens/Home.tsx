import { useState } from 'react'
import { Button, Card, ErrorBanner } from '../components/ui'
import { firebaseConfigured } from '../lib/firebase'
import { DEFAULT_THEMES } from '../data/stopData'
import {
  createRoom,
  defaultQuizConfig,
  defaultStopConfig,
  friendlyError,
  joinRoom,
  lastNickname,
} from '../services/gameService'
import type { GameType, Session } from '../types'

export function Home({ onEnter }: { onEnter: (s: Session) => void }) {
  const [nickname, setNickname] = useState(lastNickname())
  const [code, setCode] = useState('')
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [busy, setBusy] = useState<GameType | 'join' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function create(type: GameType) {
    setError(null)
    setBusy(type)
    try {
      const config = type === 'quiz' ? defaultQuizConfig() : defaultStopConfig(DEFAULT_THEMES)
      onEnter(await createRoom(type, config, nickname))
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  async function join() {
    setError(null)
    setBusy('join')
    try {
      onEnter(await joinRoom(code, nickname))
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="safe-top safe-bottom mx-auto flex min-h-full w-full max-w-md flex-col gap-5 px-4">
      <header className="pt-6 text-center">
        <h1 className="bg-gradient-to-r from-brand to-brand-2 bg-clip-text text-5xl font-black tracking-tight text-transparent">
          Rodada
        </h1>
        <p className="mt-1 text-muted">Quiz bíblico e Stop com a galera, em tempo real</p>
      </header>

      {!firebaseConfigured && (
        <ErrorBanner message="Firebase não configurado. Preencha o arquivo .env e gere o app de novo." />
      )}

      <Card>
        <label htmlFor="nick" className="mb-2 block text-sm font-bold text-muted">
          Seu apelido
        </label>
        <input
          id="nick"
          value={nickname}
          maxLength={20}
          autoComplete="nickname"
          onChange={(e) => setNickname(e.target.value)}
          placeholder="Ex.: Luiz"
          className="w-full rounded-2xl border border-line bg-ink px-4 py-3 text-lg font-bold outline-none focus:border-brand"
        />
      </Card>

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-panel p-1">
        {(['create', 'join'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-xl py-2.5 font-extrabold transition ${mode === m ? 'bg-panel-2 text-white' : 'text-muted'}`}
          >
            {m === 'create' ? 'Criar sala' : 'Entrar com código'}
          </button>
        ))}
      </div>

      {mode === 'create' ? (
        <div className="flex flex-col gap-3">
          <GameCard
            emoji="📖"
            title="Quiz Bíblico"
            text="Perguntas de múltipla escolha. Quem acerta mais rápido ganha mais pontos."
            loading={busy === 'quiz'}
            disabled={!!busy || !nickname.trim()}
            onClick={() => create('quiz')}
          />
          <GameCard
            emoji="✋"
            title="Stop (Adedonha)"
            text="Sorteia a letra, todo mundo escreve e a turma vota nas respostas."
            loading={busy === 'stop'}
            disabled={!!busy || !nickname.trim()}
            onClick={() => create('stop')}
          />
        </div>
      ) : (
        <Card className="flex flex-col gap-3">
          <label htmlFor="code" className="text-sm font-bold text-muted">
            Código da sala
          </label>
          <input
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
            placeholder="ABCDE"
            inputMode="text"
            autoCapitalize="characters"
            autoCorrect="off"
            className="w-full rounded-2xl border border-line bg-ink px-4 py-3 text-center text-3xl font-black tracking-[0.4em] outline-none focus:border-brand"
          />
          <Button onClick={join} loading={busy === 'join'} disabled={!!busy || code.length !== 5 || !nickname.trim()}>
            Entrar
          </Button>
        </Card>
      )}

      <ErrorBanner message={error} onClose={() => setError(null)} />
    </div>
  )
}

function GameCard(props: {
  emoji: string
  title: string
  text: string
  loading: boolean
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={props.onClick}
      disabled={props.disabled}
      className="flex items-center gap-4 rounded-3xl border border-line bg-panel p-4 text-left transition active:scale-[.98] disabled:opacity-50"
    >
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-panel-2 text-3xl">{props.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-black">{props.title}</span>
        <span className="block text-sm text-muted">{props.text}</span>
      </span>
      <span className="text-2xl text-muted">{props.loading ? '…' : '›'}</span>
    </button>
  )
}
