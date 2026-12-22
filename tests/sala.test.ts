import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { submitQuizAnswer } from '@/games/quiz/actions'
import { FLAGS_TO_REMOVE, loadFlags } from '@/games/quiz/flags'
import { startGame } from '@/services/gameFlow'
import { handOver, sendBeat } from '@/services/presence'
import { allowBack, changeGame, finishNow, joinRoom, removePlayer, resetRoom, updateConfig } from '@/services/rooms'
import type { GameType, QuizConfig } from '@/types'
import * as fs from './fakeFirestore'
import { CODE, connect, pass, player, roomNow, seedRoom } from './room'

const IDS = ['host', 'ana', 'bia', 'caio']
let phones: Record<string, ReturnType<typeof connect>> = {}
const session = (uid: string) => ({ code: CODE, uid, nickname: uid })

async function open(type: GameType, start = true) {
  seedRoom(type, IDS)
  for (const id of IDS) phones[id] = connect(id)
  await pass(500)
  if (!start) return
  await act(() => startGame(roomNow()))
  await pass(4000)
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

describe('trocar de jogo sem sair da sala', () => {
  it('mantém as pessoas e o placar da noite, e guarda a configuração de cada jogo', async () => {
    await open('quiz', false)
    await act(() => updateConfig(CODE, { ...roomNow().config, rounds: 20 } as QuizConfig))
    await act(() => startGame(roomNow()))
    await pass(4000)
    const right = fs.peek(`rooms/${CODE}/secrets/1:1`)!.correct as number
    await act(() => submitQuizAnswer(roomNow(), 'ana', right))
    await pass(25_000)
    const points = player('ana')!.score as number
    expect(points).toBeGreaterThan(500)

    await act(() => finishNow(roomNow()))
    await act(() => resetRoom(roomNow(), phones.host.state.players, 'stop'))
    await pass(500)
    expect(roomNow()).toMatchObject({ status: 'lobby', gameType: 'stop' })
    expect(player('ana')).toMatchObject({ score: 0, night: points, wins: 1 })

    // O jogo novo começa normalmente
    await act(() => startGame(roomNow()))
    await pass(3000)
    expect(roomNow().currentPayload?.kind).toBe('stop')
    expect(phones.ana.state.players.length).toBe(4)

    await act(() => finishNow(roomNow()))
    await act(() => resetRoom(roomNow(), phones.host.state.players))
    await act(() => changeGame(roomNow(), 'quiz'))
    expect(roomNow().config.rounds).toBe(20)
  })
})

describe('anfitrião fora do app', () => {
  it('passa o comando na hora e recebe de volta quando retorna', async () => {
    await open('quiz')
    const { room, players } = phones.host.state
    await act(() => handOver(session('host'), room!, players))
    phones.host.off()
    delete phones.host
    expect(roomNow().hostUid).toBe('ana')

    // A partida anda sem ele
    await pass(30_000)
    expect(roomNow().status).toBe('reveal')
    expect(roomNow().hostUid).toBe('ana')

    await act(() => sendBeat(session('host')))
    await pass(2000)
    expect(roomNow().hostUid).toBe('host')
  })

  it('não passa o comando para quem também saiu da tela', async () => {
    await open('quiz')
    const old = new fs.Timestamp(Date.now() - 60_000)
    fs.seed(`rooms/${CODE}/players/ana`, { ...player('ana')!, lastSeen: old })
    phones.ana.off()
    delete phones.ana
    await pass(500)
    const { room } = phones.host.state
    const players = phones.host.state.players.map((p) => (p.id === 'ana' ? { ...p, lastSeen: old.toMillis() } : p))
    await act(() => handOver(session('host'), room!, players))
    expect(roomNow().hostUid).toBe('bia')
  })
})

it('remover alguém: a pessoa sai, a partida segue e ela só volta se o anfitrião deixar', async () => {
  await open('quiz')
  // O login de teste é sempre "host"; aqui ele faz o papel de quem foi removido
  const { room, players } = phones.bia.state
  await act(() => removePlayer(room!, players.find((p) => p.id === 'ana')!))
  await pass(500)
  expect(phones.ana.state.me).toBeNull()
  for (const id of ['host', 'bia', 'caio']) await act(() => submitQuizAnswer(roomNow(), id, 0))
  await pass(1000)
  expect(roomNow().status).toBe('reveal')

  fs.seed(`rooms/${CODE}`, { ...fs.peek(`rooms/${CODE}`)!, removed: { host: 'host' } })
  await expect(joinRoom(CODE, 'Novo')).rejects.toThrow('tirou você')
  await act(() => allowBack(roomNow(), 'host'))
  await expect(joinRoom(CODE, 'host')).resolves.toMatchObject({ code: CODE })
})

it('dá para entrar na sala com a partida encerrada', async () => {
  seedRoom('quiz', ['ana', 'bia'])
  fs.seed(`rooms/${CODE}`, { ...fs.peek(`rooms/${CODE}`)!, status: 'finished', game: 1 })
  await joinRoom(CODE, 'Luiz')
  expect(player('host')).toMatchObject({ nickname: 'Luiz', score: 0 })
})

it('uma marcação de erro não tira a pergunta; duas pessoas diferentes tiram', async () => {
  vi.setSystemTime(Date.now() + 3_600_000) // passa do prazo do cache de marcações
  const flag = (id: string, qid: string) => fs.seed(`flags/${id}`, { type: 'quiz', qid, text: qid })
  flag('quiz-f01~ana', 'f01')
  flag('quiz-f02~ana', 'f02')
  flag('quiz-f02~bia', 'f02')
  flag('quiz-f03', 'f03') // marcada antes desta regra
  expect(FLAGS_TO_REMOVE).toBe(2)
  expect([...(await loadFlags('quiz')).ids].sort()).toEqual(['f02', 'f03'])
})
