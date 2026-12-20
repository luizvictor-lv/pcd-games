import { useEffect, useRef, useState } from 'react'
import {
  friendlyError,
  heartbeat,
  HEARTBEAT_MS,
  roundKey,
  watchPlayers,
  watchQuizAnswers,
  watchRoom,
  watchRoundDoc,
  watchStopAnswers,
  watchStopVotes,
  watchMoves,
  watchMyCard,
} from '../services/gameService'
import { isQuizLike } from '../types'
import type { Card, MoveDoc, Player, QuizAnswer, Room, RoundDoc, Session, StopAnswerDoc, StopVoteDoc } from '../types'

interface Tagged<T> {
  gr: string
  data: T
}
const NONE: never[] = []
const NO_ROUND: RoundDoc = {}
const EMPTY = { gr: '', data: NONE }

export interface RoomState {
  loading: boolean
  room: Room | null
  roomGone: boolean
  players: Player[]
  me: Player | null
  isHost: boolean
  quizAnswers: QuizAnswer[]
  stopAnswers: StopAnswerDoc[]
  stopVotes: StopVoteDoc[]
  roundDoc: RoundDoc
  moves: MoveDoc[]
  myCard: Card | null
  /** true quando os dados da rodada atual já chegaram do servidor */
  roundReady: boolean
  error: string | null
  online: boolean
}

export function useRoomState(session: Session): RoomState {
  const [room, setRoom] = useState<Room | null>(null)
  const [roomLoaded, setRoomLoaded] = useState(false)
  const [players, setPlayers] = useState<Player[]>([])
  // Cada lista guarda de qual rodada ela é. Assim, quando a rodada muda,
  // nada da rodada anterior "vaza" para a nova (nem por um instante).
  const [quizAnswersT, setQuizAnswers] = useState<Tagged<QuizAnswer[]>>(EMPTY)
  const [stopAnswersT, setStopAnswers] = useState<Tagged<StopAnswerDoc[]>>(EMPTY)
  const [stopVotesT, setStopVotes] = useState<Tagged<StopVoteDoc[]>>(EMPTY)
  const [roundDocT, setRoundDoc] = useState<Tagged<RoundDoc>>({ gr: '', data: {} })
  const [movesT, setMoves] = useState<Tagged<MoveDoc[]>>(EMPTY)
  const [card, setCard] = useState<Card | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)

  // Sala + jogadores
  useEffect(() => {
    const onErr = (e: Error) => setError(friendlyError(e))
    const u1 = watchRoom(
      session.code,
      (r) => {
        setRoom(r)
        setRoomLoaded(true)
        setError(null)
      },
      onErr,
    )
    const u2 = watchPlayers(session.code, setPlayers, onErr)
    return () => {
      u1()
      u2()
    }
  }, [session.code])

  // Dados da rodada atual
  const gr = room ? roundKey(room) : null
  const gameType = room?.gameType
  useEffect(() => {
    if (!gr || !gameType || gr.endsWith(':0')) return
    const subs = isQuizLike(gameType)
      ? [watchQuizAnswers(session.code, gr, (data) => setQuizAnswers({ gr, data }))]
      : gameType === 'impostor' || gameType === 'quemsou' || gameType === 'tecla'
        ? [watchMoves(session.code, gr, (data) => setMoves({ gr, data }))]
        : [
            watchStopAnswers(session.code, gr, (data) => setStopAnswers({ gr, data })),
            watchStopVotes(session.code, gr, (data) => setStopVotes({ gr, data })),
            watchRoundDoc(session.code, gr, (data) => setRoundDoc({ gr, data })),
          ]
    return () => subs.forEach((u) => u())
  }, [session.code, gr, gameType])

  // Carta secreta deste jogador (Impostor / Quem sou eu?)
  useEffect(() => {
    if (gameType !== 'impostor' && gameType !== 'quemsou') return
    return watchMyCard(session.code, session.uid, setCard)
  }, [session.code, session.uid, gameType])

  // Presença (heartbeat) + sincronização do relógio + troca de anfitrião
  const latest = useRef({ room, players })
  latest.current = { room, players }
  useEffect(() => {
    let stopped = false
    const beat = () => {
      if (stopped) return
      heartbeat(session, latest.current.room, latest.current.players).catch(() => {})
    }
    beat()
    const id = setInterval(beat, HEARTBEAT_MS)
    const onVis = () => {
      if (document.visibilityState === 'visible') beat()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stopped = true
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [session])

  // Conexão
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  const me = players.find((p) => p.id === session.uid) ?? null
  const cur = gr ?? '-'
  const quizAnswers = quizAnswersT.gr === cur ? quizAnswersT.data : NONE
  const stopAnswers = stopAnswersT.gr === cur ? stopAnswersT.data : NONE
  const stopVotes = stopVotesT.gr === cur ? stopVotesT.data : NONE
  const roundDoc = roundDocT.gr === cur ? roundDocT.data : NO_ROUND
  const moves = movesT.gr === cur ? movesT.data : NONE
  const myCard = card && card.gr === cur ? card : null
  return {
    loading: !roomLoaded,
    room,
    roomGone: roomLoaded && !room,
    players,
    me,
    isHost: !!room && room.hostUid === session.uid,
    quizAnswers,
    stopAnswers,
    stopVotes,
    roundDoc,
    moves,
    myCard,
    roundReady:
      gameType && isQuizLike(gameType)
        ? quizAnswersT.gr === cur
        : gameType === 'impostor' || gameType === 'quemsou' || gameType === 'tecla'
          ? movesT.gr === cur
          : stopAnswersT.gr === cur,
    error,
    online,
  }
}
