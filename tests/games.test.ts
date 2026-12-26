import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { submitQuizAnswer } from '@/games/quiz/actions'
import { pressStop, saveStopAnswers } from '@/games/stop/actions'
import { startGame } from '@/services/gameFlow'
import { saveMove } from '@/services/moves'
import { setReady } from '@/services/players'
import { leaveRoom } from '@/services/rooms'
import type { GameType, QuemSouPayload, StopPayload, TeclaPayload } from '@/types'
import * as fs from './fakeFirestore'
import { CODE, connect, pass, player, roomNow, seedRoom } from './room'

const IDS = ['host', 'ana', 'bia', 'caio']
let phones: Record<string, ReturnType<typeof connect>> = {}

async function open(type: GameType, ids = IDS, config = {}) {
  seedRoom(type, ids, config)
  for (const id of ids) phones[id] = connect(id)
  await pass(100)
  await act(() => startGame(roomNow()))
  await pass(4000)
}
async function leave(id: string) {
  const { room, players } = phones[id].state
  phones[id].off()
  delete phones[id]
  await act(() => leaveRoom({ code: CODE, uid: id, nickname: id }, room, players))
}
const correct = () => fs.peek(`rooms/${CODE}/secrets/1:1`)!.correct as number

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  localStorage.clear()
  fs.reset()
  phones = {}
})
afterEach(() => {
  Object.values(phones).forEach((p) => p.off())
  vi.useRealTimers()
})

describe('quem pontua e sai não trava a partida', () => {
  for (const type of ['quiz', 'geral', 'verdade', 'versiculo'] as const) {
    it(type, async () => {
      await open(type)
      await act(() => submitQuizAnswer(roomNow(), 'ana', correct()))
      await act(() => submitQuizAnswer(roomNow(), 'bia', correct()))
      await leave('ana')
      await pass(40_000)
      expect(roomNow().status).toBe('reveal')
      expect(player('bia')!.score).toBeGreaterThan(500)
      expect(player('ana')).toBeUndefined()
    })
  }

  it('stop', async () => {
    await open('stop', IDS, { votingSeconds: 10 })
    const { letter, themes } = roomNow().currentPayload as StopPayload
    const words = (n: string) => Object.fromEntries(themes.map((t) => [t, `${letter}${n}`]))
    await act(() => saveStopAnswers(roomNow(), 'ana', words('aaa')))
    await act(() => saveStopAnswers(roomNow(), 'bia', words('bbb')))
    await act(() => pressStop(roomNow(), 'bia'))
    await leave('ana')
    await pass(5000)
    expect(roomNow().status).toBe('voting')
    expect(phones.caio.state.stopAnswers.length).toBe(2)
    await pass(70_000)
    expect(roomNow().status).toBe('reveal')
    expect(player('bia')!.score).toBe(60)
  })

  it('quem sou eu: ajudante sai', async () => {
    await open('quemsou')
    const { guesserId } = roomNow().currentPayload as QuemSouPayload
    const [a, b] = IDS.filter((i) => i !== guesserId && i !== 'host')
    await act(() => saveMove(roomNow(), a, { answers: { 0: 'sim' } }))
    await act(() => saveMove(roomNow(), b, { answers: { 0: 'sim' } }))
    await leave(a)
    await act(() => saveMove(roomNow(), b, { confirm: true }))
    await pass(1500)
    expect(roomNow().status).toBe('reveal')
    expect(player(b)!.score).toBe(50)
    expect(player(guesserId)!.score).toBeGreaterThan(300)
  })

  it('impostor: alguém sai na votação', async () => {
    await open('impostor')
    await pass(61_000)
    expect(roomNow().status).toBe('voting')
    // Se quem sai é o impostor, a rodada acaba na hora (tests/corridas.test.ts)
    const { impostorId } = fs.peek(`rooms/${CODE}/secrets/1:1`) as { impostorId: string }
    await leave(['ana', 'bia'].find((id) => id !== impostorId)!)
    await pass(50_000)
    expect(roomNow().status).toBe('reveal')
  })
})

it('stop relâmpago: uma jogada recusada não prende a rodada', async () => {
  await open('tecla')
  const p = roomNow().currentPayload as TeclaPayload
  await act(() => saveMove(roomNow(), p.current, { plays: { [p.turn]: { letter: 'A', word: 'Banana' } } }))
  await pass(20_000)
  expect((roomNow().currentPayload as TeclaPayload).out).toContain(p.current)
})

it('todos respondem e tocam em pronto: passa de pergunta sem esperar o tempo', async () => {
  await open('quiz')
  for (const id of IDS) await act(() => submitQuizAnswer(roomNow(), id, correct()))
  await pass(1000)
  expect(roomNow().status).toBe('reveal')
  for (const id of IDS) await act(() => setReady(roomNow(), id))
  await pass(1000)
  expect(roomNow().currentRound).toBe(2)
})

it('se o anfitrião some, a próxima pessoa assume e a partida continua', async () => {
  await open('quiz')
  phones.host.off()
  delete phones.host
  await pass(45_000)
  expect(roomNow().hostUid).toBe('ana')
  await pass(60_000)
  expect(roomNow().hostUid).toBe('ana')
  expect(roomNow().currentRound).toBeGreaterThan(1)
})

it('anfitrião e próximo da fila somem juntos: o terceiro assume', async () => {
  await open('quiz')
  for (const id of ['host', 'ana']) {
    phones[id].off()
    delete phones[id]
  }
  await pass(60_000)
  expect(roomNow().hostUid).toBe('bia')
})

it('só o anfitrião recebe as respostas dos outros antes da revelação', async () => {
  await open('quiz')
  await act(() => submitQuizAnswer(roomNow(), 'ana', 0))
  await pass(300)
  expect(phones.host.state.quizAnswers.length).toBe(1)
  expect(phones.ana.state.quizAnswers.length).toBe(1)
  expect(phones.bia.state.quizAnswers.length).toBe(0)
})

describe('leituras do Firebase com 8 pessoas', () => {
  const eight = ['host', 'ana', 'bia', 'caio', 'davi', 'edu', 'fabi', 'gil']

  it('uma hora parada na sala', async () => {
    seedRoom('quiz', eight)
    for (const id of eight) phones[id] = connect(id)
    await pass(1000)
    fs.stats.reads = 0
    await pass(3_600_000)
    console.info('leituras/hora só de presença:', fs.stats.reads)
    expect(fs.stats.reads).toBeLessThan(9000)
    expect(roomNow().hostUid).toBe('host')
  }, 60_000)

  it('partida de 20 perguntas', async () => {
    await open('quiz', eight, { rounds: 20 })
    const t0 = Date.now()
    fs.stats.reads = 0
    for (let r = 1; r <= 20; r++) {
      await pass(4000)
      for (const id of eight) {
        await act(() => submitQuizAnswer(roomNow(), id, r % 4))
        await pass(1000)
      }
      await pass(8000)
      for (const id of eight) await act(() => setReady(roomNow(), id))
      await pass(1000)
    }
    expect(roomNow().status).toBe('finished')
    console.info('leituras por partida de 20:', fs.stats.reads, 'em min', ((Date.now() - t0) / 60000).toFixed(1))
    expect(fs.stats.reads).toBeLessThan(5500)
  }, 60_000)
})
