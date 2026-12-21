import type { ReactNode } from 'react'

export function FullScreenMessage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-5 p-6 text-center">
      <h2 className="text-2xl font-extrabold">{title}</h2>
      {children}
    </div>
  )
}
