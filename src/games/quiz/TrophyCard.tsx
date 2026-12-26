import { Card } from '@/components/ui'
import type { Trophy } from '@/games/quiz/jokes'

/** Fim da partida: um título para cada pessoa. */
export function TrophyCard({ trophies, uid }: { trophies: Trophy[]; uid: string }) {
  if (!trophies.length) return null
  return (
    <Card>
      <h3 className="mb-3 text-lg font-extrabold">Troféus da partida</h3>
      <ul className="flex flex-col gap-1.5">
        {trophies.map(({ player, emoji, title, why }) => (
          <li key={player.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${player.id === uid ? 'bg-sun' : 'bg-paper-2'}`}>
            <span className="text-3xl" aria-hidden>
              {emoji}
            </span>
            <div className="min-w-0 flex-1">
              <p className="leading-tight font-extrabold">{title}</p>
              <p className="text-sm text-soft">{why}</p>
            </div>
            <span className="max-w-[40%] truncate text-right text-sm font-bold">
              {player.avatar ?? '🙂'} {player.id === uid ? 'Você' : player.nickname}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
