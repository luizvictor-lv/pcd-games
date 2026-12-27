import { textHash } from '@/lib/text'

/**
 * Quiz da Lição (Escola Sabatina, adultos). Títulos e datas: calendário oficial do trimestre.
 * As perguntas são nossas, feitas a partir dos textos bíblicos da semana: NÃO copiar trechos da lição (direitos reservados).
 * Nenhuma pergunta entra no jogo sem o professor certificar. Mudou o texto de uma pergunta? Ela volta a pedir certificação.
 */
export interface LessonQuestion {
  id: string
  question: string
  /** A primeira é a certa. */
  options: [string, string, string, string]
  reference?: string
  explain: string
}

export interface Lesson {
  id: string
  number: number
  title: string
  /** Primeiro dia da semana de estudo (sábado), AAAA-MM-DD. */
  start: string
  link?: string
  questions: LessonQuestion[]
}

const LESSON_1: LessonQuestion[] = [
  { id: 'l1-01', question: 'Segundo Daniel, quem pode revelar os mistérios?', options: ['O Deus que está no Céu', 'Os sábios da Babilônia', 'Os magos e encantadores', 'O próprio rei'], reference: 'Daniel 2:27-28', explain: 'Daniel deu toda a honra a Deus e disse que nenhum sábio conseguiria revelar aquilo ao rei.' },
  { id: 'l1-02', question: 'No sonho da grande estátua, quem era a cabeça de ouro?', options: ['Nabucodonosor, rei da Babilônia', 'Ciro, rei da Pérsia', 'Alexandre, rei da Grécia', 'César, imperador de Roma'], reference: 'Daniel 2:37-38', explain: 'O rei representava o seu reino. Depois dele viriam outros, um após o outro.' },
  { id: 'l1-03', question: 'O que representa a pedra que destrói a estátua em Daniel 2?', options: ['O reino de Deus, que dura para sempre', 'O Império Romano', 'O templo de Jerusalém', 'As tábuas da Lei'], reference: 'Daniel 2:44-45', explain: 'A pedra foi cortada sem ajuda de mãos: esse reino é estabelecido por Deus, e nunca será destruído.' },
  { id: 'l1-04', question: 'Em Daniel 7, o que representam os quatro grandes animais?', options: ['Quatro reis, ou reinos', 'Quatro anjos', 'Quatro profetas', 'Quatro pragas'], reference: 'Daniel 7:17, 23', explain: 'O próprio capítulo explica o símbolo. O versículo 23 diz que o quarto animal é um quarto reino na Terra.' },
  { id: 'l1-05', question: 'Em Daniel 8, que reino o bode representa?', options: ['Grécia', 'Babilônia', 'Egito', 'Roma'], reference: 'Daniel 8:21', explain: 'Gabriel explicou a visão a Daniel. O grande chifre do bode era o primeiro rei daquele reino.' },
  { id: 'l1-06', question: 'Em Daniel 8, o que representa o carneiro de dois chifres?', options: ['Os reis da Média e da Pérsia', 'Os reinos de Israel e Judá', 'Assíria e Babilônia', 'Egito e Etiópia'], reference: 'Daniel 8:20', explain: 'O símbolo é explicado dentro do próprio capítulo. Por isso é tão importante ler o contexto.' },
  { id: 'l1-07', question: 'Ao falar do “abominável da desolação”, que profeta Jesus citou?', options: ['Daniel', 'Isaías', 'Jeremias', 'Ezequiel'], reference: 'Mateus 24:15', explain: 'Jesus tratou essa profecia como algo que ainda iria se cumprir depois do Seu tempo na Terra.' },
  { id: 'l1-08', question: 'O que deveriam fazer os que estivessem na Judeia ao ver o “abominável da desolação”?', options: ['Fugir para os montes', 'Esconder-se no templo', 'Pegar em armas', 'Voltar para casa e buscar seus bens'], reference: 'Mateus 24:16-18', explain: 'A fuga seria urgente: quem estivesse no campo não deveria voltar nem para pegar a capa.' },
  { id: 'l1-09', question: 'Em Apocalipse 17, o que representam as águas?', options: ['Povos, multidões, nações e línguas', 'O batismo dos salvos', 'O dilúvio', 'Os rios do Éden'], reference: 'Apocalipse 17:15', explain: 'O anjo explica o símbolo. Em outros textos a água lembra vida, então o contexto é que decide o sentido.' },
  { id: 'l1-10', question: 'Em Apocalipse 12, quem é o grande dragão?', options: ['O diabo, Satanás', 'O faraó do Egito', 'O rei Nabucodonosor', 'O falso profeta'], reference: 'Apocalipse 12:9', explain: 'O texto também o chama de “antiga serpente”, o que lembra o Éden.' },
  { id: 'l1-11', question: 'Em Apocalipse 1, o que representam os sete candelabros?', options: ['As sete igrejas', 'Os sete dias da criação', 'Os sete selos', 'As sete pragas'], reference: 'Apocalipse 1:20', explain: 'João vê Cristo no meio dos candelabros: Ele está presente com a Sua igreja.' },
  { id: 'l1-12', question: 'Segundo Paulo, o que aconteceria antes da volta de Jesus?', options: ['A apostasia e a revelação do homem da iniquidade', 'A reconstrução do templo de Salomão', 'Mil anos de paz na Terra', 'O retorno do povo ao Egito'], reference: '2 Tessalonicenses 2:3', explain: 'Paulo mostra uma sequência de acontecimentos que termina na vinda de Cristo.' },
  { id: 'l1-13', question: 'O que Paulo disse sobre o “mistério da iniquidade”?', options: ['Que já estava em ação naquela época', 'Que só começaria depois da volta de Jesus', 'Que já tinha terminado', 'Que nunca aconteceria'], reference: '2 Tessalonicenses 2:7', explain: 'Para Paulo, a profecia já estava em andamento nos seus dias e seguiria até o fim.' },
  { id: 'l1-14', question: 'Como se chama o método que vê as profecias se cumprindo ao longo da história, da época do profeta até o fim?', options: ['Historicismo', 'Preterismo', 'Futurismo', 'Idealismo'], explain: 'O preterismo coloca o cumprimento no passado, e o futurismo deixa quase tudo para o futuro. Compare com Daniel 7:17-18.' },
  { id: 'l1-15', question: 'No caminho de Emaús, Jesus explicou o que as Escrituras diziam a respeito de quem?', options: ['Dele mesmo', 'De Moisés', 'De João Batista', 'Do rei Davi'], reference: 'Lucas 24:27', explain: 'Jesus começou por Moisés e passou por todos os Profetas. Cristo é o centro das Escrituras e das profecias.' },
  { id: 'l1-16', question: 'Que título, presente na visão de Daniel 7, Jesus usou para falar de Si mesmo?', options: ['Filho do Homem', 'Anjo do Senhor', 'Servo Sofredor', 'Estrela da Manhã'], reference: 'Daniel 7:13 e Mateus 26:64', explain: 'Diante do sumo sacerdote, Jesus falou do Filho do Homem vindo sobre as nuvens, como na visão de Daniel.' },
  { id: 'l1-17', question: 'Em Daniel 12, quem se levanta em defesa do povo de Deus no tempo de angústia?', options: ['Miguel, o grande príncipe', 'Gabriel, o mensageiro', 'O profeta Elias', 'O rei Ciro'], reference: 'Daniel 12:1', explain: 'A lição inclui Miguel entre os títulos de Cristo no livro de Daniel.' },
]

/** 1º trimestre de 2027: Grandes profecias apocalípticas. */
export const LESSONS: Lesson[] = [
  { id: '2027-1-01', number: 1, title: 'Interpretando as profecias apocalípticas', start: '2026-12-26', link: 'https://mais.cpb.com.br/licao/interpretando-as-profecias-apocalipticas-1o-trimestre-2027/', questions: LESSON_1 },
  { id: '2027-1-02', number: 2, title: 'Daniel 2 e 7: o “ABC” das profecias apocalípticas', start: '2027-01-02', questions: [] },
  { id: '2027-1-03', number: 3, title: 'O Filho do Homem e o juízo final', start: '2027-01-09', questions: [] },
  { id: '2027-1-04', number: 4, title: 'Daniel 8: o Príncipe do exército celestial', start: '2027-01-16', questions: [] },
  { id: '2027-1-05', number: 5, title: 'Daniel 9: a vinda do Messias', start: '2027-01-23', questions: [] },
  { id: '2027-1-06', number: 6, title: 'O Dia da Expiação escatológico', start: '2027-01-30', questions: [] },
  { id: '2027-1-07', number: 7, title: 'Mateus 24: o sermão de Jesus sobre profecia apocalíptica', start: '2027-02-06', questions: [] },
  { id: '2027-1-08', number: 8, title: 'Apocalipse 12: o Filho, a igreja e o dragão', start: '2027-02-13', questions: [] },
  { id: '2027-1-09', number: 9, title: 'O dragão contra o remanescente, parte 1', start: '2027-02-20', questions: [] },
  { id: '2027-1-10', number: 10, title: 'O dragão contra o remanescente, parte 2', start: '2027-02-27', questions: [] },
  { id: '2027-1-11', number: 11, title: 'Apocalipse 14:1-12: as três mensagens angélicas', start: '2027-03-06', questions: [] },
  { id: '2027-1-12', number: 12, title: 'O clímax da expectativa apocalíptica: a bendita esperança', start: '2027-03-13', questions: [] },
  { id: '2027-1-13', number: 13, title: 'Preparando-nos para a consumação apocalíptica', start: '2027-03-20', questions: [] },
]

/** Lições que já têm perguntas. */
export const READY_LESSONS = LESSONS.filter((l) => l.questions.length > 0)

/** Identifica a pergunta E o texto dela: se algo mudar, a certificação antiga não vale mais. */
export const questionKey = (q: LessonQuestion) => `${q.id}:${textHash([q.question, ...q.options, q.reference ?? '', q.explain].join('|'))}`

export const LESSON_QUESTIONS = new Map(LESSONS.flatMap((l) => l.questions.map((q) => [questionKey(q), q] as const)))

export const lessonById = (id: string) => LESSONS.find((l) => l.id === id) ?? READY_LESSONS[0]

const DAY_MS = 86_400_000
const dayOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

/** Sábado em que a classe recapitula a lição (7 dias depois do início). */
export const reviewDay = (l: Lesson) => new Date(dayOf(l.start).getTime() + 7 * DAY_MS)

/** Lição da semana. No sábado ainda vale a que a classe está recapitulando, não a que começa naquele dia. */
export function currentLesson(today = new Date()): Lesson | undefined {
  const noon = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12).getTime()
  return LESSONS.find((l) => noon > dayOf(l.start).getTime() && noon <= reviewDay(l).getTime())
}

/** A da semana, se já tiver perguntas; senão, a mais recente pronta. */
export function suggestedLesson(today = new Date()): Lesson {
  const now = currentLesson(today)
  if (now?.questions.length) return now
  const past = READY_LESSONS.filter((l) => dayOf(l.start).getTime() <= today.getTime())
  return past.at(-1) ?? READY_LESSONS[0]
}
