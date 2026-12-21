import { useEffect, useRef, useState } from 'react'
import { App as CapApp } from '@capacitor/app'
import { Button, ErrorBanner, FullScreenMessage, Logo, Spinner } from '../components/ui'
import { useRoomState } from '../hooks/useRoomState'
import { useHostEngine } from '../hooks/useHostEngine'
import { isMuted, onMuteChange, setMuted, sfx } from '../lib/sound'
import { finishNow, leaveRoom } from '../services/gameService'
import { Lobby } from './Lobby'
import { QuizScreen } from './QuizScreen'
import { StopScreen } from './StopScreen'
import { FinalScreen } from './FinalScreen'
import { ImpostorScreen } from './ImpostorScreen'
import { QuemSouScreen } from './QuemSouScreen'
import { TeclaScreen } from './TeclaScreen'
import { VoiceBar } from '../components/VoiceBar'
import { useVoice } from '../hooks/useVoice'
import { useWakeLock } from '../hooks/useWakeLock'
import { useSeatMerge } from '../hooks/useSeatMerge'
import { GAME_TITLES } from '../data/gameTitles'
import { isQuizLike } from '../types'
import type { Session } from '../types'

export function RoomScreen({ session, onExit }: { session: Session; onExit: () => void }) {
  const state = useRoomState(session)
  useHostEngine(state)
  const voice = useVoice(session.code, session.uid)
  // Tela sempre acesa enquanto estiver na sala (o celular do anfitrião apagando trava a partida)
  useWakeLock(!!state.room && state.room.status !== 'finished')
  useSeatMerge(state)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [muted, setMutedState] = useState(isMuted())
  useEffect(() => {
    const off = onMuteChange(setMutedState)
    return () => {
      off()
    }
  }, [])

  // Som quando alguém entra na sala de espera
  const count = state.players.length
  const prevCount = useRef(count)
  useEffect(() => {
    if (state.room?.status === 'lobby' && count > prevCount.current && prevCount.current > 0) sfx.join()
    prevCount.current = count
  }, [count, state.room?.status])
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

  // Recarregar no meio da rodada pede confirmação (nada se perde, mas evita susto)
  const inRound = !!room && ['playing', 'stopping', 'voting'].includes(room.status)
  useEffect(() => {
    if (!inRound) return
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [inRound])

  // Foi removido da sala (ou a sala acabou)
  const kicked = !state.loading && room && !state.players.some((p) => p.id === session.uid) && state.players.length > 0

  if (leaving) {
    return (
      <FullScreenMessage title="Saindo da sala…">
        <Spinner />
      </FullScreenMessage>
    )
  }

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
  const title = GAME_TITLES[r.gameType] ?? 'PCD Games'

  return (
    <div className="safe-top safe-bottom mx-auto flex min-h-svh w-full max-w-md flex-col gap-4 px-5">
      <header className="flex items-center gap-3 pt-2">
        <Logo size="sm" />
        <div className="min-w-0 flex-1 pl-1">
          <p className="truncate text-lg leading-tight font-extrabold">{title}</p>
          <p className="truncate text-sm font-medium text-paper/80">
            Sala {r.code}, {state.players.length} {state.players.length === 1 ? 'pessoa' : 'pessoas'}
            {state.isHost ? ', você comanda 👑' : ''}
          </p>
        </div>
        <button
          onClick={() => setMuted(!muted)}
          className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-paper/60 text-lg"
          aria-label={muted ? 'Ligar som' : 'Desligar som'}
          aria-pressed={muted}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <button onClick={() => setConfirmLeave(true)} className="rounded-lg border-2 border-paper/60 px-3 py-1.5 text-sm font-bold">
          Sair
        </button>
      </header>

      <VoiceBar voice={voice} players={state.players} uid={session.uid} />

      {!state.online && <ErrorBanner message="Sem internet. O jogo continua assim que a conexão voltar." />}
      {state.error && <ErrorBanner message={state.error} />}

      <main className="flex-1 pb-4">
        {r.status === 'lobby' && <Lobby state={state} uid={session.uid} />}
        {r.status === 'finished' && <FinalScreen state={state} uid={session.uid} onLeave={leave} />}
        {r.status !== 'lobby' && r.status !== 'finished' &&
          (isQuizLike(r.gameType) ? (
            <QuizScreen key={`${r.game}:${r.currentRound}`} state={state} uid={session.uid} />
          ) : r.gameType === 'impostor' ? (
            <ImpostorScreen key={`${r.game}:${r.currentRound}`} state={state} uid={session.uid} />
          ) : r.gameType === 'tecla' ? (
            <TeclaScreen key={`${r.game}:${r.currentRound}`} state={state} uid={session.uid} />
          ) : r.gameType === 'quemsou' ? (
            <QuemSouScreen key={`${r.game}:${r.currentRound}`} state={state} uid={session.uid} />
          ) : (
            <StopScreen key={`${r.game}:${r.currentRound}`} state={state} uid={session.uid} />
          ))}
      </main>

      {confirmLeave && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4" onClick={() => setConfirmLeave(false)}>
          <div className="card safe-bottom animate-pop w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-extrabold">Sair da sala?</h3>
            <p className="mt-1 text-soft">
              {state.isHost ? 'Outra pessoa da sala passa a comandar a partida.' : 'Dá para voltar depois com o mesmo código.'}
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
              <Button variant="secondary" onClick={() => setConfirmLeave(false)}>
                Continuar jogando
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
