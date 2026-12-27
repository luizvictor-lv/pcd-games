import { useEffect, useState } from 'react'
import { DealingCard } from '@/components/game/DealingCard'
import { sfx } from '@/lib/sound'
import type { CardDoc } from '@/types'

const HIDE_MS = 8000

/**
 * Carta do modo presencial. Com todo mundo na mesma roda, nada pode entregar o impostor de longe:
 * mesma cor, mesmo som e mesmo formato para todos. Esconde sozinha.
 */
export function LiveCard({ card, onSeen }: { card: CardDoc | null; onSeen: () => void }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const id = setTimeout(() => setOpen(false), HIDE_MS)
    return () => clearTimeout(id)
  }, [open])
  if (!card) return <DealingCard />
  const isImpostor = card.role === 'impostor'

  return (
    <button
      onClick={() => {
        sfx.tap()
        if (!open) onSeen()
        setOpen((v) => !v)
      }}
      className={`card animate-pop flex h-60 flex-col items-center justify-center gap-2 p-5 text-center ${open ? '!bg-sun' : ''}`}
      aria-label={open ? 'Esconder carta' : 'Mostrar carta'}
    >
      {open ? (
        <>
          <span className="text-sm font-semibold">{isImpostor ? 'Disfarce bem:' : 'A palavra secreta é'}</span>
          <span className="text-3xl leading-tight font-extrabold text-balance">{isImpostor ? 'Você é o impostor' : card.word}</span>
          <span className="text-sm font-semibold">{isImpostor ? 'Descubra a palavra pelas dicas.' : 'Dê uma dica sem entregar.'}</span>
          <span className="mt-1 text-xs font-semibold opacity-75">Toque para esconder</span>
        </>
      ) : (
        <>
          <span className="text-5xl">🂠</span>
          <span className="text-xl font-extrabold">Toque para ver sua carta</span>
          <span className="text-sm text-soft">Vire o celular só para você. Ela se esconde sozinha.</span>
        </>
      )}
    </button>
  )
}
