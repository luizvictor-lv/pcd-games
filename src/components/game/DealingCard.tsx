import { Spinner } from '@/components/ui'

/** Enquanto a carta secreta não chega. */
export function DealingCard() {
  return (
    <div className="card flex items-center gap-3 p-4 font-semibold">
      <Spinner small /> Distribuindo as cartas…
    </div>
  )
}
