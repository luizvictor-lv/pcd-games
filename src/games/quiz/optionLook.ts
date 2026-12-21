export type OptionLook = 'normal' | 'chosen' | 'right' | 'wrong' | 'dim'

/** Como pintar a alternativa `i`, conforme a escolha e a revelação. */
export function optionLook(i: number, chosen: number | null, reveal: boolean, correct?: number): OptionLook {
  if (reveal) return i === correct ? 'right' : i === chosen ? 'wrong' : 'dim'
  if (chosen == null) return 'normal'
  return i === chosen ? 'chosen' : 'dim'
}
