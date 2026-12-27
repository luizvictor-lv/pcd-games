import { useEffect, useState } from 'react'
import { Confetti } from '@/components/game/Confetti'
import { NightBoard } from '@/components/game/NightBoard'
import { ScoreCard } from '@/components/game/ScoreCard'
import { GamePickerSheet } from '@/components/room/GamePickerSheet'
import { Podium } from '@/components/room/Podium'
import { Button, ErrorBanner } from '@/components/ui'
import { JokeList } from '@/games/quiz/JokeList'
import { TrophyCard } from '@/games/quiz/TrophyCard'
import { homework, trophies } from '@/games/quiz/jokes'
import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'
import { friendlyError } from '@/services/errors'
import { resetRoom } from '@/services/rooms'
import type { GameType } from '@/types'

const PODIUM_MS = 1300 // o vencedor aparece depois do pódio

export function FinalScreen({ state, uid, onLeave }: { state: RoomState; uid: string; onLeave: () => void }) {
  const room = state.room!
  // Quiz da Lição: o professor conduz e não entra no pódio
  const teacher = room.currentPayload?.kind === 'quiz' ? room.currentPayload.teacher : undefined
  const playing = state.players.filter((p) => p.id !== teacher)
  const [busy, setBusy] = useState<GameType | null>(null)
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const ranked = [...playing].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt)
  // Partida sem pontos (ex.: Impostor presencial) não tem vencedor
  const winner = ranked[0]?.score > 0 ? ranked[0] : undefined

  const hasWinner = !!winner

  useEffect(() => {
    const t = setTimeout(() => {
      setCelebrate(true)
      if (hasWinner) sfx.win()
    }, PODIUM_MS)
    return () => clearTimeout(t)
  }, [hasWinner])

  async function next(type: GameType) {
    setBusy(type)
    try {
      await resetRoom(room, state.players, type)
    } catch (e) {
      setPicking(false)
      setError(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10">
      {celebrate && winner && <Confetti />}
      <div className="flex flex-col gap-5">
        <h2 className="pt-2 text-center text-3xl font-extrabold md:text-4xl">
          {celebrate && winner ? (winner.id === uid ? 'Você venceu! 🎉' : `${winner.nickname} venceu!`) : 'Fim de jogo!'}
        </h2>
        {winner && <Podium ranked={ranked} uid={uid} />}
      </div>

      <div className="flex flex-col gap-5 lg:pt-4">
        {winner && ranked.length > 3 && <ScoreCard state={{ ...state, players: playing }} uid={uid} title="Esta partida" />}

        {room.currentPayload?.kind === 'quiz' && (
          <>
            <TrophyCard trophies={trophies(room.currentPayload, state.players)} uid={uid} />
            <JokeList jokes={homework(room.currentPayload, state.players, room.game)} uid={uid} title="Dever de casa" />
          </>
        )}

        {/* A partir da 2ª partida na sala, mostra quem lidera a noite */}
        {room.game >= 2 && celebrate && <NightBoard players={state.players} meId={uid} games={room.game} includeCurrent final />}

        <ErrorBanner message={error} onClose={() => setError(null)} />
        {state.isHost ? (
          <>
            <Button onClick={() => next(room.gameType)} loading={!!busy && !picking} disabled={!!busy}>
              Jogar de novo
            </Button>
            <Button variant="secondary" onClick={() => setPicking(true)} disabled={!!busy}>
              Trocar de jogo
            </Button>
          </>
        ) : (
          <p className="text-center font-semibold text-paper/85">O anfitrião pode começar outra partida.</p>
        )}
        <Button variant="secondary" onClick={onLeave}>
          Sair da sala
        </Button>
      </div>

      {picking && state.isHost && (
        <GamePickerSheet current={room.gameType} busy={busy} onPick={next} onClose={() => setPicking(false)} />
      )}
    </div>
  )
}
