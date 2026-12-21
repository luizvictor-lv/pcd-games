import { useEffect, useState } from 'react'
import { firebaseConfigured } from '@/lib/firebase'
import { Home } from '@/screens/Home'
import { RoomScreen } from '@/screens/RoomScreen'
import { codeFromUrl } from '@/services/invite'
import { clearSession, loadSession } from '@/services/profile'
import { resumeSession } from '@/services/rooms'
import type { Session } from '@/types'

export default function App() {
  // Ao abrir (ou recarregar), volta direto para a última sala, sem esperar.
  // A conferência roda em segundo plano e só tira da sala se ela não valer mais.
  const [session, setSession] = useState<Session | null>(() => {
    if (!firebaseConfigured) return null
    const saved = loadSession()
    // Abriu um link de outra sala: mostra a tela de entrada com esse código
    const linked = codeFromUrl()
    if (saved && linked && linked !== saved.code) return null
    return saved
  })

  useEffect(() => {
    const saved = loadSession()
    const linked = codeFromUrl()
    if (!saved || !firebaseConfigured || (linked && linked !== saved.code)) return
    resumeSession(saved).then((ok) => {
      if (!ok) {
        clearSession()
        setSession((cur) => (cur?.code === saved.code ? null : cur))
      }
    })
  }, [])

  if (!session) return <Home onEnter={setSession} initialCode={codeFromUrl()} />
  return <RoomScreen key={session.code} session={session} onExit={() => setSession(null)} />
}
