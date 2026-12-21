import { useCallback, useEffect, useRef, useState } from 'react'
import { RoundTimer } from '@/components/game/RoundTimer'
import { ErrorBanner, Spinner, StickyBottom, StickyTop } from '@/components/ui'
import { LetterRoulette } from '@/games/stop/LetterRoulette'
import { StopAlert } from '@/games/stop/StopAlert'
import { pressStop, saveStopAnswers } from '@/games/stop/actions'
import { useCountdownTicks } from '@/hooks/useCountdownTicks'
import { useNow } from '@/hooks/useNow'
import type { RoomState } from '@/hooks/useRoomState'
import { tap } from '@/lib/haptics'
import { normalize } from '@/lib/text'
import { friendlyError } from '@/services/errors'
import { roundKey } from '@/services/refs'
import type { StopPayload } from '@/types'

// As respostas ficam salvas no celular a cada letra; no servidor, só depois de uma pausa (e na hora do STOP)
const AUTOSAVE_MS = 5000

/** Escrever as respostas e apertar STOP. */
export function StopPlay({ state, uid }: { state: RoomState; uid: string }) {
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
  useEffect(() => {
    latest.current = answers
  })
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(answers))
    } catch {
      /* ignora */
    }
    if (room.status !== 'playing') return
    const t = setTimeout(() => {
      saveStopAnswers(room, uid, answers).catch(() => {})
    }, AUTOSAVE_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers])

  // Trocou de app no meio da rodada: manda logo o que já escreveu
  useEffect(() => {
    if (room.status !== 'playing') return
    const onHide = () => {
      if (document.visibilityState === 'hidden') saveStopAnswers(room, uid, latest.current).catch(() => {})
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [room, uid])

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
  useCountdownTicks(room.endsAt, now, room.status === 'playing' && !spinning, 10)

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
      <StickyTop>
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
                <RoundTimer room={room} now={now} />
              )}
            </div>
          </div>
        </div>
      </StickyTop>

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
        <StickyBottom>
          <button
            onClick={stop}
            disabled={!filled || stopping}
            className={`btn !min-h-16 ${filled ? 'btn-coral animate-ready text-3xl font-extrabold' : 'btn-paper !opacity-100 text-base !text-soft'}`}
          >
            {stopping ? <Spinner small /> : filled ? 'STOP!' : 'Preencha todos os temas para dar STOP'}
          </button>
        </StickyBottom>
      )}
    </div>
  )
}
