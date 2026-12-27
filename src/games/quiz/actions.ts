import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore'
import { GENERAL_BY_ID, GENERAL_QUESTIONS, GENERAL_THEMES } from '@/games/quiz/data/geralData'
import { QUESTIONS_BY_ID, QUIZ_QUESTIONS } from '@/games/quiz/data/quizQuestions'
import { TF_BY_ID, TF_STATEMENTS } from '@/games/quiz/data/verdadeData'
import { VERSES, VERSES_BY_ID } from '@/games/quiz/data/versiculoData'
import { loadBank } from '@/games/quiz/deck'
import { lessonQuestion } from '@/games/quiz/licao'
import { addTurns, type Turn } from '@/games/quiz/stats'
import { serverNow } from '@/lib/clock'
import { getDb } from '@/lib/firebase'
import { shuffle } from '@/lib/random'
import { reformulateQuiz } from '@/services/aiService'
import { closeRound } from '@/services/closeRound'
import { fetchOnlinePlayers } from '@/services/players'
import { onlinePlayers } from '@/services/presence'
import { ms, roomRef, roundKey } from '@/services/refs'
import { timingWithLead } from '@/services/timing'
import type { LicaoConfig, Player, QuizConfig, QuizPayload, Room } from '@/types'

export function defaultQuizConfig(): QuizConfig {
  return { rounds: 10, seconds: 20, useAI: true, level: 'misto' }
}

export function defaultGeralConfig(): QuizConfig {
  return { rounds: 10, seconds: 20, useAI: true, level: 'misto', themes: GENERAL_THEMES }
}

export function defaultTFConfig(): QuizConfig {
  return { rounds: 12, seconds: 12, useAI: true, level: 'misto' }
}

export function defaultVerseConfig(): QuizConfig {
  return { rounds: 10, seconds: 20, useAI: false, level: 'misto' }
}

export async function startQuizRound(room: Room, round: number) {
  const config = room.config as QuizConfig
  const type = room.gameType
  const qid = config.deck?.[round - 1] ?? ''
  const aiQ = qid.startsWith('ai-') ? (await loadBank(room.code))[qid] : undefined

  let question: string
  let options: string[]
  let correct: number
  let reference = ''
  let explain = ''
  let reformulated = false

  if (type === 'verdade') {
    const local = TF_BY_ID.get(qid) ?? TF_STATEMENTS[Math.floor(Math.random() * TF_STATEMENTS.length)]
    const truth = aiQ ? aiQ.options[0] === 'Verdade' : local.truth
    question = aiQ ? aiQ.question : local.text
    explain = aiQ ? aiQ.reference ?? '' : local.explain
    options = ['Verdade', 'Mentira']
    correct = truth ? 0 : 1
  } else if (type === 'geral') {
    const q = GENERAL_BY_ID.get(qid) ?? GENERAL_QUESTIONS[Math.floor(Math.random() * GENERAL_QUESTIONS.length)]
    const all = aiQ ? aiQ.options : q.options
    const order = shuffle(all.map((_, i) => i))
    options = order.map((i) => all[i])
    correct = order.indexOf(0)
    question = aiQ ? aiQ.question : q.question
    explain = aiQ ? aiQ.reference ?? '' : q.note
  } else if (type === 'licao') {
    const q = lessonQuestion(qid) // só o que o professor aprovou; nunca sorteia outra
    const order = shuffle(q.options.map((_, i) => i))
    options = order.map((i) => q.options[i])
    correct = order.indexOf(0)
    question = q.question
    reference = q.reference ?? ''
    explain = q.explain
  } else if (type === 'versiculo') {
    const v = VERSES_BY_ID.get(qid) ?? VERSES[Math.floor(Math.random() * VERSES.length)]
    const all = [v.end, ...v.wrong]
    const order = shuffle(all.map((_, i) => i))
    options = order.map((i) => all[i])
    correct = order.indexOf(0)
    question = v.start
    reference = v.ref
  } else {
    const q: { question: string; options: string[]; reference?: string } =
      aiQ ?? QUESTIONS_BY_ID.get(qid) ?? QUIZ_QUESTIONS[Math.floor(Math.random() * QUIZ_QUESTIONS.length)]
    const order = shuffle(q.options.map((_, i) => i))
    options = order.map((i) => q.options[i])
    correct = order.indexOf(0)
    question = q.question
    reference = q.reference ?? ''
    if (config.useAI && !aiQ) {
      const r = await reformulateQuiz(q.question, options, correct)
      if (r) {
        question = r
        reformulated = true
      }
    }
  }

  const prev = round > 1 && room.currentPayload?.kind === 'quiz' ? room.currentPayload : null
  // O professor já viu as respostas: conduz, mas não joga. Sozinho na sala, joga para testar.
  const teacher = type === 'licao' ? prev?.teacher ?? ((await fetchOnlinePlayers(room.code)).length > 1 ? room.hostUid : '') : ''
  const payload: QuizPayload = {
    kind: 'quiz',
    variant: type as QuizPayload['variant'],
    questionId: qid,
    question,
    options,
    reformulated,
    reference,
    double: config.doubleRound === round,
    stats: prev?.stats ?? {},
    ...(type === 'licao' ? { teacher, quiet: !(config as LicaoConfig).jokes } : {}),
  }
  const gr = `${room.game}:${round}`
  const batch = writeBatch(getDb())
  batch.set(doc(getDb(), 'rooms', room.code, 'secrets', gr), { correct, explain })
  batch.update(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    ...timingWithLead(config.seconds),
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

/** Fecha a pergunta: calcula pontos e mostra a resposta certa. */
export async function revealQuiz(room: Room, players: Player[]) {
  if (room.status !== 'playing') return
  const gr = roundKey(room)
  const db = getDb()
  const secret = await getDoc(doc(db, 'rooms', room.code, 'secrets', gr))
  const correct = secret.data()?.correct as number | undefined
  const explain = (secret.data()?.explain as string | undefined) ?? ''
  const answers = await getDocs(query(collection(db, 'rooms', room.code, 'quizAnswers'), where('gr', '==', gr)))

  const start = room.startedAt ?? (room.endsAt ?? serverNow()) - room.durationMs
  const total = Math.max(1, room.durationMs)
  const results: NonNullable<QuizPayload['results']> = {}
  const p = room.currentPayload as QuizPayload
  const turns: Turn[] = []
  answers.forEach((a) => {
    // 'estimate': a resposta do próprio anfitrião pode ainda estar pendente
    const v = a.data({ serverTimestamps: 'estimate' })
    const elapsed = Math.max(0, (ms(v.answeredAt) ?? start + total) - start)
    const inTime = elapsed <= total + 1500 // tolerância para atraso de rede
    const ok = correct !== undefined && v.selectedOption === correct && inTime
    const points = ok ? (500 + Math.round(500 * Math.max(0, 1 - elapsed / total))) * (p.double ? 2 : 1) : 0
    results[v.playerId as string] = { ok, points }
    turns.push({ id: v.playerId as string, event: ok ? 'hit' : inTime ? 'miss' : 'late', ms: Math.min(elapsed, total) })
  })
  // Quem estava na sala desde o começo da pergunta e não respondeu
  for (const x of onlinePlayers(players)) {
    if (!results[x.id] && x.joinedAt < start && x.id !== p.teacher) turns.push({ id: x.id, event: 'late', ms: total })
  }
  const known = correct !== undefined ? turns : []
  await closeRound(room, players, new Map(Object.entries(results).map(([id, r]) => [id, r.points])), {
    'currentPayload.correct': correct ?? -1,
    'currentPayload.explain': explain,
    'currentPayload.results': results,
    'currentPayload.events': Object.fromEntries(known.map((t) => [t.id, t.event])),
    'currentPayload.stats': addTurns(p.stats, known, total),
  })
}

export async function submitQuizAnswer(room: Room, uid: string, option: number) {
  const gr = roundKey(room)
  await setDoc(doc(getDb(), 'rooms', room.code, 'quizAnswers', `${gr}_${uid}`), {
    gr,
    round: room.currentRound,
    playerId: uid,
    selectedOption: option,
    answeredAt: serverTimestamp(),
  })
}
