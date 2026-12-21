import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'
import { friendlyError } from '@/services/errors'
import { saveMove } from '@/services/moves'
import type { TeclaPayload } from '@/types'

/** Última palavra jogada, com o botão para contestar. */
export function LastPlay({ state, uid, p, onError }: { state: RoomState; uid: string; p: TeclaPayload; onError: (e: string) => void }) {
  const room = state.room!
  const last = [...p.plays].reverse().find((x) => !x.vetoed)
  if (!last) return null
  const author = state.players.find((x) => x.id === last.playerId)
  const mineMove = state.moves.find((m) => m.playerId === uid)?.data
  const iVetoed = (mineMove?.vetoes as Record<string, boolean> | undefined)?.[String(last.turn)] === true
  const votes = state.moves.filter(
    (m) => m.playerId !== last.playerId && (m.data.vetoes as Record<string, boolean> | undefined)?.[String(last.turn)] === true,
  ).length
  const canVeto = last.playerId !== uid

  async function veto() {
    try {
      sfx.tap()
      await saveMove(room, uid, { vetoes: { [String(last!.turn)]: !iVetoed } })
    } catch (e) {
      onError(friendlyError(e))
    }
  }

  return (
    <div className="card-flat flex items-center gap-3 px-3 py-2">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-ink bg-sun text-2xl font-extrabold">
        {last.letter}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-soft">
          {author?.avatar ?? '🙂'} {author?.nickname ?? '?'} disse
        </p>
        <p className="truncate text-lg font-extrabold">{last.word || '(falou em voz alta)'}</p>
      </div>
      {canVeto && (
        <button
          onClick={veto}
          className={`shrink-0 rounded-lg border-2 border-ink px-2.5 py-1.5 text-sm font-bold ${iVetoed ? 'bg-coral text-paper' : 'bg-paper'}`}
          aria-pressed={iVetoed}
        >
          👎 Não vale{votes ? ` (${votes})` : ''}
        </button>
      )}
    </div>
  )
}
