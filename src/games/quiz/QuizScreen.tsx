import { useEffect, useState } from 'react'
import { HostNextBar } from '@/components/game/HostNextBar'
import { ReadyBar } from '@/components/game/ReadyBar'
import { RoundHeader } from '@/components/game/RoundHeader'
import { RoundTimer } from '@/components/game/RoundTimer'
import { ScoreCard } from '@/components/game/ScoreCard'
import { ErrorBanner } from '@/components/ui'
import { AnswerResult } from '@/games/quiz/AnswerResult'
import { DoubleBanner } from '@/games/quiz/DoubleBanner'
import { JokeList } from '@/games/quiz/JokeList'
import { OptionButton } from '@/games/quiz/OptionButton'
import { QuestionCard } from '@/games/quiz/QuestionCard'
import { ReportQuestion } from '@/games/quiz/ReportQuestion'
import { submitQuizAnswer } from '@/games/quiz/actions'
import { jokesNow } from '@/games/quiz/jokes'
import { optionLook } from '@/games/quiz/optionLook'
import { VARIANTS } from '@/games/quiz/variants'
import type { GameScreenProps } from '@/games/types'
import { useCountdownTicks } from '@/hooks/useCountdownTicks'
import { useNow } from '@/hooks/useNow'
import { tap } from '@/lib/haptics'
import { sfx } from '@/lib/sound'
import { friendlyError } from '@/services/errors'
import { leadSeconds } from '@/services/timing'
import type { QuizPayload } from '@/types'

/** Tela dos jogos de pergunta: Quiz Bíblico, Verdade ou Mentira e Complete o versículo. */
export function QuizScreen({ state, uid }: GameScreenProps) {
  const room = state.room!
  const payload = room.currentPayload as QuizPayload
  const teaching = !!payload.teacher && payload.teacher === uid
  const playing = state.players.filter((p) => p.id !== payload.teacher)
  const now = useNow()
  const [picked, setPicked] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reveal = room.status === 'reveal'
  const chosen = state.quizAnswers.find((a) => a.playerId === uid)?.selectedOption ?? picked
  const result = payload.results?.[uid]
  const waitLeft = leadSeconds(room, now)
  const timeUp = room.endsAt != null && now >= room.endsAt
  const locked = teaching || chosen != null || reveal || timeUp || waitLeft > 0
  useCountdownTicks(room.endsAt, now, room.status === 'playing' && chosen == null && !teaching)

  // Som de acerto/erro quando a resposta é revelada
  const right = !!result?.ok
  useEffect(() => {
    if (!reveal || teaching) return
    if (right) sfx.correct()
    else sfx.wrong()
  }, [reveal, right, teaching])

  async function answer(i: number) {
    if (locked) return
    tap()
    setPicked(i)
    try {
      await submitQuizAnswer(room, uid, i)
    } catch (e) {
      setPicked(null)
      setError(friendlyError(e))
    }
  }

  const deltas = Object.fromEntries(Object.entries(payload.results ?? {}).map(([id, r]) => [id, r.points]))

  return (
    <div
      className={`mx-auto flex w-full flex-col gap-4 ${reveal ? 'max-w-3xl lg:grid lg:max-w-none lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-8' : 'max-w-3xl'}`}
    >
      <div className="flex flex-col gap-4">
        <RoundHeader room={room} label={VARIANTS[payload.variant ?? 'quiz'].label} />
        {payload.double && <DoubleBanner fresh={waitLeft > 0} compact={reveal} />}
        {/* No topo, para o botão "Pronto" nunca cobrir o resultado */}
        {reveal && teaching && (
          <div role="status" className="card animate-pop px-4 py-3 text-center">
            <p className="text-lg font-extrabold">
              {Object.values(payload.results ?? {}).filter((r) => r.ok).length} de {playing.length} acertaram
            </p>
            <p className="font-semibold text-soft">
              Resposta certa: <strong className="text-ink">{payload.options[payload.correct ?? -1]}</strong>
            </p>
          </div>
        )}
        {reveal && !teaching && (
          <AnswerResult
            answered={chosen != null}
            result={result}
            correctText={payload.correct != null ? payload.options[payload.correct] : undefined}
          />
        )}
        {reveal && <JokeList jokes={jokesNow(payload, state.players, uid, room.game, room.currentRound)} uid={uid} />}
        {!reveal && <RoundTimer room={room} now={now} waitLeft={waitLeft} />}
        <QuestionCard payload={payload} reveal={reveal}>
          {reveal && payload.variant !== 'licao' && <ReportQuestion room={room} uid={uid} onError={setError} />}
        </QuestionCard>

        <div
          className={`grid gap-3 transition-opacity duration-300 md:grid-cols-2 ${waitLeft ? 'pointer-events-none opacity-40' : ''}`}
          aria-busy={waitLeft > 0}
        >
          {payload.options.map((text, i) => (
            <OptionButton
              key={i}
              index={i}
              text={text}
              isTrueFalse={payload.variant === 'verdade'}
              look={optionLook(i, chosen, reveal, payload.correct)}
              disabled={locked}
              onClick={() => answer(i)}
            />
          ))}
        </div>

        <ErrorBanner message={error} onClose={() => setError(null)} />
        {!reveal && (
          <p className="text-center font-semibold text-paper/85">
            {teaching && 'Você conduz: a classe está respondendo. '}
            {chosen != null && 'Resposta enviada. '}
            {/* Só o anfitrião recebe as respostas de todos (economia de leituras) */}
            {state.isHost
              ? `${state.quizAnswers.length} de ${playing.length} já responderam`
              : chosen != null && 'Esperando os outros…'}
          </p>
        )}
      </div>

      {reveal && (
        // "contents" no celular: o botão "Pronto" fica preso embaixo da tela inteira, não só desta coluna
        <div className="contents lg:sticky lg:top-4 lg:flex lg:flex-col lg:gap-4">
          <ScoreCard state={{ ...state, players: playing }} uid={uid} deltas={deltas} limit={8} />
          {payload.variant === 'licao' ? <HostNextBar state={state} /> : <ReadyBar state={state} uid={uid} />}
        </div>
      )}
    </div>
  )
}
