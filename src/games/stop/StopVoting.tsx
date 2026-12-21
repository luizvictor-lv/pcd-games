import { useEffect, useMemo, useRef, useState } from 'react'
import { RoundTimer } from '@/components/game/RoundTimer'
import { Button, ErrorBanner, Spinner, StickyBottom, StickyTop, TextLink } from '@/components/ui'
import { nextVoteTheme, saveVotes } from '@/games/stop/actions'
import { buildGroups, type Group } from '@/games/stop/groups'
import { useCountdownTicks } from '@/hooks/useCountdownTicks'
import { useNow } from '@/hooks/useNow'
import type { RoomState } from '@/hooks/useRoomState'
import { tap } from '@/lib/haptics'
import { friendlyError } from '@/services/errors'
import { isOnline } from '@/services/presence'
import { roundKey } from '@/services/refs'
import type { StopPayload, StopResult } from '@/types'

export function StopVoting({ state, uid }: { state: RoomState; uid: string }) {
  const room = state.room!
  const payload = room.currentPayload as StopPayload
  const now = useNow()
  const gr = roundKey(room)
  const idx = Math.min(payload.voteIndex ?? 0, payload.themes.length - 1)
  const theme = payload.themes[idx]
  const allGroups = useMemo(() => buildGroups(state, payload), [state.stopAnswers, payload]) // eslint-disable-line react-hooks/exhaustive-deps
  const groups = allGroups.filter((g) => g.theme === theme)
  const ai = state.roundDoc.ai ?? {}

  // Votos e confirmações deste jogador (guardados também no aparelho)
  const mineServer = state.stopVotes.find((v) => v.voterId === uid)
  const storeKey = `pcd.votes.${room.code}.${gr}`
  const [votes, setVotes] = useState<Record<string, StopResult>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storeKey) ?? '{}').votes ?? {}
    } catch {
      return {}
    }
  })
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storeKey) ?? '{}').confirmed ?? {}
    } catch {
      return {}
    }
  })
  const hydrated = useRef(false)
  useEffect(() => {
    if (mineServer && !hydrated.current) {
      hydrated.current = true
      setVotes((cur) => ({ ...mineServer.votes, ...cur }))
      setConfirmed((cur) => ({ ...(mineServer.confirmed ?? {}), ...cur }))
    }
  }, [mineServer])

  const dirty = useRef(false)
  useEffect(() => {
    try {
      localStorage.setItem(storeKey, JSON.stringify({ votes, confirmed }))
    } catch {
      /* ignora */
    }
    if (!dirty.current) return
    const t = setTimeout(() => saveVotes(room, uid, votes, confirmed).catch(() => {}), 250)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [votes, confirmed])

  const voteOf = (g: Group): StopResult => {
    const target = g.owners.find((p) => p !== uid)
    return (target && votes[`${target}|${g.theme}`]) || 'valid'
  }

  function toggle(g: Group) {
    if (g.wrongLetter || g.owners.every((p) => p === uid)) return
    tap()
    dirty.current = true
    const next: StopResult = voteOf(g) === 'invalid' ? 'valid' : 'invalid'
    setVotes((cur) => {
      const n = { ...cur }
      for (const pid of g.owners) if (pid !== uid) n[`${pid}|${g.theme}`] = next
      return n
    })
  }

  function confirm() {
    tap()
    dirty.current = true
    // O que a pessoa não tocou conta como "vale"
    setVotes((cur) => {
      const n = { ...cur }
      for (const g of groups) {
        if (g.wrongLetter) continue
        for (const pid of g.owners) if (pid !== uid && !n[`${pid}|${theme}`]) n[`${pid}|${theme}`] = 'valid'
      }
      return n
    })
    setConfirmed((cur) => ({ ...cur, [theme]: true }))
  }

  const done = !!confirmed[theme]
  useCountdownTicks(room.endsAt, now, true, 3)
  const active = state.players.filter((p) => isOnline(p, now))
  const confirmedCount = active.filter((p) =>
    p.id === uid ? done : state.stopVotes.some((v) => v.voterId === p.id && v.confirmed?.[theme]),
  ).length

  const [skipping, setSkipping] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function skip() {
    setSkipping(true)
    try {
      await nextVoteTheme(room, state.players)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setSkipping(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <StickyTop>
        <div className="flex items-center gap-3">
          <span className="tile h-16 w-16 shrink-0 -rotate-3 text-4xl">{payload.letter}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-paper/85">
              Tema {idx + 1} de {payload.themes.length}
            </p>
            <p className="truncate text-2xl leading-tight font-extrabold" key={theme}>
              {theme}
            </p>
          </div>
        </div>
        <div className="mt-3">
          <RoundTimer room={room} now={now} />
        </div>
      </StickyTop>

      <div className="card animate-pop p-4" key={`list-${theme}`}>
        <p className="mb-3 text-sm font-semibold text-soft">Toque na resposta que não vale. Ninguém vê de quem é.</p>
        {state.stopAnswers.length === 0 ? (
          <div className="flex items-center gap-2 py-4 font-semibold">
            <Spinner small /> Juntando as respostas…
          </div>
        ) : groups.length === 0 ? (
          <p className="py-2 font-semibold">Ninguém respondeu este tema.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
            {groups.map((g) => {
              const onlyMine = g.owners.every((p) => p === uid)
              const v = g.wrongLetter ? 'invalid' : voteOf(g)
              const verdict = ai[g.key]
              const color = g.wrongLetter ? 'bg-paper-2 !text-soft line-through' : v === 'invalid' ? 'btn-coral' : 'bg-mint'
              return (
                <div key={g.key} className="flex flex-col items-center gap-1">
                  <button
                    onClick={() => toggle(g)}
                    disabled={g.wrongLetter || onlyMine}
                    className={`btn !min-h-14 !px-3 text-center text-lg leading-tight font-extrabold break-words disabled:!opacity-100 ${color}`}
                    aria-pressed={v === 'invalid'}
                  >
                    {g.text}
                  </button>
                  <span className="text-center text-xs font-bold">
                    {g.wrongLetter
                      ? `Não começa com ${payload.letter}`
                      : onlyMine
                        ? 'Sua resposta'
                        : v === 'invalid'
                          ? 'Não vale'
                          : g.owners.length > 1
                            ? `Vale (${g.owners.length} iguais, 5 pts)`
                            : 'Vale'}
                  </span>
                  {!g.wrongLetter && verdict?.valid === false && v !== 'invalid' && (
                    <span className="text-center text-xs text-[#d22f2f]">Parece que não vale: {verdict.reason}</span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <ErrorBanner message={error} onClose={() => setError(null)} />

      <StickyBottom>
        <Button onClick={confirm} className={done ? '!bg-mint' : ''}>
          {done ? state.isHost ? `Avaliado ✓  (${confirmedCount} de ${active.length})` : 'Avaliado ✓' : 'Avaliar'}
        </Button>
        {state.isHost && done && confirmedCount < active.length && (
          <TextLink onClick={skip} disabled={skipping}>
            Não esperar os outros
          </TextLink>
        )}
      </StickyBottom>
    </div>
  )
}
