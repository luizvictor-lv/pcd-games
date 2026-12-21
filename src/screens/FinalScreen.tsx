import { useEffect, useState } from 'react'
import { Button, Card, ErrorBanner } from '../components/ui'
import { Scoreboard } from '../components/Scoreboard'
import { Confetti } from '../components/Confetti'
import { NightBoard } from '../components/NightBoard'
import { friendlyError, resetRoom } from '../services/gameService'
import { sfx } from '../lib/sound'
import type { RoomState } from '../hooks/useRoomState'

// Ordem na tela: 2º, 1º, 3º. Ordem de entrada: 3º, 2º, 1º.
const SLOTS = [
  { place: 2, height: 'h-24', color: 'bg-sky', delay: 450, size: 'h-16 w-16 text-4xl' },
  { place: 1, height: 'h-36', color: 'bg-sun', delay: 900, size: 'h-20 w-20 text-5xl' },
  { place: 3, height: 'h-16', color: 'bg-coral', delay: 0, size: 'h-14 w-14 text-3xl' },
]

export function FinalScreen({ state, uid, onLeave }: { state: RoomState; uid: string; onLeave: () => void }) {
  const room = state.room!
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const ranked = [...state.players].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt)
  const winner = ranked[0]

  useEffect(() => {
    const t = setTimeout(() => {
      setCelebrate(true)
      sfx.win()
    }, 1300)
    return () => clearTimeout(t)
  }, [])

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
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10">
      {celebrate && <Confetti />}
      <div className="flex flex-col gap-5">
      <h2 className="pt-2 text-center text-3xl font-extrabold md:text-4xl">
        {celebrate && winner ? (winner.id === uid ? 'Você venceu! 🎉' : `${winner.nickname} venceu!`) : 'Fim de jogo!'}
      </h2>

      <div className="flex items-end justify-center gap-2 pt-4 md:gap-4">
        {SLOTS.map((slot) => {
          const p = ranked[slot.place - 1]
          if (!p) return <div key={slot.place} className="w-1/3 max-w-28 md:max-w-36" />
          return (
            <div key={p.id} className="flex w-1/3 max-w-28 flex-col items-center gap-1 md:max-w-36">
              <div className="podium-pop flex flex-col items-center gap-1" style={{ animationDelay: `${slot.delay + 350}ms` }}>
                {slot.place === 1 && <span className="podium-crown text-3xl" style={{ animationDelay: '1500ms' }}>👑</span>}
                <span className={`flex items-center justify-center rounded-full border-[3px] border-ink bg-paper ${slot.size} ${p.id === uid ? 'ring-4 ring-sun' : ''}`}>
                  {p.avatar ?? '🙂'}
                </span>
                <span className="w-full truncate text-center font-extrabold">{p.nickname}</span>
                <span className="text-sm font-semibold text-paper/85">{p.score} pts</span>
              </div>
              <div
                className={`podium-grow flex w-full items-start justify-center rounded-t-xl border-[2.5px] border-b-0 border-ink pt-2 text-2xl font-extrabold text-ink ${slot.color} ${slot.height}`}
                style={{ animationDelay: `${slot.delay}ms` }}
              >
                {slot.place}º
              </div>
            </div>
          )
        })}
      </div>

      </div>

      <div className="flex flex-col gap-5 lg:pt-4">
      {ranked.length > 3 && (
        <Card>
          <h3 className="mb-3 text-lg font-extrabold">Esta partida</h3>
          <Scoreboard players={state.players} meId={uid} hostUid={room.hostUid} />
        </Card>
      )}

      {/* A partir da 2ª partida na sala, mostra quem lidera a noite */}
      {room.game >= 2 && celebrate && <NightBoard players={state.players} meId={uid} games={room.game} includeCurrent final />}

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
    </div>
  )
}
