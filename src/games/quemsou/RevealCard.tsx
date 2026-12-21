import { useEffect } from 'react'
import { HeroCard } from '@/components/ui'
import { sfx } from '@/lib/sound'
import type { QuemSouPayload } from '@/types'

export function RevealCard({ payload, isGuesser, guesserName }: { payload: QuemSouPayload; isGuesser: boolean; guesserName: string }) {
  useEffect(() => {
    if (payload.guessedRight) sfx.correct()
    else sfx.wrong()
  }, [payload.guessedRight])
  return (
    <HeroCard tone={payload.guessedRight ? 'mint' : 'coral'}>
      <p className="text-lg font-semibold">{isGuesser ? 'Você era' : `${guesserName} era`}</p>
      <p className="text-4xl font-extrabold">{payload.character}</p>
      <p className="mt-1 text-xl font-extrabold">
        {payload.guessedRight ? `Acertou! +${payload.points ?? 0} pontos 🎉` : 'Não foi dessa vez 😅'}
      </p>
      {payload.guessedRight && !isGuesser && <p className="text-sm font-semibold">Quem respondeu as perguntas ganhou +50.</p>}
    </HeroCard>
  )
}
