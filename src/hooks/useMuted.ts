import { useEffect, useState } from 'react'
import { isMuted, onMuteChange } from '@/lib/sound'

/** O som está desligado? */
export function useMuted(): boolean {
  const [muted, set] = useState(isMuted())
  useEffect(() => {
    const off = onMuteChange(set)
    return () => {
      off()
    }
  }, [])
  return muted
}
