import { useState } from 'react'
import { Button, StickyBottom, TextLink } from '@/components/ui'
import { useNow } from '@/hooks/useNow'
import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'
import { startNextRound } from '@/services/gameFlow'
import { setReady } from '@/services/players'
import { isOnline } from '@/services/presence'
import { roundKey } from '@/services/refs'

/** Botão "Estou pronto" entre rodadas. A próxima começa quando todos tocam. */
export function ReadyBar({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const gr = roundKey(room)
  const now = useNow(1000)
  const [pending, setPending] = useState(false)
  const [forcing, setForcing] = useState(false)
  const active = state.players.filter((p) => isOnline(p, now))
  const ready = active.filter((p) => p.readyFor === gr)
  const meReady = pending || state.me?.readyFor === gr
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
    } catch {
      /* o motor do anfitrião segue tentando */
    } finally {
      setForcing(false)
    }
  }

  return (
    <StickyBottom>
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
        <TextLink onClick={forceNext} disabled={forcing}>
          Não esperar os outros
        </TextLink>
      )}
    </StickyBottom>
  )
}
