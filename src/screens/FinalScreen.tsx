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
  const medals = ['🥈', '🥇', '🥉']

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
      <h2 className="pt-2 text-center text-3xl font-black">Fim de jogo! 🏆</h2>

      <div className="flex items-end justify-center gap-2">
        {podium.map((p, i) =>
          p ? (
            <div key={p.id} className="animate-pop flex w-1/3 max-w-28 flex-col items-center gap-1">
              <span className="text-3xl">{medals[i]}</span>
              <span className="w-full truncate text-center text-sm font-black">{p.nickname}</span>
              <span className="text-xs font-bold text-muted">{p.score} pts</span>
              <div className={`w-full rounded-t-2xl bg-gradient-to-t from-brand to-brand-2 ${heights[i]}`} />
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
        <p className="text-center text-sm font-bold text-muted">O anfitrião pode iniciar outra partida.</p>
      )}
      <Button variant="secondary" onClick={onLeave}>
        Sair da sala
      </Button>
    </div>
  )
}
