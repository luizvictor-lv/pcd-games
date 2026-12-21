import { Button, Sheet } from '@/components/ui'
import { finishNow } from '@/services/rooms'
import type { Room } from '@/types'

/** Confirmação de saída. O anfitrião também pode encerrar a partida para todos. */
export function LeaveSheet({
  room,
  isHost,
  leaving,
  onLeave,
  onClose,
}: {
  room: Room
  isHost: boolean
  leaving: boolean
  onLeave: () => void
  onClose: () => void
}) {
  const inGame = room.status !== 'lobby' && room.status !== 'finished'
  return (
    <Sheet title="Sair da sala?" onClose={onClose}>
      <p className="mt-1 text-soft">
        {isHost ? 'Outra pessoa da sala passa a comandar a partida.' : 'Dá para voltar depois com o mesmo código.'}
      </p>
      <div className="mt-4 flex flex-col gap-2">
        <Button variant="danger" onClick={onLeave} loading={leaving}>
          Sair
        </Button>
        {isHost && inGame && (
          <Button
            variant="secondary"
            onClick={() => {
              onClose()
              finishNow(room).catch(() => {})
            }}
          >
            Encerrar partida para todos
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          Continuar jogando
        </Button>
      </div>
    </Sheet>
  )
}
