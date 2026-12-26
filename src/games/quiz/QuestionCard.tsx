import type { ReactNode } from 'react'
import { VARIANTS } from '@/games/quiz/variants'
import type { QuizPayload } from '@/types'

/** Pergunta (e, na revelação, a referência bíblica e a explicação). */
export function QuestionCard({ payload, reveal, children }: { payload: QuizPayload; reveal: boolean; children?: ReactNode }) {
  const variant = payload.variant ?? 'quiz'
  const { intro } = VARIANTS[variant]
  return (
    <div className={`card animate-pop p-5 md:p-7 ${payload.double && !reveal ? '!bg-sun' : ''}`}>
      {intro && <p className={`mb-1 text-sm font-semibold ${payload.double && !reveal ? '' : 'text-soft'}`}>{intro}</p>}
      <h2 className="text-2xl leading-tight font-extrabold text-balance md:text-3xl lg:text-4xl">
        {variant === 'versiculo' ? `“${payload.question} …”` : payload.question}
      </h2>
      {reveal && (payload.reference || payload.explain) && (
        <div className="animate-pop mt-3 flex flex-col gap-1.5 rounded-xl bg-paper-2 px-3 py-2.5">
          {payload.reference && (
            <p className="font-bold">
              📖 Está em <span className="whitespace-nowrap">{payload.reference}</span>
            </p>
          )}
          {payload.explain && <p className="font-medium text-soft">💡 {payload.explain}</p>}
        </div>
      )}
      {children}
    </div>
  )
}
