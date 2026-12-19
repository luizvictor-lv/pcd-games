import { useState } from 'react'
import { Button, Card, ErrorBanner } from '../components/ui'
import { Scoreboard } from '../components/Scoreboard'
import { friendlyError, resetRoom } from '../services/gameService'
import type { RoomState } from '../hooks/useRoomState'

export function FinalScreen({ state, uid, onLeave }: { state: RoomState; uid: string; onLeave: () => void }) {
  const room = state.room!
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ranked = [...state.players].sort((a, b) => b.score - a.score)
  const podium = [ranked[1], ranked[0], ranked[2]]
  const heights = ['h-20', 'h-28', 'h-14']
  const places = ['2º', '1º', '3º']
  const colors = ['bg-sky', 'bg-sun', 'bg-coral']

  async function again() {
    setBusy(true)
    try {
      await resetRoom(room, state.players)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <h2 className="pt-2 text-center text-3xl font-extrabold">{ranked[0] ? `${ranked[0].nickname} venceu!` : 'Fim de jogo'}</h2>

      <div className="flex items-end justify-center gap-2">
        {podium.map((p, i) =>
          p ? (
            <div key={p.id} className="animate-pop flex w-1/3 max-w-28 flex-col items-center gap-1">
              <span className="w-full truncate text-center font-extrabold">{p.nickname}</span>
              <span className="text-sm font-semibold text-paper/80">{p.score} pontos</span>
              <div
                className={`flex w-full items-start justify-center rounded-t-xl border-[2.5px] border-b-0 border-ink pt-2 text-2xl font-extrabold text-ink ${colors[i]} ${heights[i]}`}
              >
                {places[i]}
              </div>
            </div>
          ) : (
            <div key={i} className="w-1/3 max-w-28" />
          ),
        )}
      </div>

      <Card>
        <Scoreboard players={state.players} meId={uid} hostUid={room.hostUid} />
      </Card>

      <ErrorBanner message={error} onClose={() => setError(null)} />
      {state.isHost ? (
        <Button onClick={again} loading={busy}>
          Jogar de novo
        </Button>
      ) : (
        <p className="text-center font-semibold text-paper/85">O anfitrião pode começar outra partida.</p>
      )}
      <Button variant="secondary" onClick={onLeave}>
        Sair da sala
      </Button>
    </div>
  )
}
