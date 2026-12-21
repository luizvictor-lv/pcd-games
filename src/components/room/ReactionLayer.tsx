import type { Floating } from '@/hooks/useReactions'

/** Camada por cima da tela onde as reações sobem. */
export function ReactionLayer({ floating }: { floating: Floating[] }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-live="polite">
      {floating.map((f) => (
        <div key={f.key} className="reaction-float absolute bottom-24 flex flex-col items-center" style={{ left: `${f.x}%` }}>
          <span className="text-4xl drop-shadow-[0_2px_0_rgba(22,20,43,0.6)] sm:text-5xl">{f.emoji}</span>
          {f.name && (
            <span className="mt-0.5 max-w-24 truncate rounded-full border-2 border-ink bg-paper px-2 text-xs font-bold text-ink">{f.name}</span>
          )}
        </div>
      ))}
    </div>
  )
}
