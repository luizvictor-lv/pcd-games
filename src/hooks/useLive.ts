import { useEffect, useRef, useState } from 'react'

/**
 * Escuta dados em tempo real identificados por `key`.
 * Quando a chave muda (outra rodada, por exemplo), os dados antigos somem na hora,
 * então nada "vaza" de uma rodada para a outra. `key` nula = não escuta nada (e não gasta leituras).
 */
export function useLive<T>(key: string | null, subscribe: (cb: (data: T) => void) => () => void, empty: T): { data: T; ready: boolean } {
  const [live, setLive] = useState<{ key: string; data: T } | null>(null)
  const sub = useRef(subscribe)
  useEffect(() => {
    sub.current = subscribe
  })
  useEffect(() => {
    if (!key) return
    return sub.current((data) => setLive({ key, data }))
  }, [key])
  const ready = !!key && live?.key === key
  return { data: ready ? live!.data : empty, ready }
}
