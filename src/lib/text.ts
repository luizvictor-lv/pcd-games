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

/** Resumo curto de um texto, para identificar se ele mudou. */
export function textHash(t: string): string {
  let h = 5381
  for (const c of t) h = ((h << 5) + h + c.charCodeAt(0)) | 0
  return (h >>> 0).toString(36)
}
