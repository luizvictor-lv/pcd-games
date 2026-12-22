import { lazy, Suspense, useState } from 'react'
import { LeaveSheet } from '@/components/room/LeaveSheet'
import { PlayersSheet } from '@/components/room/PlayersSheet'
import { ReactionLayer } from '@/components/room/ReactionLayer'
import { RoomHeader } from '@/components/room/RoomHeader'
import { Button, ErrorBanner, FullScreenMessage, Spinner } from '@/components/ui'
import { FEATURES } from '@/config/features'
import { gameInfo } from '@/games/catalog'
import { VIEWS } from '@/games/views'
import { useHostEngine } from '@/hooks/useHostEngine'
import { useJoinSound } from '@/hooks/useJoinSound'
import { useLeaveGuards } from '@/hooks/useLeaveGuards'
import { useReactions } from '@/hooks/useReactions'
import { useRoomState, type RoomState } from '@/hooks/useRoomState'
import { useSeatMerge } from '@/hooks/useSeatMerge'
import { useWakeLock } from '@/hooks/useWakeLock'
import { FinalScreen } from '@/screens/FinalScreen'
import { Lobby } from '@/screens/Lobby'
import { roundKey } from '@/services/refs'
import { leaveRoom } from '@/services/rooms'
import type { Session } from '@/types'

const VoiceDock = lazy(() => import('@/features/voice/VoiceDock').then((m) => ({ default: m.VoiceDock })))

export function RoomScreen({ session, onExit }: { session: Session; onExit: () => void }) {
  const { code, uid } = session
  const state = useRoomState(session)
  const { room, players, isHost } = state
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [showPlayers, setShowPlayers] = useState(false)
  const [leaving, setLeaving] = useState(false)

  useHostEngine(state)
  useSeatMerge(state)
  // Tela sempre acesa enquanto estiver na sala (o celular do anfitrião apagando trava a partida)
  useWakeLock(!!room && room.status !== 'finished')
  useJoinSound(players.length, room?.status === 'lobby')
  useLeaveGuards(!!room && ['playing', 'stopping', 'voting'].includes(room.status), () => setConfirmLeave((v) => !v))
  const reactions = useReactions(code, uid, players)

  async function leave() {
    setLeaving(true)
    await leaveRoom(session, room, players)
    onExit()
  }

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
  const kicked = players.length > 0 && !state.me
  if (!room || kicked) {
    return (
      <FullScreenMessage title={!room ? 'Essa sala não existe mais' : room.removed?.[uid] ? 'O anfitrião tirou você da sala' : 'Você não está mais nesta sala'}>
        <Button onClick={leave} className="max-w-xs">
          Voltar ao início
        </Button>
      </FullScreenMessage>
    )
  }

  return (
    <div className="safe-top safe-bottom mx-auto flex min-h-svh w-full max-w-md flex-col gap-4 px-4 sm:max-w-2xl sm:px-6 lg:max-w-6xl lg:px-8">
      <ReactionLayer floating={reactions.floating} />
      <RoomHeader room={room} count={players.length} isHost={isHost} onReact={reactions.send} onPlayers={() => setShowPlayers(true)} onLeave={() => setConfirmLeave(true)} />

      {FEATURES.voice && (
        <Suspense fallback={null}>
          <VoiceDock code={code} uid={uid} players={players} />
        </Suspense>
      )}
      {!state.online && <ErrorBanner message="Sem internet. O jogo continua assim que a conexão voltar." />}
      <ErrorBanner message={state.error} />

      <main className="flex-1 pb-4">
        {room.status === 'lobby' ? (
          <Lobby state={state} uid={uid} onPlayers={() => setShowPlayers(true)} />
        ) : room.status === 'finished' ? (
          <FinalScreen state={state} uid={uid} onLeave={leave} />
        ) : (
          <GameStage state={state} uid={uid} />
        )}
      </main>

      {showPlayers && <PlayersSheet state={state} uid={uid} onClose={() => setShowPlayers(false)} />}
      {confirmLeave && (
        <LeaveSheet room={room} isHost={isHost} leaving={leaving} onLeave={leave} onClose={() => setConfirmLeave(false)} />
      )}
    </div>
  )
}

/** Mostra a tela do jogo atual. A `key` recria a tela a cada rodada, então nada sobra da anterior. */
function GameStage({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const { Screen } = VIEWS[room.gameType]
  const screen = <Screen key={roundKey(room)} state={state} uid={uid} />
  return gameInfo(room.gameType).layout === 'narrow' ? <div className="mx-auto w-full max-w-2xl">{screen}</div> : screen
}
