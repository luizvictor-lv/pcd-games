import { useState } from 'react'
import { DealingCard } from '@/components/game/DealingCard'
import type { RoomState } from '@/hooks/useRoomState'
import { sfx } from '@/lib/sound'

/** Carta secreta: começa escondida para ninguém espiar a tela. */
export function SecretCard({ card }: { card: RoomState['myCard'] }) {
  const [open, setOpen] = useState(false)
  if (!card) {
    return <DealingCard />
  }
  const isImpostor = card.role === 'impostor'
  return (
    <button
      onClick={() => {
        sfx.tap()
        setOpen((v) => !v)
      }}
      className={`card animate-pop flex min-h-36 flex-col items-center justify-center gap-1 p-5 text-center ${open && isImpostor ? '!bg-coral !text-paper' : open ? '!bg-sun' : ''}`}
      aria-label={open ? 'Esconder carta' : 'Mostrar carta'}
    >
      {!open ? (
        <>
          <span className="text-4xl">🂠</span>
          <span className="text-lg font-extrabold">Toque para ver sua carta</span>
          <span className="text-sm text-soft">Cuidado para ninguém espiar</span>
        </>
      ) : isImpostor ? (
        <>
          <span className="text-4xl">🤫</span>
          <span className="text-3xl font-extrabold">Você é o impostor!</span>
          <span className="font-semibold">Tema: {card.category}. Descubra a palavra pelas dicas e disfarce.</span>
        </>
      ) : (
        <>
          <span className="text-sm font-semibold">A palavra secreta é</span>
          <span className="text-4xl font-extrabold">{card.word}</span>
          <span className="text-sm font-semibold">Dê uma dica sem entregar demais. Um de vocês é o impostor.</span>
        </>
      )}
      {open && <span className="mt-1 text-xs font-semibold opacity-75">Toque para esconder</span>}
    </button>
  )
}
