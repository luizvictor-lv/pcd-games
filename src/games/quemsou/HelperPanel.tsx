import { useEffect, useState } from 'react'
import { DealingCard } from '@/components/game/DealingCard'
import { Button, HeroCard } from '@/components/ui'
import { ANS_COLOR, ANS_LABEL, type Ans } from '@/games/quemsou/answers'
import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'
import { friendlyError } from '@/services/errors'
import { saveMove } from '@/services/moves'

export function HelperPanel({
  state,
  uid,
  questions,
  guesses,
  guesserName,
  onError,
}: {
  state: RoomState
  uid: string
  questions: string[]
  guesses: string[]
  guesserName: string
  onError: (e: string | null) => void
}) {
  const room = state.room!
  const card = state.myCard
  const mine = state.moves.find((m) => m.playerId === uid)?.data ?? {}
  const [answers, setAnswers] = useState<Record<string, Ans>>((mine.answers as Record<string, Ans>) ?? {})
  useEffect(() => {
    if (mine.answers) setAnswers((cur) => ({ ...(mine.answers as Record<string, Ans>), ...cur }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(mine.answers ?? {})])

  async function answer(i: number, a: Ans) {
    const next = { ...answers, [String(i)]: a }
    setAnswers(next)
    sfx.tap()
    try {
      await saveMove(room, uid, { answers: next })
    } catch (e) {
      onError(friendlyError(e))
    }
  }
  async function confirm() {
    try {
      sfx.ready()
      await saveMove(room, uid, { answers, confirm: true })
    } catch (e) {
      onError(friendlyError(e))
    }
  }

  if (!card) {
    return <DealingCard />
  }

  return (
    <>
      <HeroCard tone="sun">
        <span className="text-sm font-semibold">{guesserName} precisa descobrir que é</span>
        <span className="text-4xl font-extrabold">{card.character}</span>
        {card.tip && <span className="text-sm font-semibold">{card.tip}</span>}
        <span className="mt-1 text-xs font-semibold">Não deixe {guesserName} ver sua tela!</span>
      </HeroCard>

      <div className="card flex flex-col gap-3 p-4">
        <p className="font-bold">Perguntas de {guesserName}</p>
        {questions.length === 0 ? (
          <p className="text-soft">Quando aparecerem perguntas digitadas, responda aqui. Se estiverem juntos, respondam falando.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {questions.map((text, i) => (
              <li key={i} className="card-flat flex flex-col gap-2 px-3 py-2">
                <span className="font-semibold">{text}</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(ANS_LABEL) as Ans[]).map((a) => (
                    <button
                      key={a}
                      onClick={() => answer(i, a)}
                      className={`rounded-lg border-2 border-ink py-1.5 text-sm font-bold ${answers[String(i)] === a ? ANS_COLOR[a] : 'bg-paper'}`}
                    >
                      {ANS_LABEL[a]}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
        {guesses.length > 0 && <p className="text-sm font-semibold text-[#d22f2f]">Chutes errados: {guesses.join(', ')}</p>}
      </div>

      <Button variant="secondary" onClick={confirm} disabled={mine.confirm === true}>
        {mine.confirm === true ? 'Confirmado ✓' : `${guesserName} falou o nome certo`}
      </Button>
    </>
  )
}
