import { Card } from '@/components/ui'
import type { Joke } from '@/games/quiz/jokes'

/** Brincadeiras da rodada ou da partida: quem levou, e a frase. */
export function JokeList({ jokes, uid, title }: { jokes: Joke[]; uid: string; title?: string }) {
  if (!jokes.length) return null
  return (
    <Card className="animate-pop p-3">
      {title && <h3 className="mb-2 text-lg font-extrabold">{title}</h3>}
      <ul className="flex flex-col gap-2">
        {jokes.map((j) => (
          <li key={j.key} className={`flex items-center gap-3 rounded-xl border-2 border-ink px-3 py-2 ${j.color}`}>
            <span className="text-3xl" aria-hidden>
              {j.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold break-words">
                {j.people
                  .map(({ player, detail }) => `${player.avatar ?? '🙂'} ${player.id === uid ? 'Você' : player.nickname}${detail ? ` (${detail})` : ''}`)
                  .join(', ')}
                {j.detail && ` · ${j.detail}`}
              </p>
              <p className="leading-tight font-extrabold">{j.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
