import type { Player } from '@/types'

// Ordem na tela: 2º, 1º, 3º. Ordem de entrada: 3º, 2º, 1º.
const SLOTS = [
  { place: 2, height: 'h-24', color: 'bg-sky', delay: 450, size: 'h-16 w-16 text-4xl' },
  { place: 1, height: 'h-36', color: 'bg-sun', delay: 900, size: 'h-20 w-20 text-5xl' },
  { place: 3, height: 'h-16', color: 'bg-coral', delay: 0, size: 'h-14 w-14 text-3xl' },
]

/** Pódio animado do fim da partida. `ranked` já vem em ordem de pontos. */
export function Podium({ ranked, uid }: { ranked: Player[]; uid: string }) {
  return (
    <div className="flex items-end justify-center gap-2 pt-4 md:gap-4">
      {SLOTS.map((slot) => {
        const p = ranked[slot.place - 1]
        if (!p) return <div key={slot.place} className="w-1/3 max-w-28 md:max-w-36" />
        return (
          <div key={p.id} className="flex w-1/3 max-w-28 flex-col items-center gap-1 md:max-w-36">
            <div className="podium-pop flex w-full flex-col items-center gap-1" style={{ animationDelay: `${slot.delay + 350}ms` }}>
              {slot.place === 1 && (
                <span className="podium-crown text-3xl" style={{ animationDelay: '1500ms' }}>
                  👑
                </span>
              )}
              <span
                className={`flex items-center justify-center rounded-full border-[3px] border-ink bg-paper ${slot.size} ${p.id === uid ? 'ring-4 ring-sun' : ''}`}
              >
                {p.avatar ?? '🙂'}
              </span>
              <span className="w-full truncate text-center font-extrabold">{p.nickname}</span>
              <span className="text-sm font-semibold text-paper/85">{p.score} pts</span>
            </div>
            <div
              className={`podium-grow flex w-full items-start justify-center rounded-t-xl border-[2.5px] border-b-0 border-ink pt-2 text-2xl font-extrabold text-ink ${slot.color} ${slot.height}`}
              style={{ animationDelay: `${slot.delay}ms` }}
            >
              {slot.place}º
            </div>
          </div>
        )
      })}
    </div>
  )
}
