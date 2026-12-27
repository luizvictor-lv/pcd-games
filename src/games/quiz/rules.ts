import { defaultGeralConfig, defaultQuizConfig, defaultTFConfig, defaultVerseConfig, revealQuiz, startQuizRound } from '@/games/quiz/actions'
import { buildQuizDeck, prefetchQuiz } from '@/games/quiz/deck'
import { defaultLicaoConfig, licaoBlocked, prepareLicao } from '@/games/quiz/licao'
import { pickDoubleRound } from '@/games/quiz/stats'
import type { GameRules } from '@/games/types'
import type { QuizConfig, QuizPayload, Room } from '@/types'

async function prepare(room: Room) {
  const c = room.config as QuizConfig
  const deck = await buildQuizDeck(room, c)
  return { ...c, ...deck, doubleRound: pickDoubleRound(deck.rounds) }
}

/** Motor comum dos jogos de pergunta + alternativas. */
const base: Omit<GameRules, 'defaultConfig'> = {
  prepare,
  prefetch: prefetchQuiz,
  startRound: startQuizRound,
  tick({ state, room, players, active, gr, timeUp, run }) {
    if (room.status !== 'playing') return
    const voters = active.filter((p) => p.id !== (room.currentPayload as QuizPayload).teacher)
    const allAnswered =
      state.roundReady && voters.length > 0 && voters.every((p) => state.quizAnswers.some((a) => a.playerId === p.id))
    if (timeUp || allAnswered) run(`reveal:${gr}`, () => revealQuiz(room, players))
  },
}

export const quizRules: GameRules = { ...base, defaultConfig: defaultQuizConfig }
export const geralRules: GameRules = { ...base, defaultConfig: defaultGeralConfig }
export const verdadeRules: GameRules = { ...base, defaultConfig: defaultTFConfig }
export const versiculoRules: GameRules = { ...base, defaultConfig: defaultVerseConfig }
export const licaoRules: GameRules = {
  ...base,
  defaultConfig: defaultLicaoConfig,
  prepare: prepareLicao,
  blocked: licaoBlocked,
  manualNext: () => true, // o professor comenta a resposta e passa quando quiser
}
