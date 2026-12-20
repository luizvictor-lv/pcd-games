import { useEffect, useRef, useState } from 'react'
import { STOP_LETTERS } from '../data/stopData'
import { sfx } from '../lib/sound'
import { serverNow } from '../services/gameService'

/**
 * Roleta que gira pelas letras e para na sorteada.
 * `until` = horário (servidor) em que a roleta termina; todos os celulares param juntos.
 */
export function LetterRoulette({ letter, until, now }: { letter: string; until: number; now: number }) {
  const total = 3000
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [shown, setShown] = useState(letter)
  const left = until - now
  const done = left <= 0
  const lastTick = useRef(0)

  useEffect(() => {
    if (done || reduce) {
      setShown(letter)
      return
    }
    let raf = 0
    let idx = Math.floor(Math.random() * STOP_LETTERS.length)
    const loop = () => {
      const remaining = until - serverNow()
      const t = Math.min(1, Math.max(0, 1 - remaining / total))
      // desacelera: intervalo entre trocas cresce de 50ms até ~380ms
      const interval = 50 + 330 * t * t
      const ts = performance.now()
      if (ts - lastTick.current >= interval) {
        lastTick.current = ts
        if (t >= 0.97) {
          setShown(letter)
        } else {
          idx = (idx + 1) % STOP_LETTERS.length
          setShown(STOP_LETTERS[idx])
          sfx.spin()
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, letter, until])

  const landing = left < 350
  const landed = useRef(false)
  useEffect(() => {
    if (landing && !done && !landed.current) {
      landed.current = true
      sfx.land()
    }
  }, [landing, done])

  if (done) return null

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-board p-6" role="status" aria-live="polite">
      <p className="text-2xl font-extrabold">Sorteando a letra…</p>
      <div className="relative">
        {/* "ponteiro" da roleta */}
        <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-3xl text-sun drop-shadow" aria-hidden>
          ▼
        </span>
        <span
          className={`tile h-44 w-44 text-[7rem] transition-transform duration-200 ${landing ? 'scale-110 -rotate-3' : 'rotate-0'}`}
          aria-label={landing ? `Letra ${letter}` : 'Sorteando'}
        >
          {landing ? letter : shown}
        </span>
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {STOP_LETTERS.map((l) => (
          <span key={l} className={`h-2 w-2 rounded-full ${l === (landing ? letter : shown) ? 'bg-sun' : 'bg-paper/30'}`} />
        ))}
      </div>
    </div>
  )
}

/** Alerta de tela cheia quando alguém aperta STOP. */
export function StopAlert({ by, isMe, onDone }: { by: string; isMe?: boolean; onDone: () => void }) {
  useEffect(() => {
    sfx.stop()
    const t = setTimeout(onDone, 2200)
    return () => clearTimeout(t)
  }, [onDone])
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-coral p-6 text-center" role="alert" onClick={onDone}>
      <span className="animate-pop text-8xl font-extrabold tracking-tight drop-shadow-[0_6px_0_var(--color-ink)]">STOP!</span>
      <p className="animate-pop text-2xl font-extrabold">{by === '⏰ Tempo' ? 'O tempo acabou' : isMe ? 'Você deu STOP' : `${by} deu STOP`}</p>
      <p className="font-semibold opacity-90">Enviando as respostas de todo mundo…</p>
    </div>
  )
}
