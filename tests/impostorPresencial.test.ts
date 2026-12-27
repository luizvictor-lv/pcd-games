import { act } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { impostorFinalize, startImpostorRound } from '@/games/impostor/actions'
import { startGame } from '@/services/gameFlow'
import { leaveRoom, resetRoom } from '@/services/rooms'
import type { ImpostorPayload } from '@/types'
import * as fs from './fakeFirestore'
import { CODE, connect, pass, player, roomNow, seedRoom } from './room'

const IDS = ['host', 'ana', 'bia', 'caio']
let phones: Record<string, ReturnType<typeof connect>> = {}
const payload = () => roomNow().currentPayload as ImpostorPayload
const card = (id: string) => phones[id].state.myCard!

beforeEach(async () => {
  vi.useFakeTimers()
  localStorage.clear()
  fs.reset()
  phones = {}
  seedRoom('impostor', IDS, { live: true, rounds: 1 })
  for (const id of IDS) phones[id] = connect(id)
  await pass(100)
  await act(() => startGame(roomNow()))
  await pass(1000)
})
afterEach(() => {
  Object.values(phones).forEach((p) => p.off())
  vi.useRealTimers()
})

it('um impostor só, os outros com a mesma palavra, e nada anda sozinho', async () => {
  const roles = IDS.map((id) => card(id).role)
  expect(roles.filter((r) => r === 'impostor').length).toBe(1)
  expect(new Set(IDS.filter((id) => card(id).role === 'player').map((id) => card(id).word)).size).toBe(1)
  // O impostor sabe o tema, mas a carta dele não traz a palavra; o segredo não vai para a sala
  expect(card(IDS[roles.indexOf('impostor')]).word).toBeUndefined()
  expect(payload()).toMatchObject({ live: true })
  expect(payload().impostorId).toBeUndefined()
  expect(payload().word).toBeUndefined()

  await pass(10 * 60_000, 5000)
  expect(roomNow().status).toBe('playing')
  const { room, players } = phones.host.state
  await act(() => impostorFinalize(room!, players))
  await pass(500)
  expect(roomNow().status).toBe('reveal')
  expect(payload().impostorId).toBe(IDS[roles.indexOf('impostor')])
  expect(IDS.map((id) => player(id)!.score)).toEqual([0, 0, 0, 0])
  await pass(5 * 60_000, 5000) // conversa depois de revelar
  expect(roomNow().status).toBe('reveal')

  // Rodadas sem limite, com cartas novas
  await act(() => startImpostorRound(roomNow(), 2))
  await pass(500)
  expect(roomNow()).toMatchObject({ status: 'playing', currentRound: 2 })
  expect(IDS.every((id) => card(id)?.gr === '1:2')).toBe(true)
  expect(payload().impostorId).toBeUndefined()
  await act(() => resetRoom(roomNow(), phones.host.state.players))
  expect(roomNow().status).toBe('lobby')
  expect(IDS.some((id) => player(id)!.wins)).toBe(false)
})

it('celular apagado também recebe carta, mas não vira impostor', async () => {
  phones.caio.off()
  delete phones.caio
  for (let r = 2; r < 30; r++) {
    for (const id of ['host', 'ana', 'bia']) fs.seed(`rooms/${CODE}/players/${id}`, { ...player(id)!, lastSeen: new fs.Timestamp(Date.now()) })
    fs.seed(`rooms/${CODE}/players/caio`, { ...player('caio')!, lastSeen: new fs.Timestamp(Date.now() - 5 * 60_000) })
    await act(() => startImpostorRound(roomNow(), r))
    expect(fs.peek(`rooms/${CODE}/cards/caio`)).toMatchObject({ gr: `1:${r}`, role: 'player' })
    expect(payload().starter).not.toBe('caio')
  }
})

it('se o impostor sai da sala, a rodada acaba', async () => {
  const { impostorId } = fs.peek(`rooms/${CODE}/secrets/1:1`) as { impostorId: string }
  const { room, players } = phones[impostorId].state
  phones[impostorId].off()
  delete phones[impostorId]
  await act(() => leaveRoom({ code: CODE, uid: impostorId, nickname: impostorId }, room, players))
  await pass(20_000)
  expect(roomNow().status).toBe('reveal')
  expect(payload().left).toBe(true)
})
