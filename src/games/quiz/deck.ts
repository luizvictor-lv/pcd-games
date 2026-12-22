import { doc, getDoc, setDoc } from 'firebase/firestore'
import { GENERAL_QUESTIONS, GENERAL_THEMES } from '@/games/quiz/data/geralData'
import { QUIZ_QUESTIONS } from '@/games/quiz/data/quizQuestions'
import { TF_STATEMENTS } from '@/games/quiz/data/verdadeData'
import { VERSES } from '@/games/quiz/data/versiculoData'
import { loadFlags } from '@/games/quiz/flags'
import { rememberSeen, rememberTexts, seenOnDevice, textHistory } from '@/games/quiz/history'
import { entities, keywords, sameSubject } from '@/games/quiz/similarity'
import { getDb } from '@/lib/firebase'
import { shuffle } from '@/lib/random'
import { generateQuiz, type GeneratedQuestion, type QuizMode } from '@/services/aiService'
import { isQuizLike, type GameType, type QuizConfig, type Room } from '@/types'

// Perguntas criadas pela IA nesta sala (guardadas em secrets/bank, só o anfitrião lê)
type BankQuestion = GeneratedQuestion & { id: string; level: string }

const bankCache = new Map<string, Record<string, BankQuestion>>()

export async function loadBank(code: string): Promise<Record<string, BankQuestion>> {
  const cached = bankCache.get(code)
  if (cached) return cached
  try {
    const s = await getDoc(doc(getDb(), 'rooms', code, 'secrets', 'bank'))
    const bank = (s.data()?.questions ?? {}) as Record<string, BankQuestion>
    bankCache.set(code, bank)
    return bank
  } catch {
    return {}
  }
}

/** Temas escolhidos no Quiz Geral (nenhum = todos). */
const themesOf = (c: QuizConfig) => (c.themes?.length ? c.themes : GENERAL_THEMES)

/** Itens locais de cada jogo tipo quiz (id + texto, para evitar repetição). */
function localPool(type: GameType, c: QuizConfig): { id: string; text: string; full: string }[] {
  const level = c.level ?? 'misto'
  if (type === 'verdade') return TF_STATEMENTS.map((t) => ({ id: t.id, text: t.text, full: t.text }))
  if (type === 'geral') {
    const mine = GENERAL_QUESTIONS.filter((q) => themesOf(c).includes(q.theme))
    const exact = mine.filter((q) => level === 'misto' || q.level === level)
    // Poucas perguntas prontas deste nível: completa com outros níveis dos mesmos temas
    return (exact.length >= c.rounds ? exact : mine).map((q) => ({ id: q.id, text: q.question, full: `${q.question} ${q.options[0]}` }))
  }
  if (type === 'versiculo') return VERSES.map((v) => ({ id: v.id, text: v.start, full: v.start }))
  // Para comparar assunto, todas as perguntas do jogo contam (não só as do nível)
  return QUIZ_QUESTIONS.filter((q) => level === 'misto' || q.level === level).map((q) => ({ id: q.id, text: q.question, full: `${q.question} ${q.options[0]}` }))
}

// Cada pedido à IA foca em uma parte da Bíblia, para variar os assuntos
const FOCUS = [
  'Gênesis e Êxodo (criação, patriarcas, José, Moisés)',
  'Levítico a Rute (deserto, conquista de Canaã, juízes)',
  '1 e 2 Samuel, Reis e Crônicas (Saul, Davi, Salomão, reis e profetas como Elias e Eliseu)',
  'Esdras, Neemias, Ester, Jó, Salmos, Provérbios e Eclesiastes',
  'Profetas maiores e menores (Isaías, Jeremias, Daniel, Jonas e outros)',
  'Evangelhos: nascimento, milagres e parábolas de Jesus',
  'Evangelhos: discípulos, paixão, morte e ressurreição de Jesus',
  'Atos dos Apóstolos (igreja primitiva, Pedro, Paulo e viagens)',
  'Cartas de Paulo e cartas gerais, e Apocalipse',
  'Mulheres da Bíblia, números e lugares pouco lembrados',
]

const aiModeOf = (t: GameType): QuizMode | null =>
  t === 'quiz' ? 'quiz' : t === 'geral' ? 'geral' : t === 'verdade' ? 'tf' : null

/** Textos que a IA deve evitar: histórico do aparelho, banco da sala e perguntas do jogo já usadas. */
function pastQuizTexts(room: Room, c: QuizConfig, bank: Record<string, BankQuestion>): string[] {
  const type = room.gameType
  const aiMode = aiModeOf(type)
  const pool = localPool(type, c)
  const used = new Set([...(c.used ?? []), ...seenOnDevice(type)])
  return [
    ...textHistory(type),
    ...Object.values(bank).map((q) => `${q.question} ${aiMode !== 'tf' ? q.options[0] : ''}`),
    ...pool.filter((q) => used.has(q.id)).map((q) => q.text),
  ]
}

/** Pede perguntas novas à IA, em lotes paralelos com focos diferentes (um pouco a mais que o necessário). */
async function requestAiQuestions(room: Room, c: QuizConfig, pastTexts: string[]): Promise<GeneratedQuestion[]> {
  const aiMode = aiModeOf(room.gameType)
  if (!aiMode) return []
  const level = c.level ?? 'misto'
  const want = Math.min(36, c.rounds + 8)
  const batches = Math.min(4, Math.ceil(want / 8))
  const per = Math.ceil(want / batches)
  let focuses = shuffle(FOCUS).slice(0, batches).map((f) => `${f}; no máximo uma pergunta por personagem ou história`)
  if (aiMode === 'geral') {
    // Divide os temas escolhidos entre os pedidos
    const themes = shuffle(themesOf(c))
    focuses = Array.from({ length: batches }, (_, i) => themes.filter((_, k) => k % batches === i || themes.length <= i).join(', '))
  }
  const avoid = pastTexts.slice(-120).map((t) => t.slice(0, 110))
  const results = await Promise.all(
    focuses.map((f) => generateQuiz(level, per, avoid, aiMode, f)),
  )
  return results.flat()
}

// Perguntas pedidas com antecedência (no lobby), para a partida começar sem espera
const PREFETCH_TTL_MS = 15 * 60_000

let prefetched: { key: string; at: number; promise: Promise<GeneratedQuestion[]> } | null = null

const prefetchKey = (room: Room, c: QuizConfig) => `${room.code}|${room.game}|${room.gameType}|${c.level ?? 'misto'}|${c.rounds}|${(c.themes ?? []).join()}`

/** Só o anfitrião, no lobby: já começa a gerar as perguntas da próxima partida. */
export function prefetchQuiz(room: Room) {
  if (!isQuizLike(room.gameType) || !aiModeOf(room.gameType)) return
  const c = room.config as QuizConfig
  if (!c.useAI) return
  const key = prefetchKey(room, c)
  if (prefetched?.key === key && Date.now() - prefetched.at < PREFETCH_TTL_MS) return
  const promise = Promise.all([loadBank(room.code), loadFlags(room.gameType)])
    .then(([bank, flags]) => requestAiQuestions(room, c, [...pastQuizTexts(room, c, bank), ...flags.texts]))
    .catch(() => [] as GeneratedQuestion[])
  prefetched = { key, at: Date.now(), promise }
}

/** Pega as perguntas adiantadas desta configuração (se houver) e limpa. */
async function takePrefetch(room: Room, c: QuizConfig): Promise<GeneratedQuestion[]> {
  const p = prefetched
  prefetched = null
  if (!p || p.key !== prefetchKey(room, c) || Date.now() - p.at > PREFETCH_TTL_MS) return []
  return p.promise
}

/** Monta o baralho: itens novos da IA + itens do jogo que ainda não saíram. */
export async function buildQuizDeck(room: Room, c: QuizConfig): Promise<{ deck: string[]; used: string[]; rounds: number }> {
  const type = room.gameType
  const level = c.level ?? 'misto'
  const flags = await loadFlags(type)
  const pool = localPool(type, c).filter((q) => !flags.ids.has(q.id))
  const used = new Set([...(c.used ?? []), ...seenOnDevice(type)])

  const fresh: BankQuestion[] = []
  const deckEntities = new Set<string>()
  const aiMode = aiModeOf(type)
  if (c.useAI && aiMode) {
    const bank = await loadBank(room.code)
    // Perguntas marcadas como erradas entram na lista de "não repetir"
    const pastTexts = [...pastQuizTexts(room, c, bank), ...flags.texts]
    // Usa as perguntas pedidas enquanto a galera estava no lobby; se não houver (ou vieram vazias), pede agora
    let results = await takePrefetch(room, c)
    if (!results.length) results = await requestAiQuestions(room, c, pastTexts)

    // Descarta perguntas sobre o mesmo assunto de algo já jogado ou repetidas entre si
    // Perguntas do jogo que ainda vão sair não contam; só o que já foi jogado e o que a IA trouxe agora
    const seenKw = [...pastTexts, ...pool.filter((q) => used.has(q.id)).map((q) => q.full)].map(keywords)
    const stamp = Date.now().toString(36)
    for (const q of results) {
      const kw = keywords(q.question + ' ' + (aiMode !== 'tf' ? q.options[0] : ''))
      if (seenKw.some((k) => sameSubject(kw, k))) continue
      // Mesmo personagem/história de outra pergunta desta partida? Pula.
      const ent = entities(q.question, aiMode !== 'tf' ? q.options[0] : '')
      if ([...ent].some((e) => deckEntities.has(e))) continue
      ent.forEach((e) => deckEntities.add(e))
      seenKw.push(kw)
      fresh.push({ ...q, id: `ai-${stamp}-${fresh.length}`, level })
      if (fresh.length >= c.rounds) break
    }
    if (fresh.length) {
      const merged = { ...bank, ...Object.fromEntries(fresh.map((q) => [q.id, q])) }
      bankCache.set(room.code, merged)
      await setDoc(doc(getDb(), 'rooms', room.code, 'secrets', 'bank'), { questions: merged }).catch(() => {})
      rememberTexts(type, fresh.map((q) => `${q.question} ${aiMode !== 'tf' ? q.options[0] : ''}`.trim()))
    }
  }

  // Perguntas do jogo que falam do mesmo fato que uma pergunta nova da IA ficam de fora desta vez
  const freshKw = fresh.map((q) => keywords(`${q.question} ${aiMode !== 'tf' ? q.options[0] : ''}`))
  const clash = (full: string) => {
    const k = keywords(full)
    return freshKw.some((f) => sameSubject(k, f))
  }
  const unseen = shuffle(pool.filter((q) => !used.has(q.id) && !clash(q.full)).map((q) => q.id))
  const seenAgain = shuffle(pool.filter((q) => used.has(q.id) && !clash(q.full)).map((q) => q.id))
  const localNeeded = Math.max(0, c.rounds - fresh.length)
  // Escolhe do banco evitando personagens que já estão na partida; só repete personagem se faltar pergunta
  const fullById = new Map(pool.map((q) => [q.id, q.full]))
  const local: string[] = []
  const spare: string[] = []
  for (const id of [...unseen, ...seenAgain]) {
    if (local.length >= localNeeded) break
    const ent = entities(fullById.get(id) ?? '')
    if ([...ent].some((e) => deckEntities.has(e))) {
      spare.push(id)
      continue
    }
    ent.forEach((e) => deckEntities.add(e))
    local.push(id)
  }
  while (local.length < localNeeded && spare.length) local.push(spare.shift()!)
  const deck = shuffle([...fresh.map((q) => q.id), ...local])
  const rounds = Math.min(c.rounds, deck.length)

  const cycleDone = unseen.length < localNeeded
  const roomUsed = cycleDone ? local : [...(c.used ?? []), ...local]
  rememberSeen(type, local)
  rememberTexts(type, pool.filter((q) => local.includes(q.id)).map((q) => q.full))
  return { deck: deck.slice(0, rounds), used: roomUsed.slice(-300), rounds }
}
