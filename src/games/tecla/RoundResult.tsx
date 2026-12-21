import { useEffect } from 'react'
import { Card, HeroCard } from '@/components/ui'
import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'
import type { TeclaPayload } from '@/types'

export function RoundResult({ state, uid, p }: { state: RoomState; uid: string; p: TeclaPayload }) {
  const winners = p.winners ?? []
  const iWon = winners.includes(uid)
  useEffect(() => {
    if (iWon) sfx.win()
  }, [iWon])
  const names = winners.map((id) => state.players.find((x) => x.id === id)?.nickname ?? '?')
  return (
    <>
      <HeroCard tone={winners.length ? 'mint' : 'plain'}>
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
      </HeroCard>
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
