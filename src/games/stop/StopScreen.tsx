import { StopPlay } from '@/games/stop/StopPlay'
import { StopReveal } from '@/games/stop/StopReveal'
import { StopVoting } from '@/games/stop/StopVoting'
import type { GameScreenProps } from '@/games/types'

export function StopScreen({ state, uid }: GameScreenProps) {
  const room = state.room!
  if (room.status === 'voting') return <StopVoting state={state} uid={uid} />
  if (room.status === 'reveal') return <StopReveal state={state} uid={uid} />
  return <StopPlay state={state} uid={uid} />
}
