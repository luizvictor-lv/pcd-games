import type { ReactNode } from 'react'

const TONES = {
  plain: '',
  sun: '!bg-sun',
  mint: '!bg-mint',
  coral: '!bg-coral !text-paper',
}

/** Cartão de destaque centralizado: tema da rodada, carta secreta, resultado… */
export function HeroCard({ tone = 'plain', className = '', children }: { tone?: keyof typeof TONES; className?: string; children: ReactNode }) {
  return <div className={`card animate-pop flex flex-col items-center gap-1 p-5 text-center ${TONES[tone]} ${className}`}>{children}</div>
}
