import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { submitQuizAnswer } from '@/games/quiz/actions'
import { homework, jokesNow, trophies } from '@/games/quiz/jokes'
import { addTurns, pickDoubleRound } from '@/games/quiz/stats'
import { startGame } from '@/services/gameFlow'
import { setReady } from '@/services/players'
import { resetRoom } from '@/services/rooms'
import type { GameType, Player, QuizConfig, QuizEvent, QuizPayload, QuizStats } from '@/types'
import * as fs from './fakeFirestore'
import { CODE, connect, pass, player, roomNow, seedRoom } from './room'

const person = (id: string, score = 0, joinedAt = 0): Player => ({ id, nickname: id, score, joinedAt, lastSeen: 0 })
const S = (s: Partial<QuizStats>): QuizStats => ({ hits: 0, misses: 0, late: 0, streak: 0, best: 0, ms: 0, rushed: 0, ...s })
const pay = (events: Record<string, QuizEvent>, stats: Record<string, QuizStats>, variant: QuizPayload['variant'] = 'quiz') =>
  ({ kind: 'quiz', variant, events, stats }) as unknown as QuizPayload

describe('frases', () => {
  const one = (event: QuizEvent, s: Partial<QuizStats>, game = 1, variant?: QuizPayload['variant']) =>
    jokesNow(pay({ a: event }, { a: S(s) }, variant), [person('a')], 'a', game, 1).map((j) => j.text)

  it('erros: as frases pedidas aos 3, 5 e 7; depois de 7, a cada erro', () => {
    expect(one('miss', { misses: 3 })).toEqual(['Estude mais a Bíblia!'])
    expect(one('miss', { misses: 5 })).toEqual(['Precisa de um estudo bíblico!'])
    expect(one('miss', { misses: 7 })).toEqual(['Vamos estudar a Bíblia, jumenta de Balaão!'])
    for (const misses of [1, 2, 4, 6]) expect(one('miss', { misses })).toEqual([])
    expect(one('miss', { misses: 8 })[0]).not.toBe(one('miss', { misses: 7 })[0])
    // Já errou 3, mas acertou esta: nada
    expect(one('hit', { misses: 3, streak: 1 })).toEqual([])
  })
  it('acertos seguidos e tempo esgotado; mudam de uma partida para outra', () => {
    expect(one('hit', { streak: 3 })).toEqual(['Tá orando em dia!'])
    expect(one('hit', { streak: 3 }, 2)).not.toEqual(one('hit', { streak: 3 }, 1))
    expect([4, 6, 8, 9].flatMap((streak) => one('hit', { streak }))).toEqual([])
    expect(one('hit', { streak: 10 }).length).toBe(1)
    expect([1, 2, 3, 4].map((late) => one('late', { late }).length)).toEqual([1, 0, 0, 1])
  })
  it('Quiz Geral: não zoa quem erra nem fala da Bíblia', () => {
    expect(one('miss', { misses: 7 }, 1, 'geral')).toEqual([])
    expect(one('hit', { streak: 3 }, 1, 'geral')).toEqual(['Tá voando!'])
  })
  it('no máximo duas por pergunta; iguais juntas; cada um vê a sua', () => {
    const people = ['a', 'b', 'c', 'd', 'e'].map((id) => person(id))
    const p = pay(
      { a: 'miss', b: 'miss', c: 'miss', d: 'hit', e: 'late' },
      { a: S({ misses: 7 }), b: S({ misses: 5 }), c: S({ misses: 5 }), d: S({ streak: 3 }), e: S({ late: 1 }) },
    )
    const who = (uid: string) => jokesNow(p, people, uid, 1, 1).map((j) => j.people.map((x) => x.player.id).join(''))
    expect(who('a')).toEqual(['a', 'bc'])
    expect(who('d')).toEqual(['a', 'd'])
    expect(who('e')).toEqual(['a', 'e'])
  })
})

it('números: sequência, tempo e chute', () => {
  let s = addTurns(undefined, [{ id: 'a', event: 'hit', ms: 1000 }], 20_000)
  s = addTurns(s, [{ id: 'a', event: 'hit', ms: 1000 }], 20_000)
  s = addTurns(s, [{ id: 'a', event: 'miss', ms: 2000 }], 20_000)
  s = addTurns(s, [{ id: 'a', event: 'miss', ms: 15_000 }], 20_000)
  s = addTurns(s, [{ id: 'a', event: 'late', ms: 20_000 }], 20_000)
  expect(s.a).toEqual({ hits: 2, misses: 2, late: 1, streak: 0, best: 2, ms: 19_000, rushed: 1 })
})

describe('troféus', () => {
  it('um para cada pessoa, sem repetir, e o título é de quem foi o maior', () => {
    const people = [1000, 950, 600, 500, 400, 300, 200, 100].map((score, i) => person(`p${i}`, score, i))
    const p = pay({}, {
      p0: S({ hits: 8, best: 6, ms: 40_000 }), p1: S({ hits: 8, best: 4, ms: 48_000 }), p2: S({ hits: 5, misses: 3, best: 2, ms: 16_000 }),
      p3: S({ hits: 4, misses: 4, rushed: 3, ms: 24_000 }), p4: S({ hits: 2, late: 5, ms: 10_000 }), p5: S({ hits: 4, misses: 4, ms: 120_000 }),
      p6: S({ hits: 3, misses: 5, ms: 50_000 }), p7: S({ hits: 3, misses: 5, ms: 50_000 }),
    })
    const t = trophies(p, people)
    expect(t.length).toBe(8)
    expect(new Set(t.map((x) => x.title)).size).toBe(8)
    expect(t.slice(0, 6).map((x) => x.title)).toEqual(['Fogo de Elias', 'Quase lá', 'Mais rápido', 'Rei do chute', 'Êutico na janela', 'Tomé'])
  })
  it('quem já ganhou outro não passa o título para o segundo colocado', () => {
    const p = pay({}, { a: S({ hits: 9, best: 9, ms: 9000 }), b: S({ hits: 5, misses: 4, best: 2, ms: 20_000 }) })
    const t = trophies(p, [person('a', 900), person('b', 100)])
    expect(t.map((x) => x.title)).toEqual(['Fogo de Elias', 'Paz e bem'])
  })
  it('sozinho ou sem números: não aparece', () => {
    expect(trophies(pay({}, { a: S({ hits: 1 }) }), [person('a')])).toEqual([])
    expect(trophies({ kind: 'quiz' } as QuizPayload, [person('a'), person('b')])).toEqual([])
  })
})

it('pergunta em dobro: uma, sempre na segunda metade', () => {
  expect(pickDoubleRound(3)).toBe(0)
  for (const n of [4, 5, 10, 20]) {
    const got = new Set(Array.from({ length: 400 }, () => pickDoubleRound(n)))
    expect(Math.min(...got)).toBe(Math.floor(n / 2) + 1)
    expect(Math.max(...got)).toBe(n)
  }
})

describe('na partida', () => {
  const IDS = ['host', 'ana', 'bia']
  let phones: Record<string, ReturnType<typeof connect>> = {}
  const payload = () => roomNow().currentPayload as QuizPayload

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

  for (const type of ['quiz', 'geral', 'verdade', 'versiculo'] as GameType[]) {
    it(`${type}: conta tudo, dobra uma vez só e zera na partida seguinte`, async () => {
      seedRoom(type, IDS, { rounds: 8 })
      for (const id of IDS) phones[id] = connect(id)
      await pass(100)
      await act(() => startGame(roomNow()))
      const doubles: number[] = []
      let total = 0
      for (let r = 1; r <= 8; r++) {
        await round()
        const p = payload()
        expect(p.events).toEqual({ host: 'hit', ana: 'miss', bia: 'late' })
        expect(p.stats).toMatchObject({ host: { hits: r, streak: r }, ana: { misses: r }, bia: { late: r } })
        const pts = p.results!.host.points
        if (p.double) doubles.push(r)
        expect(pts > 1000).toBe(!!p.double)
        total += pts
        await next()
      }
      expect(doubles).toEqual([(roomNow().config as QuizConfig).doubleRound])
      expect(player('host')!.score).toBe(total)
      expect(roomNow().status).toBe('finished')
      expect(trophies(payload(), phones.ana.state.players).length).toBe(3)
      expect(homework(payload(), phones.ana.state.players, 1).map((j) => j.people[0].player.id)).toEqual(type === 'geral' ? [] : ['ana'])
      await act(() => resetRoom(roomNow(), phones.host.state.players, type))
      await act(() => startGame(roomNow()))
      await pass(500)
      expect(payload().stats).toEqual({})
    }, 30_000)
  }
})
