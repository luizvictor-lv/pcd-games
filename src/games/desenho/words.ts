import { DRAW_THEMES, DRAW_WORDS } from '@/games/desenho/data'
import { shuffle } from '@/lib/random'
import { readList, writeList } from '@/lib/storage'
import { normalize } from '@/lib/text'

/** O que aparece na tela ("Televisão/TV" -> "Televisão"). */
export const wordLabel = (entry: string) => entry.split('/')[0]

const SMALL = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'de', 'da', 'do', 'das', 'dos', 'e', 'na', 'no'])
const clean = (t: string) =>
  normalize(t)
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !SMALL.has(w))
    .join('')

/** Diferença entre duas palavras (letras trocadas, a mais ou a menos). */
function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = row
  }
  return prev[b.length]
}

/** O palpite vale? Ignora acentos, artigos e plural, e perdoa erro pequeno de digitação. */
export function guessIsRight(guess: string, entry: string): boolean {
  const g = clean(guess)
  if (!g) return false
  return entry.split('/').some((option) => {
    const w = clean(option)
    if (g === w || g === `${w}s` || `${g}s` === w) return true
    const slack = w.length >= 10 ? 2 : w.length >= 6 ? 1 : 0
    return slack > 0 && g[0] === w[0] && Math.abs(g.length - w.length) <= slack && distance(g, w) <= slack
  })
}

/** Dica com o tamanho da palavra: "Arco-íris" -> "____ ____". */
export const wordMask = (entry: string) =>
  wordLabel(entry)
    .replace(/-/g, ' ')
    .replace(/[^\s]/g, '_')

const SEEN_KEY = 'pcd.desenho.seen'

/** Três opções, de temas diferentes quando dá, evitando as que já saíram neste aparelho. */
export function drawOptions(themes: string[], count = 3): { theme: string; entry: string }[] {
  const seen = new Set(readList(SEEN_KEY))
  const pool = shuffle((themes.length ? themes : DRAW_THEMES).filter((t) => DRAW_WORDS[t]))
  const out: { theme: string; entry: string }[] = []
  for (let i = 0; out.length < count; i++) {
    const theme = pool[i % pool.length]
    const free = DRAW_WORDS[theme].filter((w) => !out.some((o) => o.entry === w))
    const fresh = free.filter((w) => !seen.has(w))
    out.push({ theme, entry: shuffle(fresh.length ? fresh : free)[0] })
  }
  writeList(SEEN_KEY, [...seen, ...out.map((o) => o.entry)].slice(-150))
  return out
}
