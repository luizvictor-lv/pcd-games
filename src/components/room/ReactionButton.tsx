import { useEffect, useRef, useState } from 'react'
import { REACTIONS } from '@/services/reactions'

/** Botão no topo que abre a barra de emojis. */
export function ReactionButton({ onSend }: { onSend: (emoji: string) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Fecha sozinha depois de um tempo sem uso, ou ao tocar fora
  const keepOpen = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOpen(false), 5000)
  }
  useEffect(() => {
    if (!open) return
    keepOpen()
    const out = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', out)
    return () => {
      clearTimeout(timer.current)
      document.removeEventListener('pointerdown', out)
    }
  }, [open])

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 text-lg ${open ? 'border-ink bg-sun' : 'border-paper/60'}`}
        aria-label="Mandar reação"
        aria-expanded={open}
      >
        😀
      </button>
      {open && (
        <div
          role="toolbar"
          aria-label="Reações"
          className="animate-pop fixed inset-x-3 top-[calc(max(env(safe-area-inset-top),0.75rem)+3.25rem)] z-50 flex justify-between gap-1 rounded-2xl border-[2.5px] border-ink bg-paper p-1.5 shadow-[4px_4px_0_var(--color-ink)] sm:absolute sm:inset-x-auto sm:top-11 sm:right-0 sm:justify-start"
        >
          {REACTIONS.map((e) => (
            <button
              key={e}
              onClick={() => {
                onSend(e)
                keepOpen()
              }}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-2xl transition active:scale-90 hover:bg-paper-2 sm:h-12 sm:w-12 sm:text-3xl"
              aria-label={`Reagir com ${e}`}
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
