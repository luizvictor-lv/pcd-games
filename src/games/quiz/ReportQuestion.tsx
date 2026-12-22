import { useState } from 'react'
import { FLAGS_TO_REMOVE, reportQuestion } from '@/games/quiz/flags'
import { friendlyError } from '@/services/errors'
import type { Room } from '@/types'

/** "Viu algum erro nesta pergunta?", com confirmação. */
export function ReportQuestion({ room, uid, onError }: { room: Room; uid: string; onError: (e: string) => void }) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'sending' | 'done'>('idle')

  async function send() {
    setStep('sending')
    try {
      await reportQuestion(room, uid)
      setStep('done')
    } catch (e) {
      setStep('confirm')
      onError(friendlyError(e))
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-sm">
      {step === 'idle' && (
        <button onClick={() => setStep('confirm')} className="py-2 font-semibold text-soft underline underline-offset-2">
          ⚠️ Viu algum erro nesta pergunta?
        </button>
      )}
      {(step === 'confirm' || step === 'sending') && (
        <>
          <span className="font-semibold">Esta pergunta tem erro?</span>
          <button onClick={send} disabled={step === 'sending'} className="chip bg-coral text-paper disabled:opacity-60">
            {step === 'sending' ? 'Enviando…' : 'Sim, tem erro'}
          </button>
          <button onClick={() => setStep('idle')} className="chip bg-paper">
            Não
          </button>
        </>
      )}
      {step === 'done' && <span className="font-semibold text-[#138a4b]">Anotado! ✓ Com {FLAGS_TO_REMOVE} marcações ela sai do jogo.</span>}
    </div>
  )
}
