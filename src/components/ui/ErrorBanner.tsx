export function ErrorBanner({ message, onClose }: { message: string | null; onClose?: () => void }) {
  if (!message) return null
  return (
    <div role="alert" className="animate-pop flex items-start gap-3 rounded-xl border-[2.5px] border-ink bg-coral p-3 text-sm font-semibold text-paper">
      <span className="flex-1">{message}</span>
      {onClose && (
        <button onClick={onClose} className="font-extrabold" aria-label="Fechar aviso">
          ✕
        </button>
      )}
    </div>
  )
}
