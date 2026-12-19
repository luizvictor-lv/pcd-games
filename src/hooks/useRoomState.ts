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
} from '../services/gameService'
import type { Player, QuizAnswer, Room, RoundDoc, Session, StopAnswerDoc, StopVoteDoc } from '../types'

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
  error: string | null
  online: boolean
}

export function useRoomState(session: Session): RoomState {
  const [room, setRoom] = useState<Room | null>(null)
  const [roomLoaded, setRoomLoaded] = useState(false)
  const [players, setPlayers] = useState<Player[]>([])
  const [quizAnswers, setQuizAnswers] = useState<QuizAnswer[]>([])
  const [stopAnswers, setStopAnswers] = useState<StopAnswerDoc[]>([])
  const [stopVotes, setStopVotes] = useState<StopVoteDoc[]>([])
  const [roundDoc, setRoundDoc] = useState<RoundDoc>({})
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
    setQuizAnswers([])
    setStopAnswers([])
    setStopVotes([])
    setRoundDoc({})
    if (!gr || !gameType || gr.endsWith(':0')) return
    const subs =
      gameType === 'quiz'
        ? [watchQuizAnswers(session.code, gr, setQuizAnswers)]
        : [
            watchStopAnswers(session.code, gr, setStopAnswers),
            watchStopVotes(session.code, gr, setStopVotes),
            watchRoundDoc(session.code, gr, setRoundDoc),
          ]
    return () => subs.forEach((u) => u())
  }, [session.code, gr, gameType])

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
    error,
    online,
  }
}
