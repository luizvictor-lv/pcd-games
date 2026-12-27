export type GameType = 'quiz' | 'geral' | 'licao' | 'stop' | 'verdade' | 'versiculo' | 'impostor' | 'quemsou' | 'tecla' | 'desenho'

/** Jogos que usam o motor do quiz (pergunta + alternativas). */
export const QUIZ_LIKE: GameType[] = ['quiz', 'geral', 'licao', 'verdade', 'versiculo']
export const isQuizLike = (t: GameType) => QUIZ_LIKE.includes(t)
export type RoomStatus = 'lobby' | 'playing' | 'stopping' | 'voting' | 'reveal' | 'finished'

export type QuizLevel = 'facil' | 'medio' | 'dificil' | 'impossivel' | 'misto'

export interface QuizConfig {
  rounds: number
  seconds: number
  useAI: boolean
  level?: QuizLevel
  themes?: string[] // só no Quiz Geral
  used?: string[] // perguntas que já saíram nesta sala (para não repetir)
  deck?: string[] // ids das perguntas embaralhadas (definido ao iniciar)
  doubleRound?: number // pergunta que vale o dobro (definido ao iniciar; 0 = nenhuma)
}

/** Quiz da Lição: as listas guardam a chave da pergunta (id + resumo do texto). */
export interface LicaoConfig extends QuizConfig {
  lesson: string
  approved: string[]
  rejected: string[]
  certified: boolean
  jokes: boolean // brincadeiras com quem erra
}

export interface StopConfig {
  rounds: number
  seconds: number
  votingSeconds: number
  themes: string[]
  useAI: boolean
  letters?: string[] // letras sorteadas (definido ao iniciar)
}

export interface ImpostorConfig {
  rounds: number
  live?: boolean // presencial: o app só entrega as cartas
  clueSeconds: number
  voteSeconds: number
  categories: string[]
}

export interface QuemSouConfig {
  rounds: number
  seconds: number
}

export type ActMode = 'desenho' | 'mimica'

/** Desenho e Mímica: na sua vez, a pessoa escolhe a palavra e como vai mostrar. */
export interface DesenhoConfig {
  rounds: number
  seconds: number
  mode: ActMode | 'ambos'
  themes: string[]
}

export interface DesenhoPayload {
  kind: 'desenho'
  stage: 'choose' | 'act'
  performerId: string
  turns: Record<string, number> // quantas vezes cada pessoa já foi
  hits: Record<string, number> // quem acertou -> pontos
  // depois da escolha
  mode?: ActMode
  theme?: string
  mask?: string // "____ ___"
  letter?: string // primeira letra (a tela mostra na metade do tempo)
  // revelação
  word?: string
  points?: Record<string, number>
}

/** Stop Relâmpago: um tema por rodada, cada um na sua vez escolhe uma letra livre. */
export interface TeclaConfig {
  rounds: number
  seconds: number // tempo de cada vez
  themes: string[]
  sequence?: string[] // temas sorteados para a partida
}

export interface TeclaPlay {
  turn: number
  playerId: string
  letter: string
  word: string
  vetoed?: boolean
}

export interface TeclaPayload {
  kind: 'tecla'
  theme: string
  order: string[] // ordem das vezes
  alive: string[] // quem ainda está na rodada
  out: string[] // eliminados, na ordem em que saíram
  turn: number // número da vez atual (0, 1, 2…)
  current: string // de quem é a vez
  used: string[] // letras já usadas
  plays: TeclaPlay[]
  // Rodada acabando: alguns segundos para contestar a última palavra
  closing?: 'last' | 'letters'
  // revelação
  winners?: string[]
  reason?: 'last' | 'letters'
}

export type QuizEvent = 'hit' | 'miss' | 'late'

/** Números de uma pessoa na partida (src/games/quiz/stats.ts). */
export interface QuizStats {
  hits: number
  misses: number
  late: number // vezes sem responder a tempo
  streak: number // acertos seguidos agora
  best: number // maior sequência
  ms: number // tempo somado das respostas
  rushed: number // erros respondendo rápido demais
}

export interface QuizPayload {
  kind: 'quiz'
  variant?: 'quiz' | 'geral' | 'licao' | 'verdade' | 'versiculo'
  explain?: string // explicação mostrada na revelação (Verdade ou Mentira)
  questionId: string
  question: string
  options: string[]
  reformulated: boolean
  reference?: string
  // revelação
  correct?: number
  results?: Record<string, { ok: boolean; points: number }> // por jogador
  double?: boolean // esta pergunta vale o dobro
  teacher?: string // Quiz da Lição: quem conduz e não responde ('' = ninguém)
  quiet?: boolean // sem brincadeiras com quem erra
  events?: Record<string, QuizEvent> // o que cada um fez nesta pergunta
  stats?: Record<string, QuizStats> // números de cada um na partida até aqui
}

export interface StopPayload {
  kind: 'stop'
  letter: string
  themes: string[]
  stoppedBy?: string
  rouletteUntil?: number // horário (servidor) em que a roleta da letra termina
  voteIndex?: number // tema que está sendo avaliado agora
}

export interface ImpostorPayload {
  kind: 'impostor'
  category: string
  players?: string[] // quem recebeu carta nesta rodada
  live?: boolean // rodada presencial: sem tempo, votação nem pontos
  starter?: string // quem dá a primeira dica (presencial)
  // revelação
  word?: string
  impostorId?: string
  caught?: boolean
  left?: boolean // o impostor saiu da sala: ninguém pontua
}

export interface QuemSouQA {
  q: string
  at: number
}

export interface QuemSouPayload {
  kind: 'quemsou'
  guesserId: string
  // revelação
  character?: string
  guessedRight?: boolean
  points?: number
}

/** Carta secreta de cada jogador na rodada (só o dono lê). */
export interface CardDoc {
  gr: string
  role: 'player' | 'impostor' | 'guesser' | 'helper' | 'performer'
  words?: { theme: string; word: string }[] // opções de quem vai desenhar
  category?: string
  word?: string
  character?: string
  tip?: string
}

/** Jogada genérica de um jogador na rodada (dica, voto, pergunta, resposta…). */
export interface MoveDoc {
  id: string
  playerId: string
  data: Record<string, unknown>
}

/** Datas já convertidas para milissegundos (horário do servidor). */
export interface Room {
  code: string
  gameType: GameType
  config: QuizConfig | StopConfig | ImpostorConfig | QuemSouConfig | TeclaConfig | DesenhoConfig
  status: RoomStatus
  game: number // nº da partida na sala (muda a cada "jogar de novo")
  currentRound: number
  currentPayload: QuizPayload | StopPayload | ImpostorPayload | QuemSouPayload | TeclaPayload | DesenhoPayload | null
  startedAt: number | null
  endsAt: number | null
  durationMs: number
  hostUid: string // quem comanda agora (o celular que roda o motor)
  /** Dono da sala. Se ele sair do app, outra pessoa comanda até ele voltar. */
  ownerUid?: string
  /** Configuração guardada de cada jogo já usado na sala. */
  configs?: Partial<Record<GameType, Room['config']>>
  /** Pessoas tiradas pelo anfitrião (uid -> apelido). Não entram de novo. */
  removed?: Record<string, string>
  createdAt: number
}

export interface Player {
  id: string // = uid do Firebase Auth anônimo
  nickname: string
  score: number
  joinedAt: number
  lastSeen: number
  avatar?: string
  readyFor?: string // rodada (gr) para a qual tocou "Estou pronto"
  night?: number // pontos das partidas anteriores nesta sala (placar da noite)
  wins?: number // partidas vencidas nesta sala
}

export interface QuizAnswer {
  id: string
  round: number
  playerId: string
  selectedOption: number
  answeredAt: number
}

export type StopResult = 'valid' | 'duplicate' | 'invalid'

/** Um documento por jogador por rodada, com todas as respostas. */
export interface StopAnswerDoc {
  id: string
  round: number
  playerId: string
  answers: Record<string, string> // tema -> palavra
}

/** Um documento por votante por rodada. Chave do voto: `${playerId}|${tema}` */
export interface StopVoteDoc {
  id: string
  round: number
  voterId: string
  votes: Record<string, StopResult>
  confirmed?: Record<string, boolean>
}

export interface AiVerdict {
  valid: boolean | null
  reason: string
  source: 'ai' | 'local'
}

/** Dados da rodada escritos só pelo anfitrião (rounds/{n}). */
export interface RoundDoc {
  ai?: Record<string, AiVerdict> // chave: `${tema}|${palavraNormalizada}`
  results?: Record<string, { result: StopResult; points: number }> // chave: `${playerId}|${tema}`
}

export interface Session {
  code: string
  uid: string
  nickname: string
}
