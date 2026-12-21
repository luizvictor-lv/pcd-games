import { VoiceBar } from '@/features/voice/VoiceBar'
import { useVoice } from '@/features/voice/useVoice'
import type { Player } from '@/types'

/** Tudo da call num lugar só: basta montar este componente na sala para ligar. */
export function VoiceDock({ code, uid, players }: { code: string; uid: string; players: Player[] }) {
  const voice = useVoice(code, uid)
  return (
    <div className="mx-auto w-full max-w-3xl">
      <VoiceBar voice={voice} players={players} uid={uid} />
    </div>
  )
}
