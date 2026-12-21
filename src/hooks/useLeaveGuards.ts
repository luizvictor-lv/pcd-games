import { App as CapApp } from '@capacitor/app'
import { useEffect, useRef } from 'react'

/** Botão "voltar" do Android abre a confirmação; recarregar no meio da rodada pede confirmação. */
export function useLeaveGuards(inRound: boolean, onBack: () => void) {
  const back = useRef(onBack)
  useEffect(() => {
    back.current = onBack
  })

  useEffect(() => {
    const h = CapApp.addListener('backButton', () => back.current())
    return () => {
      h.then((x) => x.remove()).catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (!inRound) return
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [inRound])
}
