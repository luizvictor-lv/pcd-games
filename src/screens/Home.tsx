import { useState } from 'react'
import { GameCard } from '@/components/game/GameCard'
import { JoinForm } from '@/components/home/JoinForm'
import { ModeTabs, type HomeMode } from '@/components/home/ModeTabs'
import { ProfileField } from '@/components/home/ProfileField'
import { ErrorBanner, Logo } from '@/components/ui'
import { GAMES } from '@/games/catalog'
import { RULES } from '@/games/rules'
import { firebaseConfigured } from '@/lib/firebase'
import { friendlyError } from '@/services/errors'
import { clearCodeFromUrl } from '@/services/invite'
import { lastNickname } from '@/services/profile'
import { createRoom, joinRoom } from '@/services/rooms'
import type { GameType, Session } from '@/types'

export function Home({ onEnter, initialCode }: { onEnter: (s: Session) => void; initialCode?: string | null }) {
  const [nickname, setNickname] = useState(lastNickname())
  const [code, setCode] = useState(initialCode ?? '')
  const [mode, setMode] = useState<HomeMode>(initialCode ? 'join' : 'create')
  const [busy, setBusy] = useState<GameType | 'join' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const noName = !nickname.trim()

  async function enter(what: GameType | 'join', open: () => Promise<Session>) {
    setError(null)
    setBusy(what)
    try {
      onEnter(await open())
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  const create = (type: GameType) => enter(type, () => createRoom(type, RULES[type].defaultConfig(), nickname))
  const join = () =>
    enter('join', async () => {
      const s = await joinRoom(code, nickname)
      clearCodeFromUrl()
      return s
    })

  return (
    <div className="safe-top safe-bottom mx-auto flex min-h-svh w-full max-w-md flex-col gap-6 px-4 sm:px-6 md:max-w-3xl md:pb-10">
      <header className="flex flex-col items-center gap-4 pt-8 text-center">
        <Logo />
        <p className="max-w-64 text-lg font-medium text-paper/85 md:max-w-md md:text-xl">
          Jogos bíblicos e de festa para jogar com a galera, cada um no seu celular.
        </p>
      </header>

      {!firebaseConfigured && <ErrorBanner message="Firebase não configurado. Preencha o arquivo .env e gere o app de novo." />}

      <div className="card flex flex-col gap-4 p-4 md:p-6">
        <ProfileField nickname={nickname} onNickname={setNickname} />

        {initialCode && mode === 'join' && (
          <p className="rounded-xl bg-sun px-3 py-2 font-semibold">
            Você foi convidado para a sala <strong>{initialCode}</strong>. Escreva seu apelido e toque em Entrar.
          </p>
        )}

        <ModeTabs mode={mode} onChange={setMode} />

        {mode === 'create' ? (
          <div className="grid gap-3 md:grid-cols-2">
            {GAMES.map((g) => (
              <GameCard key={g.type} game={g} loading={busy === g.type} disabled={!!busy || noName} onClick={() => create(g.type)} />
            ))}
            {noName && <p className="text-center text-sm text-soft md:col-span-2">Escreva seu apelido para escolher um jogo.</p>}
          </div>
        ) : (
          <JoinForm code={code} onCode={setCode} onJoin={join} loading={busy === 'join'} disabled={!!busy || noName} />
        )}
      </div>

      <ErrorBanner message={error} onClose={() => setError(null)} />
    </div>
  )
}
