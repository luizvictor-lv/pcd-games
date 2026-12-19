import { useEffect, useState } from 'react'
import { Home } from './screens/Home'
import { RoomScreen } from './screens/RoomScreen'
import { clearSession, loadSession, resumeSession } from './services/gameService'
import { firebaseConfigured } from './lib/firebase'
import type { Session } from './types'

export default function App() {
  // Ao abrir (ou recarregar), volta direto para a última sala, sem esperar.
  // A conferência roda em segundo plano e só tira da sala se ela não valer mais.
  const [session, setSession] = useState<Session | null>(() => (firebaseConfigured ? loadSession() : null))

  useEffect(() => {
    const saved = loadSession()
    if (!saved || !firebaseConfigured) return
    resumeSession(saved).then((ok) => {
      if (!ok) {
        clearSession()
        setSession((cur) => (cur?.code === saved.code ? null : cur))
      }
    })
  }, [])

  if (!session) return <Home onEnter={setSession} />
  return <RoomScreen key={session.code} session={session} onExit={() => setSession(null)} />
}
