import type { DesenhoPayload } from '@/types'

/** Tema e tamanho da palavra. Na metade do tempo aparece a primeira letra. */
export function WordHint({ payload, showLetter }: { payload: DesenhoPayload; showLetter: boolean }) {
  const mask = payload.mask ?? ''
  const letters = mask.replace(/\s/g, '').length
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center">
      <span className="font-semibold text-paper/85">{payload.theme}</span>
      <span className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xl font-extrabold" aria-label={`${letters} letras`}>
        {mask.split(' ').map((w, k) => (
          <span key={k} className="flex gap-1">
            {[...w].map((_, i) => (
              <span key={i} className="w-4 border-b-[3px] border-paper text-center leading-6">
                {showLetter && k === 0 && i === 0 ? <span className="animate-pop inline-block">{payload.letter}</span> : '\u00a0'}
              </span>
            ))}
          </span>
        ))}
      </span>
    </div>
  )
}
