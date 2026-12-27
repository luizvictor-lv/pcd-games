import { LESSON_QUESTIONS, lessonById, questionKey, suggestedLesson } from '@/games/quiz/data/licaoData'
import { pickDoubleRound } from '@/games/quiz/stats'
import { shuffle } from '@/lib/random'
import { GameError } from '@/services/errors'
import type { LicaoConfig, Room } from '@/types'

/** Mínimo de perguntas aprovadas para começar. */
export const MIN_APPROVED = 3

/** A revisão do professor fica no celular dele: pode preparar em casa e abrir a sala só no sábado. */
export interface Review {
  approved: string[]
  rejected: string[]
  certified: boolean
}

const reviewKey = (lesson: string) => `pcd.licao.${lesson}`
const keysOf = (lesson: string) => lessonById(lesson).questions.map(questionKey)

/** Só vale o que ainda existe com o mesmo texto; faltou decidir alguma, a certificação cai. */
function clean(lesson: string, r: Partial<Review>): Review {
  const keys = keysOf(lesson)
  const approved = keys.filter((k) => r.approved?.includes(k))
  const rejected = keys.filter((k) => !approved.includes(k) && r.rejected?.includes(k))
  const complete = approved.length >= MIN_APPROVED && approved.length + rejected.length === keys.length
  return { approved, rejected, certified: !!r.certified && complete }
}

export function loadReview(lesson: string): Review {
  try {
    return clean(lesson, JSON.parse(localStorage.getItem(reviewKey(lesson)) ?? '{}'))
  } catch {
    return clean(lesson, {})
  }
}

export function saveReview(lesson: string, r: Review) {
  try {
    localStorage.setItem(reviewKey(lesson), JSON.stringify(r))
  } catch {
    /* sem espaço: a revisão vale só nesta sala */
  }
}

/** O que está certificado nesta sala. */
export const reviewOf = (c: LicaoConfig): Review => clean(c.lesson, c)

/** Troca de lição já trazendo a revisão guardada neste celular. */
export function withLesson(c: LicaoConfig, lesson: string): LicaoConfig {
  const r = loadReview(lesson)
  return { ...c, lesson, ...r, rounds: r.certified ? Math.min(c.rounds, r.approved.length) : c.rounds }
}

export function defaultLicaoConfig(): LicaoConfig {
  const base = { rounds: 10, seconds: 30, useAI: false, jokes: true, lesson: '', approved: [], rejected: [], certified: false }
  return withLesson(base, suggestedLesson().id)
}

export function licaoBlocked(room: Room): string | undefined {
  return reviewOf(room.config as LicaoConfig).certified ? undefined : 'Antes de começar, o professor precisa certificar as perguntas.'
}

/** Só entram perguntas aprovadas; as que ainda não saíram nesta sala vêm primeiro. */
export async function prepareLicao(room: Room): Promise<LicaoConfig> {
  const blocked = licaoBlocked(room)
  if (blocked) throw new GameError(blocked)
  const c = room.config as LicaoConfig
  const { approved } = reviewOf(c)
  const used = new Set(c.used ?? [])
  const fresh = shuffle(approved.filter((k) => !used.has(k)))
  const again = shuffle(approved.filter((k) => used.has(k)))
  const rounds = Math.min(c.rounds, approved.length)
  const deck = shuffle([...fresh, ...again].slice(0, rounds))
  const nextUsed = fresh.length >= rounds ? [...used, ...deck] : deck
  return { ...c, deck, rounds, used: nextUsed, doubleRound: pickDoubleRound(rounds) }
}

export function lessonQuestion(key: string) {
  const q = LESSON_QUESTIONS.get(key)
  if (!q) throw new GameError('Essa pergunta mudou. Volte para a sala e certifique de novo.')
  return q
}
