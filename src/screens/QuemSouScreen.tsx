import { useEffect, useState } from 'react'
import { Button, Card, ErrorBanner, Spinner, TimerBar } from '../components/ui'
import { Scoreboard } from '../components/Scoreboard'
import { ReadyBar } from '../components/ReadyBar'
import { useNow } from '../hooks/useNow'
import { useCountdownTicks } from '../hooks/useCountdownTicks'
import { friendlyError, saveMove } from '../services/gameService'
import { sfx } from '../lib/sound'
import type { QuemSouPayload } from '../types'
import type { RoomState } from '../hooks/useRoomState'

type Ans = 'sim' | 'nao' | 'talvez'
const ANS_LABEL: Record<Ans, string> = { sim: 'Sim', nao: 'Não', talvez: 'Talvez' }
const ANS_COLOR: Record<Ans, string> = { sim: 'bg-mint', nao: 'bg-coral text-paper', talvez: 'bg-sun' }

export function QuemSouScreen({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const payload = room.currentPayload as QuemSouPayload
  const now = useNow()
  const [error, setError] = useState<string | null>(null)
  const guesser = state.players.find((p) => p.id === payload.guesserId)
  const isGuesser = payload.guesserId === uid
  const g = state.moves.find((m) => m.playerId === payload.guesserId)?.data ?? {}
  const questions = Array.isArray(g.questions) ? (g.questions as string[]) : []
  const guesses = Array.isArray(g.guesses) ? (g.guesses as string[]) : []
  useCountdownTicks(room.endsAt, now, room.status === 'playing', 10)

  // Contagem de respostas por pergunta
  const tally = (i: number) => {
    const t: Record<Ans, number> = { sim: 0, nao: 0, talvez: 0 }
    for (const m of state.moves) {
      if (m.playerId === payload.guesserId) continue
      const a = (m.data.answers as Record<string, Ans> | undefined)?.[String(i)]
      if (a) t[a]++
    }
    return t
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-paper/85">
          Rodada {room.currentRound} de {room.config.rounds}
        </span>
        <span className="chip bg-sun text-ink">
          {guesser?.avatar ?? '🙂'} {isGuesser ? 'Sua vez' : `Vez de ${guesser?.nickname ?? '…'}`}
        </span>
      </div>

      {room.status === 'playing' && (
        <>
          <TimerBar endsAt={room.endsAt} durationMs={room.durationMs} now={now} />
          {isGuesser ? (
            <GuesserPanel state={state} uid={uid} questions={questions} guesses={guesses} tally={tally} onError={setError} />
          ) : (
            <HelperPanel state={state} uid={uid} questions={questions} guesses={guesses} guesserName={guesser?.nickname ?? 'Quem adivinha'} onError={setError} />
          )}
        </>
      )}

      {room.status === 'reveal' && (
        <>
          <RevealCard payload={payload} isGuesser={isGuesser} guesserName={guesser?.nickname ?? '?'} />
          <Card>
            <h3 className="mb-3 text-lg font-extrabold">Placar</h3>
            <Scoreboard players={state.players} meId={uid} hostUid={room.hostUid} />
          </Card>
          <ReadyBar state={state} uid={uid} />
        </>
      )}
      <ErrorBanner message={error} onClose={() => setError(null)} />
    </div>
  )
}

function GuesserPanel({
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
      <div className="card animate-pop flex flex-col items-center gap-1 p-5 text-center !bg-sun">
        <span className="text-5xl">❓</span>
        <p className="text-2xl font-extrabold">Quem é você?</p>
        <p className="font-semibold">Todo mundo sabe, menos você. Faça perguntas de sim ou não, falando ou digitando.</p>
      </div>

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

function HelperPanel({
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
    return (
      <div className="card flex items-center gap-3 p-4 font-semibold">
        <Spinner small /> Distribuindo as cartas…
      </div>
    )
  }

  return (
    <>
      <div className="card animate-pop flex flex-col items-center gap-1 p-5 text-center !bg-sun">
        <span className="text-sm font-semibold">{guesserName} precisa descobrir que é</span>
        <span className="text-4xl font-extrabold">{card.character}</span>
        {card.tip && <span className="text-sm font-semibold">{card.tip}</span>}
        <span className="mt-1 text-xs font-semibold">Não deixe {guesserName} ver sua tela!</span>
      </div>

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

function RevealCard({ payload, isGuesser, guesserName }: { payload: QuemSouPayload; isGuesser: boolean; guesserName: string }) {
  useEffect(() => {
    if (payload.guessedRight) sfx.correct()
    else sfx.wrong()
  }, [payload.guessedRight])
  return (
    <div className={`card animate-pop flex flex-col items-center gap-1 p-5 text-center ${payload.guessedRight ? '!bg-mint' : '!bg-coral !text-paper'}`}>
      <p className="text-lg font-semibold">{isGuesser ? 'Você era' : `${guesserName} era`}</p>
      <p className="text-4xl font-extrabold">{payload.character}</p>
      <p className="mt-1 text-xl font-extrabold">
        {payload.guessedRight ? `Acertou! +${payload.points ?? 0} pontos 🎉` : 'Não foi dessa vez 😅'}
      </p>
      {payload.guessedRight && !isGuesser && <p className="text-sm font-semibold">Quem respondeu as perguntas ganhou +50.</p>}
    </div>
  )
}
