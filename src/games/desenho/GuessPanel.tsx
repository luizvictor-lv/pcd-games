import { useRef, useState } from 'react'
import { sfx } from '@/lib/sound'

const MAX_GUESSES = 40

/** Campo de palpite. A turma digita, sem falar em voz alta. */
export function GuessPanel({ initial, hit, onGuess }: { initial: string[]; hit?: number; onGuess: (list: string[]) => Promise<void> }) {
  const [guesses, setGuesses] = useState(initial)
  const [value, setValue] = useState('')
  const field = useRef<HTMLInputElement>(null)

  if (hit) {
    return (
      <div role="status" className="card animate-pop !bg-mint px-4 py-3 text-center text-xl font-extrabold">
        Você acertou! +{hit} pontos
      </div>
    )
  }

  async function send() {
    const v = value.trim().slice(0, 40)
    if (!v || guesses.length >= MAX_GUESSES) return
    const next = [...guesses, v]
    setGuesses(next)
    setValue('')
    field.current?.focus() // mantém o teclado aberto
    sfx.tap()
    try {
      await onGuess(next)
    } catch {
      setGuesses((g) => g.filter((_, i) => i !== next.length - 1))
      setValue(v)
    }
  }

  return (
    <div className="card flex flex-col gap-2 p-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <input
          ref={field}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="O que é?"
          aria-label="Seu palpite"
          className="field"
          autoComplete="off"
          enterKeyHint="send"
          maxLength={40}
        />
        <button type="submit" disabled={!value.trim()} className="btn btn-sun !w-auto px-4">
          Enviar
        </button>
      </form>
      <p className="truncate text-sm font-semibold text-soft">
        {guesses.length ? `Já tentou: ${[...guesses].reverse().join(', ')}` : 'Digite, não fale! Pode errar à vontade.'}
      </p>
    </div>
  )
}
