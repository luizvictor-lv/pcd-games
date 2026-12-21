import type { RoomState } from '@/hooks/useRoomState'
import { normalize } from '@/lib/text'
import type { StopPayload } from '@/types'

export interface Group {
  key: string // tema|palavra normalizada
  theme: string
  text: string
  owners: string[]
  wrongLetter: boolean
}

export function buildGroups(state: RoomState, payload: StopPayload): Group[] {
  const L = normalize(payload.letter)
  const map = new Map<string, Group>()
  for (const theme of payload.themes) {
    for (const a of state.stopAnswers) {
      const raw = (a.answers[theme] ?? '').trim()
      const w = normalize(raw)
      if (!w) continue
      const key = `${theme}|${w}`
      const g = map.get(key)
      if (g) g.owners.push(a.playerId)
      else map.set(key, { key, theme, text: raw, owners: [a.playerId], wrongLetter: w[0] !== L })
    }
  }
  return [...map.values()]
}
