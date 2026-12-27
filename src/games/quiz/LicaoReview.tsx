import { useState } from 'react'
import { Button, Sheet } from '@/components/ui'
import { questionKey, type Lesson } from '@/games/quiz/data/licaoData'
import { loadReview, MIN_APPROVED, saveReview, type Review } from '@/games/quiz/licao'

/** O professor lê cada pergunta, com a resposta, e decide se entra. Só vale depois de certificar. */
export function LicaoReview({ lesson, onClose, onCertify }: { lesson: Lesson; onClose: () => void; onCertify: (r: Review) => void }) {
  // Cada toque fica só neste celular; a sala recebe tudo de uma vez ao certificar
  const [review, setReview] = useState(() => loadReview(lesson.id))
  const [checked, setChecked] = useState(false)
  const total = lesson.questions.length
  const missing = total - review.approved.length - review.rejected.length
  const enough = review.approved.length >= MIN_APPROVED

  function decide(key: string, ok: boolean) {
    const without = (list: string[]) => list.filter((k) => k !== key)
    const next: Review = {
      approved: ok ? [...without(review.approved), key] : without(review.approved),
      rejected: ok ? without(review.rejected) : [...without(review.rejected), key],
      certified: false,
    }
    setReview(next)
    setChecked(false)
    saveReview(lesson.id, next)
  }

  function certify() {
    const next = { ...review, certified: true }
    saveReview(lesson.id, next)
    onCertify(next)
  }

  return (
    <Sheet title={`Lição ${lesson.number}: revisar perguntas`} onClose={onClose}>
      <p className="mt-1 text-soft">Confira com a Bíblia e a lição. As escolhas ficam guardadas neste celular, então dá para parar e continuar depois.</p>
      <ol className="mt-4 flex flex-col gap-4">
        {lesson.questions.map((q, i) => {
          const key = questionKey(q)
          const yes = review.approved.includes(key)
          const no = review.rejected.includes(key)
          return (
            <li key={key} className={`rounded-xl border-2 border-ink p-3 ${no ? 'opacity-60' : ''}`}>
              <p className="text-sm font-semibold text-soft">
                Pergunta {i + 1} de {total}
              </p>
              <p className="text-lg leading-snug font-extrabold">{q.question}</p>
              <ul className="mt-2 flex flex-col gap-1">
                {q.options.map((o, k) => (
                  <li key={o} className={`rounded-lg px-2.5 py-1.5 ${k === 0 ? 'bg-mint font-bold' : 'bg-paper-2'}`}>
                    {k === 0 ? '✓ ' : ''}
                    {o}
                  </li>
                ))}
              </ul>
              {q.reference && <p className="mt-2 font-bold">📖 {q.reference}</p>}
              <p className="mt-1 text-sm font-medium text-soft">💡 {q.explain}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={() => decide(key, true)} aria-pressed={yes} className={`chip !rounded-lg justify-center py-2.5 text-center ${yes ? 'bg-mint' : 'bg-paper'}`}>
                  {yes ? '✓ Vai entrar' : 'Pode entrar'}
                </button>
                <button onClick={() => decide(key, false)} aria-pressed={no} className={`chip !rounded-lg justify-center py-2.5 text-center ${no ? 'bg-coral text-paper' : 'bg-paper'}`}>
                  {no ? '✕ Fica fora' : 'Não entra'}
                </button>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="mt-5 flex flex-col gap-3">
        <p role="status" className="text-center font-bold">
          {review.approved.length} aprovadas · {review.rejected.length} fora{missing > 0 && ` · faltam ${missing}`}
        </p>
        {missing > 0 ? (
          <p className="text-center text-sm text-soft">Decida todas para poder certificar.</p>
        ) : !enough ? (
          <p className="text-center text-sm text-soft">Aprove pelo menos {MIN_APPROVED} perguntas.</p>
        ) : (
          <label className="flex items-start gap-3 rounded-xl bg-paper-2 p-3 font-semibold">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-ink)]" />
            Como professor da classe, conferi estas perguntas com a Bíblia e a lição.
          </label>
        )}
        <Button onClick={certify} disabled={missing > 0 || !enough || !checked}>
          Certificar {review.approved.length} perguntas
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Continuar depois
        </Button>
      </div>
    </Sheet>
  )
}
