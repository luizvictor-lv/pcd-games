export function TurnBanner({ name, avatar, mine }: { name: string; avatar?: string; mine: boolean }) {
  return (
    <div
      className={`card flex items-center justify-center gap-2 p-3 text-center text-xl font-extrabold ${mine ? '!bg-mint animate-pop' : ''}`}
      aria-live="polite"
    >
      <span className="text-2xl">{avatar ?? '🙂'}</span>
      {mine ? 'Sua vez! Escolha uma letra' : `Vez de ${name}`}
    </div>
  )
}
