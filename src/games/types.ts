import type { ComponentType } from 'react'
import type { RoomState } from '@/hooks/useRoomState'
import type { Player, Room } from '@/types'

/** O que o motor do anfitrião entrega para cada jogo, duas vezes por segundo. */
export interface EngineContext {
  state: RoomState
  room: Room
  players: Player[]
  /** Pessoas na sala agora (quem sumiu não trava o jogo). */
  active: Player[]
  now: number
  /** Identificador da rodada (partida:rodada). */
  gr: string
  timeUp: boolean
  /** Executa uma ação uma única vez por `key`. Se falhar, tenta de novo em 3 s. */
  run: (key: string, fn: () => Promise<void>) => void
  /** Há quantos ms esta `key` foi vista pela primeira vez. */
  since: (key: string) => number
}

/** Regras de um jogo, sem nada de tela. Registradas em src/games/rules.ts. */
export interface GameRules {
  defaultConfig: () => Room['config']
  /** Motivo para ainda não poder começar (mostrado no lobby). */
  blocked?: (room: Room) => string | undefined
  /** Ajusta a configuração ao começar a partida (sorteios, baralho…). */
  prepare?: (room: Room) => Promise<Room['config']>
  /** Adianta trabalho no lobby (ex.: pedir perguntas). */
  prefetch?: (room: Room) => void
  startRound: (room: Room, round: number) => Promise<void>
  /** A próxima rodada só começa quando o anfitrião manda (sem "Estou pronto" nem espera automática). */
  manualNext?: (room: Room) => boolean
  /** Decide, no celular do anfitrião, quando a rodada muda de fase. */
  tick: (ctx: EngineContext) => void
}

export interface GameScreenProps {
  state: RoomState
  uid: string
}

// Cada jogo tem a própria configuração; o registro em views.tsx junta todos
export interface GameSettingsProps<C = Room['config']> {
  config: C
  editable: boolean
  onChange: (c: C) => void
}

/** Telas de um jogo. Registradas em src/games/views.tsx. */
export interface GameViews {
  Screen: ComponentType<GameScreenProps>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Settings: ComponentType<GameSettingsProps<any>>
}
