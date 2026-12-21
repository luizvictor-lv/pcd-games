import { useEffect, useState } from 'react'
import { Spinner } from '@/components/ui'
import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'
import { friendlyError } from '@/services/errors'
import { saveMove } from '@/services/moves'

export function CluePhase({ state, uid, sent, onError }: { state: RoomState; uid: string; sent: string; onError: (e: string | null) => void }) {
  const room = state.room!
  const [clue, setClue] = useState(sent)
  const [busy, setBusy] = useState(false)
  useEffect(() => setClue((c) => c || sent), [sent])
  const total = state.players.length
  const done = state.moves.filter((m) => String(m.data.clue ?? '').trim()).length

  async function send() {
    const v = clue.trim().slice(0, 30)
    if (!v) return
    setBusy(true)
    try {
      await saveMove(room, uid, { clue: v })
      sfx.ready()
    } catch (e) {
      onError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card flex flex-col gap-3 p-4">
      <label htmlFor="clue" className="font-bold">
        Sua dica (uma palavra)
      </label>
      <div className="flex gap-2">
        <input
          id="clue"
          value={clue}
          maxLength={30}
          onChange={(e) => setClue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Ex.: pedra"
          className="field"
          autoComplete="off"
        />
        <button onClick={send} disabled={busy || !clue.trim()} className="btn btn-sun !w-auto px-4" aria-label="Enviar dica">
          {busy ? <Spinner small /> : sent && sent === clue.trim() ? '✓' : 'Enviar'}
        </button>
      </div>
      <p className="text-sm text-soft">
        {done} de {total} já mandaram. Quem estiver junto pode falar a dica em voz alta também.
      </p>
    </div>
  )
}
