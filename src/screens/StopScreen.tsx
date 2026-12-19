import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Card, ErrorBanner, Spinner, TimerBar } from '../components/ui'
import { Scoreboard } from '../components/Scoreboard'
import { LetterRoulette, StopAlert } from '../components/LetterRoulette'
import { useNow } from '../hooks/useNow'
import { normalize } from '../data/stopData'
import { tap } from '../lib/haptics'
import {
  finalizeStopRound,
  friendlyError,
  pressStop,
  roundKey,
  saveStopAnswers,
  saveVotes,
  startNextRound,
} from '../services/gameService'
import type { StopPayload, StopResult } from '../types'
import type { RoomState } from '../hooks/useRoomState'

export function StopScreen({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  if (room.status === 'voting') return <StopVoting state={state} uid={uid} />
  if (room.status === 'reveal') return <StopReveal state={state} uid={uid} />
  return <StopPlay state={state} uid={uid} />
}

// ---------------------------------------------------------------------
// 1) Escrever as respostas
// ---------------------------------------------------------------------
function StopPlay({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const payload = room.currentPayload as StopPayload
  const gr = roundKey(room)
  const storageKey = `pcd.stop.${room.code}.${gr}`
  const now = useNow()
  const [error, setError] = useState<string | null>(null)
  const [stopping, setStopping] = useState(false)

  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    } catch {
      return {}
    }
  })

  // Se voltou para o app, recupera do servidor o que já tinha enviado
  const serverMine = state.stopAnswers.find((a) => a.playerId === uid)
  const hydrated = useRef(false)
  useEffect(() => {
    if (hydrated.current || !serverMine) return
    hydrated.current = true
    setAnswers((cur) => ({ ...serverMine.answers, ...Object.fromEntries(Object.entries(cur).filter(([, v]) => v)) }))
  }, [serverMine])

  // Salva no aparelho e (com atraso) no servidor
  const latest = useRef(answers)
  latest.current = answers
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(answers))
    } catch {
      /* ignora */
    }
    if (room.status !== 'playing') return
    const t = setTimeout(() => {
      saveStopAnswers(room, uid, answers).catch(() => {})
    }, 1200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers])

  // Quando alguém aperta STOP, envia na hora o que tiver escrito
  const flushedFor = useRef<string | null>(null)
  useEffect(() => {
    if (room.status === 'stopping' && flushedFor.current !== gr) {
      flushedFor.current = gr
      tap(true)
      saveStopAnswers(room, uid, latest.current).catch(() => {})
    }
  }, [room, gr, uid])

  const L = normalize(payload.letter)
  const filled = payload.themes.every((t) => normalize(answers[t] ?? '').length > 0)
  const isStopping = room.status === 'stopping'
  const spinning = !!payload.rouletteUntil && now < payload.rouletteUntil

  // Alerta de STOP (uma vez por rodada; não aparece para quem recarregou depois)
  const [alertBy, setAlertBy] = useState<string | null>(null)
  const alerted = useRef(isStopping)
  useEffect(() => {
    if (isStopping && !alerted.current) {
      alerted.current = true
      setAlertBy(payload.stoppedBy ?? 'Alguém')
    }
  }, [isStopping, payload.stoppedBy])
  const closeAlert = useCallback(() => setAlertBy(null), [])

  async function stop() {
    if (!filled || stopping) return
    setStopping(true)
    setError(null)
    tap(true)
    try {
      await saveStopAnswers(room, uid, answers)
      await pressStop(room, state.me?.nickname ?? 'Alguém')
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setStopping(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {payload.rouletteUntil && <LetterRoulette letter={payload.letter} until={payload.rouletteUntil} now={now} />}
      {alertBy && <StopAlert by={alertBy} isMe={alertBy === state.me?.nickname} onDone={closeAlert} />}

      {/* Cabeçalho fixo: letra + tempo sempre à vista enquanto rola a tela */}
      <div className="sticky top-0 z-30 -mx-5 px-5 pt-2 pb-3" style={{ background: 'var(--color-board)' }}>
        <div className="flex items-center gap-3">
          <span className="tile h-16 w-16 shrink-0 -rotate-3 text-4xl" aria-label={spinning ? 'Sorteando a letra' : `Letra ${payload.letter}`}>
            {spinning ? '?' : payload.letter}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-paper/85">
              Rodada {room.currentRound} de {room.config.rounds}{spinning ? '' : `, letra ${payload.letter}`}
            </p>
            <div className="mt-1.5">
              {isStopping ? (
                <p className="rounded-xl border-[2.5px] border-ink bg-coral px-3 py-1.5 font-extrabold">
                  STOP de {payload.stoppedBy ?? 'alguém'}
                </p>
              ) : (
                <TimerBar endsAt={room.endsAt} durationMs={room.durationMs} now={now} />
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card flex flex-col gap-3 p-4">
        {payload.themes.map((theme) => {
          const v = answers[theme] ?? ''
          const n = normalize(v)
          const wrong = n.length > 0 && n[0] !== L
          return (
            <label key={theme} className="block">
              <span className="mb-1 block font-bold">{theme}</span>
              <input
                value={v}
                disabled={isStopping || spinning}
                maxLength={40}
                autoCapitalize="words"
                autoCorrect="off"
                enterKeyHint="next"
                onChange={(e) => setAnswers((cur) => ({ ...cur, [theme]: e.target.value }))}
                placeholder={spinning ? '' : `${payload.letter}…`}
                className={`field disabled:opacity-60 ${wrong ? '!border-coral !bg-[#fff0f0]' : ''}`}
              />
              {wrong && <span className="mt-1 block text-sm font-bold text-[#d22f2f]">Não começa com {payload.letter}</span>}
            </label>
          )
        })}
      </div>

      <ErrorBanner message={error} onClose={() => setError(null)} />

      {!isStopping && (
        <div className="safe-bottom sticky bottom-0 -mx-5 px-5 pt-3" style={{ background: 'linear-gradient(transparent, var(--color-board) 35%)' }}>
          <button
            onClick={stop}
            disabled={!filled || stopping}
            className={`btn !min-h-16 ${filled ? 'btn-coral animate-ready text-3xl font-extrabold' : 'btn-paper !opacity-100 text-base !text-soft'}`}
          >
            {stopping ? <Spinner small /> : filled ? 'STOP!' : 'Preencha todos os temas para dar STOP'}
          </button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------
// 2) Votação anônima
// ---------------------------------------------------------------------
interface Group {
  key: string // tema|palavra normalizada
  theme: string
  text: string
  owners: string[]
  wrongLetter: boolean
}

function buildGroups(state: RoomState, payload: StopPayload): Group[] {
  const L = normalize(payload.letter)
  const map = new Map<string, Group>()
  for (const theme of payload.themes) {
    for (const a of state.stopAnswers) {
      const raw = (a.answers[theme] ?? '').trim()
      const w = normalize(raw)
      if (!w) continue
      const key = `${theme}|${w}`
      const g = map.get(key)
      if (g) g.owners.push(a.playerId)
      else map.set(key, { key, theme, text: raw, owners: [a.playerId], wrongLetter: w[0] !== L })
    }
  }
  return [...map.values()]
}

const VOTE_BTNS: { vote: StopResult; label: string; on: string }[] = [
  { vote: 'valid', label: 'Vale', on: 'bg-mint' },
  { vote: 'duplicate', label: 'Repetida', on: 'bg-sun' },
  { vote: 'invalid', label: 'Não vale', on: 'bg-coral text-paper' },
]

function StopVoting({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const payload = room.currentPayload as StopPayload
  const now = useNow()
  const gr = roundKey(room)
  const groups = useMemo(() => buildGroups(state, payload), [state.stopAnswers, payload]) // eslint-disable-line react-hooks/exhaustive-deps
  const ai = state.roundDoc.ai ?? {}

  const serverVotes = state.stopVotes.find((v) => v.voterId === uid)?.votes
  const votesKey = `pcd.votes.${room.code}.${gr}`
  const [votes, setVotes] = useState<Record<string, StopResult>>(() => {
    try {
      return JSON.parse(localStorage.getItem(votesKey) ?? '{}')
    } catch {
      return {}
    }
  })
  const hydrated = useRef<string | null>(null)
  useEffect(() => {
    if (serverVotes && hydrated.current !== gr) {
      hydrated.current = gr
      setVotes((cur) => ({ ...serverVotes, ...cur }))
    }
  }, [serverVotes, gr])

  const dirty = useRef(Object.keys(votes).length > 0)
  useEffect(() => {
    try {
      localStorage.setItem(votesKey, JSON.stringify(votes))
    } catch {
      /* ignora */
    }
    if (!dirty.current) return
    const t = setTimeout(() => saveVotes(room, uid, votes).catch(() => {}), 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [votes])

  function vote(g: Group, v: StopResult) {
    tap()
    dirty.current = true
    setVotes((cur) => {
      const next = { ...cur }
      for (const pid of g.owners) if (pid !== uid) next[`${pid}|${g.theme}`] = v
      return next
    })
  }

  // Contagem de votos por grupo (sem mostrar quem votou)
  function tally(g: Group) {
    const t = { valid: 0, duplicate: 0, invalid: 0 }
    for (const vd of state.stopVotes) {
      const target = g.owners.find((pid) => pid !== vd.voterId)
      if (!target) continue
      const v = vd.votes[`${target}|${g.theme}`]
      if (v) t[v]++
    }
    return t
  }

  const [ending, setEnding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function endVoting() {
    setEnding(true)
    try {
      await finalizeStopRound(room)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setEnding(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <span className="tile h-16 w-16 shrink-0 -rotate-3 text-4xl">{payload.letter}</span>
        <div>
          <p className="text-xl leading-tight font-extrabold">Hora de votar</p>
          <p className="font-medium text-paper/85">Ninguém sabe de quem é cada resposta.</p>
        </div>
      </div>
      <TimerBar endsAt={room.endsAt} durationMs={room.durationMs} now={now} />

      {state.stopAnswers.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-8 font-semibold">
          <Spinner />
          Juntando as respostas…
        </div>
      )}

      {payload.themes.map((theme) => {
        const list = groups.filter((g) => g.theme === theme)
        return (
          <section key={theme} className="flex flex-col gap-2">
            <h3 className="px-1 text-lg font-extrabold">{theme}</h3>
            {list.length === 0 && <p className="px-1 text-paper/75">Ninguém respondeu este tema.</p>}
            {list.map((g) => {
              const onlyMine = g.owners.every((p) => p === uid)
              const includesMine = g.owners.includes(uid)
              const target = g.owners.find((p) => p !== uid)
              const myVote = target ? votes[`${target}|${theme}`] : undefined
              const verdict = ai[g.key]
              const t = tally(g)
              return (
                <Card key={g.key} className="flex flex-col gap-3 p-3">
                  <div className="flex items-start gap-2">
                    <span className="min-w-0 flex-1 text-xl font-extrabold break-words">{g.text}</span>
                    {g.owners.length > 1 && (
                      <span className="chip shrink-0 bg-sun !py-0.5 !text-xs">
                        {g.owners.length}× igual
                      </span>
                    )}
                    {includesMine && <span className="chip shrink-0 bg-sky !py-0.5 !text-xs">sua</span>}
                  </div>

                  {g.wrongLetter ? (
                    <p className="text-sm font-bold text-[#d22f2f]">Não começa com {payload.letter}, então não conta.</p>
                  ) : verdict ? (
                    <p className="card-flat px-3 py-2 text-sm">
                      <span className="font-bold">
                        {verdict.source === 'ai' ? '🤖 Palpite da IA' : '📘 Dicionário do jogo'}
                        {verdict.valid === false ? ': parece que não vale. ' : verdict.valid ? ': parece que vale. ' : ': '}
                      </span>
                      <span className="text-soft">{verdict.reason}</span>
                    </p>
                  ) : (
                    <p className="text-sm text-soft">Conferindo a palavra…</p>
                  )}

                  {!g.wrongLetter && !onlyMine && (
                    <div className="grid grid-cols-3 gap-2">
                      {VOTE_BTNS.map((b) => (
                        <button
                          key={b.vote}
                          onClick={() => vote(g, b.vote)}
                          className={`rounded-lg border-2 border-ink py-2 text-sm font-bold transition active:scale-95 ${myVote === b.vote ? b.on : 'bg-paper text-ink'}`}
                        >
                          {b.label}
                          {t[b.vote] > 0 && <span className="ml-1 opacity-70">({t[b.vote]})</span>}
                        </button>
                      ))}
                    </div>
                  )}
                  {onlyMine && !g.wrongLetter && <p className="text-sm text-soft">A turma está votando na sua resposta.</p>}
                </Card>
              )
            })}
          </section>
        )
      })}

      <ErrorBanner message={error} onClose={() => setError(null)} />
      <p className="text-center text-sm font-medium text-paper/80">Resposta sem voto vale. Resposta igual à de outra pessoa vale 5 pontos.</p>
      {state.isHost && (
        <Button variant="secondary" onClick={endVoting} loading={ending}>
          Encerrar votação
        </Button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------
// 3) Resultado da rodada
// ---------------------------------------------------------------------
const RESULT_STYLE: Record<StopResult, string> = {
  valid: 'bg-mint',
  duplicate: 'bg-sun',
  invalid: 'bg-coral text-paper',
}

function StopReveal({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const payload = room.currentPayload as StopPayload
  const results = state.roundDoc.results ?? {}
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nameOf = (pid: string) => state.players.find((p) => p.id === pid)?.nickname ?? 'Saiu'
  const isLast = room.currentRound >= room.config.rounds

  const deltas: Record<string, number> = {}
  for (const [key, r] of Object.entries(results)) {
    const pid = key.split('|')[0]
    deltas[pid] = (deltas[pid] ?? 0) + r.points
  }

  async function next() {
    setBusy(true)
    try {
      await startNextRound(room)
    } catch (e) {
      setError(friendlyError(e))
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <span className="tile h-16 w-16 shrink-0 -rotate-3 text-4xl">{payload.letter}</span>
        <p className="text-2xl leading-tight font-extrabold">{deltas[uid] ? `Você fez ${deltas[uid]} pontos nesta rodada` : 'Rodada difícil, nenhum ponto'}</p>
      </div>

      {payload.themes.map((theme) => (
        <Card key={theme} className="p-3">
          <h3 className="mb-2 font-extrabold">{theme}</h3>
          <ul className="flex flex-col gap-1.5">
            {state.stopAnswers.map((a) => {
              const r = results[`${a.playerId}|${theme}`]
              const text = (a.answers[theme] ?? '').trim()
              return (
                <li key={a.id} className="flex items-center gap-2 text-sm">
                  <span className="w-24 shrink-0 truncate text-soft">{nameOf(a.playerId)}</span>
                  <span className="min-w-0 flex-1 truncate font-bold">{text || '—'}</span>
                  {r && <span className={`w-9 shrink-0 rounded-md border-2 border-ink py-0.5 text-center text-xs font-extrabold ${RESULT_STYLE[r.result]}`}>{r.points}</span>}
                </li>
              )
            })}
          </ul>
        </Card>
      ))}

      <Card>
        <h3 className="mb-3 text-lg font-extrabold">Placar</h3>
        <Scoreboard players={state.players} meId={uid} hostUid={room.hostUid} deltas={deltas} />
      </Card>

      <ErrorBanner message={error} onClose={() => setError(null)} />
      {state.isHost ? (
        <Button onClick={next} loading={busy}>
          {isLast ? 'Ver o resultado final' : 'Próxima rodada'}
        </Button>
      ) : (
        <p className="text-center font-semibold text-paper/85">Esperando o anfitrião seguir…</p>
      )}
    </div>
  )
}
