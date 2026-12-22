const STOPWORDS = new Set('a o as os um uma de da do das dos em no na nos nas por para com que qual quais quem quanto quantos quantas como onde foi era e ao se sua seu suas seus ele ela eles elas the'.split(' '))

export function keywords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w)),
  )
}

/** Duas perguntas falam da mesma coisa? (palavras importantes em comum) */
export function sameSubject(a: Set<string>, b: Set<string>): boolean {
  if (!a.size || !b.size) return false
  let common = 0
  for (const w of a) if (b.has(w)) common++
  const union = a.size + b.size - common
  return (common >= 3 && common / Math.min(a.size, b.size) >= 0.75) || common / union >= 0.5
}

// Personagens, lugares e histórias citados (nomes próprios), para não ter 2 perguntas da mesma história
const COMMON_NAMES = new Set(
  'deus senhor jesus cristo biblia israel testamento novo antigo espirito santo qual quem quantos quantas quanto como onde quando segundo verdade mentira pai filho brasil brasileiro copa mundo terra sol oscar olimpiadas jogos estados unidos america europa sul norte segunda primeira guerra mundial rio'.split(' '),
)

// Histórias citadas sem nome próprio contam como o personagem principal
const STORY_WORDS: Record<string, string> = {
  diluvio: 'noe', arca: 'noe', peixe: 'jonas', baleia: 'jonas', ninive: 'jonas', leoes: 'daniel', gigante: 'golias',
  funda: 'golias', sarca: 'moises', pragas: 'moises', mandamentos: 'moises', manjedoura: 'belem', fornalha: 'daniel',
}

const plain = (w: string) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function entities(text: string, answer = ''): Set<string> {
  const out = new Set<string>()
  const words = text.replace(/[^\p{L}\s-]/gu, ' ').split(/\s+/).filter(Boolean)
  words.forEach((w, i) => {
    if (i === 0) return
    if (/^\p{Lu}\p{Ll}{2,}/u.test(w) && !COMMON_NAMES.has(plain(w))) out.add(plain(w))
  })
  for (const w of answer.split(/\s+/)) if (/^\p{Lu}\p{Ll}{2,}/u.test(w) && !COMMON_NAMES.has(plain(w))) out.add(plain(w))
  for (const w of words) {
    const story = STORY_WORDS[plain(w)]
    if (story) out.add(story)
  }
  return out
}
