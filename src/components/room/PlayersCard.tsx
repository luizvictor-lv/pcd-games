import { Card } from '@/components/ui'
import { MAX_PLAYERS } from '@/services/rooms'
import type { Player } from '@/types'

/** Quem já entrou na sala. */
export function PlayersCard({ players, uid, hostUid }: { players: Player[]; uid: string; hostUid: string }) {
  return (
    <Card>
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-lg font-extrabold">Na sala</h3>
        <span className="text-sm font-semibold text-soft">
          {players.length} de {MAX_PLAYERS}
        </span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {players.map((p) => (
          <li key={p.id} className={`chip animate-pop ${p.id === uid ? 'bg-sun' : 'bg-paper-2'}`}>
            {p.avatar ?? '🙂'} {p.nickname}
            {p.id === hostUid && ' 👑'}
          </li>
        ))}
      </ul>
    </Card>
  )
}
