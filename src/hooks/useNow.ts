import { useEffect, useState } from 'react'
import { serverNow } from '../services/gameService'

/** Hora do servidor, atualizada várias vezes por segundo. */
export function useNow(intervalMs = 250): number {
  const [now, setNow] = useState(serverNow())
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
