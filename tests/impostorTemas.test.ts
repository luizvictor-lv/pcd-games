import { expect, it } from 'vitest'
import { defaultImpostorConfig } from '@/games/impostor/actions'
import { EXTRA_CATEGORIES, IMPOSTOR_WORDS, pickWord } from '@/games/impostor/data'

it('temas extras existem, sem palavra repetida, e não entram no padrão', () => {
  expect(EXTRA_CATEGORIES).toEqual(['Harry Potter', 'Marvel'])
  const all = Object.values(IMPOSTOR_WORDS).flat()
  expect(new Set(all).size).toBe(all.length)
  for (const c of EXTRA_CATEGORIES) expect(defaultImpostorConfig().categories).not.toContain(c)
})

it('passa por todas as palavras antes de repetir, e nunca repete em seguida', () => {
  for (const c of Object.keys(IMPOSTOR_WORDS)) {
    const total = IMPOSTOR_WORDS[c].length
    const seen: string[] = []
    for (let i = 0; i < total * 2; i++) {
      const w = pickWord(c, seen)
      expect(w).toBeTruthy()
      expect(w).not.toBe(seen.at(-1))
      seen.push(w)
    }
    expect(new Set(seen.slice(0, total)).size).toBe(total)
  }
})
