import { ReadyBar } from '@/components/game/ReadyBar'
import { ScoreCard } from '@/components/game/ScoreCard'
import { Card } from '@/components/ui'
import type { RoomState } from '@/hooks/useRoomState'
import type { StopPayload, StopResult } from '@/types'

const RESULT_STYLE: Record<StopResult, string> = {
  valid: 'bg-mint',
  duplicate: 'bg-sun',
  invalid: 'bg-coral text-paper',
}

export function StopReveal({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const payload = room.currentPayload as StopPayload
  const results = state.roundDoc.results ?? {}
  const nameOf = (pid: string) => {
    const p = state.players.find((x) => x.id === pid)
    return p ? `${p.avatar ?? ''} ${p.nickname}`.trim() : 'Saiu'
  }

  const deltas: Record<string, number> = {}
  for (const [key, r] of Object.entries(results)) {
    const pid = key.split('|')[0]
    deltas[pid] = (deltas[pid] ?? 0) + r.points
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <span className="tile h-16 w-16 shrink-0 -rotate-3 text-4xl">{payload.letter}</span>
        <p className="text-2xl leading-tight font-extrabold">{deltas[uid] ? `Você fez ${deltas[uid]} pontos nesta rodada` : 'Rodada difícil, nenhum ponto'}</p>
      </div>

      {payload.themes.map((theme) => (
        <Card key={theme} className="p-3">
          <h3 className="mb-2 font-extrabold">{theme}</h3>
          <ul className="flex flex-col gap-1.5">
            {state.stopAnswers.map((a) => {
              const r = results[`${a.playerId}|${theme}`]
              const text = (a.answers[theme] ?? '').trim()
              return (
                <li key={a.id} className="flex items-center gap-2 text-sm">
                  <span className="w-24 shrink-0 truncate text-soft">{nameOf(a.playerId)}</span>
                  <span className="min-w-0 flex-1 truncate font-bold">{text || '—'}</span>
                  {r && <span className={`w-9 shrink-0 rounded-md border-2 border-ink py-0.5 text-center text-xs font-extrabold ${RESULT_STYLE[r.result]}`}>{r.points}</span>}
                </li>
              )
            })}
          </ul>
        </Card>
      ))}

      <ScoreCard state={state} uid={uid} deltas={deltas} />

      <ReadyBar state={state} uid={uid} />
    </div>
  )
}
