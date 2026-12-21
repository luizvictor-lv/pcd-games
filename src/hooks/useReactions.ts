import { useCallback, useEffect, useRef, useState } from 'react'
import { tap } from '@/lib/haptics'
import { sendReaction, watchReactions } from '@/services/reactions'
import type { Player } from '@/types'

export interface Floating {
  key: string
  emoji: string
  name: string
  x: number // posição horizontal (% da tela)
  mine: boolean
}

const MIN_GAP_MS = 500 // evita enxurrada de toques

const LIFE_MS = 2600

export function useReactions(code: string, uid: string, players: Player[]) {
  const [floating, setFloating] = useState<Floating[]>([])
  const names = useRef(new Map<string, string>())
  useEffect(() => {
    names.current = new Map(players.map((p) => [p.id, p.nickname]))
  }, [players])
  const n = useRef(0)
  const last = useRef(0)

  const show = useCallback((key: string, emoji: string, name: string, mine: boolean) => {
    const x = mine ? 78 + Math.random() * 12 : 10 + Math.random() * 70
    setFloating((cur) => [...cur.slice(-14), { key, emoji, name, x, mine }])
    setTimeout(() => setFloating((cur) => cur.filter((f) => f.key !== key)), LIFE_MS)
  }, [])

  useEffect(
    () => watchReactions(code, uid, (r) => show(r.key, r.emoji, names.current.get(r.playerId) ?? '', false)),
    [code, uid, show],
  )

  const send = useCallback(
    (emoji: string) => {
      const now = Date.now()
      if (now - last.current < MIN_GAP_MS) return
      last.current = now
      tap()
      n.current += 1
      show(`me:${n.current}:${now}`, emoji, 'Você', true)
      sendReaction(code, uid, emoji, n.current).catch(() => {})
    },
    [code, uid, show],
  )

  return { floating, send }
}
