import { useEffect, useRef } from 'react'
import { mergeReturningSeats } from '../services/gameService'
import { normalize } from '../data/stopData'
import type { RoomState } from './useRoomState'

/** No aparelho do anfitrião: junta o lugar antigo de quem voltou por outro aparelho com o mesmo apelido. */
export function useSeatMerge(state: RoomState) {
  const { isHost, room, players } = state
  const busy = useRef(false)
  const dup = new Set(players.map((p) => normalize(p.nickname))).size < players.length

  useEffect(() => {
    if (!isHost || !room || !dup) return
    const run = () => {
      if (busy.current) return
      busy.current = true
      mergeReturningSeats(room.code, players)
        .catch(() => {})
        .finally(() => {
          busy.current = false
        })
    }
    run()
    // O lugar antigo pode ainda estar "recente": tenta de novo até completar o tempo sem sinal
    const id = setInterval(run, 5000)
    return () => clearInterval(id)
  }, [isHost, room, players, dup])
}
