import { useEffect, useMemo, useState } from 'react'
import { friendlyError } from '@/services/errors'
import { roundKey } from '@/services/refs'
import {
  watchMoves,
  watchMyCard,
  watchPlayers,
  watchQuizAnswers,
  watchRoom,
  watchRoundDoc,
  watchStopAnswers,
  watchStopVotes,
} from '@/services/watch'
import { isQuizLike } from '@/types'
import type { CardDoc, MoveDoc, Player, QuizAnswer, Room, RoundDoc, Session, StopAnswerDoc, StopVoteDoc } from '@/types'
import { useLive } from './useLive'
import { useOnline } from './useOnline'
import { usePresence } from './usePresence'

export interface RoomState {
  loading: boolean
  room: Room | null
  roomGone: boolean
  players: Player[]
  me: Player | null
  isHost: boolean
  /** Anfitrião: respostas de todos. Os outros: só a própria. */
  quizAnswers: QuizAnswer[]
  /** Escrevendo: só a própria. Na votação e no resultado: de todos. */
  stopAnswers: StopAnswerDoc[]
  /** Anfitrião: votos de todos. Os outros: só o próprio. */
  stopVotes: StopVoteDoc[]
  roundDoc: RoundDoc
  moves: MoveDoc[]
  myCard: CardDoc | null
  /** true quando os dados da rodada atual já chegaram do servidor */
  roundReady: boolean
  error: string | null
  online: boolean
}

// Listas vazias fixas, para não recriar a tela à toa
const NO_ANSWERS: QuizAnswer[] = []
const NO_STOP: StopAnswerDoc[] = []
const NO_VOTES: StopVoteDoc[] = []
const NO_MOVES: MoveDoc[] = []
const NO_ROUND: RoundDoc = {}

/**
 * Tudo o que a sala precisa, em tempo real.
 *
 * Cuidado com o limite do Firebase: cada documento escutado por N celulares custa N leituras
 * a cada mudança. Por isso só o anfitrião escuta as respostas de todos; os outros, só as próprias.
 */
export function useRoomState(session: Session): RoomState {
  const { code, uid } = session
  const [room, setRoom] = useState<Room | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [players, setPlayers] = useState<Player[]>([])
  const [error, setError] = useState<string | null>(null)
  const online = useOnline()
  usePresence(session, room, players)

  useEffect(() => {
    const onErr = (e: Error) => setError(friendlyError(e))
    const offRoom = watchRoom(
      code,
      (r) => {
        setRoom(r)
        setLoaded(true)
        setError(null)
      },
      onErr,
    )
    const offPlayers = watchPlayers(code, setPlayers, onErr)
    return () => {
      offRoom()
      offPlayers()
    }
  }, [code])

  const type = room?.gameType
  const status = room?.status
  const isHost = !!room && room.hostUid === uid
  const gr = room && room.currentRound > 0 && status !== 'lobby' && status !== 'finished' ? roundKey(room) : null
  const scope = isHost ? 'todos' : 'meu'
  const only = isHost ? undefined : uid

  const isQuiz = !!type && isQuizLike(type)
  const isStop = type === 'stop'
  const usesMoves = type === 'impostor' || type === 'quemsou' || type === 'tecla' || type === 'desenho'
  const usesCards = type === 'impostor' || type === 'quemsou' || type === 'desenho'
  // Desenho: só o anfitrião recebe os palpites; os outros, só o desenho e os próprios palpites
  const performerId = room?.currentPayload?.kind === 'desenho' ? room.currentPayload.performerId : null
  const movesOf = performerId && !isHost ? [...new Set([performerId, uid])] : undefined
  const writing = status === 'playing' || status === 'stopping'

  const g = gr ?? ''
  const quiz = useLive<QuizAnswer[]>(gr && isQuiz ? `${g}|${scope}` : null, (cb) => watchQuizAnswers(code, g, cb, only), NO_ANSWERS)
  const stop = useLive<StopAnswerDoc[]>(
    gr && isStop ? `${g}|${writing ? 'meu' : 'todos'}` : null,
    (cb) => watchStopAnswers(code, g, cb, writing ? uid : undefined),
    NO_STOP,
  )
  const votes = useLive<StopVoteDoc[]>(
    gr && isStop && status === 'voting' ? `${g}|${scope}` : null,
    (cb) => watchStopVotes(code, g, cb, only),
    NO_VOTES,
  )
  const round = useLive<RoundDoc>(gr && isStop && !writing ? g : null, (cb) => watchRoundDoc(code, g, cb), NO_ROUND)
  const moves = useLive<MoveDoc[]>(gr && usesMoves ? [g, ...(movesOf ?? [])].join('|') : null, (cb) => watchMoves(code, g, cb, movesOf), NO_MOVES)
  const card = useLive<CardDoc | null>(usesCards ? `carta|${code}` : null, (cb) => watchMyCard(code, uid, cb), null)

  const roundReady = isQuiz ? quiz.ready : usesMoves ? moves.ready : stop.ready && (status !== 'voting' || votes.ready)

  return useMemo(
    () => ({
      loading: !loaded,
      room,
      roomGone: loaded && !room,
      players,
      me: players.find((p) => p.id === uid) ?? null,
      isHost,
      quizAnswers: quiz.data,
      stopAnswers: stop.data,
      stopVotes: votes.data,
      roundDoc: round.data,
      moves: moves.data,
      myCard: card.data && card.data.gr === g ? card.data : null,
      roundReady,
      error,
      online,
    }),
    [loaded, room, players, uid, isHost, quiz.data, stop.data, votes.data, round.data, moves.data, card.data, g, roundReady, error, online],
  )
}
