import { GameCard } from '@/components/game/GameCard'
import { Button, Sheet } from '@/components/ui'
import { GAMES } from '@/games/catalog'
import type { GameType } from '@/types'

/** Lista de jogos para trocar sem sair da sala. */
export function GamePickerSheet({
  current,
  busy,
  onPick,
  onClose,
}: {
  current: GameType
  busy: GameType | null
  onPick: (type: GameType) => void
  onClose: () => void
}) {
  return (
    <Sheet title="Qual é o próximo jogo?" onClose={onClose}>
      <p className="mt-1 text-soft">Todo mundo continua na sala e o Placar da noite segue valendo.</p>
      <div className="mt-4 flex flex-col gap-3">
        {GAMES.map((g) => (
          <GameCard
            key={g.type}
            game={g}
            loading={busy === g.type}
            disabled={!!busy}
            badge={g.type === current ? 'Atual' : undefined}
            onClick={() => onPick(g.type)}
          />
        ))}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </Sheet>
  )
}
