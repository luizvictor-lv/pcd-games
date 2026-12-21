import { useState } from 'react'
import { HeroCard } from '@/components/ui'
import { ANS_COLOR, ANS_LABEL, type Ans } from '@/games/quemsou/answers'
import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'
import { friendlyError } from '@/services/errors'
import { saveMove } from '@/services/moves'

export function GuesserPanel({
  state,
  uid,
  questions,
  guesses,
  tally,
  onError,
}: {
  state: RoomState
  uid: string
  questions: string[]
  guesses: string[]
  tally: (i: number) => Record<Ans, number>
  onError: (e: string | null) => void
}) {
  const room = state.room!
  const [q, setQ] = useState('')
  const [guess, setGuess] = useState('')
  const [busy, setBusy] = useState(false)

  async function ask() {
    const v = q.trim().slice(0, 120)
    if (!v) return
    setBusy(true)
    try {
      await saveMove(room, uid, { questions: [...questions, v], guesses })
      setQ('')
      sfx.tap()
    } catch (e) {
      onError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }
  async function tryGuess() {
    const v = guess.trim().slice(0, 40)
    if (!v || guesses.length >= 3) return
    setBusy(true)
    try {
      await saveMove(room, uid, { questions, guesses: [...guesses, v] })
      setGuess('')
      sfx.ready()
    } catch (e) {
      onError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }
  async function giveUp() {
    try {
      await saveMove(room, uid, { questions, guesses, giveUp: true })
    } catch (e) {
      onError(friendlyError(e))
    }
  }

  return (
    <>
      <HeroCard tone="sun">
        <span className="text-5xl">❓</span>
        <p className="text-2xl font-extrabold">Quem é você?</p>
        <p className="font-semibold">Todo mundo sabe, menos você. Faça perguntas de sim ou não, falando ou digitando.</p>
      </HeroCard>

      <div className="card flex flex-col gap-3 p-4">
        <label htmlFor="q" className="font-bold">
          Pergunta para a turma
        </label>
        <div className="flex gap-2">
          <input id="q" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ask()} placeholder="Ex.: Sou do Antigo Testamento?" className="field" autoComplete="off" maxLength={120} />
          <button onClick={ask} disabled={busy || !q.trim()} className="btn btn-sun !w-auto px-4">
            Perguntar
          </button>
        </div>
        {questions.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {questions.map((text, i) => {
              const t = tally(i)
              return (
                <li key={i} className="card-flat flex flex-col gap-1 px-3 py-2">
                  <span className="font-semibold">{text}</span>
                  <span className="flex gap-1.5 text-sm font-bold">
                    {(Object.keys(t) as Ans[]).map((a) =>
                      t[a] ? (
                        <span key={a} className={`rounded-md border-2 border-ink px-2 ${ANS_COLOR[a]}`}>
                          {ANS_LABEL[a]} {t[a]}
                        </span>
                      ) : null,
                    )}
                    {!t.sim && !t.nao && !t.talvez && <span className="text-soft">Esperando respostas…</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="card flex flex-col gap-3 p-4">
        <label htmlFor="guess" className="font-bold">
          Já sabe? Chute quem você é ({3 - guesses.length} {3 - guesses.length === 1 ? 'chance' : 'chances'})
        </label>
        <div className="flex gap-2">
          <input id="guess" value={guess} onChange={(e) => setGuess(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && tryGuess()} placeholder="Ex.: Moisés" className="field" autoComplete="off" maxLength={40} disabled={guesses.length >= 3} />
          <button onClick={tryGuess} disabled={busy || !guess.trim() || guesses.length >= 3} className="btn btn-coral !w-auto px-4">
            Chutar
          </button>
        </div>
        {guesses.length > 0 && <p className="text-sm font-semibold text-[#d22f2f]">Não é: {guesses.join(', ')}</p>}
        <button onClick={giveUp} className="self-center text-sm font-bold text-soft underline">
          Desistir desta rodada
        </button>
      </div>
    </>
  )
}
