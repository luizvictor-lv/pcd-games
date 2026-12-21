import type { ReactNode } from 'react'
import type { Room } from '@/types'

/** Linha do topo da rodada: "Rodada 2 de 5" e um detalhe à direita. */
export function RoundHeader({ room, label = 'Rodada', children }: { room: Room; label?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-semibold text-paper/85">
        {label} {room.currentRound} de {room.config.rounds}
      </span>
      {children}
    </div>
  )
}
