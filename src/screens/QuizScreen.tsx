import { useEffect, useRef, useState } from 'react'
import { Card, ErrorBanner, Spinner, TimerBar } from '../components/ui'
import { Scoreboard } from '../components/Scoreboard'
import { ReadyBar } from '../components/ReadyBar'
import { useNow } from '../hooks/useNow'
import { friendlyError, reportQuestion, roundKey, submitQuizAnswer } from '../services/gameService'
import { tap } from '../lib/haptics'
import { sfx } from '../lib/sound'
import { useCountdownTicks } from '../hooks/useCountdownTicks'
import type { QuizPayload } from '../types'
import type { RoomState } from '../hooks/useRoomState'

const LETTERS = ['A', 'B', 'C', 'D']
const BADGES = ['bg-sky', 'bg-sun', 'bg-mint', 'bg-coral']

export function QuizScreen({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const payload = room.currentPayload as QuizPayload | null
  const now = useNow()
  const [picked, setPicked] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<'idle' | 'confirm' | 'sending' | 'done'>('idle')
  const gr = roundKey(room)

  // Zera a escolha a cada pergunta
  useEffect(() => {
    setPicked(null)
    setError(null)
    setReport('idle')
  }, [gr])

  async function sendReport() {
    setReport('sending')
    try {
      await reportQuestion(room, uid)
      setReport('done')
    } catch (e) {
      setReport('confirm')
      setError(friendlyError(e))
    }
  }

  const myAnswer = state.quizAnswers.find((a) => a.playerId === uid)
  const chosen = myAnswer?.selectedOption ?? picked
  const reveal = room.status === 'reveal'
  const timeUp = room.endsAt != null && now >= room.endsAt
  // Alternativas ficam travadas nos primeiros segundos da pergunta
  const opensAt = room.status === 'playing' ? room.startedAt : null
  const waiting = opensAt != null && now < opensAt
  const waitLeft = waiting ? Math.ceil((opensAt - now) / 1000) : 0
  useCountdownTicks(room.endsAt, now, room.status === 'playing' && chosen == null)

  // Som de acerto/erro quando a resposta é revelada
  const played = useRef(false)
  useEffect(() => {
    if (!reveal || played.current) return
    if (myAnswer && myAnswer.isCorrect === undefined) return // resultado ainda chegando
    played.current = true
    if (myAnswer?.isCorrect) sfx.correct()
    else sfx.wrong()
  }, [reveal, myAnswer?.isCorrect])

  async function answer(i: number) {
    if (chosen != null || reveal || timeUp || sending || waiting) return
    tap()
    setPicked(i)
    setSending(true)
    try {
      await submitQuizAnswer(room, uid, i)
    } catch (e) {
      setPicked(null)
      setError(friendlyError(e))
    } finally {
      setSending(false)
    }
  }

  if (!payload) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 font-semibold">
        <Spinner />
        Preparando a pergunta…
      </div>
    )
  }

  const correct = payload.correct
  const deltas = Object.fromEntries(state.quizAnswers.map((a) => [a.playerId, a.points ?? 0]))
  const answeredCount = state.quizAnswers.length

  return (
    <div
      className={`mx-auto flex w-full flex-col gap-4 ${reveal ? 'max-w-3xl lg:grid lg:max-w-none lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-8' : 'max-w-3xl'}`}
    >
      <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-paper/85">
          {payload.variant === 'verdade' ? 'Frase' : payload.variant === 'versiculo' ? 'Versículo' : 'Pergunta'} {room.currentRound} de {room.config.rounds}
        </span>
      </div>
      {!reveal &&
        (waiting ? (
          <div className="flex h-11 items-center justify-center gap-2 font-extrabold text-paper" aria-live="polite">
            Prepare-se… <span className="chip animate-pop bg-sun text-ink" key={waitLeft}>{waitLeft}</span>
          </div>
        ) : (
          <TimerBar endsAt={room.endsAt} durationMs={room.durationMs} now={now} />
        ))}

      <div className="card animate-pop p-5 md:p-7" key={gr}>
        {payload.variant === 'verdade' && <p className="mb-1 text-sm font-semibold text-soft">Está na Bíblia?</p>}
        {payload.variant === 'versiculo' && <p className="mb-1 text-sm font-semibold text-soft">Complete o versículo</p>}
        <h2 className="text-2xl leading-tight font-extrabold text-balance md:text-3xl lg:text-4xl">
          {payload.variant === 'versiculo' ? `“${payload.question} …”` : payload.question}
        </h2>
        {reveal && (payload.reference || payload.explain) && (
          <div className="animate-pop mt-3 flex flex-col gap-1.5 rounded-xl bg-paper-2 px-3 py-2.5">
            {payload.reference && (
              <p className="font-bold">
                📖 Está em <span className="whitespace-nowrap">{payload.reference}</span>
              </p>
            )}
            {payload.explain && <p className="font-medium text-soft">💡 {payload.explain}</p>}
          </div>
        )}
        {reveal && (
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-sm">
            {report === 'idle' && (
              <button onClick={() => setReport('confirm')} className="font-semibold text-soft underline underline-offset-2">
                ⚠️ Viu algum erro nesta pergunta?
              </button>
            )}
            {(report === 'confirm' || report === 'sending') && (
              <>
                <span className="font-semibold">Tirar esta pergunta do jogo?</span>
                <button onClick={sendReport} disabled={report === 'sending'} className="chip bg-coral text-paper disabled:opacity-60">
                  {report === 'sending' ? 'Enviando…' : 'Sim, tem erro'}
                </button>
                <button onClick={() => setReport('idle')} className="chip bg-paper">
                  Não
                </button>
              </>
            )}
            {report === 'done' && <span className="font-semibold text-[#138a4b]">Obrigado! Ela não volta mais. ✓</span>}
          </div>
        )}
      </div>

      <div className={`grid gap-3 md:grid-cols-2 transition-opacity duration-300 ${waiting ? 'pointer-events-none opacity-40' : ''}`} aria-busy={waiting}>
        {payload.options.map((opt, i) => {
          const isChosen = chosen === i
          const isRight = reveal && correct === i
          const isWrongPick = reveal && isChosen && correct !== i
          const dim = (reveal && !isRight && !isWrongPick) || (!reveal && chosen != null && !isChosen)
          const bg = isRight ? 'bg-mint' : isWrongPick ? 'bg-coral !text-paper' : isChosen ? 'bg-sun' : 'bg-paper'
          return (
            <button
              key={i}
              onClick={() => answer(i)}
              disabled={chosen != null || reveal || timeUp || waiting}
              className={`btn !justify-start !min-h-16 gap-3 text-left text-lg md:!min-h-20 md:text-xl disabled:!opacity-100 ${bg} ${dim ? '!opacity-45' : ''}`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[2.5px] border-ink font-extrabold text-ink ${payload.variant === 'verdade' ? (i === 0 ? 'bg-mint' : 'bg-coral') : BADGES[i % 4]}`}
              >
                {payload.variant === 'verdade' ? (i === 0 ? '✓' : '✗') : LETTERS[i]}
              </span>
              <span className="flex-1 break-words">{opt}</span>
              {isRight && <span className="text-xl" aria-label="correta">✔</span>}
              {isWrongPick && <span className="text-xl" aria-label="errada">✘</span>}
            </button>
          )
        })}
      </div>

      <ErrorBanner message={error} onClose={() => setError(null)} />

      {!reveal && (
        <p className="text-center font-semibold text-paper/85">
          {chosen != null ? 'Resposta enviada. ' : ''}
          {answeredCount} de {state.players.length} já responderam
        </p>
      )}
      </div>

      {reveal && (
        <div className="flex flex-col gap-4 lg:sticky lg:top-4">
          <div className={`card p-4 text-center ${myAnswer?.isCorrect ? '!bg-mint' : ''}`}>
            {myAnswer?.isCorrect ? (
              <p className="text-2xl font-extrabold">Acertou! +{myAnswer.points} pontos</p>
            ) : myAnswer ? (
              <p className="text-xl font-extrabold">Não foi dessa vez</p>
            ) : (
              <p className="text-xl font-extrabold">O tempo acabou antes da sua resposta</p>
            )}
          </div>
          <Card>
            <h3 className="mb-3 text-lg font-extrabold">Placar</h3>
            <Scoreboard players={state.players} meId={uid} hostUid={room.hostUid} deltas={deltas} limit={8} />
          </Card>
          <ReadyBar state={state} uid={uid} />
        </div>
      )}
    </div>
  )
}
