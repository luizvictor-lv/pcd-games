import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'
import { friendlyError } from '@/services/errors'
import { saveMove } from '@/services/moves'

export function VotePhase({
  state,
  uid,
  clues,
  myVote,
  onError,
}: {
  state: RoomState
  uid: string
  clues: { p: RoomState['players'][number]; clue: string }[]
  myVote: string
  onError: (e: string | null) => void
}) {
  const room = state.room!
  const voted = state.moves.filter((m) => m.data.vote).length
  async function vote(target: string) {
    try {
      sfx.tap()
      await saveMove(room, uid, { vote: target })
    } catch (e) {
      onError(friendlyError(e))
    }
  }
  const others = state.players.filter((p) => p.id !== uid)
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xl font-extrabold">Quem é o impostor?</p>
      <div className="flex flex-col gap-2">
        {others.map((p) => {
          const clue = clues.find((c) => c.p.id === p.id)?.clue
          const chosen = myVote === p.id
          return (
            <button key={p.id} onClick={() => vote(p.id)} className={`btn !justify-start gap-3 text-left ${chosen ? 'btn-coral' : 'btn-paper'}`}>
              <span className="text-2xl">{p.avatar ?? '🙂'}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold">{p.nickname}</span>
                <span className={`block truncate text-sm ${chosen ? 'text-paper/90' : 'text-soft'}`}>{clue ? `Dica: ${clue}` : 'Não mandou dica'}</span>
              </span>
              {chosen && <span className="font-extrabold">Seu voto</span>}
            </button>
          )
        })}
      </div>
      <p className="text-center font-semibold text-paper/85">
        {voted} de {state.players.length} já votaram. Dá para trocar o voto até o tempo acabar.
      </p>
    </div>
  )
}
