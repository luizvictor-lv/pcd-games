import { useCallback, useEffect, useRef, useState } from 'react'
import { REACTIONS, sendReaction, watchReactions } from '../services/reactions'
import { tap } from '../lib/haptics'
import type { Player } from '../types'

interface Floating {
  key: string
  emoji: string
  name: string
  x: number // posição horizontal (% da tela)
  mine: boolean
}

const MIN_GAP_MS = 500 // evita enxurrada de toques
const LIFE_MS = 2600

export function useReactions(code: string, uid: string, players: Player[]) {
  const [floating, setFloating] = useState<Floating[]>([])
  const names = useRef(new Map<string, string>())
  useEffect(() => {
    names.current = new Map(players.map((p) => [p.id, p.nickname]))
  }, [players])
  const n = useRef(0)
  const last = useRef(0)

  const show = useCallback((key: string, emoji: string, name: string, mine: boolean) => {
    const x = mine ? 78 + Math.random() * 12 : 10 + Math.random() * 70
    setFloating((cur) => [...cur.slice(-14), { key, emoji, name, x, mine }])
    setTimeout(() => setFloating((cur) => cur.filter((f) => f.key !== key)), LIFE_MS)
  }, [])

  useEffect(
    () => watchReactions(code, uid, (r) => show(r.key, r.emoji, names.current.get(r.playerId) ?? '', false)),
    [code, uid, show],
  )

  const send = useCallback(
    (emoji: string) => {
      const now = Date.now()
      if (now - last.current < MIN_GAP_MS) return
      last.current = now
      tap()
      n.current += 1
      show(`me:${n.current}:${now}`, emoji, 'Você', true)
      sendReaction(code, uid, emoji, n.current).catch(() => {})
    },
    [code, uid, show],
  )

  return { floating, send }
}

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

/** Camada por cima da tela onde as reações sobem. */
export function ReactionLayer({ floating }: { floating: Floating[] }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-live="polite">
      {floating.map((f) => (
        <div key={f.key} className="reaction-float absolute bottom-24 flex flex-col items-center" style={{ left: `${f.x}%` }}>
          <span className="text-4xl drop-shadow-[0_2px_0_rgba(22,20,43,0.6)] sm:text-5xl">{f.emoji}</span>
          {f.name && (
            <span className="mt-0.5 max-w-24 truncate rounded-full border-2 border-ink bg-paper px-2 text-xs font-bold text-ink">{f.name}</span>
          )}
        </div>
      ))}
    </div>
  )
}
