export function Logo({ size = 'lg' }: { size?: 'lg' | 'sm' }) {
  const big = size === 'lg'
  return (
    <span className={`inline-flex -rotate-3 flex-col items-start ${big ? 'gap-1' : 'gap-0.5'}`} aria-label="PCD Games">
      <span className={`tile ${big ? 'px-4 py-2 text-6xl' : 'px-2 py-1 text-xl'}`} style={{ letterSpacing: '-0.02em' }}>
        PCD
      </span>
      <span
        className={`ml-6 rotate-2 rounded-lg border-[2.5px] border-ink bg-coral font-extrabold text-paper ${big ? 'px-3 py-1 text-2xl' : 'px-1.5 text-sm'}`}
      >
        Games
      </span>
    </span>
  )
}
