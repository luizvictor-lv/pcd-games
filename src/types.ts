export type GameType = 'quiz' | 'stop'
export type RoomStatus = 'lobby' | 'playing' | 'stopping' | 'voting' | 'reveal' | 'finished'

export type QuizLevel = 'facil' | 'medio' | 'dificil' | 'impossivel' | 'misto'

export interface QuizConfig {
  rounds: number
  seconds: number
  useAI: boolean
  level?: QuizLevel
  used?: string[] // perguntas que já saíram nesta sala (para não repetir)
  deck?: string[] // ids das perguntas embaralhadas (definido ao iniciar)
}

export interface StopConfig {
  rounds: number
  seconds: number
  votingSeconds: number
  themes: string[]
  useAI: boolean
  letters?: string[] // letras sorteadas (definido ao iniciar)
}

export interface QuizPayload {
  kind: 'quiz'
  questionId: string
  question: string
  options: string[]
  reformulated: boolean
  reference?: string
  correct?: number // só aparece na revelação
}

export interface StopPayload {
  kind: 'stop'
  letter: string
  themes: string[]
  stoppedBy?: string
  rouletteUntil?: number // horário (servidor) em que a roleta da letra termina
  voteIndex?: number // tema que está sendo avaliado agora
}

/** Datas já convertidas para milissegundos (horário do servidor). */
export interface Room {
  code: string
  gameType: GameType
  config: QuizConfig | StopConfig
  status: RoomStatus
  game: number // nº da partida na sala (muda a cada "jogar de novo")
  currentRound: number
  currentPayload: QuizPayload | StopPayload | null
  startedAt: number | null
  endsAt: number | null
  durationMs: number
  hostUid: string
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
}

export interface QuizAnswer {
  id: string
  round: number
  playerId: string
  selectedOption: number
  answeredAt: number
  isCorrect?: boolean
  points?: number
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
