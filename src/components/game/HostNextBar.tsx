import { useState } from 'react'
import { Button, StickyBottom } from '@/components/ui'
import type { RoomState } from '@/hooks/useRoomState'
import { startNextRound } from '@/services/gameFlow'

/** Entre rodadas, quando só o anfitrião passa (ex.: professor comentando a resposta). */
export function HostNextBar({ state }: { state: RoomState }) {
  const room = state.room!
  const [busy, setBusy] = useState(false)
  if (!state.isHost) {
    return <p className="py-2 text-center font-semibold text-paper/85">O professor passa para a próxima.</p>
  }
  async function next() {
    setBusy(true)
    try {
      await startNextRound(room)
    } catch {
      setBusy(false)
    }
  }
  return (
    <StickyBottom>
      <Button onClick={next} loading={busy}>
        {room.currentRound >= room.config.rounds ? 'Ver o resultado' : 'Próxima pergunta'}
      </Button>
    </StickyBottom>
  )
}
