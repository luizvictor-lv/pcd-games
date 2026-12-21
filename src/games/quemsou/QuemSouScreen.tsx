import { useState } from 'react'
import { ReadyBar } from '@/components/game/ReadyBar'
import { RoundHeader } from '@/components/game/RoundHeader'
import { RoundTimer } from '@/components/game/RoundTimer'
import { ScoreCard } from '@/components/game/ScoreCard'
import { ErrorBanner } from '@/components/ui'
import { GuesserPanel } from '@/games/quemsou/GuesserPanel'
import { HelperPanel } from '@/games/quemsou/HelperPanel'
import { RevealCard } from '@/games/quemsou/RevealCard'
import type { Ans } from '@/games/quemsou/answers'
import type { GameScreenProps } from '@/games/types'
import { useCountdownTicks } from '@/hooks/useCountdownTicks'
import { useNow } from '@/hooks/useNow'
import type { QuemSouPayload } from '@/types'

export function QuemSouScreen({ state, uid }: GameScreenProps) {
  const room = state.room!
  const payload = room.currentPayload as QuemSouPayload
  const now = useNow()
  const [error, setError] = useState<string | null>(null)
  const guesser = state.players.find((p) => p.id === payload.guesserId)
  const isGuesser = payload.guesserId === uid
  const g = state.moves.find((m) => m.playerId === payload.guesserId)?.data ?? {}
  const questions = Array.isArray(g.questions) ? (g.questions as string[]) : []
  const guesses = Array.isArray(g.guesses) ? (g.guesses as string[]) : []
  useCountdownTicks(room.endsAt, now, room.status === 'playing', 10)

  // Contagem de respostas por pergunta
  const tally = (i: number) => {
    const t: Record<Ans, number> = { sim: 0, nao: 0, talvez: 0 }
    for (const m of state.moves) {
      if (m.playerId === payload.guesserId) continue
      const a = (m.data.answers as Record<string, Ans> | undefined)?.[String(i)]
      if (a) t[a]++
    }
    return t
  }

  return (
    <div className="flex flex-col gap-4">
      <RoundHeader room={room}>
        <span className="chip bg-sun text-ink">
          {guesser?.avatar ?? '🙂'} {isGuesser ? 'Sua vez' : `Vez de ${guesser?.nickname ?? '…'}`}
        </span>
      </RoundHeader>

      {room.status === 'playing' && (
        <>
          <RoundTimer room={room} now={now} />
          {isGuesser ? (
            <GuesserPanel state={state} uid={uid} questions={questions} guesses={guesses} tally={tally} onError={setError} />
          ) : (
            <HelperPanel state={state} uid={uid} questions={questions} guesses={guesses} guesserName={guesser?.nickname ?? 'Quem adivinha'} onError={setError} />
          )}
        </>
      )}

      {room.status === 'reveal' && (
        <>
          <RevealCard payload={payload} isGuesser={isGuesser} guesserName={guesser?.nickname ?? '?'} />
          <ScoreCard state={state} uid={uid} />
          <ReadyBar state={state} uid={uid} />
        </>
      )}
      <ErrorBanner message={error} onClose={() => setError(null)} />
    </div>
  )
}
