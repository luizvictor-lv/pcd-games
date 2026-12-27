import { useEffect } from 'react'
import { HeroCard } from '@/components/ui'
import { sfx } from '@/lib/sound'
import type { ImpostorPayload } from '@/types'

export function RevealImpostor({ payload, uid, impostorName, impostorAvatar }: { payload: ImpostorPayload; uid: string; impostorName: string; impostorAvatar?: string }) {
  const meImpostor = payload.impostorId === uid
  useEffect(() => {
    if (payload.left) return
    if (payload.live) return sfx.land()
    const iWon = meImpostor ? !payload.caught : !!payload.caught
    if (iWon) sfx.correct()
    else sfx.wrong()
  }, [meImpostor, payload.caught, payload.left, payload.live])
  if (payload.left) {
    return (
      <HeroCard>
        <span className="text-5xl">🚪</span>
        <p className="text-2xl font-extrabold">O impostor saiu da sala!</p>
        <p className="font-semibold">
          {payload.live ? '' : 'Ninguém pontua nesta rodada. '}A palavra era <strong>{payload.word}</strong>
        </p>
      </HeroCard>
    )
  }
  return (
    <HeroCard tone={payload.live ? 'sun' : payload.caught ? 'mint' : 'coral'}>
      <span className="text-5xl">{impostorAvatar ?? '🤫'}</span>
      <p className="text-lg font-semibold">O impostor era</p>
      <p className="text-3xl font-extrabold">{meImpostor ? 'Você!' : impostorName}</p>
      {!payload.live && <p className="mt-1 text-xl font-extrabold">{payload.caught ? 'A turma descobriu! 🎉' : 'Ele enganou todo mundo! 😈'}</p>}
      <p className="font-semibold">
        A palavra era <strong>{payload.word}</strong>
      </p>
    </HeroCard>
  )
}
