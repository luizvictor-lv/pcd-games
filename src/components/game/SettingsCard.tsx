import type { ReactNode } from 'react'
import { Card } from '@/components/ui'

/** Moldura das regras de um jogo no lobby. */
export function SettingsCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-4">
      <h3 className="text-lg font-extrabold">{title}</h3>
      {description && <p className="text-sm text-soft">{description}</p>}
      {children}
    </Card>
  )
}
