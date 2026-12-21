import { impostorRules } from '@/games/impostor/rules'
import { quemSouRules } from '@/games/quemsou/rules'
import { quizRules, verdadeRules, versiculoRules } from '@/games/quiz/rules'
import { stopRules } from '@/games/stop/rules'
import { teclaRules } from '@/games/tecla/rules'
import type { GameRules } from '@/games/types'
import type { GameType } from '@/types'

/** Regras de cada jogo. Não importe telas aqui (elas ficam em views.tsx). */
export const RULES: Record<GameType, GameRules> = {
  quiz: quizRules,
  verdade: verdadeRules,
  versiculo: versiculoRules,
  stop: stopRules,
  tecla: teclaRules,
  impostor: impostorRules,
  quemsou: quemSouRules,
}
