export function Spinner({ small }: { small?: boolean }) {
  return (
    <span
      aria-label="Carregando"
      className={`inline-block animate-spin rounded-full border-[3px] border-current border-t-transparent ${small ? 'h-4 w-4' : 'h-8 w-8'}`}
    />
  )
}
