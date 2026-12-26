import { Card } from '@/components/ui'
import { missNote, type MissEntry } from '@/games/quiz/misses'

/** Brincadeira com quem já errou 3, 5, 7 ou mais perguntas. */
export function MissNotes({ entries, uid, title }: { entries: MissEntry[]; uid: string; title?: string }) {
  if (!entries.length) return null
  return (
    <Card className="animate-pop p-3">
      {title && <h3 className="mb-2 text-lg font-extrabold">{title}</h3>}
      <ul className="flex flex-col gap-2">
        {entries.map(({ player, misses }) => {
          const note = missNote(misses)!
          return (
            <li key={player.id} className={`flex items-center gap-3 rounded-xl border-2 border-ink px-3 py-2 ${note.color}`}>
              <span className="text-3xl" aria-hidden>
                {note.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {player.avatar ?? '🙂'} {player.id === uid ? 'Você' : player.nickname}, {misses} erros
                </p>
                <p className="leading-tight font-extrabold">{note.text}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
