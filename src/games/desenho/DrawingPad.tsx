import type { PointerEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Board } from '@/games/desenho/Board'
import { BOARD_H, BOARD_W, COLOR_NAMES, COLORS, encodePoint, ERASER, MAX_CHARS, SIZES, undo } from '@/games/desenho/strokes'

/** De quanto em quanto tempo o desenho vai para a turma. Menor = mais leituras do Firebase. */
const SEND_MS = 2000
const MIN_STEP = 7 // distância mínima entre pontos (no quadro de 1296)

/** Quadro de quem está desenhando, com cores, espessura, desfazer e limpar. */
export function DrawingPad({ initial, onSend }: { initial: string; onSend: (text: string) => Promise<void> }) {
  const [text, setText] = useState(initial)
  const [color, setColor] = useState(0)
  const [size, setSize] = useState(0)
  const drawing = useRef<{ id: number; x: number; y: number } | null>(null)
  const latest = useRef(initial)
  const sent = useRef(initial)
  const send = useRef(onSend)
  useEffect(() => {
    send.current = onSend
  })

  // Manda o desenho em blocos, e só se mudou
  useEffect(() => {
    let busy = false
    const id = setInterval(() => {
      const now = latest.current
      if (busy || now === sent.current) return
      busy = true
      send
        .current(now)
        .then(() => {
          sent.current = now
        })
        .catch(() => {})
        .finally(() => {
          busy = false
        })
    }, SEND_MS)
    return () => clearInterval(id)
  }, [])

  function change(next: string) {
    latest.current = next
    setText(next)
  }

  function at(e: PointerEvent<HTMLCanvasElement>, ev: { clientX: number; clientY: number }) {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: ((ev.clientX - r.left) / r.width) * BOARD_W, y: ((ev.clientY - r.top) / r.height) * BOARD_H }
  }

  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (drawing.current || latest.current.length > MAX_CHARS) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = at(e, e)
    drawing.current = { id: e.pointerId, ...p }
    change(`${latest.current}${latest.current ? ';' : ''}${color}${size}${encodePoint(p.x, p.y)}`)
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    const last = drawing.current
    if (!last || last.id !== e.pointerId || latest.current.length > MAX_CHARS) return
    const events = e.nativeEvent.getCoalescedEvents?.() ?? []
    let add = ''
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const p = at(e, ev)
      if (Math.hypot(p.x - last.x, p.y - last.y) < MIN_STEP) continue
      last.x = p.x
      last.y = p.y
      add += encodePoint(p.x, p.y)
    }
    if (add) change(latest.current + add)
  }

  function up(e: PointerEvent<HTMLCanvasElement>) {
    if (drawing.current?.id === e.pointerId) drawing.current = null
  }

  return (
    <div className="flex flex-col gap-3">
      <Board text={text} className="touch-none cursor-crosshair select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />

      <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Cor">
        {COLORS.map((c, i) => (
          <button
            key={c}
            role="radio"
            aria-checked={color === i}
            aria-label={COLOR_NAMES[i]}
            onClick={() => setColor(i)}
            className={`flex h-10 items-center justify-center rounded-lg border-[2.5px] border-ink text-lg transition ${color === i ? 'ring-4 ring-sun' : ''}`}
            style={{ background: c }}
          >
            {i === ERASER && '🧽'}
          </button>
        ))}
      </div>

      <div className="flex gap-1.5">
        {SIZES.map((s, i) => (
          <button
            key={s}
            onClick={() => setSize(i)}
            aria-pressed={size === i}
            aria-label={`Espessura ${i + 1}`}
            className={`flex h-11 flex-1 items-center justify-center rounded-lg border-[2.5px] border-ink ${size === i ? 'bg-sun' : 'bg-paper'}`}
          >
            <span className="rounded-full bg-ink" style={{ width: 6 + i * 6, height: 6 + i * 6 }} />
          </button>
        ))}
        <button onClick={() => change(undo(latest.current))} disabled={!text} className={TOOL}>
          Desfazer
        </button>
        <button onClick={() => change('')} disabled={!text} className={TOOL}>
          Limpar
        </button>
      </div>
      {text.length > MAX_CHARS && <p className="text-center text-sm font-semibold">Quadro cheio. Desfaça ou limpe para continuar.</p>}
    </div>
  )
}

const TOOL = 'h-11 flex-[1.6] rounded-lg border-[2.5px] border-ink bg-paper text-sm font-bold text-ink disabled:opacity-50'
