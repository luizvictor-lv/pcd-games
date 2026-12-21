/** Remove acentos, espaços extras e caixa. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Primeira letra "de verdade" de uma palavra (sem acento). */
export function firstLetter(word: string): string {
  return normalize(word).replace(/[^a-z]/g, '').charAt(0).toUpperCase()
}
