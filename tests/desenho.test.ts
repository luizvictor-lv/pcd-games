import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextPerformer } from '@/games/desenho/actions'
import { DRAW_WORDS } from '@/games/desenho/data'
import { decode, encodePoint, undo } from '@/games/desenho/strokes'
import { drawOptions, guessIsRight, wordLabel, wordMask } from '@/games/desenho/words'
import { startGame } from '@/services/gameFlow'
import { saveMove } from '@/services/moves'
import { setReady } from '@/services/players'
import { leaveRoom } from '@/services/rooms'
import type { ActMode, DesenhoPayload } from '@/types'
import * as fs from './fakeFirestore'
import { CODE, connect, pass, player, roomNow, seedRoom } from './room'

const IDS = ['host', 'ana', 'bia', 'caio']
let phones: Record<string, ReturnType<typeof connect>> = {}
const payload = () => roomNow().currentPayload as DesenhoPayload
const entry = () => (fs.peek(`rooms/${CODE}/secrets/${roomNow().game}:${roomNow().currentRound}`) as { entry: string }).entry
const others = () => Object.keys(phones).filter((id) => id !== payload().performerId)

async function open(ids = IDS, config = {}) {
  seedRoom('desenho', ids, config)
  for (const id of ids) phones[id] = connect(id)
  await pass(500)
  await act(() => startGame(roomNow()))
  await pass(500)
}
const choose = async (mode: ActMode, pick = 1) => {
  await act(() => saveMove(roomNow(), payload().performerId, { pick, mode }))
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

describe('palavras', () => {
  it('palpites: acento, artigo, plural e erro pequeno valem; palavra curta parecida não', () => {
    expect(guessIsRight('o  guarda chuva', 'Guarda-chuva/Sombrinha')).toBe(true)
    expect(guessIsRight('sombrinhas', 'Guarda-chuva/Sombrinha')).toBe(true)
    expect(guessIsRight('elefamte', 'Elefante')).toBe(true)
    expect(guessIsRight('tv', 'Televisão/TV')).toBe(true)
    expect(guessIsRight('lua', 'Rua')).toBe(false)
    expect(guessIsRight('bolo', 'Bola')).toBe(false)
    expect(guessIsRight('', 'Bola')).toBe(false)
    expect(guessIsRight('a', 'Uva')).toBe(false)
  })
  it('banco: sem repetição, e nenhuma palavra vale como resposta de outra do mesmo tema', () => {
    const all = Object.values(DRAW_WORDS).flat().map(wordLabel)
    expect(new Set(all).size).toBe(all.length)
    for (const list of Object.values(DRAW_WORDS))
      for (const a of list) for (const b of list) if (a !== b) expect(guessIsRight(wordLabel(a), b), `${a} x ${b}`).toBe(false)
  })
  it('opções diferentes, dos temas escolhidos', () => {
    for (let i = 0; i < 40; i++) {
      const o = drawOptions(['Comida', 'Animais'])
      expect(new Set(o.map((x) => x.entry)).size).toBe(3)
      for (const x of o) expect(DRAW_WORDS[x.theme]).toContain(x.entry)
    }
    expect(wordMask('Arco-íris')).toBe('____ ____')
  })
})

it('traços: lê de volta, aguenta texto cortado e desfaz um por vez', () => {
  const one = `00${encodePoint(0, 0)}${encodePoint(1295, 971)}`
  const text = `${one};31${encodePoint(10, 20)}`
  expect(decode(text)).toEqual([
    { color: 0, size: 0, points: [0, 0, 1295, 971] },
    { color: 3, size: 1, points: [10, 20] },
  ])
  expect(decode(text.slice(0, -2)).length).toBe(1)
  expect(undo(text)).toBe(one)
  expect(undo(one)).toBe('')
})

it('a vez roda por todos antes de repetir', () => {
  const turns: Record<string, number> = {}
  let last: string | undefined
  for (let i = 0; i < 12; i++) {
    const id = nextPerformer(IDS, turns, last)!
    expect(id).not.toBe(last)
    turns[id] = (turns[id] ?? 0) + 1
    last = id
  }
  expect(Object.values(turns)).toEqual([3, 3, 3, 3])
})

describe('partida', () => {
  it('desenho: quem acerta pontua, quem desenha também, e fecha quando todos acertam', async () => {
    await open()
    const artist = payload().performerId
    expect(phones[artist].state.myCard?.words?.length).toBe(3)
    for (const id of others()) expect(phones[id].state.myCard).toBeNull()
    await choose('desenho')
    expect(payload()).toMatchObject({ stage: 'act', mode: 'desenho' })
    expect(JSON.stringify(payload())).not.toContain(wordLabel(entry()))

    await act(() => saveMove(roomNow(), artist, { strokes: `00${encodePoint(5, 5)}` }))
    const [a, b, c] = others()
    expect(phones[a].state.moves.find((m) => m.playerId === artist)?.data.strokes).toContain('00')
    await act(() => saveMove(roomNow(), a, { guesses: ['nada a ver'] }))
    await act(() => saveMove(roomNow(), a, { guesses: ['nada a ver', entry().split('/')[0].toLowerCase()] }))
    await pass(1000)
    expect(payload().hits[a]).toBeGreaterThan(250)
    // Só quem comanda vê os palpites dos outros
    if (b !== 'host') expect(phones[b].state.moves.some((m) => m.playerId === a)).toBe(false)

    await pass(20_000)
    await act(() => saveMove(roomNow(), b, { guesses: [entry().split('/')[0]] }))
    await act(() => saveMove(roomNow(), c, { guesses: [entry().split('/')[0]] }))
    await pass(1500)
    expect(roomNow().status).toBe('reveal')
    expect(payload().word).toBe(wordLabel(entry()))
    expect(player(a)!.score).toBeGreaterThan(player(b)!.score as number)
    expect(player(artist)!.score).toBe(150)
  })

  it('mímica: quem está na vez marca quem acertou', async () => {
    await open()
    await choose('mimica')
    const artist = payload().performerId
    const [a, b] = others()
    // Palpite digitado não conta na mímica
    await act(() => saveMove(roomNow(), b, { guesses: [entry().split('/')[0]] }))
    await pass(1000)
    expect(payload().hits).toEqual({})
    await act(() => saveMove(roomNow(), artist, { hit: a }))
    await pass(1000)
    expect(roomNow().status).toBe('reveal')
    expect(player(a)!.score).toBeGreaterThan(250)
    expect(player(artist)!.score).toBe(150)
    expect(player(b)!.score).toBe(0)
  })

  it('só um modo: respeita a regra da sala, mesmo se o tempo de escolher acabar', async () => {
    await open(IDS, { mode: 'mimica' })
    await pass(26_000)
    expect(payload()).toMatchObject({ stage: 'act', mode: 'mimica' })
    await pass(82_000)
    expect(roomNow().status).toBe('reveal')
    expect(payload().hits).toEqual({})
  })

  it('quem está na vez sai da sala, ou quem acertou sai: a partida segue', async () => {
    await open()
    const quit = async (id: string) => {
      const { room, players } = phones[id].state
      phones[id].off()
      delete phones[id]
      await act(() => leaveRoom({ code: CODE, uid: id, nickname: id }, room, players))
      await pass(1000)
    }
    await choose('desenho')
    const [a] = others().filter((id) => id !== 'host')
    await act(() => saveMove(roomNow(), a, { guesses: [entry().split('/')[0]] }))
    await pass(1000)
    await quit(a)
    await quit(payload().performerId)
    expect(roomNow().status).toBe('reveal')
    for (const id of Object.keys(phones)) await act(() => setReady(roomNow(), id))
    await pass(1500)
    expect(roomNow().currentRound).toBe(2)
    expect(Object.keys(phones)).toContain(payload().performerId)
  })

  it('passar a vez vai direto para o resultado', async () => {
    await open()
    await act(() => saveMove(roomNow(), payload().performerId, { giveUp: true }))
    await pass(1000)
    expect(roomNow().status).toBe('reveal')
    expect(payload().word).toBe('')
  })
})

it('leituras do Firebase: 8 rodadas de desenho com 8 pessoas', async () => {
  const eight = ['host', 'ana', 'bia', 'caio', 'davi', 'edu', 'fabi', 'gil']
  await open(eight, { rounds: 8 })
  fs.stats.reads = 0
  for (let r = 1; r <= 8; r++) {
    await pass(6000)
    await choose('desenho')
    const artist = payload().performerId
    let strokes = ''
    for (let t = 0; t < 25 && roomNow().status === 'playing'; t++) {
      strokes += `${strokes ? ';' : ''}00${encodePoint(t, t)}${encodePoint(t * 9, t * 5)}`
      await act(() => saveMove(roomNow(), artist, { strokes }))
      const id = others()[t % 7]
      const list = [...((phones[id].state.moves.find((m) => m.playerId === id)?.data.guesses as string[]) ?? []), t >= 16 ? entry().split('/')[0] : `erro ${t}`]
      if (!payload().hits[id]) await act(() => saveMove(roomNow(), id, { guesses: list }))
      await pass(2000)
    }
    await pass(500)
    expect(roomNow().status).toBe('reveal')
    for (const id of eight) await act(() => setReady(roomNow(), id))
    await pass(1500)
  }
  expect(roomNow().status).toBe('finished')
  expect(new Set(eight.map((id) => (roomNow().currentPayload as DesenhoPayload).turns[id]))).toEqual(new Set([1]))
  console.info('leituras em 8 rodadas de desenho:', fs.stats.reads)
  expect(fs.stats.reads).toBeLessThan(5000)
}, 60_000)
