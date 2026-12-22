import { Spinner } from '@/components/ui'
import type { GameInfo } from '@/games/catalog'

/** Botão de um jogo na tela inicial. */
export function GameCard({ game, loading, disabled, badge, onClick }: { game: GameInfo; badge?: string; loading: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={disabled} className="btn btn-paper h-full !justify-start gap-3 !p-3 text-left disabled:!opacity-50">
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-ink text-3xl ${game.color}`}>
        {game.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xl font-extrabold">{game.title}{badge && <span className="ml-2 align-middle text-sm font-semibold text-soft">({badge})</span>}</span>
        <span className="block text-sm font-medium text-soft">{game.text}</span>
      </span>
      {loading && <Spinner small />}
    </button>
  )
}
