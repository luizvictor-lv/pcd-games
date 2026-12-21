import { Spinner } from '@/components/ui'
import type { VoiceApi } from '@/features/voice/useVoice'
import { voiceTest } from '@/features/voice/voiceCall'
import type { Player } from '@/types'

/** Faixa da call de voz da sala: entrar, microfone, quem está falando. */
export function VoiceBar({ voice, players, uid }: { voice: VoiceApi; players: Player[]; uid: string }) {
  if (!voice.available) return null
  const inCallIds = new Set(voice.peers.map((p) => p.id))
  if (voice.inCall) inCallIds.add(uid)
  const people = players.filter((p) => inCallIds.has(p.id))
  const mutedIds = new Set(voice.peers.filter((p) => p.muted).map((p) => p.id))
  if (voice.inCall && voice.muted) mutedIds.add(uid)

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2 rounded-2xl border-2 border-paper/40 bg-board-deep/60 px-2.5 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto" aria-label="Pessoas na call">
          {people.length === 0 ? (
            <span className="truncate pl-1 text-sm font-semibold text-paper/85">Call de voz da sala</span>
          ) : (
            people.map((p) => {
              const talking = voice.speaking.has(p.id) && !mutedIds.has(p.id)
              return (
                <span
                  key={p.id}
                  title={p.nickname}
                  className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 bg-paper text-lg transition ${
                    talking ? 'border-mint shadow-[0_0_0_3px_var(--color-mint)]' : 'border-paper/50'
                  }`}
                  aria-label={`${p.nickname}${mutedIds.has(p.id) ? ', microfone desligado' : talking ? ', falando' : ''}`}
                >
                  {p.avatar ?? '🙂'}
                  {mutedIds.has(p.id) && <span className="absolute -right-1 -bottom-1 text-xs">🔇</span>}
                </span>
              )
            })
          )}
        </div>

        {voice.inCall ? (
          <>
            <button
              onClick={voice.toggleMute}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 text-lg ${voice.muted ? 'border-coral bg-coral' : 'border-paper/60'}`}
              aria-label={voice.muted ? 'Ligar microfone' : 'Desligar microfone'}
              aria-pressed={voice.muted}
            >
              {voice.muted ? '🔇' : '🎙️'}
            </button>
            <button onClick={voice.leave} className="shrink-0 rounded-lg border-2 border-coral bg-coral px-2.5 py-1.5 text-sm font-bold text-paper">
              Sair da call
            </button>
          </>
        ) : (
          <button
            onClick={voice.join}
            disabled={voice.joining}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border-2 border-ink bg-mint px-3 py-1.5 text-sm font-extrabold text-ink disabled:opacity-70"
          >
            {voice.joining ? <Spinner small /> : '🎧'} {voice.joining ? 'Entrando…' : 'Entrar na call'}
          </button>
        )}
      </div>
      {voiceTest && voice.inCall && (
        <p className="text-sm font-semibold text-sun" data-testid="voice-debug">
          Teste: recebendo {voice.speaking.has(`${uid}#eco`) ? 'áudio de volta ✅' : 'nada ainda'}
        </p>
      )}
      {voice.error && (
        <button onClick={voice.clearError} className="text-left text-sm font-semibold text-sun">
          {voice.error} (toque para fechar)
        </button>
      )}
    </div>
  )
}
