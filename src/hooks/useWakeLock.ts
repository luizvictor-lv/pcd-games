import { useEffect } from 'react'

type Sentinel = { released: boolean; release: () => Promise<void>; addEventListener?: (t: string, f: () => void) => void }

/**
 * Mantém a tela acesa enquanto `active` for true.
 * O navegador solta o bloqueio quando o app vai para o fundo, então pede de novo ao voltar.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock
    if (!active || !wl) return
    let sentinel: Sentinel | null = null
    let stopped = false

    const acquire = async () => {
      if (stopped || document.visibilityState !== 'visible' || (sentinel && !sentinel.released)) return
      try {
        const s = await wl.request('screen')
        if (stopped) {
          s.release().catch(() => {})
          return
        }
        sentinel = s
      } catch {
        /* sem permissão ou economia de bateria: segue sem bloquear */
      }
    }
    const onVis = () => {
      if (document.visibilityState === 'visible') acquire()
    }

    acquire()
    document.addEventListener('visibilitychange', onVis)
    // Alguns navegadores só liberam depois de um toque na tela
    window.addEventListener('pointerdown', acquire)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pointerdown', acquire)
      sentinel?.release().catch(() => {})
    }
  }, [active])
}
