import { useEffect, useRef } from 'react'
import { serverNow } from '@/lib/clock'
import {
  giveBack,
  handOver,
  HOST_BEAT_MS,
  hostIsGone,
  ownerIsBack,
  PLAYER_BEAT_MS,
  sendAway,
  sendBeat,
  takeOver,
  takeoverRank,
} from '@/services/presence'
import type { Player, Room, Session } from '@/types'

const CHECK_MS = 4000
const NEW_HOST_GRACE_MS = 10_000 // tempo para o novo anfitrião dar o primeiro sinal
const RANK_DELAY_MS = 8000 // se o próximo da fila também sumiu, o seguinte assume

const inMatch = (r: Room) => r.status !== 'lobby' && r.status !== 'finished'

/** Avisa que este jogador está na sala e assume o comando se o anfitrião sumir. */
export function usePresence(session: Session, room: Room | null, players: Player[]) {
  const isHost = room?.hostUid === session.uid

  // A conferência usa o que o celular já recebeu: não gasta leituras
  const latest = useRef({ room, players })
  useEffect(() => {
    latest.current = { room, players }
  }, [room, players])

  useEffect(() => {
    const beat = () => {
      if (document.visibilityState !== 'hidden') sendBeat(session).catch(() => {})
    }
    const onVisibility = () => {
      if (document.visibilityState !== 'hidden') beat()
      else if (!isHost) sendAway(session).catch(() => {})
      else if (latest.current.room && inMatch(latest.current.room)) {
        handOver(session, latest.current.room, latest.current.players).catch(() => {})
      }
    }
    beat()
    const id = setInterval(beat, isHost ? HOST_BEAT_MS : PLAYER_BEAT_MS)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [session, isHost])

  const hostUid = room?.hostUid
  useEffect(() => {
    if (!hostUid || isHost) return
    const since = Date.now()
    let goneAt = 0
    const id = setInterval(() => {
      const { room: r, players: list } = latest.current
      if (!r || !list.length || document.visibilityState === 'hidden') return
      if (Date.now() - since < NEW_HOST_GRACE_MS || !hostIsGone(r, list)) {
        goneAt = 0
        return
      }
      goneAt ||= Date.now()
      const rank = takeoverRank(session.uid, r, list)
      if (rank >= 0 && Date.now() - goneAt >= rank * RANK_DELAY_MS) takeOver(session).catch(() => {})
    }, CHECK_MS)
    return () => clearInterval(id)
  }, [session, hostUid, isHost])

  // Comandando no lugar do dono da sala: devolve quando ele voltar
  const standingIn = isHost && !!room?.ownerUid && room.ownerUid !== session.uid
  useEffect(() => {
    if (!standingIn) return
    const since = serverNow()
    let sending = false
    const id = setInterval(() => {
      const { room: r, players: list } = latest.current
      if (sending || !r || !ownerIsBack(r, list, since)) return
      sending = true
      giveBack(r).catch(() => {
        sending = false
      })
    }, 1000)
    return () => clearInterval(id)
  }, [standingIn])
}
