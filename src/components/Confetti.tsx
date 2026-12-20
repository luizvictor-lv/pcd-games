import { useEffect, useRef } from 'react'

/** Chuva de confete leve em canvas (some sozinha). */
export function Confetti({ duration = 4500 }: { duration?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const c = ref.current
    if (!c) return
    const g = c.getContext('2d')
    if (!g) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const resize = () => {
      c.width = window.innerWidth * dpr
      c.height = window.innerHeight * dpr
    }
    resize()
    const colors = ['#ffd23f', '#ff5d5d', '#2bd67b', '#7cc8ff', '#ffffff']
    const W = () => c.width
    const parts = Array.from({ length: 140 }, () => ({
      x: Math.random() * W(),
      y: -Math.random() * c.height * 0.6,
      w: (6 + Math.random() * 6) * dpr,
      h: (10 + Math.random() * 8) * dpr,
      vy: (2 + Math.random() * 3) * dpr,
      vx: (Math.random() - 0.5) * 2 * dpr,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)],
    }))
    const start = performance.now()
    let raf = 0
    const frame = (t: number) => {
      const elapsed = t - start
      g.clearRect(0, 0, c.width, c.height)
      const fade = Math.max(0, Math.min(1, (duration - elapsed) / 800))
      for (const p of parts) {
        p.x += p.vx + Math.sin((t / 400) + p.rot) * 0.6
        p.y += p.vy
        p.rot += p.vr
        if (p.y > c.height + 20 && elapsed < duration - 1200) {
          p.y = -20
          p.x = Math.random() * W()
        }
        g.save()
        g.globalAlpha = fade
        g.translate(p.x, p.y)
        g.rotate(p.rot)
        g.fillStyle = p.color
        g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
        g.restore()
      }
      if (elapsed < duration) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [duration])
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-50 h-full w-full" aria-hidden />
}
