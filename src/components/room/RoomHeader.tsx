import { ReactionButton } from '@/components/room/ReactionButton'
import { Logo } from '@/components/ui'
import { gameInfo } from '@/games/catalog'
import { useMuted } from '@/hooks/useMuted'
import { setMuted } from '@/lib/sound'
import type { Room } from '@/types'

/** Topo da sala: jogo, código, reações, som e sair. */
export function RoomHeader({
  room,
  count,
  isHost,
  onReact,
  onLeave,
}: {
  room: Room
  count: number
  isHost: boolean
  onReact: (emoji: string) => void
  onLeave: () => void
}) {
  const muted = useMuted()
  return (
    <header className="flex items-center gap-2 pt-2 sm:gap-3">
      <span className="hidden min-[380px]:inline-flex">
        <Logo size="sm" />
      </span>
      <div className="min-w-0 flex-1 sm:pl-1">
        <p className="truncate text-lg leading-tight font-extrabold">{gameInfo(room.gameType).title}</p>
        <p className="truncate text-sm font-medium text-paper/80">
          Sala {room.code}, {count} {count === 1 ? 'pessoa' : 'pessoas'}
          {isHost ? ', você comanda 👑' : ''}
        </p>
      </div>
      <ReactionButton onSend={onReact} />
      <button
        onClick={() => setMuted(!muted)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-paper/60 text-lg"
        aria-label={muted ? 'Ligar som' : 'Desligar som'}
        aria-pressed={muted}
      >
        {muted ? '🔇' : '🔊'}
      </button>
      <button onClick={onLeave} className="rounded-lg border-2 border-paper/60 px-3 py-1.5 text-sm font-bold">
        Sair
      </button>
    </header>
  )
}
