import { useEffect, useState } from 'react'
import { NightBoard } from '@/components/game/NightBoard'
import { InviteCard } from '@/components/room/InviteCard'
import { PlayersCard } from '@/components/room/PlayersCard'
import { Button, ErrorBanner } from '@/components/ui'
import { gameInfo } from '@/games/catalog'
import { RULES } from '@/games/rules'
import { VIEWS } from '@/games/views'
import type { RoomState } from '@/hooks/useRoomState'
import { friendlyError } from '@/services/errors'
import { startGame } from '@/services/gameFlow'
import { updateConfig } from '@/services/rooms'
import type { Room } from '@/types'

const PREFETCH_DELAY_MS = 2500 // espera a configuração assentar

export function Lobby({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const info = gameInfo(room.gameType)
  const { Settings } = VIEWS[room.gameType]
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Anfitrião: adianta o que o jogo precisar (ex.: perguntas novas) enquanto a galera entra
  const cfgKey = JSON.stringify(room.config)
  useEffect(() => {
    if (!state.isHost) return
    const id = setTimeout(() => RULES[room.gameType].prefetch?.(room), PREFETCH_DELAY_MS)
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

  const count = state.players.length
  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="flex flex-col gap-5">
        <InviteCard room={room} />
        <PlayersCard players={state.players} uid={uid} hostUid={room.hostUid} />
        {/* Entre partidas: soma de tudo o que já foi jogado nesta sala */}
        {room.game > 0 && <NightBoard players={state.players} meId={uid} games={room.game} includeCurrent={false} />}
      </div>

      <div className="flex flex-col gap-5 lg:sticky lg:top-4">
        <Settings config={room.config} editable={state.isHost} onChange={save} />
        <ErrorBanner message={error} onClose={() => setError(null)} />
        {state.isHost ? (
          <div className="flex flex-col gap-2">
            <Button onClick={start} loading={busy} disabled={count < info.minPlayers} className="text-lg">
              {busy ? 'Preparando a partida…' : 'Começar partida'}
            </Button>
            {count < info.fewPlayers.below && (
              <p className="text-center text-sm font-medium text-paper/80">{info.fewPlayers.text}</p>
            )}
          </div>
        ) : (
          <p className="py-3 text-center font-semibold text-paper/85">Esperando o anfitrião começar…</p>
        )}
      </div>
    </div>
  )
}
