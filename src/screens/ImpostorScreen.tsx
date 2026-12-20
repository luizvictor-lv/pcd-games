import { useEffect, useState } from 'react'
import { Card, ErrorBanner, Spinner, TimerBar } from '../components/ui'
import { Scoreboard } from '../components/Scoreboard'
import { ReadyBar } from '../components/ReadyBar'
import { useNow } from '../hooks/useNow'
import { useCountdownTicks } from '../hooks/useCountdownTicks'
import { friendlyError, saveMove } from '../services/gameService'
import { sfx } from '../lib/sound'
import { NO_ASSIST } from '../lib/noAssist'
import type { ImpostorPayload } from '../types'
import type { RoomState } from '../hooks/useRoomState'

export function ImpostorScreen({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const payload = room.currentPayload as ImpostorPayload
  const now = useNow()
  const card = state.myCard
  const mine = state.moves.find((m) => m.playerId === uid)?.data ?? {}
  const [error, setError] = useState<string | null>(null)
  useCountdownTicks(room.endsAt, now, room.status !== 'reveal')

  const nameOf = (id: string) => state.players.find((p) => p.id === id)
  const clues = state.players
    .map((p) => ({ p, clue: String(state.moves.find((m) => m.playerId === p.id)?.data.clue ?? '').trim() }))
    .filter((x) => x.clue)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-paper/85">
          Rodada {room.currentRound} de {room.config.rounds}
        </span>
        <span className="chip bg-sun text-ink">Tema: {payload.category}</span>
      </div>
      {room.status !== 'reveal' && <TimerBar endsAt={room.endsAt} durationMs={room.durationMs} now={now} />}

      {room.status !== 'reveal' && <SecretCard card={card} />}

      {room.status === 'playing' && <CluePhase state={state} uid={uid} sent={String(mine.clue ?? '')} onError={setError} />}
      {room.status === 'voting' && (
        <VotePhase state={state} uid={uid} clues={clues} myVote={String(mine.vote ?? '')} onError={setError} />
      )}
      {room.status === 'reveal' && (
        <>
          <RevealImpostor payload={payload} uid={uid} impostorName={nameOf(payload.impostorId ?? '')?.nickname ?? '?'} impostorAvatar={nameOf(payload.impostorId ?? '')?.avatar} />
          <Card>
            <h3 className="mb-3 text-lg font-extrabold">Dicas da rodada</h3>
            <ul className="flex flex-col gap-1.5">
              {clues.map(({ p, clue }) => (
                <li key={p.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${p.id === payload.impostorId ? 'bg-coral text-paper' : 'bg-paper-2'}`}>
                  <span className="text-lg">{p.avatar ?? '🙂'}</span>
                  <span className="w-24 truncate font-semibold">{p.nickname}</span>
                  <span className="flex-1 truncate font-extrabold">{clue}</span>
                </li>
              ))}
            </ul>
          </Card>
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

/** Carta secreta: começa escondida para ninguém espiar a tela. */
function SecretCard({ card }: { card: RoomState['myCard'] }) {
  const [open, setOpen] = useState(false)
  if (!card) {
    return (
      <div className="card flex items-center gap-3 p-4 font-semibold">
        <Spinner small /> Distribuindo as cartas…
      </div>
    )
  }
  const isImpostor = card.role === 'impostor'
  return (
    <button
      onClick={() => {
        sfx.tap()
        setOpen((v) => !v)
      }}
      className={`card animate-pop flex min-h-36 flex-col items-center justify-center gap-1 p-5 text-center ${open && isImpostor ? '!bg-coral !text-paper' : open ? '!bg-sun' : ''}`}
      aria-label={open ? 'Esconder carta' : 'Mostrar carta'}
    >
      {!open ? (
        <>
          <span className="text-4xl">🂠</span>
          <span className="text-lg font-extrabold">Toque para ver sua carta</span>
          <span className="text-sm text-soft">Cuidado para ninguém espiar</span>
        </>
      ) : isImpostor ? (
        <>
          <span className="text-4xl">🤫</span>
          <span className="text-3xl font-extrabold">Você é o impostor!</span>
          <span className="font-semibold">Tema: {card.category}. Descubra a palavra pelas dicas e disfarce.</span>
        </>
      ) : (
        <>
          <span className="text-sm font-semibold">A palavra secreta é</span>
          <span className="text-4xl font-extrabold">{card.word}</span>
          <span className="text-sm font-semibold">Dê uma dica sem entregar demais. Um de vocês é o impostor.</span>
        </>
      )}
      {open && <span className="mt-1 text-xs font-semibold opacity-75">Toque para esconder</span>}
    </button>
  )
}

function CluePhase({ state, uid, sent, onError }: { state: RoomState; uid: string; sent: string; onError: (e: string | null) => void }) {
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
          {...NO_ASSIST}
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

function VotePhase({
  state,
  uid,
  clues,
  myVote,
  onError,
}: {
  state: RoomState
  uid: string
  clues: { p: RoomState['players'][number]; clue: string }[]
  myVote: string
  onError: (e: string | null) => void
}) {
  const room = state.room!
  const voted = state.moves.filter((m) => m.data.vote).length
  async function vote(target: string) {
    try {
      sfx.tap()
      await saveMove(room, uid, { vote: target })
    } catch (e) {
      onError(friendlyError(e))
    }
  }
  const others = state.players.filter((p) => p.id !== uid)
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xl font-extrabold">Quem é o impostor?</p>
      <div className="flex flex-col gap-2">
        {others.map((p) => {
          const clue = clues.find((c) => c.p.id === p.id)?.clue
          const chosen = myVote === p.id
          return (
            <button key={p.id} onClick={() => vote(p.id)} className={`btn !justify-start gap-3 text-left ${chosen ? 'btn-coral' : 'btn-paper'}`}>
              <span className="text-2xl">{p.avatar ?? '🙂'}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold">{p.nickname}</span>
                <span className={`block truncate text-sm ${chosen ? 'text-paper/90' : 'text-soft'}`}>{clue ? `Dica: ${clue}` : 'Não mandou dica'}</span>
              </span>
              {chosen && <span className="font-extrabold">Seu voto</span>}
            </button>
          )
        })}
      </div>
      <p className="text-center font-semibold text-paper/85">
        {voted} de {state.players.length} já votaram. Dá para trocar o voto até o tempo acabar.
      </p>
    </div>
  )
}

function RevealImpostor({ payload, uid, impostorName, impostorAvatar }: { payload: ImpostorPayload; uid: string; impostorName: string; impostorAvatar?: string }) {
  const meImpostor = payload.impostorId === uid
  useEffect(() => {
    const iWon = meImpostor ? !payload.caught : !!payload.caught
    if (iWon) sfx.correct()
    else sfx.wrong()
  }, [meImpostor, payload.caught])
  return (
    <div className={`card animate-pop flex flex-col items-center gap-1 p-5 text-center ${payload.caught ? '!bg-mint' : '!bg-coral !text-paper'}`}>
      <span className="text-5xl">{impostorAvatar ?? '🤫'}</span>
      <p className="text-lg font-semibold">O impostor era</p>
      <p className="text-3xl font-extrabold">{meImpostor ? 'Você!' : impostorName}</p>
      <p className="mt-1 text-xl font-extrabold">{payload.caught ? 'A turma descobriu! 🎉' : 'Ele enganou todo mundo! 😈'}</p>
      <p className="font-semibold">
        A palavra era <strong>{payload.word}</strong>
      </p>
    </div>
  )
}

export function ImpostorMinPlayers({ count }: { count: number }) {
  if (count >= 3) return null
  return <p className="text-center text-sm font-semibold text-paper/85">O Impostor precisa de pelo menos 3 pessoas (melhor com 4 ou mais).</p>
}

