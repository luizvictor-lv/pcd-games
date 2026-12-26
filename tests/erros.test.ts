import { act } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { submitQuizAnswer } from '@/games/quiz/actions'
import { missEntries, missNote } from '@/games/quiz/misses'
import { startGame } from '@/services/gameFlow'
import { setReady } from '@/services/players'
import { resetRoom } from '@/services/rooms'
import type { GameType, QuizPayload } from '@/types'
import * as fs from './fakeFirestore'
import { CODE, connect, pass, roomNow, seedRoom } from './room'

const IDS = ['host', 'ana', 'bia']
let phones: Record<string, ReturnType<typeof connect>> = {}
const payload = () => roomNow().currentPayload as QuizPayload
const notes = (when: 'now' | 'all') => missEntries(payload(), phones.host.state.players, when).map((e) => [e.player.id, e.misses])

/** host acerta, ana erra, bia não responde */
async function round() {
  await pass(4000)
  const right = fs.peek(`rooms/${CODE}/secrets/${roomNow().game}:${roomNow().currentRound}`)!.correct as number
  await act(() => submitQuizAnswer(roomNow(), 'host', right))
  await act(() => submitQuizAnswer(roomNow(), 'ana', right ? 0 : 1))
  await pass(22_000)
  expect(roomNow().status).toBe('reveal')
}
async function next() {
  for (const id of IDS) await act(() => setReady(roomNow(), id))
  await pass(1000)
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  fs.reset()
  phones = {}
})
afterEach(() => {
  Object.values(phones).forEach((p) => p.off())
  vi.useRealTimers()
})
async function open(type: GameType) {
  seedRoom(type, IDS, { rounds: 8 })
  for (const id of IDS) phones[id] = connect(id)
  await pass(100)
  await act(() => startGame(roomNow()))
}

it('frases: 3, 5 e 7 ou mais', () => {
  expect([0, 2].map(missNote)).toEqual([undefined, undefined])
  expect(missNote(3)).toBe(missNote(4))
  expect(missNote(5)).toBe(missNote(6))
  expect(missNote(7)).toBe(missNote(15))
  expect(missNote(7)!.text).toContain('jumenta de Balaão')
})

for (const type of ['quiz', 'verdade', 'versiculo'] as const) {
  it(`${type}: aparece no 3º, 5º, 7º e 8º erro, e zera na partida seguinte`, async () => {
    await open(type)
    const shown: number[] = []
    for (let r = 1; r <= 8; r++) {
      await round()
      expect(payload().misses).toEqual({ ana: r })
      if (notes('now').length) shown.push(r)
      await next()
    }
    expect(shown).toEqual([3, 5, 7, 8])
    expect(roomNow().status).toBe('finished')
    expect(notes('all')).toEqual([['ana', 8]])
    await act(() => resetRoom(roomNow(), phones.host.state.players, type))
    await act(() => startGame(roomNow()))
    await pass(500)
    expect(payload().misses).toEqual({})
  }, 30_000)
}

it('Quiz Geral não tem a brincadeira', async () => {
  await open('geral')
  for (let r = 1; r <= 3; r++) {
    await round()
    if (r < 3) await next()
  }
  expect(payload().misses).toEqual({ ana: 3 })
  expect(notes('now')).toEqual([])
  expect(notes('all')).toEqual([])
})
