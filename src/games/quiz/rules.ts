import { defaultGeralConfig, defaultQuizConfig, defaultTFConfig, defaultVerseConfig, revealQuiz, startQuizRound } from '@/games/quiz/actions'
import { buildQuizDeck, prefetchQuiz } from '@/games/quiz/deck'
import type { GameRules } from '@/games/types'
import type { QuizConfig, Room } from '@/types'

async function prepare(room: Room) {
  const c = room.config as QuizConfig
  return { ...c, ...(await buildQuizDeck(room, c)) }
}

/** Motor comum dos jogos de pergunta + alternativas. */
const base: Omit<GameRules, 'defaultConfig'> = {
  prepare,
  prefetch: prefetchQuiz,
  startRound: startQuizRound,
  tick({ state, room, players, active, gr, timeUp, run }) {
    if (room.status !== 'playing') return
    const allAnswered =
      state.roundReady && active.length > 0 && active.every((p) => state.quizAnswers.some((a) => a.playerId === p.id))
    if (timeUp || allAnswered) run(`reveal:${gr}`, () => revealQuiz(room, players))
  },
}

export const quizRules: GameRules = { ...base, defaultConfig: defaultQuizConfig }
export const geralRules: GameRules = { ...base, defaultConfig: defaultGeralConfig }
export const verdadeRules: GameRules = { ...base, defaultConfig: defaultTFConfig }
export const versiculoRules: GameRules = { ...base, defaultConfig: defaultVerseConfig }
