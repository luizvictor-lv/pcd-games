import { useState } from 'react'
import { Button } from './ui'
import { useNow } from '../hooks/useNow'
import { HOST_TIMEOUT_MS, roundKey, setReady, startNextRound } from '../services/gameService'
import { sfx } from '../lib/sound'
import type { RoomState } from '../hooks/useRoomState'

export const READY_TIMEOUT_MS = 45_000

/** Botão "Estou pronto" entre rodadas. A próxima começa quando todos tocam. */
export function ReadyBar({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const gr = roundKey(room)
  const now = useNow(500)
  const [pending, setPending] = useState(false)
  const [forcing, setForcing] = useState(false)
  const active = state.players.filter((p) => now - p.lastSeen < HOST_TIMEOUT_MS)
  const ready = active.filter((p) => p.readyFor === gr)
  const meReady = pending || state.players.find((p) => p.id === uid)?.readyFor === gr
  const isLast = room.currentRound >= room.config.rounds

  async function imReady() {
    if (meReady) return
    sfx.ready()
    setPending(true)
    try {
      await setReady(room, uid)
    } catch {
      setPending(false)
    }
  }

  async function forceNext() {
    setForcing(true)
    try {
      await startNextRound(room)
    } finally {
      setForcing(false)
    }
  }

  return (
    <div className="safe-bottom sticky bottom-0 -mx-4 flex flex-col gap-2 px-4 pt-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0" style={{ background: 'linear-gradient(transparent, var(--color-board) 30%)' }}>
      <Button onClick={imReady} className={meReady ? '!bg-mint' : 'animate-ready'}>
        {meReady ? `Pronto ✓  (${ready.length} de ${active.length})` : isLast ? 'Estou pronto para o resultado' : 'Estou pronto'}
      </Button>
      <div className="flex justify-center gap-1.5" aria-label={`${ready.length} de ${active.length} prontos`}>
        {active.map((p) => (
          <span
            key={p.id}
            title={p.nickname}
            className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink text-base transition ${p.readyFor === gr ? 'bg-mint' : 'bg-paper/40 grayscale'}`}
          >
            {p.avatar ?? '🙂'}
          </span>
        ))}
      </div>
      {state.isHost && ready.length < active.length && (
        <button onClick={forceNext} disabled={forcing} className="py-1 text-sm font-bold text-paper/85 underline">
          Não esperar os outros
        </button>
      )}
    </div>
  )
}
