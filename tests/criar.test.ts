import { beforeEach, expect, it, vi } from 'vitest'
import { RULES } from '@/games/rules'
import * as fs from './fakeFirestore'

beforeEach(() => {
  localStorage.clear()
  fs.reset()
})

it('cria a sala do Quiz Geral mesmo se as regras publicadas ainda não conhecem o jogo', async () => {
  const real = fs.runTransaction
  const old = ['quiz', 'stop', 'verdade', 'versiculo', 'impostor', 'quemsou', 'tecla']
  vi.resetModules()
  vi.doMock('firebase/firestore', () => ({
    ...fs,
    runTransaction: (db: unknown, fn: (tx: { get: unknown; set: (r: unknown, d: { gameType: string }) => void }) => Promise<unknown>) =>
      real(db, (tx) => {
        const t = tx as { get: unknown; set: (r: unknown, d: unknown) => void }
        return fn({
          get: t.get,
          set: (r, d) => {
            if (!old.includes(d.gameType)) throw Object.assign(new Error('negado'), { code: 'permission-denied' })
            t.set(r, d)
          },
        })
      }),
  }))
  const { createRoom } = await import('@/services/rooms')
  const s = await createRoom('geral', RULES.geral.defaultConfig(), 'Luiz')
  expect(fs.peek(`rooms/${s.code}`)).toMatchObject({ gameType: 'geral', status: 'lobby', hostUid: 'host' })
  expect((fs.peek(`rooms/${s.code}`)!.config as { themes: string[] }).themes.length).toBe(9)
})
