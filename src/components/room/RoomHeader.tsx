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
  onPlayers,
  onLeave,
}: {
  room: Room
  count: number
  isHost: boolean
  onReact: (emoji: string) => void
  onPlayers: () => void
  onLeave: () => void
}) {
  const muted = useMuted()
  return (
    <header className="flex items-center gap-2 pt-2 sm:gap-3">
      <span className="hidden min-[380px]:inline-flex">
        <Logo size="sm" />
      </span>
      <button onClick={onPlayers} className="min-w-0 flex-1 text-left sm:pl-1" aria-label="Ver quem está na sala">
        <span className="block truncate text-lg leading-tight font-extrabold">{gameInfo(room.gameType).title}</span>
        <span className="block truncate text-sm font-medium text-paper/80">
          {room.code} · <span className="underline underline-offset-2">👥 {count}</span>
          {isHost && (
            <>
              {' · 👑'}
              <span className="hidden sm:inline"> você comanda</span>
            </>
          )}
        </span>
      </button>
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
