import { useState } from 'react'
import { PeopleDots } from '@/components/game/PeopleDots'
import { Button, ErrorBanner, HeroCard, Sheet, StickyBottom, TextLink } from '@/components/ui'
import { impostorFinalize, startImpostorRound } from '@/games/impostor/actions'
import { LiveCard } from '@/games/impostor/LiveCard'
import { RevealImpostor } from '@/games/impostor/RevealImpostor'
import type { GameScreenProps } from '@/games/types'
import { friendlyError } from '@/services/errors'
import { saveMove } from '@/services/moves'
import { resetRoom } from '@/services/rooms'
import type { ImpostorPayload } from '@/types'

/** Impostor presencial: o app só entrega as cartas. Dicas e votação são na conversa. */
export function LiveScreen({ state, uid }: GameScreenProps) {
  const room = state.room!
  const payload = room.currentPayload as ImpostorPayload
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reveal = room.status === 'reveal'
  const inRound = state.players.filter((p) => payload.players?.includes(p.id))
  const saw = (id: string) => state.moves.some((m) => m.playerId === id && m.data.seen === true)
  const seen = inRound.filter((p) => saw(p.id)).length
  const starter = state.players.find((p) => p.id === payload.starter)
  const impostor = state.players.find((p) => p.id === payload.impostorId)

  async function act(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  function markSeen() {
    if (!saw(uid)) saveMove(room, uid, { seen: true }).catch(() => {})
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-paper/85">Rodada {room.currentRound}</span>
        <span className="chip bg-sun text-ink">Tema: {payload.category}</span>
      </div>

      {reveal ? (
        <RevealImpostor payload={payload} uid={uid} impostorName={impostor?.nickname ?? '?'} impostorAvatar={impostor?.avatar} />
      ) : !payload.players?.includes(uid) ? (
        <HeroCard>
          <span className="text-4xl">⏳</span>
          <p className="text-xl font-extrabold">Você entra na próxima rodada</p>
          <p className="text-soft">As cartas desta já foram entregues.</p>
        </HeroCard>
      ) : (
        <LiveCard card={state.myCard} onSeen={markSeen} />
      )}

      {!reveal && (
        <>
          <div className="flex flex-col gap-2">
            <p className="text-center font-semibold text-paper/85">
              {seen} de {inRound.length} já viram a carta
            </p>
            <PeopleDots players={inRound} done={(p) => saw(p.id)} label={`${seen} de ${inRound.length} já viram a carta`} />
          </div>
          {starter && (
            <div className="card px-4 py-3 text-center">
              <p className="text-lg font-extrabold">
                {starter.avatar ?? '🙂'} {starter.id === uid ? 'Você começa' : `${starter.nickname} começa`}
              </p>
              <p className="text-sm text-soft">Cada um dá uma dica em voz alta. Depois, a turma vota apontando.</p>
            </div>
          )}
        </>
      )}

      <ErrorBanner message={error} onClose={() => setError(null)} />
      {state.isHost ? (
        <StickyBottom>
          {reveal ? (
            <>
              <Button onClick={() => act(() => startImpostorRound(room, room.currentRound + 1))} loading={busy}>
                Nova rodada
              </Button>
              <TextLink onClick={() => act(() => resetRoom(room, state.players))} disabled={busy}>
                Voltar para a sala
              </TextLink>
            </>
          ) : (
            <Button onClick={() => setConfirming(true)} disabled={busy}>
              Revelar o impostor
            </Button>
          )}
        </StickyBottom>
      ) : (
        <p className="text-center font-semibold text-paper/85">
          {reveal ? 'O anfitrião começa a próxima rodada.' : 'Depois da votação, o anfitrião revela o impostor.'}
        </p>
      )}

      {confirming && !reveal && (
        <Sheet title="Revelar o impostor?" onClose={() => setConfirming(false)}>
          <p className="mt-1 text-soft">
            {seen < inRound.length ? 'Ainda tem gente que não viu a carta. ' : ''}O nome e a palavra aparecem no celular de todo mundo.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <Button onClick={() => act(() => impostorFinalize(room, state.players))} loading={busy}>
              Revelar
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={busy}>
              Ainda não
            </Button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
