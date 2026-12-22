import { useState } from 'react'
import { Button, Card, HeroCard, StickyBottom } from '@/components/ui'
import type { Player } from '@/types'

/** Tela de quem faz a mímica: mostra a palavra e marca quem acertou. */
export function MimePanel({ word, others, onHit }: { word: string; others: Player[]; onHit: (id: string) => Promise<void> }) {
  const [who, setWho] = useState<Player | null>(null)
  const [busy, setBusy] = useState(false)

  async function confirm() {
    if (!who) return
    setBusy(true)
    try {
      await onHit(who.id)
    } catch {
      setBusy(false)
    }
  }

  return (
    <>
      <HeroCard tone="sun">
        <span className="text-sm font-semibold">Faça a mímica de</span>
        <span className="text-4xl leading-tight font-extrabold text-balance">{word}</span>
        <span className="font-semibold">Sem falar e sem fazer sons!</span>
      </HeroCard>
      <Card>
        <h3 className="mb-2 text-lg font-extrabold">Quem acertou primeiro?</h3>
        <div className="grid grid-cols-2 gap-2">
          {others.map((p) => (
            <button
              key={p.id}
              onClick={() => setWho(p)}
              disabled={busy}
              aria-pressed={who?.id === p.id}
              className={`btn !min-h-14 !justify-start gap-2 !px-3 text-left text-base ${who?.id === p.id ? '!bg-mint' : 'btn-paper'}`}
            >
              <span className="text-2xl">{p.avatar ?? '🙂'}</span>
              <span className="min-w-0 truncate font-bold">{p.nickname}</span>
            </button>
          ))}
        </div>
      </Card>
      {who && (
        <StickyBottom>
          <Button onClick={confirm} loading={busy} className="!bg-mint">
            Confirmar: {who.nickname} acertou
          </Button>
        </StickyBottom>
      )}
    </>
  )
}
