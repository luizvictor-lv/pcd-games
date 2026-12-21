import { useEffect, useRef, useState } from 'react'
import { Card, ErrorBanner, TimerBar } from '../components/ui'
import { Scoreboard } from '../components/Scoreboard'
import { ReadyBar } from '../components/ReadyBar'
import { useNow } from '../hooks/useNow'
import { useCountdownTicks } from '../hooks/useCountdownTicks'
import { firstLetter, friendlyError, saveMove, TECLA_LETTERS } from '../services/gameService'
import { sfx } from '../lib/sound'
import type { TeclaPayload } from '../types'
import type { RoomState } from '../hooks/useRoomState'

export function TeclaScreen({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const p = room.currentPayload as TeclaPayload
  const now = useNow()
  const [error, setError] = useState<string | null>(null)
  const playing = room.status === 'playing'
  const myTurn = playing && p.current === uid
  const waiting = playing && !p.closing && room.startedAt != null && now < room.startedAt
  const waitLeft = waiting ? Math.ceil((room.startedAt! - now) / 1000) : 0
  const byId = (id: string) => state.players.find((x) => x.id === id)
  useCountdownTicks(room.endsAt, now, myTurn && !waiting)

  // Aviso quando chega a minha vez
  const lastTurn = useRef<string>('')
  useEffect(() => {
    const k = `${p.turn}:${p.current}`
    if (myTurn && lastTurn.current !== k) sfx.ready()
    lastTurn.current = k
  }, [myTurn, p.turn, p.current])

  // Som quando alguém sai da rodada
  const outCount = useRef(p.out.length)
  useEffect(() => {
    if (p.out.length > outCount.current) sfx.wrong()
    outCount.current = p.out.length
  }, [p.out.length])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-paper/85">
          Rodada {room.currentRound} de {room.config.rounds}
        </span>
        <span className="chip bg-paper text-ink">{TECLA_LETTERS.length - p.used.length} letras livres</span>
      </div>

      <div className="card animate-pop flex flex-col items-center gap-0.5 p-4 text-center !bg-sun" key={room.currentRound}>
        <span className="text-sm font-semibold">Tema da rodada</span>
        <span className="text-3xl leading-tight font-extrabold">{p.theme}</span>
      </div>

      {playing && (
        <>
          {waiting ? (
            <div className="flex h-11 items-center justify-center gap-2 font-extrabold text-paper" aria-live="polite">
              Prepare-se… <span className="chip animate-pop bg-sun text-ink" key={waitLeft}>{waitLeft}</span>
            </div>
          ) : (
            <TimerBar endsAt={room.endsAt} durationMs={room.durationMs} now={now} />
          )}
          {p.closing ? (
            <div className="card animate-pop flex flex-col items-center gap-1 p-4 text-center !bg-sun" aria-live="polite">
              <span className="text-xl font-extrabold">⏳ Fim da rodada!</span>
              <span className="font-semibold">A última palavra vale? Se não valer, toque em 👎 Não vale agora.</span>
            </div>
          ) : (
            <TurnBanner name={byId(p.current)?.nickname ?? '…'} avatar={byId(p.current)?.avatar} mine={myTurn} />
          )}
          <LastPlay state={state} uid={uid} p={p} onError={setError} />
          {!p.closing && <Board state={state} uid={uid} p={p} myTurn={myTurn && !waiting} onError={setError} />}
          <PlayersStrip state={state} p={p} />
        </>
      )}

      {room.status === 'reveal' && (
        <>
          <RoundResult state={state} uid={uid} p={p} />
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

function TurnBanner({ name, avatar, mine }: { name: string; avatar?: string; mine: boolean }) {
  return (
    <div
      className={`card flex items-center justify-center gap-2 p-3 text-center text-xl font-extrabold ${mine ? '!bg-mint animate-pop' : ''}`}
      aria-live="polite"
    >
      <span className="text-2xl">{avatar ?? '🙂'}</span>
      {mine ? 'Sua vez! Escolha uma letra' : `Vez de ${name}`}
    </div>
  )
}

/** Última palavra jogada, com o botão para contestar. */
function LastPlay({ state, uid, p, onError }: { state: RoomState; uid: string; p: TeclaPayload; onError: (e: string) => void }) {
  const room = state.room!
  const last = [...p.plays].reverse().find((x) => !x.vetoed)
  if (!last) return null
  const author = state.players.find((x) => x.id === last.playerId)
  const mineMove = state.moves.find((m) => m.playerId === uid)?.data
  const iVetoed = (mineMove?.vetoes as Record<string, boolean> | undefined)?.[String(last.turn)] === true
  const votes = state.moves.filter(
    (m) => m.playerId !== last.playerId && (m.data.vetoes as Record<string, boolean> | undefined)?.[String(last.turn)] === true,
  ).length
  const canVeto = last.playerId !== uid

  async function veto() {
    try {
      sfx.tap()
      await saveMove(room, uid, { vetoes: { [String(last!.turn)]: !iVetoed } })
    } catch (e) {
      onError(friendlyError(e))
    }
  }

  return (
    <div className="card-flat flex items-center gap-3 px-3 py-2">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-ink bg-sun text-2xl font-extrabold">
        {last.letter}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-soft">
          {author?.avatar ?? '🙂'} {author?.nickname ?? '?'} disse
        </p>
        <p className="truncate text-lg font-extrabold">{last.word || '(falou em voz alta)'}</p>
      </div>
      {canVeto && (
        <button
          onClick={veto}
          className={`shrink-0 rounded-lg border-2 border-ink px-2.5 py-1.5 text-sm font-bold ${iVetoed ? 'bg-coral text-paper' : 'bg-paper'}`}
          aria-pressed={iVetoed}
        >
          👎 Não vale{votes ? ` (${votes})` : ''}
        </button>
      )}
    </div>
  )
}

function Board({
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
  useEffect(() => {
    setLetter(null)
    setWord('')
    setSent(null)
  }, [p.turn])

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

function PlayersStrip({ state, p }: { state: RoomState; p: TeclaPayload }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {p.order.map((id) => {
        const pl = state.players.find((x) => x.id === id)
        const out = !p.alive.includes(id)
        const cur = p.current === id
        return (
          <span
            key={id}
            className={`chip ${out ? 'bg-paper/30 text-paper/70 line-through' : cur ? 'bg-mint text-ink' : 'bg-paper text-ink'}`}
          >
            {pl?.avatar ?? '🙂'} {pl?.nickname ?? '?'}
            {out ? ' ✗' : ''}
          </span>
        )
      })}
    </div>
  )
}

function RoundResult({ state, uid, p }: { state: RoomState; uid: string; p: TeclaPayload }) {
  const winners = p.winners ?? []
  const iWon = winners.includes(uid)
  useEffect(() => {
    if (iWon) sfx.win()
  }, [iWon])
  const names = winners.map((id) => state.players.find((x) => x.id === id)?.nickname ?? '?')
  return (
    <>
      <div className={`card animate-pop flex flex-col items-center gap-1 p-5 text-center ${winners.length ? '!bg-mint' : ''}`}>
        <span className="text-5xl">{winners.length ? '🏆' : '😅'}</span>
        {winners.length === 0 ? (
          <p className="text-2xl font-extrabold">Ninguém sobrou nesta rodada</p>
        ) : p.reason === 'letters' ? (
          <>
            <p className="text-lg font-semibold">As letras acabaram!</p>
            <p className="text-2xl font-extrabold">{iWon ? 'Você sobreviveu!' : `${names.join(', ')} sobreviveu`}</p>
            <p className="font-semibold">Quem chegou até o fim ganha +100</p>
          </>
        ) : (
          <>
            <p className="text-lg font-semibold">Último de pé</p>
            <p className="text-3xl font-extrabold">{iWon ? 'Você venceu a rodada!' : names[0]}</p>
            <p className="font-semibold">+200 pontos</p>
          </>
        )}
        <p className="mt-1 text-sm">Cada palavra aceita vale +10.</p>
      </div>
      {p.plays.length > 0 && (
        <Card>
          <h3 className="mb-3 text-lg font-extrabold">Palavras da rodada</h3>
          <ul className="flex flex-col gap-1.5">
            {p.plays.map((x) => {
              const pl = state.players.find((y) => y.id === x.playerId)
              return (
                <li key={x.turn} className={`flex items-center gap-2 rounded-xl px-3 py-1.5 ${x.vetoed ? 'bg-coral/20 line-through' : 'bg-paper-2'}`}>
                  <span className="w-7 text-center text-lg font-extrabold">{x.letter}</span>
                  <span className="flex-1 truncate font-bold">{x.word || '—'}</span>
                  <span className="truncate text-sm text-soft">
                    {pl?.avatar ?? '🙂'} {pl?.nickname ?? '?'}
                  </span>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </>
  )
}
