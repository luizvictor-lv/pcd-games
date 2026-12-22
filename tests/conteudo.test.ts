import { expect, it } from 'vitest'
import { QUIZ_QUESTIONS } from '@/games/quiz/data/quizQuestions'
import { TF_STATEMENTS } from '@/games/quiz/data/verdadeData'
import { VERSES } from '@/games/quiz/data/versiculoData'

it('perguntas, frases e versículos: ids únicos e 4 alternativas diferentes', () => {
  for (const list of [QUIZ_QUESTIONS, TF_STATEMENTS, VERSES]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length)
  for (const v of VERSES) expect(new Set([v.end, ...v.wrong]).size, v.ref).toBe(4)
  for (const q of QUIZ_QUESTIONS) expect(new Set(q.options).size, q.id).toBe(4)
  expect(new Set(VERSES.map((v) => v.ref)).size).toBe(VERSES.length)
})
