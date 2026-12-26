import { act } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { impostorFinalize } from '@/games/impostor/actions'
import { CHARACTERS, CHARACTERS_BY_ID } from '@/games/quemsou/data'
import { guessMatches } from '@/games/quemsou/actions'
import { finalizeStopRound } from '@/games/stop/actions'
import { scoreStopRound } from '@/games/stop/scoring'
import { themeSequence } from '@/games/tecla/rules'
import { startGame } from '@/services/gameFlow'
import { saveMove } from '@/services/moves'
import { leaveRoom } from '@/services/rooms'
import type { GameType, QuemSouPayload, StopPayload, TeclaPayload } from '@/types'
import * as fs from './fakeFirestore'
import { CODE, connect, pass, player, roomNow, seedRoom } from './room'

const IDS = ['host', 'ana', 'bia', 'caio']
let phones: Record<string, ReturnType<typeof connect>> = {}
const tecla = () => roomNow().currentPayload as TeclaPayload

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
  await pass(1000)
}
const play = (letter: string) => {
  const p = tecla()
  return saveMove(roomNow(), p.current, { plays: { [p.turn]: { letter, word: '' } } })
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

it('stop: fechar a rodada duas vezes ao mesmo tempo não dobra os pontos', async () => {
  await open('stop', IDS, { votingSeconds: 60 })
  const room = roomNow()
  const { letter, themes } = room.currentPayload as StopPayload
  Object.values(phones).forEach((p) => p.off()) // sem o motor: só as duas chamadas abaixo
  phones = {}
  fs.seed(`rooms/${CODE}/stopAnswers/1:1_ana`, { gr: '1:1', round: 1, playerId: 'ana', answers: { [themes[0]]: `${letter}aa` } })
  fs.seed(`rooms/${CODE}`, { ...fs.peek(`rooms/${CODE}`)!, status: 'voting' })
  const voting = { ...room, status: 'voting' as const }
  const players = IDS.map((id) => ({ id, nickname: id, score: 0, joinedAt: 0, lastSeen: 0 }))
  await Promise.all([finalizeStopRound(voting, players), finalizeStopRound(voting, players)])
  expect(player('ana')!.score).toBe(10)
})

it('impostor: dois anfitriões ao mesmo tempo não dobram os pontos', async () => {
  await open('impostor')
  await pass(61_000)
  const { room, players } = phones.host.state
  Object.values(phones).forEach((p) => p.off())
  phones = {}
  await Promise.all([impostorFinalize(room!, players), impostorFinalize(room!, players)])
  expect(IDS.map((id) => player(id)!.score as number).sort((a, b) => b - a)).toEqual([300, 0, 0, 0])
})

it('stop: a mesma palavra tem o mesmo resultado para todos que escreveram', () => {
  const answers = ['a', 'b'].map((id) => ({ id, round: 1, playerId: id, answers: { Cor: 'Azul' } }))
  const vote = (voterId: string, votes: Record<string, 'valid' | 'invalid'>) => ({ id: voterId, round: 1, voterId, votes })
  const r = scoreStopRound('A', ['Cor'], answers, [
    vote('a', { 'b|Cor': 'invalid' }),
    vote('b', { 'a|Cor': 'valid' }),
    vote('c', { 'a|Cor': 'invalid', 'b|Cor': 'invalid' }),
  ])
  expect(r['a|Cor']).toEqual(r['b|Cor'])
  expect(r['a|Cor'].points).toBe(0)
})

it('relâmpago: quem sai na própria vez não faz a turma esperar', async () => {
  await open('tecla', IDS, { seconds: 30 })
  await act(() => play('A'))
  await pass(600)
  const gone = tecla().current
  await leave(gone)
  expect(tecla().out).toContain(gone)
  expect(tecla().current).not.toBe(gone)
})

it('relâmpago: quem saiu não vence a rodada', async () => {
  await open('tecla', ['host', 'ana'], { seconds: 30 })
  await act(() => play('A'))
  await pass(600)
  await act(() => play('B'))
  await pass(600)
  expect(tecla().current).toBe('host')
  await leave('ana')
  await pass(8000)
  expect(roomNow().status).toBe('reveal')
  expect(tecla().winners).toEqual(['host'])
})

it('relâmpago: "Não vale" junto com a jogada seguinte não apaga a jogada', async () => {
  await open('tecla')
  await act(() => play('A'))
  await pass(600)
  const p = tecla()
  const first = p.plays[0].playerId
  const judges = IDS.filter((id) => id !== first)
  await act(async () => {
    await Promise.all([...judges.map((id) => saveMove(roomNow(), id, { vetoes: { 0: true } })), play('B')])
  })
  await pass(2000)
  expect(tecla().plays.map((x) => [x.letter, !!x.vetoed])).toEqual([['A', true], ['B', false]])
  expect(tecla().out).toEqual([first])
})

it('quem sou eu: palpite certo no último instante vale', async () => {
  await open('quemsou')
  const { guesserId } = roomNow().currentPayload as QuemSouPayload
  const secret = fs.peek(`rooms/${CODE}/secrets/1:1`)!.characterId as string
  Object.values(phones).forEach((p) => p.off())
  phones = {}
  await act(() => saveMove(roomNow(), guesserId, { guesses: [CHARACTERS_BY_ID.get(secret)!.name] }))
  await pass(roomNow().endsAt! - Date.now() + 100)
  phones.host = connect('host')
  await pass(1500)
  const p = roomNow().currentPayload as QuemSouPayload
  expect(roomNow().status).toBe('reveal')
  expect(p.guessedRight).toBe(true)
  expect(player(guesserId)!.score).toBe(300)
})

it('impostor: se o impostor sai da sala, a rodada acaba sem pontos', async () => {
  await open('impostor')
  const { impostorId } = fs.peek(`rooms/${CODE}/secrets/1:1`) as { impostorId: string }
  const innocent = IDS.find((id) => id !== impostorId && id !== 'host')!
  await leave(innocent)
  expect(roomNow().status).toBe('playing')
  await leave(impostorId)
  await pass(20_000) // se quem saiu era o anfitrião, outra pessoa assume antes
  expect(roomNow().currentPayload).toMatchObject({ left: true, caught: false })
  for (const id of Object.keys(phones)) expect(player(id)!.score).toBe(0)
})

it('relâmpago: temas criados pela turma sempre entram no sorteio', () => {
  const pool = ['Nome', 'Animal', 'Cor', 'Objeto', 'Marca', 'Comida', 'Bandas gospel', 'Coisas de igreja']
  for (let i = 0; i < 50; i++) {
    const s = themeSequence(pool, 3)
    expect(s.length).toBe(3)
    expect(s).toEqual(expect.arrayContaining(['Bandas gospel', 'Coisas de igreja']))
    expect(new Set(themeSequence(pool, 8)).size).toBe(8)
    expect(themeSequence(pool, 12).length).toBe(12)
    expect(themeSequence(['Bandas gospel', 'X'], 1).length).toBe(1)
  }
})

it('quem sou eu: o nome mostrado e os apelidos valem como palpite', () => {
  for (const c of CHARACTERS) for (const g of [c.name, ...c.aliases]) expect(guessMatches(g, c.id), g).toBe(true)
})
