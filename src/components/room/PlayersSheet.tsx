import { useState } from 'react'
import { Button, ErrorBanner, Sheet } from '@/components/ui'
import { useNow } from '@/hooks/useNow'
import type { RoomState } from '@/hooks/useRoomState'
import { friendlyError } from '@/services/errors'
import { isOnline } from '@/services/presence'
import { allowBack, removePlayer } from '@/services/rooms'

/** Quem está na sala. O anfitrião pode tirar alguém ou deixar voltar. */
export function PlayersSheet({ state, uid, onClose }: { state: RoomState; uid: string; onClose: () => void }) {
  const room = state.room!
  const now = useNow(1000)
  const [asking, setAsking] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const removed = Object.entries(room.removed ?? {})

  async function act(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      setAsking(null)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet title="Na sala" onClose={onClose}>
      <ul className="mt-3 flex flex-col gap-2">
        {state.players.map((p) => {
          const canRemove = state.isHost && p.id !== uid && p.id !== room.ownerUid
          return (
            <li key={p.id} className="flex min-h-12 flex-wrap items-center gap-2 rounded-xl bg-paper-2 px-3 py-2">
              <span className="text-xl" aria-hidden>
                {p.avatar ?? '🙂'}
              </span>
              <span className="min-w-0 flex-1 truncate font-bold">
                {p.nickname}
                {p.id === uid && <span className="font-medium text-soft"> (você)</span>}
                {p.id === room.hostUid && ' 👑'}
                {!isOnline(p, now) && <span className="font-medium text-soft"> · ausente</span>}
              </span>
              {canRemove && asking !== p.id && (
                <button onClick={() => setAsking(p.id)} className="chip min-h-10 bg-paper" aria-label={`Remover ${p.nickname}`}>
                  Remover
                </button>
              )}
              {canRemove && asking === p.id && (
                <span className="flex w-full items-center justify-end gap-2">
                  <span className="flex-1 text-sm font-semibold">Tirar da sala? Os pontos se perdem.</span>
                  <button onClick={() => act(() => removePlayer(room, p))} disabled={busy} className="chip min-h-10 bg-coral text-paper">
                    Tirar
                  </button>
                  <button onClick={() => setAsking(null)} disabled={busy} className="chip min-h-10 bg-paper">
                    Não
                  </button>
                </span>
              )}
            </li>
          )
        })}
      </ul>

      {state.isHost && removed.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold text-soft">Removidos</p>
          <ul className="flex flex-col gap-2">
            {removed.map(([id, nickname]) => (
              <li key={id} className="flex items-center gap-2 px-3">
                <span className="min-w-0 flex-1 truncate font-semibold">{nickname}</span>
                <button onClick={() => act(() => allowBack(room, id))} disabled={busy} className="chip min-h-10 bg-paper">
                  Deixar voltar
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2">
        <ErrorBanner message={error} onClose={() => setError(null)} />
        <Button variant="secondary" onClick={onClose}>
          Fechar
        </Button>
      </div>
    </Sheet>
  )
}
