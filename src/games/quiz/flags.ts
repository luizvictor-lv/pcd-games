import { collection, doc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { getDb } from '@/lib/firebase'
import { normalize } from '@/lib/text'
import type { GameType, QuizPayload, Room } from '@/types'

function textHash(t: string): string {
  let h = 5381
  for (const c of t) h = ((h << 5) + h + c.charCodeAt(0)) | 0
  return (h >>> 0).toString(36)
}

/** Quantas pessoas precisam marcar o erro para a pergunta sair do jogo. */
export const FLAGS_TO_REMOVE = 2

// As marcações mudam pouco: guarda por um tempo para não ler tudo a cada partida
const CACHE_MS = 10 * 60_000
const cache = new Map<GameType, { at: number; flags: Flags }>()

interface Flags {
  ids: Set<string>
  texts: string[]
}

/** Marca a pergunta da rodada como errada (uma marcação por pessoa). Perguntas do jogo saem pelo id; as da IA, pelo texto. */
export async function reportQuestion(room: Room, uid: string) {
  const p = room.currentPayload as QuizPayload | null
  if (!p || p.kind !== 'quiz') return
  const answer = p.correct != null && p.correct >= 0 ? p.options[p.correct] ?? '' : ''
  const text = `${p.question} ${answer}`.trim().slice(0, 500)
  const local = !p.questionId.startsWith('ai-')
  // "pergunta~pessoa": cada um marca uma vez
  const fid = `${room.gameType}-${local ? p.questionId : textHash(normalize(text))}`.slice(0, 80) + `~${uid}`
  cache.delete(room.gameType)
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

/** Perguntas que não devem sair: marcadas por pessoas suficientes ou marcadas neste aparelho. */
export async function loadFlags(t: GameType): Promise<Flags> {
  const hit = cache.get(t)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.flags
  const list = [...localFlags(t)]
  let fromCloud = false
  try {
    const qs = await getDocs(query(collection(getDb(), 'flags'), where('type', '==', t)))
    const votes = new Map<string, { qid: string; text: string; by: Set<string>; old: boolean }>()
    qs.forEach((d) => {
      const [question, person] = d.id.split('~')
      const v = votes.get(question) ?? { qid: String(d.data().qid ?? ''), text: String(d.data().text ?? ''), by: new Set(), old: false }
      if (person) v.by.add(person)
      else v.old = true // marcada antes desta regra: continua fora do jogo
      votes.set(question, v)
    })
    for (const v of votes.values()) if (v.old || v.by.size >= FLAGS_TO_REMOVE) list.push({ qid: v.qid, text: v.text })
    fromCloud = true
  } catch {
    /* sem regras ou sem conexão: usa só as deste aparelho */
  }
  const flags = { ids: new Set(list.map((f) => f.qid).filter(Boolean)), texts: list.map((f) => f.text).filter(Boolean) }
  if (fromCloud) cache.set(t, { at: Date.now(), flags })
  return flags
}
