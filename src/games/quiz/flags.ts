import { collection, doc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { getDb } from '@/lib/firebase'
import { normalize } from '@/lib/text'
import type { GameType, QuizPayload, Room } from '@/types'

function textHash(t: string): string {
  let h = 5381
  for (const c of t) h = ((h << 5) + h + c.charCodeAt(0)) | 0
  return (h >>> 0).toString(36)
}

/** Marca a pergunta da rodada como errada. Perguntas do jogo saem pelo id; as da IA, pelo texto. */
export async function reportQuestion(room: Room, uid: string) {
  const p = room.currentPayload as QuizPayload | null
  if (!p || p.kind !== 'quiz') return
  const answer = p.correct != null && p.correct >= 0 ? p.options[p.correct] ?? '' : ''
  const text = `${p.question} ${answer}`.trim().slice(0, 500)
  const local = !p.questionId.startsWith('ai-')
  const fid = `${room.gameType}-${local ? p.questionId : textHash(normalize(text))}`.slice(0, 120)
  rememberFlag(room.gameType, local ? p.questionId : '', text)
  try {
    await setDoc(doc(getDb(), 'flags', fid), { type: room.gameType, qid: local ? p.questionId : '', text, by: uid, at: serverTimestamp() })
  } catch (e) {
    // Regras antigas ou já marcada por outra pessoa: fica pelo menos neste aparelho
    if (!String((e as { code?: string })?.code).includes('permission-denied')) throw e
  }
}

const flagKey = (t: GameType) => `pcd.${t}.flags`

function localFlags(t: GameType): { qid: string; text: string }[] {
  try {
    return JSON.parse(localStorage.getItem(flagKey(t)) ?? '[]')
  } catch {
    return []
  }
}

function rememberFlag(t: GameType, qid: string, text: string) {
  try {
    localStorage.setItem(flagKey(t), JSON.stringify([...localFlags(t), { qid, text }].slice(-200)))
  } catch {
    /* ignora */
  }
}

/** Ids e textos das perguntas marcadas (da nuvem e deste aparelho). */
export async function loadFlags(t: GameType): Promise<{ ids: Set<string>; texts: string[] }> {
  const list = [...localFlags(t)]
  try {
    const qs = await getDocs(query(collection(getDb(), 'flags'), where('type', '==', t)))
    qs.forEach((d) => list.push({ qid: String(d.data().qid ?? ''), text: String(d.data().text ?? '') }))
  } catch {
    /* sem regras ou sem conexão: usa só as deste aparelho */
  }
  return { ids: new Set(list.map((f) => f.qid).filter(Boolean)), texts: list.map((f) => f.text).filter(Boolean) }
}
