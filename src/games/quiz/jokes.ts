import type { Player, QuizPayload, QuizStats } from '@/types'

/**
 * Brincadeiras dos jogos de pergunta. Para mudar ou criar frases, mexa só na lista abaixo.
 * A turma é adventista: Escola Sabatina e culto no sábado (nada de Escola Dominical ou domingo).
 * A primeira de cada linha sai na 1ª partida da sala; as outras se revezam nas seguintes.
 */
const TEXTS = {
  miss3: ['Estude mais a Bíblia!', 'A Bíblia tá pegando poeira aí!', 'Hoje tem leitura antes de dormir!'],
  miss5: ['Precisa de um estudo bíblico!', 'Bora voltar pra Escola Sabatina!', 'Abre em Gênesis e vai com calma!'],
  miss7: ['Vamos estudar a Bíblia, jumenta de Balaão!', 'Até a jumenta de Balaão acertava essa!', 'Foi parar em Társis, igual Jonas queria!'],
  streak3: ['Tá orando em dia!', 'O devocional tá rendendo!', 'Andou lendo escondido!'],
  streak5: ['Sabedoria de Salomão!', 'Já dá aula na Escola Sabatina!', 'Nem Daniel na Babilônia!'],
  streak7: ['Já pode pregar no sábado!', 'Tá com o cajado de Moisés!', 'Subiu o monte e voltou com a resposta!'],
  late: ['Dormiu igual Êutico na janela!', 'Ainda tá dando a volta em Jericó!', 'Tá esperando um sinal, igual Gideão!'],
}
type Kind = keyof typeof TEXTS

/** Quiz Geral: sem frases da Bíblia, e quem erra não é zoado. */
const PLAIN: Partial<Record<Kind, string[]>> = {
  streak3: ['Tá voando!', 'Ninguém segura!', 'Veio preparado!'],
  streak5: ['Enciclopédia ambulante!', 'Que memória!', 'Tá com tudo na cabeça!'],
  streak7: ['Já pode ir pro programa de TV!', 'Vai dar aula pra turma!', 'Tá jogando em outro nível!'],
  late: ['Dormiu no ponto!', 'Foi o Wi-Fi ou foi o sono?', 'Ainda tá pensando!'],
}

const LOOK: Record<Kind, { emoji: string; color: string; weight: number }> = {
  miss7: { emoji: '🐴', color: 'bg-coral text-paper', weight: 7 },
  streak7: { emoji: '🎤', color: 'bg-mint', weight: 6 },
  miss5: { emoji: '📚', color: 'bg-sun', weight: 5 },
  streak5: { emoji: '👑', color: 'bg-mint', weight: 4 },
  miss3: { emoji: '📖', color: 'bg-paper-2', weight: 3 },
  streak3: { emoji: '🔥', color: 'bg-mint', weight: 2 },
  late: { emoji: '😴', color: 'bg-paper-2', weight: 1 },
}

/** Mais que isso na mesma pergunta cansa. */
const MAX_JOKES = 2

export interface Joke {
  key: string
  emoji: string
  color: string
  text: string
  /** Quem levou a brincadeira e o detalhe de cada um ("8 erros"). */
  people: { player: Player; detail?: string }[]
  detail?: string
}

const missKind = (n: number): Kind | null => (n >= 7 ? 'miss7' : n >= 5 ? 'miss5' : n >= 3 ? 'miss3' : null)

/** A brincadeira que a pessoa merece nesta pergunta, se merecer. */
function kindNow(p: QuizPayload, id: string): Kind | null {
  const s = p.stats?.[id]
  switch (s && p.events?.[id]) {
    case 'miss':
      return s!.misses >= 7 || s!.misses === 5 || s!.misses === 3 ? missKind(s!.misses) : null
    case 'hit':
      if (s!.streak >= 7) return (s!.streak - 7) % 3 === 0 ? 'streak7' : null
      return s!.streak === 5 ? 'streak5' : s!.streak === 3 ? 'streak3' : null
    case 'late':
      return s!.late % 3 === 1 ? 'late' : null // 1ª, 4ª, 7ª vez
    default:
      return null
  }
}

const textsOf = (p: QuizPayload, kind: Kind) => (p.variant === 'geral' ? PLAIN[kind] : TEXTS[kind])

/**
 * Brincadeiras desta pergunta: no máximo duas, as mais fortes. Quem levou a mesma aparece junto.
 * Todos os celulares chegam às mesmas frases; só quem ficaria de fora vê a sua no lugar da segunda.
 */
export function jokesNow(p: QuizPayload, players: Player[], uid: string, game: number, round: number): Joke[] {
  const groups = new Map<string, Joke & { weight: number }>()
  for (const player of players) {
    const kind = kindNow(p, player.id)
    const texts = kind && textsOf(p, kind)
    if (!kind || !texts || (p.quiet && !kind.startsWith('streak'))) continue
    const s = p.stats![player.id]
    const count = kind === 'late' ? 0 : kind.startsWith('miss') ? s.misses : s.streak
    const key = `${kind}:${count}`
    const extra = kind === 'late' ? round - 1 : kind === 'miss7' ? count - 7 : 0
    const detail = kind === 'late' ? 'sem resposta' : kind.startsWith('miss') ? `${count} erros` : `${count} acertos seguidos`
    const g = groups.get(key) ?? { ...LOOK[kind], key, detail, text: texts[(Math.max(0, game - 1) + extra) % texts.length], people: [] }
    g.people.push({ player })
    groups.set(key, g)
  }
  const all = [...groups.values()].sort((a, b) => b.weight - a.weight || b.key.localeCompare(a.key))
  const shown = all.slice(0, MAX_JOKES)
  const mine = all.find((g) => g.people.some((x) => x.player.id === uid))
  if (mine && !shown.includes(mine)) shown[MAX_JOKES - 1] = mine
  return shown
}

/** "Dever de casa" do fim da partida: quem errou 3 ou mais nos jogos da Bíblia. */
export function homework(p: QuizPayload, players: Player[], game: number): Joke[] {
  if (p.variant === 'geral' || p.quiet) return []
  return (['miss7', 'miss5', 'miss3'] as const).flatMap((kind) => {
    const people = players
      .map((player) => ({ player, n: p.stats?.[player.id]?.misses ?? 0 }))
      .filter((x) => missKind(x.n) === kind)
      .sort((a, b) => b.n - a.n)
      .map(({ player, n }) => ({ player, detail: `${n} erros` }))
    const texts = TEXTS[kind]
    return people.length ? [{ ...LOOK[kind], key: kind, text: texts[Math.max(0, game - 1) % texts.length], people }] : []
  })
}

export interface Trophy {
  player: Player
  emoji: string
  title: string
  why: string
}

const answered = (s: QuizStats) => s.hits + s.misses
const average = (s: QuizStats) => s.ms / Math.max(1, answered(s))
const secs = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')}s`

/** Para quem não se destacou em nada: ninguém fica sem troféu. */
const COMFORT = [
  { emoji: '🕊️', title: 'Paz e bem', why: 'Jogou na tranquilidade' },
  { emoji: '🛡️', title: 'Firme na luta', why: 'Foi até o fim' },
  { emoji: '🌱', title: 'Semente boa', why: 'Ainda vai dar fruto' },
  { emoji: '🧂', title: 'Sal da terra', why: 'Deu sabor à partida' },
  { emoji: '💡', title: 'Luz da turma', why: 'Sem você não tinha graça' },
  { emoji: '🤝', title: 'Parceria', why: 'Deixou os outros brilharem' },
]
const COMFORT_PLAIN = [
  { emoji: '😎', title: 'Na tranquilidade', why: 'Jogou sem estresse' },
  { emoji: '🛡️', title: 'Firme na luta', why: 'Foi até o fim' },
  { emoji: '🌱', title: 'Promessa', why: 'A próxima é sua' },
  { emoji: '🎈', title: 'Alma da festa', why: 'Sem você não tinha graça' },
  { emoji: '🤝', title: 'Parceria', why: 'Deixou os outros brilharem' },
  { emoji: '🎲', title: 'Mistério', why: 'Ninguém entendeu a estratégia' },
]

/** Um troféu para cada pessoa que jogou. O título é sempre de quem foi mesmo o maior naquilo. */
export function trophies(p: QuizPayload, players: Player[]): Trophy[] {
  const bible = p.variant !== 'geral'
  const list = players.filter((x) => p.stats?.[x.id]).sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt)
  if (list.length < 2) return []
  const st = (x: Player) => p.stats![x.id]
  const won = new Map<string, Trophy>()

  /** Dá o troféu a quem tem o maior valor; se essa pessoa já ganhou outro, ninguém leva este. */
  const give = (emoji: string, title: string, value: (s: QuizStats) => number, min: number, why: (s: QuizStats) => string) => {
    const rank = list.map((x) => ({ x, v: value(st(x)) })).filter((r) => r.v >= min)
    const top = Math.max(...rank.map((r) => r.v))
    const best = rank.find((r) => r.v === top && !won.has(r.x.id))
    if (best) won.set(best.x.id, { player: best.x, emoji, title, why: why(st(best.x)) })
  }
  const enough = Math.max(2, Math.ceil(Math.max(...list.map((x) => answered(st(x)))) / 2))

  give('🔥', bible ? 'Fogo de Elias' : 'Pegando fogo', (s) => s.best, 3, (s) => `${s.best} acertos seguidos`)
  give('⚡', 'Mais rápido', (s) => (answered(s) >= enough ? 1e6 - average(s) : -1), 0, (s) => `${secs(average(s))} por resposta`)
  const [first, second] = list
  if (first.score > 0 && second.score >= first.score * 0.9 && !won.has(second.id)) {
    const gap = first.score - second.score
    won.set(second.id, { player: second, emoji: '🤏', title: 'Quase lá', why: gap ? `Faltaram ${gap} pontos` : 'Empatou na ponta' })
  }
  give('🎯', 'Rei do chute', (s) => s.rushed, 2, (s) => `${s.rushed} erros na pressa`)
  give('😴', bible ? 'Êutico na janela' : 'Soneca', (s) => s.late, 2, (s) => `${s.late} vezes sem responder`)
  if (list.length > 2) {
    give('🔍', bible ? 'Tomé' : 'Detetive', (s) => (answered(s) >= enough ? average(s) : -1), 0, (s) => `Pensou bem: ${secs(average(s))} por resposta`)
  }

  let i = 0
  const comfort = bible ? COMFORT : COMFORT_PLAIN
  return list.map((player) => won.get(player.id) ?? { player, ...comfort[i++ % comfort.length] })
}
