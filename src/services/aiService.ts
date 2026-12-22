import { validateLocally } from '@/games/stop/data'
import { getIdToken } from '@/lib/firebase'
import type { AiVerdict } from '@/types'

const AI_URL = (import.meta.env.VITE_AI_URL as string | undefined)?.replace(/\/$/, '')

export const aiAvailable = Boolean(AI_URL)

/** Depois de um 429, a IA fica "descansando" um tempo e o jogo usa só o local. */
let cooldownUntil = 0

async function callHelper<T>(body: Record<string, unknown>, timeoutMs: number): Promise<T | null> {
  if (!AI_URL || Date.now() < cooldownUntil) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const token = await getIdToken()
    if (!token) return null
    const res = await fetch(AI_URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    })
    if (res.status === 429) {
      cooldownUntil = Date.now() + 60_000
      return null
    }
    if (!res.ok) return null
    const data = (await res.json()) as { ok: boolean; fallback?: boolean; reason?: string } & T
    if (!data.ok) {
      if (data.reason === 'rate_limited') cooldownUntil = Date.now() + 60_000
      return null
    }
    return data
  } catch {
    return null // rede, timeout, etc. → fallback local
  } finally {
    clearTimeout(timer)
  }
}

/** Reformula o enunciado. Se a IA falhar, devolve null e o jogo usa o original. */
export async function reformulateQuiz(question: string, options: string[], correct: number): Promise<string | null> {
  const r = await callHelper<{ question: string }>({ action: 'reformulate_quiz', question, options, correct }, 4000)
  return r?.question?.trim() || null
}

/** Valida uma palavra do Stop. Nunca lança erro: sem IA, usa a validação local. */
export async function validateStopWord(theme: string, letter: string, word: string, useAI: boolean): Promise<AiVerdict> {
  const local = validateLocally(theme, letter, word)
  // Se a regra local já reprovou (letra errada, vazio), não gasta IA
  if (local.valid === false || !useAI) return { ...local, source: 'local' }
  const r = await callHelper<{ valid: boolean; reason: string }>({ action: 'validate_stop', theme, letter, word }, 6000)
  if (!r) return { ...local, source: 'local' }
  return { valid: r.valid, reason: r.reason, source: 'ai' }
}

/** Bíblico, conhecimentos gerais ou verdade/mentira. */
export type QuizMode = 'quiz' | 'geral' | 'tf'

export interface GeneratedQuestion {
  question: string
  options: string[] // a primeira é a correta
  reference?: string
}

/** Pede perguntas inéditas. Nunca lança erro: sem IA, devolve lista vazia. */
export async function generateQuiz(
  level: string,
  count: number,
  avoid: string[],
  mode: QuizMode = 'quiz',
  focus = '',
): Promise<GeneratedQuestion[]> {
  const r = await callHelper<{ questions: GeneratedQuestion[] }>(
    { action: 'generate_quiz', mode, level, count, focus, avoid: avoid.slice(0, 120) },
    55_000,
  )
  const list = Array.isArray(r?.questions) ? r!.questions : []
  return list.filter(
    (q) =>
      q &&
      typeof q.question === 'string' &&
      q.question.length > 8 &&
      Array.isArray(q.options) &&
      (mode === 'tf'
        ? q.options.length === 2 && ['Verdade', 'Mentira'].includes(q.options[0])
        : q.options.length === 4 && new Set(q.options.map((o) => String(o).trim().toLowerCase())).size === 4),
  )
}
