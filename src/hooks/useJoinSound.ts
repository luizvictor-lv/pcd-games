import { useEffect, useRef } from 'react'
import { sfx } from '@/lib/sound'

/** Som quando alguém entra na sala de espera. */
export function useJoinSound(count: number, inLobby: boolean) {
  const prev = useRef(count)
  useEffect(() => {
    if (inLobby && count > prev.current && prev.current > 0) sfx.join()
    prev.current = count
  }, [count, inLobby])
}
