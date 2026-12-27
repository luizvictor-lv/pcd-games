import { DesenhoScreen } from '@/games/desenho/DesenhoScreen'
import { DesenhoSettings } from '@/games/desenho/DesenhoSettings'
import { ImpostorScreen } from '@/games/impostor/ImpostorScreen'
import { ImpostorSettings } from '@/games/impostor/ImpostorSettings'
import { QuemSouScreen } from '@/games/quemsou/QuemSouScreen'
import { QuemSouSettings } from '@/games/quemsou/QuemSouSettings'
import { GeralSettings } from '@/games/quiz/GeralSettings'
import { LicaoSettings } from '@/games/quiz/LicaoSettings'
import { VerdadeSettings, VersiculoSettings } from '@/games/quiz/QuickSettings'
import { QuizScreen } from '@/games/quiz/QuizScreen'
import { QuizSettings } from '@/games/quiz/QuizSettings'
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
  licao: { Screen: QuizScreen, Settings: LicaoSettings },
  verdade: { Screen: QuizScreen, Settings: VerdadeSettings },
  versiculo: { Screen: QuizScreen, Settings: VersiculoSettings },
  stop: { Screen: StopScreen, Settings: StopSettings },
  tecla: { Screen: TeclaScreen, Settings: TeclaSettings },
  desenho: { Screen: DesenhoScreen, Settings: DesenhoSettings },
  impostor: { Screen: ImpostorScreen, Settings: ImpostorSettings },
  quemsou: { Screen: QuemSouScreen, Settings: QuemSouSettings },
}
