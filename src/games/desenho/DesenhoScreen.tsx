import { useEffect, useState } from 'react'
import { ReadyBar } from '@/components/game/ReadyBar'
import { RoundHeader } from '@/components/game/RoundHeader'
import { RoundTimer } from '@/components/game/RoundTimer'
import { ScoreCard } from '@/components/game/ScoreCard'
import { ErrorBanner, HeroCard, TextLink } from '@/components/ui'
import { Board } from '@/games/desenho/Board'
import { ChoosePanel } from '@/games/desenho/ChoosePanel'
import { DrawingPad } from '@/games/desenho/DrawingPad'
import { GuessPanel } from '@/games/desenho/GuessPanel'
import { HitList } from '@/games/desenho/HitList'
import { MimePanel } from '@/games/desenho/MimePanel'
import { RevealDrawing } from '@/games/desenho/RevealDrawing'
import { WordHint } from '@/games/desenho/WordHint'
import type { GameScreenProps } from '@/games/types'
import { useCountdownTicks } from '@/hooks/useCountdownTicks'
import { useNow } from '@/hooks/useNow'
import { sfx } from '@/lib/sound'
import { friendlyError } from '@/services/errors'
import { saveMove } from '@/services/moves'
import type { DesenhoConfig, DesenhoPayload } from '@/types'

export function DesenhoScreen({ state, uid }: GameScreenProps) {
  const room = state.room!
  const payload = room.currentPayload as DesenhoPayload
  const config = room.config as DesenhoConfig
  const now = useNow()
  const [error, setError] = useState<string | null>(null)
  const performer = state.players.find((p) => p.id === payload.performerId)
  const isPerformer = payload.performerId === uid
  const playing = room.status === 'playing'
  const acting = playing && payload.stage === 'act'
  const moveOf = (id: string) => state.moves.find((m) => m.playerId === id)?.data ?? {}
  const drawing = String(moveOf(payload.performerId).strokes ?? '')
  const pick = Number(moveOf(uid).pick ?? 0)
  const word = isPerformer ? state.myCard?.words?.[pick]?.word : undefined
  const halfway = room.endsAt != null && now > room.endsAt - room.durationMs / 2
  const name = performer?.nickname ?? '…'
  useCountdownTicks(room.endsAt, now, acting, 10)

  const hit = payload.hits[uid]
  useEffect(() => {
    if (hit && playing) sfx.correct()
  }, [hit, playing])

  async function save(data: Record<string, unknown>) {
    try {
      await saveMove(room, uid, data)
    } catch (e) {
      setError(friendlyError(e))
      throw e
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <RoundHeader room={room}>
        <span className="chip bg-sun text-ink">
          {performer?.avatar ?? '🙂'} {isPerformer ? 'Sua vez' : `Vez de ${name}`}
        </span>
      </RoundHeader>
      {playing && <RoundTimer room={room} now={now} />}

      {playing && payload.stage === 'choose' && (
        isPerformer ? (
          <ChoosePanel words={state.myCard?.words} mode={config.mode} onChoose={(i, mode) => save({ pick: i, mode })} />
        ) : (
          <HeroCard>
            <span className="text-5xl">{performer?.avatar ?? '🙂'}</span>
            <p className="text-xl font-extrabold">{name} está escolhendo a palavra…</p>
          </HeroCard>
        )
      )}

      {acting && isPerformer && payload.mode === 'desenho' && (
        <>
          <p className="text-center text-xl font-extrabold">
            Desenhe: <span className="rounded-lg bg-sun px-2 py-0.5 text-ink">{word ?? '…'}</span>
          </p>
          {state.roundReady && <DrawingPad initial={drawing} onSend={(strokes) => save({ strokes })} />}
        </>
      )}
      {acting && isPerformer && payload.mode === 'mimica' && (
        <MimePanel word={word ?? '…'} others={state.players.filter((p) => p.id !== uid)} onHit={(id) => save({ hit: id })} />
      )}

      {acting && !isPerformer && (
        <>
          <WordHint payload={payload} showLetter={halfway} />
          {payload.mode === 'desenho' ? (
            <>
              <Board text={drawing} replay />
              {state.roundReady && <GuessPanel initial={guessList(moveOf(uid).guesses)} hit={hit} onGuess={(guesses) => save({ guesses })} />}
            </>
          ) : (
            <HeroCard tone="sun">
              <span className="text-5xl">🎭</span>
              <p className="text-2xl font-extrabold">Olhe para {name}!</p>
              <p className="font-semibold">Fale seus palpites em voz alta. Quem está na vez marca quem acertou.</p>
            </HeroCard>
          )}
        </>
      )}

      {acting && <HitList players={state.players} hits={payload.hits} uid={uid} />}
      {playing && isPerformer && (
        <TextLink onClick={() => save({ giveUp: true }).catch(() => {})} className="self-center text-paper/85">
          Passar a vez
        </TextLink>
      )}

      {room.status === 'reveal' && (
        <>
          <RevealDrawing payload={payload} performer={performer} uid={uid} drawing={drawing} />
          <ScoreCard state={state} uid={uid} deltas={payload.points} />
          <ReadyBar state={state} uid={uid} />
        </>
      )}
      <ErrorBanner message={error} onClose={() => setError(null)} />
    </div>
  )
}

const guessList = (v: unknown) => (Array.isArray(v) ? (v as string[]) : [])
