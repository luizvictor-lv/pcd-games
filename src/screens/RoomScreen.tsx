import { useEffect, useState } from 'react'
import { App as CapApp } from '@capacitor/app'
import { Button, ErrorBanner, FullScreenMessage, Spinner } from '../components/ui'
import { useRoomState } from '../hooks/useRoomState'
import { useHostEngine } from '../hooks/useHostEngine'
import { finishNow, leaveRoom } from '../services/gameService'
import { Lobby } from './Lobby'
import { QuizScreen } from './QuizScreen'
import { StopScreen } from './StopScreen'
import { FinalScreen } from './FinalScreen'
import type { Session } from '../types'

export function RoomScreen({ session, onExit }: { session: Session; onExit: () => void }) {
  const state = useRoomState(session)
  useHostEngine(state)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const room = state.room

  async function leave() {
    setLeaving(true)
    await leaveRoom(session, state.room, state.players)
    onExit()
  }

  // Botão "voltar" do Android abre a confirmação de saída
  useEffect(() => {
    const h = CapApp.addListener('backButton', () => setConfirmLeave((v) => !v))
    return () => {
      h.then((x) => x.remove()).catch(() => {})
    }
  }, [])

  // Foi removido da sala (ou a sala acabou)
  const kicked = !state.loading && room && !state.players.some((p) => p.id === session.uid) && state.players.length > 0

  if (state.loading) {
    return (
      <FullScreenMessage title="Entrando na sala…">
        <Spinner />
        <ErrorBanner message={state.error} />
      </FullScreenMessage>
    )
  }

  if (state.roomGone || kicked) {
    return (
      <FullScreenMessage title={state.roomGone ? 'Essa sala não existe mais' : 'Você não está mais nesta sala'}>
        <Button onClick={leave} className="max-w-xs">
          Voltar ao início
        </Button>
      </FullScreenMessage>
    )
  }

  const r = room!
  const title = r.gameType === 'quiz' ? '📖 Quiz Bíblico' : '✋ Stop'

  return (
    <div className="safe-top safe-bottom mx-auto flex min-h-full w-full max-w-md flex-col gap-4 px-4">
      <header className="flex items-center gap-3 pt-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-black">{title}</p>
          <p className="text-xs font-bold text-muted">
            Sala {r.code} · {state.players.length} jogando{state.isHost ? ' · você é o anfitrião 👑' : ''}
          </p>
        </div>
        <button onClick={() => setConfirmLeave(true)} className="rounded-xl bg-panel-2 px-3 py-2 text-sm font-bold text-muted">
          Sair
        </button>
      </header>

      {!state.online && <ErrorBanner message="Sem internet. O jogo continua assim que a conexão voltar." />}
      {state.error && <ErrorBanner message={state.error} />}

      <main className="flex-1 pb-4">
        {r.status === 'lobby' && <Lobby state={state} uid={session.uid} />}
        {r.status === 'finished' && <FinalScreen state={state} uid={session.uid} onLeave={leave} />}
        {r.status !== 'lobby' && r.status !== 'finished' &&
          (r.gameType === 'quiz' ? <QuizScreen state={state} uid={session.uid} /> : <StopScreen state={state} uid={session.uid} />)}
      </main>

      {confirmLeave && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4" onClick={() => setConfirmLeave(false)}>
          <div className="safe-bottom animate-pop w-full max-w-md rounded-3xl border border-line bg-panel p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-black">Sair da sala?</h3>
            <p className="mt-1 text-sm text-muted">
              {state.isHost ? 'Outro jogador vira o anfitrião.' : 'Você pode entrar de novo com o código.'}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Button variant="danger" onClick={leave} loading={leaving}>
                Sair
              </Button>
              {state.isHost && r.status !== 'lobby' && r.status !== 'finished' && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setConfirmLeave(false)
                    finishNow(r).catch(() => {})
                  }}
                >
                  Encerrar partida para todos
                </Button>
              )}
              <Button variant="ghost" onClick={() => setConfirmLeave(false)}>
                Continuar jogando
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
