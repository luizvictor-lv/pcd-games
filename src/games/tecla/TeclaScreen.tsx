import { useEffect, useRef, useState } from 'react'
import { ReadyBar } from '@/components/game/ReadyBar'
import { RoundHeader } from '@/components/game/RoundHeader'
import { RoundTimer } from '@/components/game/RoundTimer'
import { ScoreCard } from '@/components/game/ScoreCard'
import { ErrorBanner, HeroCard } from '@/components/ui'
import { LastPlay } from '@/games/tecla/LastPlay'
import { LetterBoard } from '@/games/tecla/LetterBoard'
import { PlayersStrip } from '@/games/tecla/PlayersStrip'
import { RoundResult } from '@/games/tecla/RoundResult'
import { TurnBanner } from '@/games/tecla/TurnBanner'
import { TECLA_LETTERS } from '@/games/tecla/actions'
import type { GameScreenProps } from '@/games/types'
import { useCountdownTicks } from '@/hooks/useCountdownTicks'
import { useNow } from '@/hooks/useNow'
import { sfx } from '@/lib/sound'
import { leadSeconds } from '@/services/timing'
import type { TeclaPayload } from '@/types'

export function TeclaScreen({ state, uid }: GameScreenProps) {
  const room = state.room!
  const p = room.currentPayload as TeclaPayload
  const now = useNow()
  const [error, setError] = useState<string | null>(null)
  const playing = room.status === 'playing'
  const myTurn = playing && p.current === uid
  const waitLeft = p.closing ? 0 : leadSeconds(room, now)
  const waiting = waitLeft > 0
  const byId = (id: string) => state.players.find((x) => x.id === id)
  useCountdownTicks(room.endsAt, now, myTurn && !waiting)

  // Aviso quando chega a minha vez
  const lastTurn = useRef<string>('')
  useEffect(() => {
    const k = `${p.turn}:${p.current}`
    if (myTurn && lastTurn.current !== k) sfx.ready()
    lastTurn.current = k
  }, [myTurn, p.turn, p.current]) // eslint-disable-line react-hooks/exhaustive-deps

  // Som quando alguém sai da rodada
  const outCount = useRef(p.out.length)
  useEffect(() => {
    if (p.out.length > outCount.current) sfx.wrong()
    outCount.current = p.out.length
  }, [p.out.length])

  return (
    <div className="flex flex-col gap-4">
      <RoundHeader room={room}>
        <span className="chip bg-paper text-ink">{TECLA_LETTERS.length - p.used.length} letras livres</span>
      </RoundHeader>

      <HeroCard tone="sun" className="!gap-0.5 !p-4">
        <span className="text-sm font-semibold">Tema da rodada</span>
        <span className="text-3xl leading-tight font-extrabold">{p.theme}</span>
      </HeroCard>

      {playing && (
        <>
          <RoundTimer room={room} now={now} waitLeft={waitLeft} />
          {p.closing ? (
            <HeroCard tone="sun" className="!p-4">
              <span className="text-xl font-extrabold">⏳ Fim da rodada!</span>
              <span className="font-semibold">A última palavra vale? Se não valer, toque em 👎 Não vale agora.</span>
            </HeroCard>
          ) : (
            <TurnBanner name={byId(p.current)?.nickname ?? '…'} avatar={byId(p.current)?.avatar} mine={myTurn} />
          )}
          <LastPlay state={state} uid={uid} p={p} onError={setError} />
          {!p.closing && <LetterBoard key={p.turn} state={state} uid={uid} p={p} myTurn={myTurn && !waiting} onError={setError} />}
          <PlayersStrip state={state} p={p} />
        </>
      )}

      {room.status === 'reveal' && (
        <>
          <RoundResult state={state} uid={uid} p={p} />
          <ScoreCard state={state} uid={uid} />
          <ReadyBar state={state} uid={uid} />
        </>
      )}
      <ErrorBanner message={error} onClose={() => setError(null)} />
    </div>
  )
}
