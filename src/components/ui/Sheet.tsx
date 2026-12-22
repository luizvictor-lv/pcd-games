import type { ReactNode } from 'react'

/** Janela por cima da tela: embaixo no celular, no centro nas telas grandes. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="card safe-bottom animate-pop max-h-[88svh] w-full max-w-md overflow-y-auto p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-xl font-extrabold">{title}</h3>
        {children}
      </div>
    </div>
  )
}
