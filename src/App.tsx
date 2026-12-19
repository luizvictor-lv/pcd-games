import { useEffect, useState } from 'react'
import { FullScreenMessage, Spinner } from './components/ui'
import { Home } from './screens/Home'
import { RoomScreen } from './screens/RoomScreen'
import { clearSession, loadSession, resumeSession } from './services/gameService'
import { firebaseConfigured } from './lib/firebase'
import type { Session } from './types'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(true)

  // Ao abrir o app, tenta voltar para a última sala
  useEffect(() => {
    const saved = loadSession()
    if (!saved || !firebaseConfigured) {
      setChecking(false)
      return
    }
    resumeSession(saved).then((ok) => {
      if (ok) setSession(saved)
      else clearSession()
      setChecking(false)
    })
  }, [])

  if (checking) {
    return (
      <FullScreenMessage title="Carregando…">
        <Spinner />
      </FullScreenMessage>
    )
  }

  if (!session) return <Home onEnter={setSession} />
  return <RoomScreen key={session.code} session={session} onExit={() => setSession(null)} />
}
