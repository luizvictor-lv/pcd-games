/** Resultado da pessoa nesta pergunta. */
export function AnswerResult({ answered, result }: { answered: boolean; result?: { ok: boolean; points: number } }) {
  return (
    <div className={`card p-4 text-center font-extrabold ${result?.ok ? '!bg-mint text-2xl' : 'text-xl'}`}>
      {result?.ok ? `Acertou! +${result.points} pontos` : answered ? 'Não foi dessa vez' : 'O tempo acabou antes da sua resposta'}
    </div>
  )
}
