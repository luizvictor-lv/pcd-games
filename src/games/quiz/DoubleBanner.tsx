import { useEffect } from 'react'
import { sfx } from '@/lib/sound'

/** Aviso da pergunta que vale o dobro. `fresh`: acabou de aparecer (toca o som). */
export function DoubleBanner({ fresh, compact }: { fresh: boolean; compact: boolean }) {
  useEffect(() => {
    if (fresh) sfx.double()
  }, [fresh])
  if (compact) return <span className="chip self-center bg-coral text-paper">⭐ Valeu o dobro</span>
  return (
    <div role="status" className="card animate-pop !bg-coral px-4 py-3 text-center text-2xl font-extrabold text-paper">
      ⭐ Vale o dobro! ⭐
    </div>
  )
}
