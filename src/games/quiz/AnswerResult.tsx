/** Resultado da pessoa nesta pergunta. Quem errou já vê a resposta certa, mesmo sem rolar a tela. */
export function AnswerResult({
  answered,
  result,
  correctText,
}: {
  answered: boolean
  result?: { ok: boolean; points: number }
  correctText?: string
}) {
  if (result?.ok) {
    return (
      <div role="status" className="card animate-pop !bg-mint px-4 py-3 text-center text-2xl font-extrabold">
        Acertou! +{result.points} pontos
      </div>
    )
  }
  return (
    <div role="status" className="card animate-pop px-4 py-3 text-center">
      <p className="text-lg font-extrabold">{answered ? 'Não foi dessa vez' : 'O tempo acabou'}</p>
      {correctText && (
        <p className="font-semibold text-soft">
          Resposta certa: <strong className="text-ink">{correctText}</strong>
        </p>
      )}
    </div>
  )
}
