import { Card } from '@/components/ui'
import { gameInfo } from '@/games/catalog'
import type { GameType } from '@/types'

/** Jogo escolhido na sala. O anfitrião pode trocar. */
export function CurrentGameCard({ type, editable, onChange }: { type: GameType; editable: boolean; onChange: () => void }) {
  const game = gameInfo(type)
  return (
    <Card className="flex items-center gap-3 !p-3">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-ink text-2xl ${game.color}`}>
        {game.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-soft">Jogo</span>
        <span className="block text-lg leading-tight font-extrabold">{game.title}</span>
      </span>
      {editable && (
        <button onClick={onChange} className="chip min-h-11 bg-sun">
          Trocar jogo
        </button>
      )}
    </Card>
  )
}
