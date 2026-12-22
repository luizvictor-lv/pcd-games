import { expect, it } from 'vitest'
import { GENERAL_QUESTIONS, GENERAL_THEMES } from '@/games/quiz/data/geralData'
import { buildQuizDeck } from '@/games/quiz/deck'
import { RULES } from '@/games/rules'
import type { QuizConfig, Room } from '@/types'
import { QUIZ_QUESTIONS } from '@/games/quiz/data/quizQuestions'
import { TF_STATEMENTS } from '@/games/quiz/data/verdadeData'
import { VERSES } from '@/games/quiz/data/versiculoData'

it('perguntas, frases e versículos: ids únicos e 4 alternativas diferentes', () => {
  for (const list of [QUIZ_QUESTIONS, GENERAL_QUESTIONS, TF_STATEMENTS, VERSES]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length)
  for (const v of VERSES) expect(new Set([v.end, ...v.wrong]).size, v.ref).toBe(4)
  for (const q of [...QUIZ_QUESTIONS, ...GENERAL_QUESTIONS]) expect(new Set(q.options).size, q.id).toBe(4)
  expect(new Set(VERSES.map((v) => v.ref)).size).toBe(VERSES.length)
})

it('Quiz Geral: só sai pergunta dos temas escolhidos, sem repetir', async () => {
  localStorage.clear()
  const byId = new Map(GENERAL_QUESTIONS.map((q) => [q.id, q]))
  const themes = ['Música', 'Comida']
  const c = { ...(RULES.geral.defaultConfig() as QuizConfig), useAI: false, rounds: 20, themes }
  const { deck, rounds } = await buildQuizDeck({ gameType: 'geral', code: 'X', game: 1, config: c } as unknown as Room, c)
  expect(rounds).toBe(20)
  expect(new Set(deck).size).toBe(20)
  for (const id of deck) expect(themes).toContain(byId.get(id)!.theme)
  // Nível com poucas perguntas prontas completa com outros níveis do mesmo tema
  const hard = await buildQuizDeck({ gameType: 'geral', code: 'X', game: 2, config: c } as unknown as Room, { ...c, rounds: 10, level: 'impossivel' })
  expect(hard.deck.length).toBe(10)
  for (const t of GENERAL_THEMES) expect(GENERAL_QUESTIONS.filter((q) => q.theme === t).length).toBeGreaterThanOrEqual(10)
})
