import { ImpostorScreen } from '@/games/impostor/ImpostorScreen'
import { ImpostorSettings } from '@/games/impostor/ImpostorSettings'
import { QuemSouScreen } from '@/games/quemsou/QuemSouScreen'
import { QuemSouSettings } from '@/games/quemsou/QuemSouSettings'
import { QuizScreen } from '@/games/quiz/QuizScreen'
import { GeralSettings } from '@/games/quiz/GeralSettings'
import { QuizSettings } from '@/games/quiz/QuizSettings'
import { VerdadeSettings, VersiculoSettings } from '@/games/quiz/QuickSettings'
import { StopScreen } from '@/games/stop/StopScreen'
import { StopSettings } from '@/games/stop/StopSettings'
import { TeclaScreen } from '@/games/tecla/TeclaScreen'
import { TeclaSettings } from '@/games/tecla/TeclaSettings'
import type { GameViews } from '@/games/types'
import type { GameType } from '@/types'

/** Telas de cada jogo: a partida e as regras no lobby. */
export const VIEWS: Record<GameType, GameViews> = {
  quiz: { Screen: QuizScreen, Settings: QuizSettings },
  geral: { Screen: QuizScreen, Settings: GeralSettings },
  verdade: { Screen: QuizScreen, Settings: VerdadeSettings },
  versiculo: { Screen: QuizScreen, Settings: VersiculoSettings },
  stop: { Screen: StopScreen, Settings: StopSettings },
  tecla: { Screen: TeclaScreen, Settings: TeclaSettings },
  impostor: { Screen: ImpostorScreen, Settings: ImpostorSettings },
  quemsou: { Screen: QuemSouScreen, Settings: QuemSouSettings },
}
