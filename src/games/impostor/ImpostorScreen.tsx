import { useState } from 'react'
import { ReadyBar } from '@/components/game/ReadyBar'
import { RoundHeader } from '@/components/game/RoundHeader'
import { RoundTimer } from '@/components/game/RoundTimer'
import { ScoreCard } from '@/components/game/ScoreCard'
import { Card, ErrorBanner } from '@/components/ui'
import { CluePhase } from '@/games/impostor/CluePhase'
import { LiveScreen } from '@/games/impostor/LiveScreen'
import { RevealImpostor } from '@/games/impostor/RevealImpostor'
import { SecretCard } from '@/games/impostor/SecretCard'
import { VotePhase } from '@/games/impostor/VotePhase'
import type { GameScreenProps } from '@/games/types'
import { useCountdownTicks } from '@/hooks/useCountdownTicks'
import { useNow } from '@/hooks/useNow'
import type { ImpostorPayload } from '@/types'

export function ImpostorScreen(props: GameScreenProps) {
  const { live } = props.state.room!.currentPayload as ImpostorPayload
  return live ? <LiveScreen {...props} /> : <RemoteScreen {...props} />
}

/** À distância: dicas digitadas, votação no app e pontos. */
function RemoteScreen({ state, uid }: GameScreenProps) {
  const room = state.room!
  const payload = room.currentPayload as ImpostorPayload
  const now = useNow()
  const card = state.myCard
  const mine = state.moves.find((m) => m.playerId === uid)?.data ?? {}
  const [error, setError] = useState<string | null>(null)
  useCountdownTicks(room.endsAt, now, room.status !== 'reveal')

  const nameOf = (id: string) => state.players.find((p) => p.id === id)
  const clues = state.players
    .map((p) => ({ p, clue: String(state.moves.find((m) => m.playerId === p.id)?.data.clue ?? '').trim() }))
    .filter((x) => x.clue)

  return (
    <div className="flex flex-col gap-4">
      <RoundHeader room={room}>
        <span className="chip bg-sun text-ink">Tema: {payload.category}</span>
      </RoundHeader>
      {room.status !== 'reveal' && <RoundTimer room={room} now={now} />}

      {room.status !== 'reveal' && <SecretCard card={card} />}

      {room.status === 'playing' && <CluePhase state={state} uid={uid} sent={String(mine.clue ?? '')} onError={setError} />}
      {room.status === 'voting' && (
        <VotePhase state={state} uid={uid} clues={clues} myVote={String(mine.vote ?? '')} onError={setError} />
      )}
      {room.status === 'reveal' && (
        <>
          <RevealImpostor payload={payload} uid={uid} impostorName={nameOf(payload.impostorId ?? '')?.nickname ?? '?'} impostorAvatar={nameOf(payload.impostorId ?? '')?.avatar} />
          <Card>
            <h3 className="mb-3 text-lg font-extrabold">Dicas da rodada</h3>
            <ul className="flex flex-col gap-1.5">
              {clues.map(({ p, clue }) => (
                <li key={p.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${p.id === payload.impostorId ? 'bg-coral text-paper' : 'bg-paper-2'}`}>
                  <span className="text-lg">{p.avatar ?? '🙂'}</span>
                  <span className="w-24 truncate font-semibold">{p.nickname}</span>
                  <span className="flex-1 truncate font-extrabold">{clue}</span>
                </li>
              ))}
            </ul>
          </Card>
          <ScoreCard state={state} uid={uid} />
          <ReadyBar state={state} uid={uid} />
        </>
      )}
      <ErrorBanner message={error} onClose={() => setError(null)} />
    </div>
  )
}
