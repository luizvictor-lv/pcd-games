import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { submitQuizAnswer } from '@/games/quiz/actions'
import { currentLesson, LESSONS, questionKey, READY_LESSONS, suggestedLesson } from '@/games/quiz/data/licaoData'
import { homework, jokesNow } from '@/games/quiz/jokes'
import { defaultLicaoConfig, licaoBlocked, loadReview, reviewOf, saveReview } from '@/games/quiz/licao'
import { LicaoReview } from '@/games/quiz/LicaoReview'
import { startGame, startNextRound } from '@/services/gameFlow'
import type { LicaoConfig, QuizPayload, Room } from '@/types'
import * as fs from './fakeFirestore'
import { CODE, connect, pass, player, roomNow, seedRoom } from './room'

const lesson = LESSONS[0]
const keys = lesson.questions.map(questionKey)
const at = (s: string) => new Date(`${s}T09:00:00`)
const certified = (n: number) => ({ approved: keys.slice(0, n), rejected: keys.slice(n), certified: true })
const room = (config: Partial<LicaoConfig>) => ({ config: { ...defaultLicaoConfig(), ...config } }) as unknown as Room

beforeEach(() => {
  localStorage.clear()
  fs.reset()
})

it('perguntas bem formadas', () => {
  for (const l of READY_LESSONS) {
    expect(new Set(l.questions.map((q) => q.id)).size).toBe(l.questions.length)
    for (const q of l.questions) {
      expect(new Set(q.options).size, q.id).toBe(4)
      expect(q.explain.length, q.id).toBeGreaterThan(20)
    }
  }
})

it('escolhe a lição da semana; no sábado, a que a classe recapitula', () => {
  expect(currentLesson(at('2026-12-27'))?.number).toBe(1)
  expect(currentLesson(at('2027-01-02'))?.number).toBe(1)
  expect(currentLesson(at('2027-01-03'))?.number).toBe(2)
  expect(currentLesson(at('2027-03-27'))?.number).toBe(13)
  expect(currentLesson(at('2027-04-10'))).toBeUndefined()
  expect(suggestedLesson(at('2027-01-05')).questions.length).toBeGreaterThan(0)
})

describe('certificação', () => {
  it('começa bloqueado; certificação incompleta, com poucas ou de texto antigo não vale', () => {
    expect(licaoBlocked(room({}))).toBeTruthy()
    expect(licaoBlocked(room(certified(10)))).toBeUndefined()
    expect(licaoBlocked(room({ ...certified(10), certified: false }))).toBeTruthy()
    expect(licaoBlocked(room({ ...certified(10), rejected: [] }))).toBeTruthy()
    expect(licaoBlocked(room(certified(2)))).toBeTruthy()
    const old = certified(10)
    old.approved[0] = 'l1-01:textoantigo'
    expect(licaoBlocked(room(old))).toBeTruthy()
    expect(reviewOf(room(old).config as LicaoConfig).approved).not.toContain('l1-01:textoantigo')
  })
  it('a revisão feita em casa vale na sala criada depois', () => {
    saveReview(lesson.id, certified(8))
    const c = defaultLicaoConfig()
    if (c.lesson === lesson.id) expect(c).toMatchObject({ certified: true, rounds: 8 })
    expect(loadReview(lesson.id).approved.length).toBe(8)
  })
  it('tela: decide todas, marca a declaração e só então certifica', () => {
    const done = vi.fn()
    render(<LicaoReview lesson={lesson} onClose={() => {}} onCertify={done} />)
    const button = () => screen.getByRole('button', { name: /^Certificar/ }) as HTMLButtonElement
    expect(button().disabled).toBe(true)
    screen.getAllByRole('button', { name: 'Pode entrar' }).forEach((b, i) => i !== 4 && fireEvent.click(b))
    expect(button().disabled).toBe(true)
    fireEvent.click(screen.getAllByRole('button', { name: 'Não entra' })[4])
    expect(button().disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(button())
    expect(done).toHaveBeenCalledOnce()
    expect(done.mock.calls[0][0].rejected).toEqual([keys[4]])
    expect(loadReview(lesson.id).certified).toBe(true)
    // Mudou de ideia: precisa certificar de novo
    fireEvent.click(screen.getAllByRole('button', { name: 'Não entra' })[0])
    expect(loadReview(lesson.id).certified).toBe(false)
    cleanup()
  })
})

describe('na classe', () => {
  let phones: Record<string, ReturnType<typeof connect>> = {}
  const payload = () => roomNow().currentPayload as QuizPayload
  const right = () => fs.peek(`rooms/${CODE}/secrets/${roomNow().game}:${roomNow().currentRound}`)!.correct as number
  const open = async (ids: string[], config: Partial<LicaoConfig>) => {
    seedRoom('licao', ids, { lesson: lesson.id, ...config } as Partial<Room['config']>)
    for (const id of ids) phones[id] = connect(id)
    await pass(100)
  }
  beforeEach(() => {
    vi.useFakeTimers()
    phones = {}
  })
  afterEach(() => {
    Object.values(phones).forEach((p) => p.off())
    vi.useRealTimers()
  })

  it('sem certificar, a partida não começa', async () => {
    await open(['host', 'ana'], {})
    await expect(startGame(roomNow())).rejects.toThrow(/certificar/)
    expect(roomNow().status).toBe('lobby')
  })

  it('só saem as aprovadas, o professor não joga e é ele quem passa', async () => {
    const { approved, rejected } = certified(5)
    await open(['host', 'ana', 'bia'], { approved, rejected, certified: true, rounds: 5 })
    await act(() => startGame(roomNow()))
    const seen: string[] = []
    for (let r = 1; r <= 5; r++) {
      await pass(4000)
      expect(payload().teacher).toBe('host')
      seen.push(payload().questionId)
      const ok = right()
      await act(() => submitQuizAnswer(roomNow(), 'ana', ok))
      await act(() => submitQuizAnswer(roomNow(), 'bia', ok ? 0 : 1))
      await pass(1500)
      // Fecha sem esperar o professor responder
      expect(roomNow().status).toBe('reveal')
      expect(payload().explain).toBeTruthy()
      expect(payload().events).toEqual({ ana: 'hit', bia: 'miss' })
      await pass(3 * 60_000, 5000)
      expect(roomNow()).toMatchObject({ status: 'reveal', currentRound: r })
      await act(() => startNextRound(roomNow()))
    }
    expect([...seen].sort()).toEqual([...approved].sort())
    expect(roomNow().status).toBe('finished')
    expect(player('host')!.score).toBe(0)
    expect(player('ana')!.score).toBeGreaterThan(2500)
  })

  it('sozinho na sala, o professor pode responder para testar', async () => {
    await open(['host'], { ...certified(5), rounds: 3 })
    await act(() => startGame(roomNow()))
    await pass(4000)
    expect(payload().teacher).toBe('')
    await act(() => submitQuizAnswer(roomNow(), 'host', right()))
    await pass(1500)
    expect(roomNow().status).toBe('reveal')
    expect(player('host')!.score).toBeGreaterThan(0)
  })
})

it('com as brincadeiras desligadas, quem erra não é citado', () => {
  const p = (quiet: boolean) => ({ kind: 'quiz', variant: 'licao', quiet, events: { a: 'miss', b: 'hit' }, stats: { a: { misses: 5 }, b: { streak: 3, misses: 0 } } }) as unknown as QuizPayload
  const people = ['a', 'b'].map((id) => ({ id, nickname: id, score: 0, joinedAt: 0, lastSeen: 0 }))
  expect(jokesNow(p(false), people, 'b', 1, 1).length).toBe(2)
  expect(jokesNow(p(true), people, 'b', 1, 1).map((j) => j.people[0].player.id)).toEqual(['b'])
  expect(homework(p(true), people, 1)).toEqual([])
})
