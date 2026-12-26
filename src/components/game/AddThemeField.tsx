import { useState } from 'react'
import { normalize } from '@/lib/text'

interface Props {
  /** Temas que já aparecem na lista (marcados ou não). */
  options: string[]
  selected: string[]
  onAdd: (theme: string) => void
  /** Lista cheia: o texto fica no campo até abrir espaço. */
  full?: boolean
}

/** Campo "Outro tema…" para a turma criar temas próprios. */
export function AddThemeField({ options, selected, onAdd, full = false }: Props) {
  const [text, setText] = useState('')

  function add() {
    const typed = text.trim().slice(0, 24)
    if (!typed || full) return
    // "animal" e "Animal" são o mesmo tema: usa o que já está na lista
    const theme = options.find((o) => normalize(o) === normalize(typed)) ?? typed
    if (!selected.includes(theme)) onAdd(theme)
    setText('')
  }

  return (
    <div className="mt-3 flex gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        placeholder="Outro tema…"
        maxLength={24}
        className="field min-w-0 flex-1 !py-2 !text-base"
      />
      <button onClick={add} className="btn btn-sun !w-auto !min-h-0 px-4 !py-2" aria-label="Adicionar tema">
        +
      </button>
    </div>
  )
}
