import type { DOMAttributes } from 'react'
import { useEffect, useRef } from 'react'
import { paint } from '@/games/desenho/strokes'

type CanvasEvents = Partial<Pick<DOMAttributes<HTMLCanvasElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel'>>

const REPLAY_MS = 1900 // um pouco menos que o intervalo de envio (SEND_MS)

/** Quadro branco. Com `replay`, o que acabou de chegar é desenhado aos poucos, como se fosse ao vivo. */
export function Board({ text, replay = false, className = '', ...handlers }: { text: string; replay?: boolean; className?: string } & CanvasEvents) {
  const ref = useRef<HTMLCanvasElement>(null)
  const shown = useRef('')

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const fit = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const dpr = Math.min(3, window.devicePixelRatio || 1)
      const w = Math.max(1, Math.round(width * dpr))
      const h = Math.max(1, Math.round(height * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
    }
    const show = (t: string) => {
      shown.current = t
      paint(ctx, t, canvas.width, canvas.height)
    }
    fit()

    let frame = 0
    const from = shown.current
    // Continuação do que já está na tela? Anima. Desfez ou limpou? Troca na hora.
    if (replay && text.length > from.length && text.startsWith(from)) {
      show(from)
      const t0 = performance.now()
      const step = (t: number) => {
        const k = Math.min(1, Math.max(0, (t - t0) / REPLAY_MS))
        show(text.slice(0, from.length + Math.round((text.length - from.length) * k)))
        if (k < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    } else show(text)

    const resize = new ResizeObserver(() => {
      fit()
      show(shown.current)
    })
    resize.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
    }
  }, [text, replay])

  return (
    <canvas
      ref={ref}
      {...handlers}
      role="img"
      aria-label="Quadro de desenho"
      className={`card mx-auto block aspect-[4/3] w-full max-w-[max(17rem,calc((100svh-28rem)*4/3))] bg-paper ${className}`}
    />
  )
}
