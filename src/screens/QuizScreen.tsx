import { useEffect, useRef, useState } from 'react'
import { Button, Card, ErrorBanner, Spinner, TimerBar } from '../components/ui'
import { Scoreboard } from '../components/Scoreboard'
import { useNow } from '../hooks/useNow'
import { friendlyError, roundKey, startNextRound, submitQuizAnswer } from '../services/gameService'
import { tap } from '../lib/haptics'
import type { QuizPayload } from '../types'
import type { RoomState } from '../hooks/useRoomState'

const COLORS = ['bg-opt-a', 'bg-opt-b', 'bg-opt-c', 'bg-opt-d']
const SHAPES = ['▲', '◆', '●', '■']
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
      <div className="flex flex-col items-center gap-3 py-16 text-muted">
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
      {!reveal && <TimerBar endsAt={room.endsAt} durationMs={room.durationMs} now={now} />}

      <Card className="animate-pop" key={gr}>
        <p className="text-xs font-bold uppercase tracking-wider text-muted">
          Pergunta {room.currentRound} de {room.config.rounds}
          {payload.reformulated && ' · ✨ reformulada'}
        </p>
        <h2 className="mt-2 text-xl leading-snug font-black">{payload.question}</h2>
        {reveal && payload.reference && <p className="mt-2 text-sm text-muted">📜 {payload.reference}</p>}
      </Card>

      <div className="grid grid-cols-1 gap-3">
        {payload.options.map((opt, i) => {
          const isChosen = chosen === i
          const isRight = reveal && correct === i
          const isWrongPick = reveal && isChosen && correct !== i
          const dim = (reveal && !isRight && !isChosen) || (!reveal && chosen != null && !isChosen)
          return (
            <button
              key={i}
              onClick={() => answer(i)}
              disabled={chosen != null || reveal || timeUp}
              className={`relative flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 text-left text-lg font-extrabold text-white shadow-md transition active:scale-[.98] ${COLORS[i % 4]} ${dim ? 'opacity-35' : ''} ${isChosen && !reveal ? 'ring-4 ring-white' : ''} ${isRight ? 'ring-4 ring-ok' : ''}`}
            >
              <span className="text-xl opacity-80">{SHAPES[i % 4]}</span>
              <span className="flex-1 break-words">{opt}</span>
              {isRight && <span className="text-2xl">✅</span>}
              {isWrongPick && <span className="text-2xl">❌</span>}
            </button>
          )
        })}
      </div>

      <ErrorBanner message={error} onClose={() => setError(null)} />

      {!reveal && (
        <p className="text-center text-sm font-bold text-muted">
          {chosen != null ? 'Resposta enviada! ' : ''}
          {answeredCount}/{state.players.length} responderam
        </p>
      )}

      {reveal && (
        <>
          <Card className="text-center">
            {myAnswer?.isCorrect ? (
              <p className="text-2xl font-black text-ok">+{myAnswer.points} pontos! 🎉</p>
            ) : myAnswer ? (
              <p className="text-xl font-black text-bad">Errou essa 😅</p>
            ) : (
              <p className="text-xl font-black text-muted">Não respondeu a tempo ⏰</p>
            )}
          </Card>
          <Card>
            <h3 className="mb-3 font-black">Placar</h3>
            <Scoreboard players={state.players} meId={uid} hostUid={room.hostUid} deltas={deltas} limit={8} />
          </Card>
          {state.isHost ? (
            <Button onClick={next} loading={nextBusy}>
              {isLast ? 'Ver resultado final' : 'Próxima pergunta'}
            </Button>
          ) : (
            <p className="text-center text-sm font-bold text-muted">A próxima pergunta já vem…</p>
          )}
        </>
      )}
    </div>
  )
}
