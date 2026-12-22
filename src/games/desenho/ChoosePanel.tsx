import { useState } from 'react'
import { DealingCard } from '@/components/game/DealingCard'
import { Button, Card } from '@/components/ui'
import type { ActMode } from '@/types'

const LABEL: Record<ActMode, string> = { desenho: '✏️ Vou desenhar', mimica: '🎭 Vou fazer mímica' }

/** Quem está na vez escolhe uma das três palavras e como vai mostrar. */
export function ChoosePanel({
  words,
  mode,
  onChoose,
}: {
  words: { theme: string; word: string }[] | undefined
  mode: ActMode | 'ambos'
  onChoose: (pick: number, mode: ActMode) => Promise<void>
}) {
  const [pick, setPick] = useState<number | null>(null)
  const [busy, setBusy] = useState<ActMode | null>(null)
  const modes: ActMode[] = mode === 'ambos' ? ['desenho', 'mimica'] : [mode]

  async function go(m: ActMode) {
    if (pick == null) return
    setBusy(m)
    try {
      await onChoose(pick, m)
    } catch {
      setBusy(null)
    }
  }

  if (!words) return <DealingCard />
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="text-xl font-extrabold">Escolha sua palavra</h2>
        <p className="text-sm font-semibold text-soft">Só você está vendo. Não mostre a tela!</p>
      </div>
      {words.map((w, i) => (
        <button
          key={w.word}
          onClick={() => setPick(i)}
          disabled={!!busy}
          aria-pressed={pick === i}
          className={`btn !min-h-16 !justify-between gap-3 text-left ${pick === i ? 'btn-sun' : 'btn-paper'}`}
        >
          <span className="text-lg font-extrabold">{w.word}</span>
          <span className="shrink-0 text-sm font-semibold text-soft">{w.theme}</span>
        </button>
      ))}
      <div className={`mt-1 grid gap-2 ${modes.length > 1 ? 'grid-cols-2' : ''}`}>
        {modes.map((m) => (
          <Button key={m} onClick={() => go(m)} disabled={pick == null || !!busy} loading={busy === m} className="!px-2 text-base">
            {LABEL[m]}
          </Button>
        ))}
      </div>
    </Card>
  )
}
