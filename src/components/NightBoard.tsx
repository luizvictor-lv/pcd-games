import { nightStandings } from '../services/gameService'
import type { Player } from '../types'

/** Placar da noite: soma de todas as partidas jogadas nesta sala. */
export function NightBoard({
  players,
  meId,
  games,
  includeCurrent,
  final = false,
}: {
  players: Player[]
  meId: string
  games: number // partidas contadas
  includeCurrent: boolean
  final?: boolean
}) {
  const rows = nightStandings(players, includeCurrent)
  const champ = rows[0]
  if (!champ || champ.total <= 0) return null

  return (
    <section className="card p-4" aria-labelledby="night-title">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 id="night-title" className="text-lg font-extrabold">
          Placar da noite 🌙
        </h3>
        <span className="shrink-0 text-sm font-semibold text-soft">
          {games} {games === 1 ? 'partida' : 'partidas'}
        </span>
      </div>

      {final && (
        <p className="mb-3 rounded-xl bg-sun px-3 py-2 text-center font-extrabold">
          {champ.player.id === meId ? 'Você é o campeão da noite! 🏆' : `${champ.player.nickname} é o campeão da noite! 🏆`}
        </p>
      )}

      <ol className="flex flex-col gap-1.5">
        {rows.map((r, i) => (
          <li key={r.player.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${r.player.id === meId ? 'bg-sun' : 'bg-paper-2'}`}>
            <span className="w-6 text-center font-extrabold tabular-nums">{i === 0 ? '👑' : `${i + 1}º`}</span>
            <span className="text-xl" aria-hidden>
              {r.player.avatar ?? '🙂'}
            </span>
            <span className="min-w-0 flex-1 truncate font-bold">
              {r.player.nickname}
              {r.player.id === meId && <span className="font-medium text-soft"> (você)</span>}
            </span>
            {r.wins > 0 && (
              <span className="shrink-0 text-sm font-bold text-soft" aria-label={`${r.wins} ${r.wins === 1 ? 'vitória' : 'vitórias'}`}>
                🏆{r.wins > 1 ? `×${r.wins}` : ''}
              </span>
            )}
            <span className="font-extrabold tabular-nums">{r.total}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
