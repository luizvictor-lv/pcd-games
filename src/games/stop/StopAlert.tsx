import { useEffect } from 'react'
import { sfx } from '@/lib/sound'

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
