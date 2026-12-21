import { useRef, useState } from 'react'
import { TECLA_LETTERS } from '@/games/tecla/actions'
import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'
import { firstLetter } from '@/lib/text'
import { friendlyError } from '@/services/errors'
import { saveMove } from '@/services/moves'
import type { TeclaPayload } from '@/types'

export function LetterBoard({
  state,
  uid,
  p,
  myTurn,
  onError,
}: {
  state: RoomState
  uid: string
  p: TeclaPayload
  myTurn: boolean
  onError: (e: string) => void
}) {
  const room = state.room!
  const [letter, setLetter] = useState<string | null>(null)
  const [word, setWord] = useState('')
  const [sent, setSent] = useState<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const typed = word.trim() ? firstLetter(word) : ''
  const mismatch = !!letter && !!typed && typed !== letter
  // 1º passo: escolher a letra
  function choose(l: string) {
    if (!myTurn || sent === p.turn || p.used.includes(l)) return
    sfx.tap()
    setLetter(l)
    if (word.trim() && firstLetter(word) !== l) setWord('')
    setTimeout(() => inputRef.current?.focus(), 30)
  }

  // 2º passo: digitar a palavra (opcional) e enviar
  async function send() {
    if (!myTurn || !letter || sent === p.turn) return
    if (mismatch) {
      onError(`"${word.trim()}" começa com ${typed}, não com ${letter}.`)
      return
    }
    sfx.ready()
    setSent(p.turn)
    try {
      await saveMove(room, uid, { plays: { [String(p.turn)]: { letter, word: word.trim().slice(0, 30) } } })
    } catch (e) {
      setSent(null)
      onError(friendlyError(e))
    }
  }

  return (
    <div className="card flex flex-col gap-3 p-4">
      {myTurn && (
        <p className="text-center font-bold">
          {letter ? `2. Diga ou digite: ${p.theme} com ${letter}` : '1. Toque numa letra livre'}
        </p>
      )}
      <div className="grid grid-cols-5 gap-2" role="group" aria-label="Letras">
        {TECLA_LETTERS.map((l) => {
          const used = p.used.includes(l)
          const chosen = myTurn && letter === l
          return (
            <button
              key={l}
              onClick={() => choose(l)}
              disabled={!myTurn || used || sent === p.turn}
              aria-label={used ? `${l}, já usada` : l}
              aria-pressed={chosen}
              className={`flex aspect-square items-center justify-center rounded-xl border-[2.5px] border-ink text-2xl font-extrabold transition ${
                used
                  ? 'bg-ink/10 text-ink/30 line-through'
                  : chosen
                    ? 'bg-sun shadow-[0_3px_0_var(--color-ink)] scale-105'
                    : myTurn
                      ? 'bg-paper shadow-[0_3px_0_var(--color-ink)] active:translate-y-0.5 active:shadow-none'
                      : 'bg-paper/70 text-ink/70'
              }`}
            >
              {l}
            </button>
          )
        })}
      </div>

      {myTurn && letter && (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input
              ref={inputRef}
              value={word}
              onChange={(e) => setWord(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              placeholder={`${letter}… (opcional)`}
              className={`field ${mismatch ? '!border-coral !bg-[#fff0f0]' : ''}`}
              autoComplete="off"
              maxLength={30}
              enterKeyHint="send"
              aria-label={`Palavra com ${letter}`}
            />
            <button onClick={send} disabled={sent === p.turn || mismatch} className="btn btn-sun !w-auto shrink-0 px-4">
              Enviar
            </button>
          </div>
          {mismatch ? (
            <p className="text-sm font-semibold text-[#d22f2f]">Essa palavra começa com {typed}. Troque a palavra ou toque na letra {typed}.</p>
          ) : (
            <p className="text-sm text-soft">Se estiverem juntos ou na call, pode só falar e tocar em Enviar.</p>
          )}
        </div>
      )}
      {!myTurn && p.current !== uid && <p className="text-center text-sm text-soft">Espere sua vez. Se a palavra de alguém não valer, toque em 👎 Não vale.</p>}
    </div>
  )
}
