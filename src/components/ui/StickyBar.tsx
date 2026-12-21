import type { ReactNode } from 'react'

// As margens negativas acompanham o respiro lateral da sala (RoomScreen)
const BLEED = '-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0'

/** Cabeçalho que continua à vista ao rolar (letra, tempo). */
export function StickyTop({ children }: { children: ReactNode }) {
  return <div className={`sticky top-0 z-30 bg-board pt-2 pb-3 ${BLEED}`}>{children}</div>
}

/** Botões principais presos embaixo da tela. */
export function StickyBottom({ children }: { children: ReactNode }) {
  return (
    <div
      className={`safe-bottom sticky bottom-0 flex flex-col gap-2 pt-3 ${BLEED}`}
      style={{ background: 'linear-gradient(transparent, var(--color-board) 30%)' }}
    >
      {children}
    </div>
  )
}
