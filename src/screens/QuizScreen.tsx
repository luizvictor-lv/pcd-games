import { useEffect, useRef, useState } from 'react'
import { Button, Card, ErrorBanner, Spinner, TimerBar } from '../components/ui'
import { Scoreboard } from '../components/Scoreboard'
import { useNow } from '../hooks/useNow'
import { friendlyError, roundKey, startNextRound, submitQuizAnswer } from '../services/gameService'
import { tap } from '../lib/haptics'
import type { QuizPayload } from '../types'
import type { RoomState } from '../hooks/useRoomState'

const LETTERS = ['A', 'B', 'C', 'D']
const BADGES = ['bg-sky', 'bg-sun', 'bg-mint', 'bg-coral']
const AUTO_NEXT_MS = 9000

export function QuizScreen({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const payload = room.currentPayload as QuizPayload | null
  const now = useNow()
  const [picked, setPicked] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const gr = roundKey(room)

  // Zera a escolha a cada pergunta
  useEffect(() => {
    setPicked(null)
    setError(null)
  }, [gr])

  const myAnswer = state.quizAnswers.find((a) => a.playerId === uid)
  const chosen = myAnswer?.selectedOption ?? picked
  const reveal = room.status === 'reveal'
  const timeUp = room.endsAt != null && now >= room.endsAt

  async function answer(i: number) {
    if (chosen != null || reveal || timeUp || sending) return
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

  // Anfitrião: avança sozinho depois de alguns segundos na revelação
  const advanced = useRef<string | null>(null)
  const [nextBusy, setNextBusy] = useState(false)
  async function next() {
    if (advanced.current === gr) return
    advanced.current = gr
    setNextBusy(true)
    try {
      await startNextRound(room)
    } catch (e) {
      advanced.current = null
      setError(friendlyError(e))
    } finally {
      setNextBusy(false)
    }
  }
  useEffect(() => {
    if (!state.isHost || !reveal) return
    const t = setTimeout(next, AUTO_NEXT_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isHost, reveal, gr])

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
  const isLast = room.currentRound >= room.config.rounds

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-paper/85">
          Pergunta {room.currentRound} de {room.config.rounds}
        </span>
        {payload.reformulated && <span className="text-sm font-semibold text-paper/70">✨ reescrita pela IA</span>}
      </div>
      {!reveal && <TimerBar endsAt={room.endsAt} durationMs={room.durationMs} now={now} />}

      <div className="card animate-pop p-5" key={gr}>
        <h2 className="text-2xl leading-tight font-extrabold text-balance">{payload.question}</h2>
        {reveal && payload.reference && <p className="mt-2 font-medium text-soft">📜 {payload.reference}</p>}
      </div>

      <div className="flex flex-col gap-3">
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
              disabled={chosen != null || reveal || timeUp}
              className={`btn !justify-start !min-h-16 gap-3 text-left text-lg disabled:!opacity-100 ${bg} ${dim ? '!opacity-45' : ''}`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[2.5px] border-ink font-extrabold text-ink ${BADGES[i % 4]}`}>
                {LETTERS[i]}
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

      {reveal && (
        <>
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
          {state.isHost ? (
            <Button onClick={next} loading={nextBusy}>
              {isLast ? 'Ver o resultado final' : 'Próxima pergunta'}
            </Button>
          ) : (
            <p className="text-center font-semibold text-paper/85">A próxima pergunta já vem…</p>
          )}
        </>
      )}
    </div>
  )
}
