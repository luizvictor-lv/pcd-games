import { useEffect } from 'react'
import { HeroCard } from '@/components/ui'
import { Board } from '@/games/desenho/Board'
import { sfx } from '@/lib/sound'
import type { DesenhoPayload, Player } from '@/types'

/** Resultado da rodada: a palavra, o desenho e quem acertou. */
export function RevealDrawing({ payload, performer, uid, drawing }: { payload: DesenhoPayload; performer?: Player; uid: string; drawing: string }) {
  const hits = Object.keys(payload.hits).length
  const scored = !!payload.points?.[uid]
  useEffect(() => {
    if (scored) sfx.correct()
    else sfx.wrong()
  }, [scored])

  const name = payload.performerId === uid ? 'Você' : (performer?.nickname ?? 'Quem estava na vez')
  if (!payload.word) {
    return (
      <HeroCard>
        <span className="text-4xl">⏭️</span>
        <p className="text-xl font-extrabold">{name} passou a vez</p>
      </HeroCard>
    )
  }
  return (
    <>
      <HeroCard tone={hits ? 'mint' : 'coral'}>
        <p className="font-semibold">Era</p>
        <p className="text-4xl leading-tight font-extrabold text-balance">{payload.word}</p>
        <p className="font-bold">
          {hits ? `${hits} ${hits === 1 ? 'pessoa acertou' : 'pessoas acertaram'} 🎉` : 'Ninguém acertou dessa vez 😅'}
        </p>
      </HeroCard>
      {payload.mode === 'desenho' && drawing && <Board text={drawing} className="!max-w-sm" />}
    </>
  )
}
