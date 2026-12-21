import { useState } from 'react'
import { Button, ErrorBanner, Logo, Spinner } from '../components/ui'
import { firebaseConfigured } from '../lib/firebase'
import { DEFAULT_THEMES } from '../data/stopData'
import {
  createRoom,
  defaultConfigFor,
  friendlyError,
  clearCodeFromUrl,
  joinRoom,
  lastNickname,
  myAvatar,
  saveAvatar,
  AVATARS,
} from '../services/gameService'
import type { GameType, Session } from '../types'

const GAMES: { type: GameType; emoji: string; color: string; title: string; text: string }[] = [
  { type: 'quiz', emoji: '📖', color: 'bg-sky', title: 'Quiz Bíblico', text: 'Múltipla escolha. Quem acerta mais rápido leva mais pontos.' },
  { type: 'stop', emoji: '✋', color: 'bg-coral', title: 'Stop', text: 'Sorteia a letra, todo mundo escreve e a turma vota.' },
  { type: 'tecla', emoji: '⚡', color: 'bg-coral', title: 'Stop Relâmpago', text: 'Um tema por rodada. Na sua vez, escolha uma letra livre e diga uma palavra em 10s. Quem travar sai.' },
  { type: 'impostor', emoji: '🤫', color: 'bg-ink', title: 'Impostor', text: 'Todos sabem a palavra, menos um. Dê dicas e descubra quem é.' },
  { type: 'quemsou', emoji: '❓', color: 'bg-sun', title: 'Quem sou eu?', text: 'Descubra o personagem bíblico fazendo perguntas de sim ou não.' },
  { type: 'verdade', emoji: '⚖️', color: 'bg-mint', title: 'Verdade ou Mentira', text: 'Isso está na Bíblia ou não? Decida rápido.' },
  { type: 'versiculo', emoji: '📜', color: 'bg-paper-2', title: 'Complete o versículo', text: 'Escolha o final certo de versículos conhecidos.' },
]

export function Home({ onEnter, initialCode }: { onEnter: (s: Session) => void; initialCode?: string | null }) {
  const [nickname, setNickname] = useState(lastNickname())
  const [avatar, setAvatar] = useState(myAvatar())
  const [picking, setPicking] = useState(false)
  const [code, setCode] = useState(initialCode ?? '')
  const [mode, setMode] = useState<'create' | 'join'>(initialCode ? 'join' : 'create')
  const [busy, setBusy] = useState<GameType | 'join' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function create(type: GameType) {
    setError(null)
    setBusy(type)
    try {
      const config = defaultConfigFor(type, DEFAULT_THEMES)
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
      const s = await joinRoom(code, nickname)
      clearCodeFromUrl()
      onEnter(s)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="safe-top safe-bottom mx-auto flex min-h-svh w-full max-w-md flex-col gap-6 px-4 sm:px-6 md:max-w-3xl md:pb-10">
      <header className="flex flex-col items-center gap-4 pt-8 text-center">
        <Logo />
        <p className="max-w-64 text-lg font-medium text-paper/85 md:max-w-md md:text-xl">Jogos bíblicos e de festa para jogar com a galera, cada um no seu celular.</p>
      </header>

      {!firebaseConfigured && <ErrorBanner message="Firebase não configurado. Preencha o arquivo .env e gere o app de novo." />}

      <div className="card flex flex-col gap-4 p-4 md:p-6">
        <div>
          <label htmlFor="nick" className="mb-1.5 block font-bold">
            Como te chamam?
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPicking((v) => !v)}
              className="flex h-[3.4rem] w-[3.4rem] shrink-0 items-center justify-center rounded-xl border-[2.5px] border-ink bg-sun text-3xl"
              aria-label={`Avatar ${avatar}. Toque para trocar`}
              aria-expanded={picking}
            >
              {avatar}
            </button>
            <input
              id="nick"
              value={nickname}
              maxLength={20}
              autoComplete="nickname"
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Seu apelido"
              className="field"
            />
          </div>
          {picking && (
            <div className="animate-pop mt-2 grid grid-cols-6 gap-1.5 rounded-xl border-[2.5px] border-ink bg-paper-2 p-2" role="listbox" aria-label="Escolha seu avatar">
              {AVATARS.map((a) => (
                <button
                  key={a}
                  role="option"
                  aria-selected={a === avatar}
                  onClick={() => {
                    setAvatar(a)
                    saveAvatar(a)
                    setPicking(false)
                  }}
                  className={`flex aspect-square items-center justify-center rounded-lg text-2xl ${a === avatar ? 'bg-sun ring-2 ring-ink' : 'bg-paper'}`}
                >
                  {a}
                </button>
              ))}
            </div>
          )}
        </div>

        {initialCode && mode === 'join' && (
          <p className="rounded-xl bg-sun px-3 py-2 font-semibold">
            Você foi convidado para a sala <strong>{initialCode}</strong>. Escreva seu apelido e toque em Entrar.
          </p>
        )}

        <div className="grid grid-cols-2 gap-1 rounded-xl border-[2.5px] border-ink bg-paper-2 p-1 md:mx-auto md:w-full md:max-w-md" role="tablist">
          {(['create', 'join'] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-lg py-2 text-sm font-bold transition ${mode === m ? 'bg-ink text-paper' : 'text-soft'}`}
            >
              {m === 'create' ? 'Criar sala' : 'Entrar com código'}
            </button>
          ))}
        </div>

        {mode === 'create' ? (
          <div className="grid gap-3 md:grid-cols-2">
            {GAMES.map((g) => (
              <GameCard
                key={g.type}
                emoji={g.emoji}
                color={g.color}
                title={g.title}
                text={g.text}
                loading={busy === g.type}
                disabled={!!busy || !nickname.trim()}
                onClick={() => create(g.type)}
              />
            ))}
            {!nickname.trim() && <p className="text-center text-sm text-soft md:col-span-2">Escreva seu apelido para escolher um jogo.</p>}
          </div>
        ) : (
          <div className="flex flex-col gap-3 md:mx-auto md:w-full md:max-w-md">
            <input
              aria-label="Código da sala"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
              placeholder="ABCDE"
              inputMode="text"
              autoCapitalize="characters"
              autoCorrect="off"
              className="field text-center text-3xl font-extrabold tracking-[0.35em]"
            />
            <Button onClick={join} loading={busy === 'join'} disabled={!!busy || code.length !== 5 || !nickname.trim()}>
              Entrar na sala
            </Button>
          </div>
        )}
      </div>

      <ErrorBanner message={error} onClose={() => setError(null)} />
    </div>
  )
}

function GameCard(props: {
  emoji: string
  color: string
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
      className="btn btn-paper h-full !justify-start gap-3 !p-3 text-left disabled:!opacity-50"
    >
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-ink text-3xl ${props.color}`}>
        {props.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xl font-extrabold">{props.title}</span>
        <span className="block text-sm font-medium text-soft">{props.text}</span>
      </span>
      {props.loading && <Spinner small />}
    </button>
  )
}
