import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  increment,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import { ensureUser, getDb } from '../lib/firebase'
import { QUESTIONS_BY_ID, QUIZ_QUESTIONS } from '../data/quizQuestions'
import { DEFAULT_THEMES, normalize, STOP_LETTERS } from '../data/stopData'
import { TF_STATEMENTS } from '../data/verdadeData'
import { VERSES } from '../data/versiculoData'
import { CHARACTERS, CHARACTERS_BY_ID, IMPOSTOR_WORDS } from '../data/partyData'
import { generateQuiz, reformulateQuiz, validateStopWord, type GeneratedQuestion } from './aiService'
import { scoreStopRound } from './scoring'
export { scoreStopRound }
import { isQuizLike } from '../types'
import type {
  AiVerdict,
  Card,
  GameType,
  ImpostorConfig,
  ImpostorPayload,
  MoveDoc,
  Player,
  QuemSouConfig,
  QuemSouPayload,
  QuizAnswer,
  QuizConfig,
  QuizPayload,
  Room,
  RoundDoc,
  Session,
  StopAnswerDoc,
  StopConfig,
  StopPayload,
  TeclaConfig,
  TeclaPayload,
  TeclaPlay,
  StopResult,
  StopVoteDoc,
} from '../types'

// ---------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const HOST_TIMEOUT_MS = 30_000
export const HEARTBEAT_MS = 12_000
export const ROULETTE_MS = 3200

function randomCode(): string {
  let c = ''
  for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  return c
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function ms(v: unknown): number | null {
  if (v instanceof Timestamp) return v.toMillis()
  if (typeof v === 'number') return v
  return null
}

function snapData(s: DocumentSnapshot<DocumentData>): DocumentData {
  return s.data({ serverTimestamps: 'estimate' }) ?? {}
}

/** Identificador de rodada único dentro da sala (partida:rodada). */
export function roundKey(room: Pick<Room, 'game' | 'currentRound'>, round = room.currentRound): string {
  return `${room.game}:${round}`
}

export class GameError extends Error {}

// ---------------------------------------------------------------------
// Link de convite: ...?sala=ABCDE abre o jogo já com o código preenchido
// ---------------------------------------------------------------------
const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL as string | undefined) || 'https://luizvictor-lv.github.io/pcd-games/'

export function inviteLink(code: string): string {
  return `${PUBLIC_URL.replace(/\/?$/, '/')}?sala=${code}`
}

/** Código vindo do link (?sala=ABCDE), se houver. */
export function codeFromUrl(): string | null {
  try {
    const c = new URLSearchParams(window.location.search).get('sala')
    const v = c?.toUpperCase().replace(/[^A-Z0-9]/g, '') ?? ''
    return v.length === 5 ? v : null
  } catch {
    return null
  }
}

/** Tira o ?sala= da barra de endereço depois de usar. */
export function clearCodeFromUrl() {
  try {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('sala')) return
    url.searchParams.delete('sala')
    window.history.replaceState(null, '', url.toString())
  } catch {
    /* ignora */
  }
}

// ---------------------------------------------------------------------
// Relógio do servidor (para os cronômetros baterem em todos os celulares)
// ---------------------------------------------------------------------
let clockOffset = 0
export function serverNow(): number {
  return Date.now() + clockOffset
}

// ---------------------------------------------------------------------
// Sessão salva no aparelho (para voltar à sala se o app fechar)
// ---------------------------------------------------------------------
const SESSION_KEY = 'rodada.session'
const NICK_KEY = 'rodada.nickname'

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}
function saveSession(s: Session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s))
    localStorage.setItem(NICK_KEY, s.nickname)
  } catch {
    /* sem armazenamento: segue sem salvar */
  }
}
export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignora */
  }
}
export const AVATARS = ['😎', '🤠', '🥳', '🤓', '😇', '🦁', '🐯', '🐼', '🐸', '🐵', '🦊', '🐶', '🐱', '🦄', '🐙', '🐧', '🦉', '🐢', '⚽', '🎸', '👑', '🔥', '🌵', '🍕']
const AVATAR_KEY = 'pcd.avatar'

export function myAvatar(): string {
  try {
    const a = localStorage.getItem(AVATAR_KEY)
    if (a) return a
    const pick = AVATARS[Math.floor(Math.random() * AVATARS.length)]
    localStorage.setItem(AVATAR_KEY, pick)
    return pick
  } catch {
    return '😎'
  }
}
export function saveAvatar(a: string) {
  try {
    localStorage.setItem(AVATAR_KEY, a)
  } catch {
    /* ignora */
  }
}

export function lastNickname(): string {
  try {
    return localStorage.getItem(NICK_KEY) ?? ''
  } catch {
    return ''
  }
}

// ---------------------------------------------------------------------
// Conversão de documentos
// ---------------------------------------------------------------------
function toRoom(s: DocumentSnapshot<DocumentData>): Room | null {
  if (!s.exists()) return null
  const d = snapData(s)
  return {
    code: s.id,
    gameType: d.gameType,
    config: d.config,
    status: d.status,
    game: d.game ?? 0,
    currentRound: d.currentRound ?? 0,
    currentPayload: d.currentPayload ?? null,
    startedAt: ms(d.startedAt),
    endsAt: ms(d.endsAt),
    durationMs: d.durationMs ?? 0,
    hostUid: d.hostUid,
    createdAt: ms(d.createdAt) ?? 0,
  }
}

const roomRef = (code: string) => doc(getDb(), 'rooms', code)

async function createPlayerDoc(code: string, uid: string, nickname: string) {
  const ref = doc(getDb(), 'rooms', code, 'players', uid)
  const base = { nickname, score: 0, joinedAt: serverTimestamp(), lastSeen: serverTimestamp() }
  try {
    await setDoc(ref, { ...base, avatar: myAvatar() })
  } catch (e) {
    // Regras antigas não aceitam "avatar": entra sem ele
    if (String((e as { code?: string })?.code).includes('permission-denied')) await setDoc(ref, base)
    else throw e
  }
}
const playersCol = (code: string) => collection(getDb(), 'rooms', code, 'players')

// ---------------------------------------------------------------------
// Criar / entrar / sair
// ---------------------------------------------------------------------
export function defaultQuizConfig(): QuizConfig {
  return { rounds: 10, seconds: 20, useAI: true, level: 'misto' }
}
export function defaultTFConfig(): QuizConfig {
  return { rounds: 12, seconds: 12, useAI: true, level: 'misto' }
}
export function defaultVerseConfig(): QuizConfig {
  return { rounds: 10, seconds: 20, useAI: false, level: 'misto' }
}
export function defaultImpostorConfig(): ImpostorConfig {
  return { rounds: 5, clueSeconds: 60, voteSeconds: 45, categories: Object.keys(IMPOSTOR_WORDS) }
}
export function defaultQuemSouConfig(): QuemSouConfig {
  return { rounds: 6, seconds: 120 }
}
export function defaultTeclaConfig(): TeclaConfig {
  return { rounds: 5, seconds: 10, themes: [...DEFAULT_THEMES] }
}
export function defaultConfigFor(type: GameType, stopThemes: string[]) {
  switch (type) {
    case 'tecla':
      return defaultTeclaConfig()
    case 'quiz':
      return defaultQuizConfig()
    case 'verdade':
      return defaultTFConfig()
    case 'versiculo':
      return defaultVerseConfig()
    case 'impostor':
      return defaultImpostorConfig()
    case 'quemsou':
      return defaultQuemSouConfig()
    default:
      return defaultStopConfig(stopThemes)
  }
}
export function defaultStopConfig(themes: string[]): StopConfig {
  return { rounds: 5, seconds: 90, votingSeconds: 25, themes, useAI: true }
}

function cleanNick(n: string): string {
  const v = n.replace(/\s+/g, ' ').trim().slice(0, 20)
  if (!v) throw new GameError('Digite um apelido.')
  return v
}

export async function createRoom(gameType: GameType, config: Room['config'], nickname: string): Promise<Session> {
  const nick = cleanNick(nickname)
  const user = await ensureUser()
  const db = getDb()

  for (let attempt = 0; attempt < 6; attempt++) {
    const code = randomCode()
    const ref = roomRef(code)
    const created = await runTransaction(db, async (tx) => {
      const existing = await tx.get(ref)
      if (existing.exists()) return false
      tx.set(ref, {
        gameType,
        config,
        status: 'lobby',
        game: 0,
        currentRound: 0,
        currentPayload: null,
        startedAt: null,
        endsAt: null,
        durationMs: 0,
        hostUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      return true
    })
    if (!created) continue
    await createPlayerDoc(code, user.uid, nick)
    const session = { code, uid: user.uid, nickname: nick }
    saveSession(session)
    return session
  }
  throw new GameError('Não consegui gerar um código de sala. Tente de novo.')
}

export async function joinRoom(rawCode: string, nickname: string): Promise<Session> {
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (code.length !== 5) throw new GameError('O código tem 5 caracteres.')
  const nick = cleanNick(nickname)
  const user = await ensureUser()

  const roomSnap = await getDoc(roomRef(code))
  const room = toRoom(roomSnap)
  if (!room) throw new GameError('Sala não encontrada. Confira o código.')
  if (room.status === 'finished') throw new GameError('Essa partida já terminou.')

  const players = await getDocs(playersCol(code))
  const mine = players.docs.find((p) => p.id === user.uid)
  if (!mine) {
    if (players.size >= 20) throw new GameError('Sala cheia (máximo 20 jogadores).')
    const same = players.docs.filter((p) => normalize(p.data().nickname ?? '') === normalize(nick))
    // Mesmo apelido de alguém que sumiu (trocou de navegador, limpou o app…): pode voltar no lugar dele.
    // O anfitrião junta os pontos do lugar antigo no novo (mergeReturningSeats).
    const now = serverNow()
    const busy = same.some((p) => now - (ms(p.data().lastSeen) ?? 0) < RECLAIM_AFTER_MS)
    if (busy) throw new GameError('Esse apelido já está na sala. Escolha outro.')
    await createPlayerDoc(code, user.uid, nick)
  } else if (mine.data().avatar !== myAvatar()) {
    updateDoc(mine.ref, { avatar: myAvatar() }).catch(() => {})
  }
  const session = { code, uid: user.uid, nickname: mine ? (mine.data().nickname as string) : nick }
  saveSession(session)
  return session
}

/** Confere se a sessão salva ainda vale (sala e jogador existem). */
export async function resumeSession(s: Session): Promise<boolean> {
  try {
    const user = await ensureUser()
    if (user.uid !== s.uid) return false
    const [r, p] = await Promise.all([getDoc(roomRef(s.code)), getDoc(doc(playersCol(s.code), s.uid))])
    return r.exists() && p.exists()
  } catch {
    return true // sem conexão: continua na sala e tenta de novo depois
  }
}

/** Tempo sem sinal para um apelido poder ser retomado por outro aparelho. */
export const RECLAIM_AFTER_MS = 45_000

/**
 * Só o anfitrião: quando alguém volta à sala por outro aparelho/navegador com o mesmo apelido,
 * passa os pontos do lugar antigo (sem sinal) para o novo e apaga o antigo.
 */
export async function mergeReturningSeats(code: string, players: Player[]): Promise<number> {
  const now = serverNow()
  const groups = new Map<string, Player[]>()
  for (const p of players) {
    const k = normalize(p.nickname)
    groups.set(k, [...(groups.get(k) ?? []), p])
  }
  let merged = 0
  const batch = writeBatch(getDb())
  for (const list of groups.values()) {
    if (list.length < 2) continue
    const newest = [...list].sort((a, b) => b.joinedAt - a.joinedAt)[0]
    const old = list.filter((p) => p.id !== newest.id && now - p.lastSeen >= RECLAIM_AFTER_MS)
    if (!old.length) continue
    const sum = (k: 'score' | 'night' | 'wins') => old.reduce((t, p) => t + (p[k] || 0), 0)
    const carry: Record<string, unknown> = {}
    for (const k of ['score', 'night', 'wins'] as const) if (sum(k)) carry[k] = increment(sum(k))
    if (Object.keys(carry).length) batch.update(doc(playersCol(code), newest.id), carry)
    for (const p of old) batch.delete(doc(playersCol(code), p.id))
    merged += old.length
  }
  if (merged) await batch.commit()
  return merged
}

export async function leaveRoom(session: Session, room: Room | null, players: Player[]) {
  clearSession()
  try {
    const others = players.filter((p) => p.id !== session.uid).sort((a, b) => a.joinedAt - b.joinedAt)
    if (room && room.hostUid === session.uid) {
      if (others.length === 0) {
        await deleteDoc(doc(playersCol(session.code), session.uid))
        await deleteDoc(roomRef(session.code))
        return
      }
      await updateDoc(roomRef(session.code), { hostUid: others[0].id, updatedAt: serverTimestamp() })
    }
    await deleteDoc(doc(playersCol(session.code), session.uid))
  } catch {
    /* sair nunca deve travar o app */
  }
}

// ---------------------------------------------------------------------
// Presença + troca automática de anfitrião
// ---------------------------------------------------------------------
export async function heartbeat(session: Session, room: Room | null, players: Player[]) {
  const ref = doc(playersCol(session.code), session.uid)
  const t0 = Date.now()
  await updateDoc(ref, { lastSeen: serverTimestamp() })
  try {
    const snap = await getDocFromServer(ref)
    const t1 = Date.now()
    const server = ms(snap.data()?.lastSeen)
    if (server) clockOffset = server - (t0 + t1) / 2
  } catch {
    /* mantém o offset anterior */
  }

  if (!room || room.hostUid === session.uid) return
  const now = serverNow()
  const host = players.find((p) => p.id === room.hostUid)
  const hostGone = !host || now - host.lastSeen > HOST_TIMEOUT_MS
  if (!hostGone) return
  const nextHost = players
    .filter((p) => p.id !== room.hostUid && now - p.lastSeen < HOST_TIMEOUT_MS)
    .sort((a, b) => a.joinedAt - b.joinedAt)[0]
  if (nextHost?.id === session.uid) {
    await updateDoc(roomRef(session.code), { hostUid: session.uid, updatedAt: serverTimestamp() }).catch(() => {})
  }
}

// ---------------------------------------------------------------------
// Assinaturas em tempo real
// ---------------------------------------------------------------------
export function watchRoom(code: string, cb: (r: Room | null) => void, onError: (e: Error) => void): Unsubscribe {
  return onSnapshot(roomRef(code), (s) => cb(toRoom(s)), onError)
}

export function watchPlayers(code: string, cb: (p: Player[]) => void, onError: (e: Error) => void): Unsubscribe {
  return onSnapshot(
    playersCol(code),
    (qs) => {
      const list = qs.docs.map((d) => {
        const v = d.data({ serverTimestamps: 'estimate' })
        return {
          id: d.id,
          nickname: v.nickname,
          score: v.score ?? 0,
          joinedAt: ms(v.joinedAt) ?? 0,
          lastSeen: ms(v.lastSeen) ?? 0,
          avatar: v.avatar,
          readyFor: v.readyFor,
          night: v.night ?? 0,
          wins: v.wins ?? 0,
        } satisfies Player
      })
      list.sort((a, b) => a.joinedAt - b.joinedAt)
      cb(list)
    },
    onError,
  )
}

export function watchQuizAnswers(code: string, gr: string, cb: (a: QuizAnswer[]) => void): Unsubscribe {
  const q = query(collection(getDb(), 'rooms', code, 'quizAnswers'), where('gr', '==', gr))
  return onSnapshot(q, (qs) =>
    cb(
      qs.docs.map((d) => {
        const v = d.data({ serverTimestamps: 'estimate' })
        return {
          id: d.id,
          round: v.round,
          playerId: v.playerId,
          selectedOption: v.selectedOption,
          answeredAt: ms(v.answeredAt) ?? 0,
          isCorrect: v.isCorrect,
          points: v.points,
        }
      }),
    ),
  )
}

export function watchStopAnswers(code: string, gr: string, cb: (a: StopAnswerDoc[]) => void): Unsubscribe {
  const q = query(collection(getDb(), 'rooms', code, 'stopAnswers'), where('gr', '==', gr))
  return onSnapshot(q, (qs) =>
    cb(qs.docs.map((d) => ({ id: d.id, round: d.data().round, playerId: d.data().playerId, answers: d.data().answers ?? {} }))),
  )
}

export function watchStopVotes(code: string, gr: string, cb: (v: StopVoteDoc[]) => void): Unsubscribe {
  const q = query(collection(getDb(), 'rooms', code, 'stopVotes'), where('gr', '==', gr))
  return onSnapshot(q, (qs) =>
    cb(
      qs.docs.map((d) => ({
        id: d.id,
        round: d.data().round,
        voterId: d.data().voterId,
        votes: d.data().votes ?? {},
        confirmed: d.data().confirmed ?? {},
      })),
    ),
  )
}

export function watchRoundDoc(code: string, gr: string, cb: (r: RoundDoc) => void): Unsubscribe {
  return onSnapshot(doc(getDb(), 'rooms', code, 'rounds', gr), (s) => cb((s.data() as RoundDoc) ?? {}))
}

// ---------------------------------------------------------------------
// Ações do anfitrião
// ---------------------------------------------------------------------
export async function updateConfig(code: string, config: Room['config']) {
  await updateDoc(roomRef(code), { config, updatedAt: serverTimestamp() })
}

/** Começa uma nova partida a partir do lobby. */
// Itens já vistos neste aparelho (para não repetir entre salas diferentes)
const seenKey = (t: GameType) => (t === 'quiz' ? 'pcd.quiz.seen' : `pcd.${t}.seen`)
function seenOnDevice(t: GameType): string[] {
  try {
    return JSON.parse(localStorage.getItem(seenKey(t)) ?? '[]')
  } catch {
    return []
  }
}
function rememberSeen(t: GameType, ids: string[]) {
  try {
    const all = [...seenOnDevice(t).filter((id) => !ids.includes(id)), ...ids].slice(-400)
    localStorage.setItem(seenKey(t), JSON.stringify(all))
  } catch {
    /* ignora */
  }
}

// Perguntas criadas pela IA nesta sala (guardadas em secrets/bank, só o anfitrião lê)
type BankQuestion = GeneratedQuestion & { id: string; level: string }
const bankCache = new Map<string, Record<string, BankQuestion>>()

async function loadBank(code: string): Promise<Record<string, BankQuestion>> {
  const cached = bankCache.get(code)
  if (cached) return cached
  try {
    const s = await getDoc(doc(getDb(), 'rooms', code, 'secrets', 'bank'))
    const bank = (s.data()?.questions ?? {}) as Record<string, BankQuestion>
    bankCache.set(code, bank)
    return bank
  } catch {
    return {}
  }
}

/** Itens locais de cada jogo tipo quiz (id + texto, para evitar repetição). */
function localPool(type: GameType, level: string): { id: string; text: string; full: string }[] {
  if (type === 'verdade') return TF_STATEMENTS.map((t) => ({ id: t.id, text: t.text, full: t.text }))
  if (type === 'versiculo') return VERSES.map((v) => ({ id: v.id, text: v.start, full: v.start }))
  // Para comparar assunto, todas as perguntas do jogo contam (não só as do nível)
  return QUIZ_QUESTIONS.filter((q) => level === 'misto' || q.level === level).map((q) => ({ id: q.id, text: q.question, full: `${q.question} ${q.options[0]}` }))
}

// Textos já jogados neste aparelho (perguntas da IA incluídas), para a IA não repetir assunto
const histKey = (t: GameType) => `pcd.${t}.history`
function textHistory(t: GameType): string[] {
  try {
    return JSON.parse(localStorage.getItem(histKey(t)) ?? '[]')
  } catch {
    return []
  }
}
function rememberTexts(t: GameType, texts: string[]) {
  try {
    localStorage.setItem(histKey(t), JSON.stringify([...textHistory(t), ...texts].slice(-300)))
  } catch {
    /* ignora */
  }
}

const STOPWORDS = new Set('a o as os um uma de da do das dos em no na nos nas por para com que qual quais quem quanto quantos quantas como onde foi era e ao se sua seu suas seus ele ela eles elas the'.split(' '))
function keywords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w)),
  )
}
/** Duas perguntas falam da mesma coisa? (palavras importantes em comum) */
function sameSubject(a: Set<string>, b: Set<string>): boolean {
  if (!a.size || !b.size) return false
  let common = 0
  for (const w of a) if (b.has(w)) common++
  const union = a.size + b.size - common
  return (common >= 3 && common / Math.min(a.size, b.size) >= 0.75) || common / union >= 0.5
}

// Personagens, lugares e histórias citados (nomes próprios), para não ter 2 perguntas da mesma história
const COMMON_NAMES = new Set(
  'deus senhor jesus cristo biblia israel testamento novo antigo espirito santo qual quem quantos quantas quanto como onde quando segundo verdade mentira pai filho'.split(' '),
)
// Histórias citadas sem nome próprio contam como o personagem principal
const STORY_WORDS: Record<string, string> = {
  diluvio: 'noe', arca: 'noe', peixe: 'jonas', baleia: 'jonas', ninive: 'jonas', leoes: 'daniel', gigante: 'golias',
  funda: 'golias', sarca: 'moises', pragas: 'moises', mandamentos: 'moises', manjedoura: 'belem', fornalha: 'daniel',
}
const plain = (w: string) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
function entities(text: string, answer = ''): Set<string> {
  const out = new Set<string>()
  const words = text.replace(/[^\p{L}\s-]/gu, ' ').split(/\s+/).filter(Boolean)
  words.forEach((w, i) => {
    if (i === 0) return
    if (/^\p{Lu}\p{Ll}{2,}/u.test(w) && !COMMON_NAMES.has(plain(w))) out.add(plain(w))
  })
  for (const w of answer.split(/\s+/)) if (/^\p{Lu}\p{Ll}{2,}/u.test(w) && !COMMON_NAMES.has(plain(w))) out.add(plain(w))
  for (const w of words) {
    const story = STORY_WORDS[plain(w)]
    if (story) out.add(story)
  }
  return out
}

// Cada pedido à IA foca em uma parte da Bíblia, para variar os assuntos
const FOCUS = [
  'Gênesis e Êxodo (criação, patriarcas, José, Moisés)',
  'Levítico a Rute (deserto, conquista de Canaã, juízes)',
  '1 e 2 Samuel, Reis e Crônicas (Saul, Davi, Salomão, reis e profetas como Elias e Eliseu)',
  'Esdras, Neemias, Ester, Jó, Salmos, Provérbios e Eclesiastes',
  'Profetas maiores e menores (Isaías, Jeremias, Daniel, Jonas e outros)',
  'Evangelhos: nascimento, milagres e parábolas de Jesus',
  'Evangelhos: discípulos, paixão, morte e ressurreição de Jesus',
  'Atos dos Apóstolos (igreja primitiva, Pedro, Paulo e viagens)',
  'Cartas de Paulo e cartas gerais, e Apocalipse',
  'Mulheres da Bíblia, números e lugares pouco lembrados',
]

// ---------------------------------------------------------------------
// Perguntas marcadas como erradas (coleção flags): saem do baralho de todas as salas
// ---------------------------------------------------------------------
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
async function loadFlags(t: GameType): Promise<{ ids: Set<string>; texts: string[] }> {
  const list = [...localFlags(t)]
  try {
    const qs = await getDocs(query(collection(getDb(), 'flags'), where('type', '==', t)))
    qs.forEach((d) => list.push({ qid: String(d.data().qid ?? ''), text: String(d.data().text ?? '') }))
  } catch {
    /* sem regras ou sem conexão: usa só as deste aparelho */
  }
  return { ids: new Set(list.map((f) => f.qid).filter(Boolean)), texts: list.map((f) => f.text).filter(Boolean) }
}

const aiModeOf = (t: GameType): 'quiz' | 'tf' | null => (t === 'quiz' ? 'quiz' : t === 'verdade' ? 'tf' : null)

/** Textos que a IA deve evitar: histórico do aparelho, banco da sala e perguntas do jogo já usadas. */
function pastQuizTexts(room: Room, c: QuizConfig, bank: Record<string, BankQuestion>): string[] {
  const type = room.gameType
  const aiMode = aiModeOf(type)
  const pool = localPool(type, c.level ?? 'misto')
  const used = new Set([...(c.used ?? []), ...seenOnDevice(type)])
  return [
    ...textHistory(type),
    ...Object.values(bank).map((q) => `${q.question} ${aiMode === 'quiz' ? q.options[0] : ''}`),
    ...pool.filter((q) => used.has(q.id)).map((q) => q.text),
  ]
}

/** Pede perguntas novas à IA, em lotes paralelos com focos diferentes (um pouco a mais que o necessário). */
async function requestAiQuestions(room: Room, c: QuizConfig, pastTexts: string[]): Promise<GeneratedQuestion[]> {
  const aiMode = aiModeOf(room.gameType)
  if (!aiMode) return []
  const level = c.level ?? 'misto'
  const want = Math.min(36, c.rounds + 8)
  const batches = Math.min(4, Math.ceil(want / 8))
  const per = Math.ceil(want / batches)
  const focuses = shuffle(FOCUS).slice(0, batches)
  const avoid = pastTexts.slice(-120).map((t) => t.slice(0, 110))
  const results = await Promise.all(
    focuses.map((f) => generateQuiz(level, per, avoid, aiMode, `${f}; no máximo uma pergunta por personagem ou história`)),
  )
  return results.flat()
}

// Perguntas pedidas com antecedência (no lobby), para a partida começar sem espera
const PREFETCH_TTL_MS = 15 * 60_000
let prefetched: { key: string; at: number; promise: Promise<GeneratedQuestion[]> } | null = null
const prefetchKey = (room: Room, c: QuizConfig) => `${room.code}|${room.game}|${room.gameType}|${c.level ?? 'misto'}|${c.rounds}`

/** Só o anfitrião, no lobby: já começa a gerar as perguntas da próxima partida. */
export function prefetchQuiz(room: Room) {
  if (!isQuizLike(room.gameType) || !aiModeOf(room.gameType)) return
  const c = room.config as QuizConfig
  if (!c.useAI) return
  const key = prefetchKey(room, c)
  if (prefetched?.key === key && Date.now() - prefetched.at < PREFETCH_TTL_MS) return
  const promise = Promise.all([loadBank(room.code), loadFlags(room.gameType)])
    .then(([bank, flags]) => requestAiQuestions(room, c, [...pastQuizTexts(room, c, bank), ...flags.texts]))
    .catch(() => [] as GeneratedQuestion[])
  prefetched = { key, at: Date.now(), promise }
}

/** Pega as perguntas adiantadas desta configuração (se houver) e limpa. */
async function takePrefetch(room: Room, c: QuizConfig): Promise<GeneratedQuestion[]> {
  const p = prefetched
  prefetched = null
  if (!p || p.key !== prefetchKey(room, c) || Date.now() - p.at > PREFETCH_TTL_MS) return []
  return p.promise
}

/** Monta o baralho: itens novos da IA + itens do jogo que ainda não saíram. */
async function buildQuizDeck(room: Room, c: QuizConfig): Promise<{ deck: string[]; used: string[]; rounds: number }> {
  const type = room.gameType
  const level = c.level ?? 'misto'
  const flags = await loadFlags(type)
  const pool = localPool(type, level).filter((q) => !flags.ids.has(q.id))
  const used = new Set([...(c.used ?? []), ...seenOnDevice(type)])

  const fresh: BankQuestion[] = []
  const deckEntities = new Set<string>()
  const aiMode = aiModeOf(type)
  if (c.useAI && aiMode) {
    const bank = await loadBank(room.code)
    // Perguntas marcadas como erradas entram na lista de "não repetir"
    const pastTexts = [...pastQuizTexts(room, c, bank), ...flags.texts]
    // Usa as perguntas pedidas enquanto a galera estava no lobby; se não houver (ou vieram vazias), pede agora
    let results = await takePrefetch(room, c)
    if (!results.length) results = await requestAiQuestions(room, c, pastTexts)

    // Descarta perguntas sobre o mesmo assunto de algo já jogado ou repetidas entre si
    // Perguntas do jogo que ainda vão sair não contam; só o que já foi jogado e o que a IA trouxe agora
    const seenKw = [...pastTexts, ...pool.filter((q) => used.has(q.id)).map((q) => q.full)].map(keywords)
    const stamp = Date.now().toString(36)
    for (const q of results) {
      const kw = keywords(q.question + ' ' + (aiMode === 'quiz' ? q.options[0] : ''))
      if (seenKw.some((k) => sameSubject(kw, k))) continue
      // Mesmo personagem/história de outra pergunta desta partida? Pula.
      const ent = entities(q.question, aiMode === 'quiz' ? q.options[0] : '')
      if ([...ent].some((e) => deckEntities.has(e))) continue
      ent.forEach((e) => deckEntities.add(e))
      seenKw.push(kw)
      fresh.push({ ...q, id: `ai-${stamp}-${fresh.length}`, level })
      if (fresh.length >= c.rounds) break
    }
    if (fresh.length) {
      const merged = { ...bank, ...Object.fromEntries(fresh.map((q) => [q.id, q])) }
      bankCache.set(room.code, merged)
      await setDoc(doc(getDb(), 'rooms', room.code, 'secrets', 'bank'), { questions: merged }).catch(() => {})
      rememberTexts(type, fresh.map((q) => `${q.question} ${aiMode === 'quiz' ? q.options[0] : ''}`.trim()))
    }
  }

  // Perguntas do jogo que falam do mesmo fato que uma pergunta nova da IA ficam de fora desta vez
  const freshKw = fresh.map((q) => keywords(`${q.question} ${aiMode === 'quiz' ? q.options[0] : ''}`))
  const clash = (full: string) => {
    const k = keywords(full)
    return freshKw.some((f) => sameSubject(k, f))
  }
  const unseen = shuffle(pool.filter((q) => !used.has(q.id) && !clash(q.full)).map((q) => q.id))
  const seenAgain = shuffle(pool.filter((q) => used.has(q.id) && !clash(q.full)).map((q) => q.id))
  const localNeeded = Math.max(0, c.rounds - fresh.length)
  // Escolhe do banco evitando personagens que já estão na partida; só repete personagem se faltar pergunta
  const fullById = new Map(pool.map((q) => [q.id, q.full]))
  const local: string[] = []
  const spare: string[] = []
  for (const id of [...unseen, ...seenAgain]) {
    if (local.length >= localNeeded) break
    const ent = entities(fullById.get(id) ?? '')
    if ([...ent].some((e) => deckEntities.has(e))) {
      spare.push(id)
      continue
    }
    ent.forEach((e) => deckEntities.add(e))
    local.push(id)
  }
  while (local.length < localNeeded && spare.length) local.push(spare.shift()!)
  const deck = shuffle([...fresh.map((q) => q.id), ...local])
  const rounds = Math.min(c.rounds, deck.length)

  const cycleDone = unseen.length < localNeeded
  const roomUsed = cycleDone ? local : [...(c.used ?? []), ...local]
  rememberSeen(type, local)
  rememberTexts(type, pool.filter((q) => local.includes(q.id)).map((q) => q.full))
  return { deck: deck.slice(0, rounds), used: roomUsed.slice(-300), rounds }
}

/** Começa uma nova partida a partir do lobby. */
export async function startGame(room: Room) {
  const game = room.game + 1
  let config: Room['config']
  if (isQuizLike(room.gameType)) {
    const c = room.config as QuizConfig
    const { deck, used, rounds } = await buildQuizDeck(room, c)
    config = { ...c, rounds, deck, used }
  } else if (room.gameType === 'stop') {
    const c = room.config as StopConfig
    const rounds = Math.min(c.rounds, STOP_LETTERS.length)
    config = { ...c, rounds, letters: shuffle(STOP_LETTERS).slice(0, rounds) }
  } else if (room.gameType === 'tecla') {
    const c = room.config as TeclaConfig
    const pool = c.themes.length ? c.themes : [...DEFAULT_THEMES]
    const sequence: string[] = []
    while (sequence.length < c.rounds) sequence.push(...shuffle(pool))
    config = { ...c, sequence: sequence.slice(0, c.rounds) }
  } else {
    config = room.config
  }
  const next: Room = { ...room, game, config, currentRound: 0 }
  await updateDoc(roomRef(room.code), { game, config, currentRound: 0, updatedAt: serverTimestamp() })
  await startNextRound(next)
}

/** Avança para a próxima rodada ou encerra a partida. */
export async function startNextRound(room: Room) {
  const round = room.currentRound + 1
  if (round > room.config.rounds) {
    await updateDoc(roomRef(room.code), { status: 'finished', endsAt: null, updatedAt: serverTimestamp() })
    return
  }
  if (isQuizLike(room.gameType)) await startQuizRound(room, round)
  else if (room.gameType === 'impostor') await startImpostorRound(room, round)
  else if (room.gameType === 'quemsou') await startQuemSouRound(room, round)
  else if (room.gameType === 'tecla') await startTeclaRound(room, round)
  else await startStopRound(room, round)
}

function timing(seconds: number) {
  const durationMs = seconds * 1000
  return {
    startedAt: serverTimestamp(),
    endsAt: Timestamp.fromMillis(serverNow() + durationMs),
    durationMs,
  }
}

/** Pausa antes de liberar as alternativas, para ninguém tocar sem querer na troca de tela. */
export const QUIZ_LEAD_MS = 3000
function quizTiming(seconds: number) {
  const durationMs = seconds * 1000
  const openAt = serverNow() + QUIZ_LEAD_MS
  return { startedAt: Timestamp.fromMillis(openAt), endsAt: Timestamp.fromMillis(openAt + durationMs), durationMs }
}

const TF_BY_ID = new Map(TF_STATEMENTS.map((t) => [t.id, t]))
const VERSES_BY_ID = new Map(VERSES.map((v) => [v.id, v]))

async function startQuizRound(room: Room, round: number) {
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

  const payload: QuizPayload = {
    kind: 'quiz',
    variant: type === 'verdade' ? 'verdade' : type === 'versiculo' ? 'versiculo' : 'quiz',
    questionId: qid,
    question,
    options,
    reformulated,
    reference,
  }
  const gr = `${room.game}:${round}`
  const batch = writeBatch(getDb())
  batch.set(doc(getDb(), 'rooms', room.code, 'secrets', gr), { correct, explain })
  batch.update(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    ...quizTiming(config.seconds),
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

/** Fecha a pergunta: calcula pontos e mostra a resposta certa. */
export async function revealQuiz(room: Room) {
  if (room.status !== 'playing') return
  const gr = roundKey(room)
  const db = getDb()
  const secret = await getDoc(doc(db, 'rooms', room.code, 'secrets', gr))
  const correct = secret.data()?.correct as number | undefined
  const explain = (secret.data()?.explain as string | undefined) ?? ''
  const answers = await getDocs(query(collection(db, 'rooms', room.code, 'quizAnswers'), where('gr', '==', gr)))

  const start = room.startedAt ?? (room.endsAt ?? serverNow()) - room.durationMs
  const total = Math.max(1, room.durationMs)
  const batch = writeBatch(db)
  answers.forEach((a) => {
    // 'estimate': a resposta do próprio anfitrião pode ainda estar pendente
    const v = a.data({ serverTimestamps: 'estimate' })
    const isCorrect = correct !== undefined && v.selectedOption === correct
    const elapsed = Math.max(0, (ms(v.answeredAt) ?? start + total) - start)
    const inTime = elapsed <= total + 1500 // tolerância para atraso de rede
    const points = isCorrect && inTime ? 500 + Math.round(500 * Math.max(0, 1 - elapsed / total)) : 0
    batch.update(a.ref, { isCorrect: isCorrect && inTime, points })
    if (points > 0) batch.update(doc(playersCol(room.code), v.playerId), { score: increment(points) })
  })
  batch.update(roomRef(room.code), {
    status: 'reveal',
    'currentPayload.correct': correct ?? -1,
    'currentPayload.explain': explain,
    endsAt: null,
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

async function startStopRound(room: Room, round: number) {
  const config = room.config as StopConfig
  const letter = config.letters?.[round - 1] ?? STOP_LETTERS[Math.floor(Math.random() * STOP_LETTERS.length)]
  // A roleta gira por alguns segundos antes de liberar a escrita; o tempo da rodada conta depois dela
  const rouletteUntil = serverNow() + ROULETTE_MS
  const payload: StopPayload = { kind: 'stop', letter, themes: config.themes, rouletteUntil }
  const durationMs = config.seconds * 1000
  await updateDoc(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    startedAt: serverTimestamp(),
    endsAt: Timestamp.fromMillis(rouletteUntil + durationMs),
    durationMs,
    updatedAt: serverTimestamp(),
  })
}

/** Tempo acabou: o anfitrião aperta o STOP pela sala. */
export async function hostTimeUp(room: Room) {
  if (room.status !== 'playing') return
  await updateDoc(roomRef(room.code), {
    status: 'stopping',
    'currentPayload.stoppedBy': '⏰ Tempo',
    endsAt: null,
    updatedAt: serverTimestamp(),
  })
}

/** Abre a votação e dispara a validação (IA ou local) em segundo plano. */
export async function openVoting(room: Room) {
  if (room.status !== 'stopping') return
  const config = room.config as StopConfig
  // Votação tema por tema: todo mundo avalia o mesmo tema ao mesmo tempo
  await updateDoc(roomRef(room.code), {
    status: 'voting',
    'currentPayload.voteIndex': 0,
    ...timing(config.votingSeconds),
    updatedAt: serverTimestamp(),
  })
  void runValidation(room).catch(() => {})
}

/** Passa para o próximo tema da votação (ou fecha a rodada no último). */
export async function nextVoteTheme(room: Room) {
  if (room.status !== 'voting') return
  const payload = room.currentPayload as StopPayload
  const config = room.config as StopConfig
  const next = (payload.voteIndex ?? 0) + 1
  if (next >= payload.themes.length) {
    await finalizeStopRound(room)
    return
  }
  await updateDoc(roomRef(room.code), {
    'currentPayload.voteIndex': next,
    ...timing(config.votingSeconds),
    updatedAt: serverTimestamp(),
  })
}

/** Valida palavras únicas (tema + palavra) e grava em rounds/{gr}.ai aos poucos. */
async function runValidation(room: Room) {
  const payload = room.currentPayload as StopPayload
  const config = room.config as StopConfig
  const gr = roundKey(room)
  const db = getDb()
  const snap = await getDocs(query(collection(db, 'rooms', room.code, 'stopAnswers'), where('gr', '==', gr)))

  const jobs = new Map<string, { theme: string; word: string }>()
  snap.forEach((d) => {
    const answers = (d.data().answers ?? {}) as Record<string, string>
    for (const [theme, word] of Object.entries(answers)) {
      const n = normalize(word)
      if (n) jobs.set(`${theme}|${n}`, { theme, word })
    }
  })

  const list = [...jobs.entries()].slice(0, 80)
  const roundRef = doc(db, 'rooms', room.code, 'rounds', gr)
  const CONCURRENCY = 2
  let idx = 0
  let pending: Record<string, AiVerdict> = {}

  const flush = async () => {
    if (!Object.keys(pending).length) return
    const toWrite = pending
    pending = {}
    await setDoc(roundRef, { ai: toWrite }, { merge: true }).catch(() => {})
  }

  const worker = async () => {
    while (idx < list.length) {
      const [key, job] = list[idx++]
      pending[key] = await validateStopWord(job.theme, payload.letter, job.word, config.useAI)
      if (Object.keys(pending).length >= 4) await flush()
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  await flush()
}

export async function finalizeStopRound(room: Room) {
  if (room.status !== 'voting') return
  const payload = room.currentPayload as StopPayload
  const gr = roundKey(room)
  const db = getDb()
  const [aSnap, vSnap, rSnap] = await Promise.all([
    getDocs(query(collection(db, 'rooms', room.code, 'stopAnswers'), where('gr', '==', gr))),
    getDocs(query(collection(db, 'rooms', room.code, 'stopVotes'), where('gr', '==', gr))),
    getDoc(doc(db, 'rooms', room.code, 'rounds', gr)),
  ])
  const answers = aSnap.docs.map((d) => ({ id: d.id, round: d.data().round, playerId: d.data().playerId, answers: d.data().answers ?? {} }))
  const votes = vSnap.docs.map((d) => ({ id: d.id, round: d.data().round, voterId: d.data().voterId, votes: d.data().votes ?? {} }))
  const ai = ((rSnap.data() as RoundDoc | undefined)?.ai ?? {}) as Record<string, AiVerdict>

  const results = scoreStopRound(payload.letter, payload.themes, answers, votes, ai)
  const totals = new Map<string, number>()
  for (const [key, r] of Object.entries(results)) {
    const pid = key.split('|')[0]
    totals.set(pid, (totals.get(pid) ?? 0) + r.points)
  }

  const batch = writeBatch(db)
  batch.set(doc(db, 'rooms', room.code, 'rounds', gr), { results }, { merge: true })
  for (const [pid, pts] of totals) {
    if (pts > 0) batch.update(doc(playersCol(room.code), pid), { score: increment(pts) })
  }
  batch.update(roomRef(room.code), { status: 'reveal', endsAt: null, updatedAt: serverTimestamp() })
  await batch.commit()
}

/** Quem venceu a partida atual (empates contam para todos; ninguém vence com 0 pontos). */
export function gameWinners(players: Player[]): string[] {
  const top = Math.max(0, ...players.map((p) => p.score))
  return top > 0 ? players.filter((p) => p.score === top).map((p) => p.id) : []
}

/** Placar da noite: pontos e vitórias de todas as partidas da sala, contando a atual. */
export function nightStandings(players: Player[], includeCurrent: boolean) {
  const winners = includeCurrent ? new Set(gameWinners(players)) : new Set<string>()
  return players
    .map((p) => ({
      player: p,
      total: (p.night ?? 0) + (includeCurrent ? p.score : 0),
      wins: (p.wins ?? 0) + (winners.has(p.id) ? 1 : 0),
    }))
    .sort((a, b) => b.total - a.total || b.wins - a.wins || a.player.joinedAt - b.player.joinedAt)
}

/** Volta ao lobby com placar zerado (jogar de novo). Os pontos vão para o placar da noite. */
export async function resetRoom(room: Room, players: Player[]) {
  const batch = writeBatch(getDb())
  const winners = new Set(gameWinners(players))
  for (const p of players) {
    batch.update(doc(playersCol(room.code), p.id), {
      score: 0,
      ...(p.score ? { night: increment(p.score) } : {}),
      ...(winners.has(p.id) ? { wins: increment(1) } : {}),
    })
  }
  batch.update(roomRef(room.code), {
    status: 'lobby',
    currentRound: 0,
    currentPayload: null,
    startedAt: null,
    endsAt: null,
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function finishNow(room: Room) {
  await updateDoc(roomRef(room.code), { status: 'finished', endsAt: null, updatedAt: serverTimestamp() })
}

// ---------------------------------------------------------------------
// Ações dos jogadores
// ---------------------------------------------------------------------
/** Marca "Estou pronto" para sair desta rodada. */
export async function setReady(room: Room, uid: string) {
  await updateDoc(doc(playersCol(room.code), uid), { readyFor: roundKey(room) })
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

export async function saveStopAnswers(room: Room, uid: string, answers: Record<string, string>) {
  const gr = roundKey(room)
  const clean: Record<string, string> = {}
  for (const [k, v] of Object.entries(answers)) clean[k] = v.trim().slice(0, 40)
  await setDoc(doc(getDb(), 'rooms', room.code, 'stopAnswers', `${gr}_${uid}`), {
    gr,
    round: room.currentRound,
    playerId: uid,
    answers: clean,
    updatedAt: serverTimestamp(),
  })
}

export async function pressStop(room: Room, nickname: string) {
  const ref = roomRef(room.code)
  await runTransaction(getDb(), async (tx) => {
    const s = await tx.get(ref)
    const d = s.data()
    if (!d || d.status !== 'playing' || d.currentRound !== room.currentRound) return
    tx.update(ref, { status: 'stopping', 'currentPayload.stoppedBy': nickname, updatedAt: serverTimestamp() })
  })
}

export async function saveVotes(
  room: Room,
  uid: string,
  votes: Record<string, StopResult>,
  confirmed: Record<string, boolean> = {},
) {
  const gr = roundKey(room)
  await setDoc(doc(getDb(), 'rooms', room.code, 'stopVotes', `${gr}_${uid}`), {
    gr,
    round: room.currentRound,
    voterId: uid,
    votes,
    confirmed, // temas em que a pessoa já tocou em "Avaliar"
    updatedAt: serverTimestamp(),
  })
}

// ---------------------------------------------------------------------
// Jogadas genéricas e cartas secretas (Impostor, Quem sou eu?)
// ---------------------------------------------------------------------
export function watchMoves(code: string, gr: string, cb: (m: MoveDoc[]) => void): Unsubscribe {
  const q = query(collection(getDb(), 'rooms', code, 'moves'), where('gr', '==', gr))
  return onSnapshot(q, (qs) => cb(qs.docs.map((d) => ({ id: d.id, playerId: d.data().playerId, data: d.data().data ?? {} }))))
}

export function watchMyCard(code: string, uid: string, cb: (c: Card | null) => void): Unsubscribe {
  return onSnapshot(
    doc(getDb(), 'rooms', code, 'cards', uid),
    (s) => cb((s.data() as Card | undefined) ?? null),
    () => cb(null),
  )
}

/** Grava (mesclando) a jogada deste jogador na rodada atual. */
export async function saveMove(room: Room, uid: string, data: Record<string, unknown>) {
  const gr = roundKey(room)
  await setDoc(
    doc(getDb(), 'rooms', room.code, 'moves', `${gr}_${uid}`),
    { gr, round: room.currentRound, playerId: uid, data, updatedAt: serverTimestamp() },
    { merge: true },
  )
}

function activeNow(players: Player[]) {
  const now = serverNow()
  return players.filter((p) => now - p.lastSeen < HOST_TIMEOUT_MS).sort((a, b) => a.joinedAt - b.joinedAt)
}

async function currentPlayers(code: string): Promise<Player[]> {
  const snap = await getDocs(playersCol(code))
  return snap.docs.map((d) => {
    const v = d.data({ serverTimestamps: 'estimate' })
    return { id: d.id, nickname: v.nickname, score: v.score ?? 0, joinedAt: ms(v.joinedAt) ?? 0, lastSeen: ms(v.lastSeen) ?? 0, avatar: v.avatar }
  })
}

// ----- Impostor -----
async function startImpostorRound(room: Room, round: number) {
  const config = room.config as ImpostorConfig
  const players = activeNow(await currentPlayers(room.code))
  const cats = config.categories.length ? config.categories : Object.keys(IMPOSTOR_WORDS)
  const category = cats[Math.floor(Math.random() * cats.length)]
  const usedKey = 'pcd.impostor.seen'
  let seen: string[] = []
  try {
    seen = JSON.parse(localStorage.getItem(usedKey) ?? '[]')
  } catch {
    /* ignora */
  }
  const options = IMPOSTOR_WORDS[category].filter((w) => !seen.includes(w))
  const list = options.length ? options : IMPOSTOR_WORDS[category]
  const word = list[Math.floor(Math.random() * list.length)]
  try {
    localStorage.setItem(usedKey, JSON.stringify([...seen, word].slice(-60)))
  } catch {
    /* ignora */
  }
  const impostor = players[Math.floor(Math.random() * players.length)]
  const gr = `${room.game}:${round}`
  const db = getDb()
  const batch = writeBatch(db)
  for (const p of players) {
    const card: Card = p.id === impostor.id ? { gr, role: 'impostor', category } : { gr, role: 'player', category, word }
    batch.set(doc(db, 'rooms', room.code, 'cards', p.id), card)
  }
  batch.set(doc(db, 'rooms', room.code, 'secrets', gr), { impostorId: impostor.id, word })
  const payload: ImpostorPayload = { kind: 'impostor', category }
  batch.update(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    ...timing(config.clueSeconds),
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function impostorOpenVoting(room: Room) {
  if (room.status !== 'playing') return
  const config = room.config as ImpostorConfig
  await updateDoc(roomRef(room.code), { status: 'voting', ...timing(config.voteSeconds), updatedAt: serverTimestamp() })
}

/** Conta os votos: se o mais votado for o impostor, a turma vence. */
export async function impostorFinalize(room: Room) {
  if (room.status !== 'voting') return
  const gr = roundKey(room)
  const db = getDb()
  const [sec, movesSnap] = await Promise.all([
    getDoc(doc(db, 'rooms', room.code, 'secrets', gr)),
    getDocs(query(collection(db, 'rooms', room.code, 'moves'), where('gr', '==', gr))),
  ])
  const impostorId = sec.data()?.impostorId as string
  const word = sec.data()?.word as string
  const tally = new Map<string, number>()
  const votes = new Map<string, string>()
  movesSnap.forEach((d) => {
    const v = d.data().data?.vote as string | undefined
    if (v) {
      votes.set(d.data().playerId, v)
      tally.set(v, (tally.get(v) ?? 0) + 1)
    }
  })
  const sorted = [...tally.entries()].sort((a, b) => b[1] - a[1])
  const top = sorted[0]
  const tie = sorted.length > 1 && sorted[1][1] === top?.[1]
  const caught = !!top && !tie && top[0] === impostorId

  const players = await currentPlayers(room.code)
  const batch = writeBatch(db)
  for (const p of players) {
    let pts = 0
    if (p.id === impostorId) pts = caught ? 0 : 300
    else pts = (caught ? 100 : 0) + (votes.get(p.id) === impostorId ? 50 : 0)
    if (pts) batch.update(doc(playersCol(room.code), p.id), { score: increment(pts) })
  }
  batch.update(roomRef(room.code), {
    status: 'reveal',
    'currentPayload.word': word,
    'currentPayload.impostorId': impostorId,
    'currentPayload.caught': caught,
    endsAt: null,
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

// ----- Quem sou eu? -----
async function startQuemSouRound(room: Room, round: number) {
  const config = room.config as QuemSouConfig
  const players = activeNow(await currentPlayers(room.code))
  const guesser = players[(round - 1) % players.length]
  const usedKey = 'pcd.quemsou.seen'
  let seen: string[] = []
  try {
    seen = JSON.parse(localStorage.getItem(usedKey) ?? '[]')
  } catch {
    /* ignora */
  }
  const fresh = CHARACTERS.filter((c) => !seen.includes(c.id))
  const list = fresh.length ? fresh : CHARACTERS
  const ch = list[Math.floor(Math.random() * list.length)]
  try {
    localStorage.setItem(usedKey, JSON.stringify([...seen, ch.id].slice(-40)))
  } catch {
    /* ignora */
  }
  const gr = `${room.game}:${round}`
  const db = getDb()
  const batch = writeBatch(db)
  for (const p of players) {
    const card: Card = p.id === guesser.id ? { gr, role: 'guesser' } : { gr, role: 'helper', character: ch.name, tip: ch.tip }
    batch.set(doc(db, 'rooms', room.code, 'cards', p.id), card)
  }
  batch.set(doc(db, 'rooms', room.code, 'secrets', gr), { characterId: ch.id })
  const payload: QuemSouPayload = { kind: 'quemsou', guesserId: guesser.id }
  batch.update(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    ...timing(config.seconds),
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

/** Confere um palpite contra o nome e apelidos do personagem. */
export function guessMatches(guess: string, characterId: string): boolean {
  const ch = CHARACTERS_BY_ID.get(characterId)
  if (!ch) return false
  const g = normalize(guess).replace(/[^a-z ]/g, '').trim()
  if (!g) return false
  return [normalize(ch.name), ...ch.aliases].some((a) => a === g)
}

/** Fecha a rodada do Quem sou eu? (acertou, desistiu, errou demais ou acabou o tempo). */
export async function quemSouFinalize(room: Room, right: boolean) {
  if (room.status !== 'playing') return
  const payload = room.currentPayload as QuemSouPayload
  const gr = roundKey(room)
  const db = getDb()
  const sec = await getDoc(doc(db, 'rooms', room.code, 'secrets', gr))
  const ch = CHARACTERS_BY_ID.get(sec.data()?.characterId as string)
  const left = Math.max(0, (room.endsAt ?? serverNow()) - serverNow())
  const points = right ? 300 + Math.round(700 * (left / Math.max(1, room.durationMs))) : 0
  const batch = writeBatch(db)
  if (points) batch.update(doc(playersCol(room.code), payload.guesserId), { score: increment(points) })
  if (right) {
    // quem respondeu as perguntas também ganha um pouco
    const movesSnap = await getDocs(query(collection(db, 'rooms', room.code, 'moves'), where('gr', '==', gr)))
    movesSnap.forEach((d) => {
      const pid = d.data().playerId as string
      if (pid !== payload.guesserId && Object.keys(d.data().data?.answers ?? {}).length) {
        batch.update(doc(playersCol(room.code), pid), { score: increment(50) })
      }
    })
  }
  batch.update(roomRef(room.code), {
    status: 'reveal',
    'currentPayload.character': ch?.name ?? '?',
    'currentPayload.guessedRight': right,
    'currentPayload.points': points,
    endsAt: null,
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

/** Só o anfitrião consegue ler o segredo; usado pelo motor dele. */
export async function quemSouSecret(room: Room): Promise<string | null> {
  const s = await getDoc(doc(getDb(), 'rooms', room.code, 'secrets', roundKey(room)))
  return (s.data()?.characterId as string) ?? null
}

export function friendlyError(e: unknown): string {
  if (e instanceof GameError) return e.message
  const code = (e as { code?: string })?.code ?? ''
  if (code.includes('permission-denied')) return 'Ação não permitida agora (a rodada pode ter mudado).'
  if (code.includes('unavailable') || code.includes('network')) return 'Sem conexão. Tentando de novo…'
  if (code.includes('operation-not-allowed') || code.includes('admin-restricted'))
    return 'Ative o login Anônimo no Firebase Authentication.'
  const msg = (e as Error)?.message ?? ''
  if (msg.includes('não configurado')) return 'Firebase não configurado: preencha o arquivo .env.'
  return 'Algo deu errado. Tente de novo.'
}


// ─── Stop Relâmpago ──────────────────────────────────────────────────────────
/** Letras do Stop Relâmpago (as difíceis ficam de fora). */
export const TECLA_LETTERS = STOP_LETTERS
export const TECLA_PLAY_POINTS = 10
export const TECLA_WIN_POINTS = 200
export const TECLA_SURVIVE_POINTS = 100
/** Segundos para contestar a última palavra antes de fechar a rodada. */
export const TECLA_CLOSING_MS = 6000

/** A rodada vai acabar: abre uma janela curta para alguém marcar "Não vale". */
async function teclaStartClosing(room: Room, p: TeclaPayload, reason: 'last' | 'letters') {
  const lastValid = [...p.plays].reverse().find((x) => !x.vetoed)
  if (!lastValid) {
    await teclaFinalize(room, p, reason)
    return
  }
  const at = serverNow()
  await updateDoc(roomRef(room.code), {
    currentPayload: { ...p, closing: reason, current: '' },
    startedAt: Timestamp.fromMillis(at),
    endsAt: Timestamp.fromMillis(at + TECLA_CLOSING_MS),
    durationMs: TECLA_CLOSING_MS,
    updatedAt: serverTimestamp(),
  })
}

/** Fim da janela de contestação: fecha a rodada. */
export async function teclaCloseRound(room: Room) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as TeclaPayload
  if (!p.closing) return
  const { closing, ...rest } = p
  await teclaFinalize(room, { ...rest, current: '' }, closing)
}

async function startTeclaRound(room: Room, round: number) {
  const config = room.config as TeclaConfig
  const players = activeNow(await currentPlayers(room.code))
  const ids = players.map((p) => p.id)
  // Quem começa muda a cada rodada
  const shift = ids.length ? (round - 1) % ids.length : 0
  const order = [...ids.slice(shift), ...ids.slice(0, shift)]
  const theme = config.sequence?.[round - 1] ?? config.themes[(round - 1) % Math.max(1, config.themes.length)] ?? 'Nome'
  const payload: TeclaPayload = {
    kind: 'tecla',
    theme,
    order,
    alive: [...order],
    out: [],
    turn: 0,
    current: order[0] ?? '',
    used: [],
    plays: [],
  }
  await updateDoc(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    ...teclaTiming(config.seconds, true),
    updatedAt: serverTimestamp(),
  })
}

/** A primeira vez da rodada ganha uns segundos a mais para todos verem o tema. */
function teclaTiming(seconds: number, first = false) {
  const durationMs = seconds * 1000
  const openAt = serverNow() + (first ? QUIZ_LEAD_MS : 0)
  return { startedAt: Timestamp.fromMillis(openAt), endsAt: Timestamp.fromMillis(openAt + durationMs), durationMs }
}

function nextInOrder(p: TeclaPayload, alive: string[], from: string): string {
  const start = p.order.indexOf(from)
  for (let i = 1; i <= p.order.length; i++) {
    const id = p.order[(start + i) % p.order.length]
    if (alive.includes(id)) return id
  }
  return alive[0] ?? ''
}

/** Primeira letra "de verdade" de uma palavra (sem acento). */
export function firstLetter(word: string): string {
  return normalize(word).replace(/[^a-z]/g, '').charAt(0).toUpperCase()
}

/** Anfitrião registra a jogada da vez e passa para o próximo. */
export async function teclaApplyPlay(room: Room, data: { letter?: unknown; word?: unknown }) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as TeclaPayload
  if (p.closing) return
  const config = room.config as TeclaConfig
  const letter = String(data.letter ?? '').toUpperCase()
  const word = String(data.word ?? '').trim().slice(0, 30)
  if (!TECLA_LETTERS.includes(letter) || p.used.includes(letter)) return
  if (word && firstLetter(word) !== letter) return
  const play: TeclaPlay = { turn: p.turn, playerId: p.current, letter, word }
  const used = [...p.used, letter]
  const plays = [...p.plays, play]
  if (used.length >= TECLA_LETTERS.length) {
    await teclaStartClosing(room, { ...p, used, plays }, 'letters')
    return
  }
  const current = nextInOrder(p, p.alive, p.current)
  await updateDoc(roomRef(room.code), {
    currentPayload: { ...p, used, plays, turn: p.turn + 1, current },
    ...teclaTiming(config.seconds),
    updatedAt: serverTimestamp(),
  })
}

/** Tempo da vez acabou: o jogador da vez sai da rodada. */
export async function teclaTimeout(room: Room) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as TeclaPayload
  if (p.closing) return
  const config = room.config as TeclaConfig
  const alive = p.alive.filter((id) => id !== p.current)
  const out = [...p.out, p.current]
  if ((alive.length <= 1 && p.order.length > 1) || !alive.length) {
    await teclaStartClosing(room, { ...p, alive, out }, 'last')
    return
  }
  const current = nextInOrder(p, alive, p.current)
  await updateDoc(roomRef(room.code), {
    currentPayload: { ...p, alive, out, turn: p.turn + 1, current },
    ...teclaTiming(config.seconds),
    updatedAt: serverTimestamp(),
  })
}

/** A turma não aceitou a palavra: quem jogou sai e a letra volta. */
export async function teclaVeto(room: Room, turn: number) {
  if (room.status !== 'playing') return
  const p = room.currentPayload as TeclaPayload
  const play = p.plays.find((x) => x.turn === turn)
  if (!play || play.vetoed) return
  const plays = p.plays.map((x) => (x.turn === turn ? { ...x, vetoed: true } : x))
  const used = p.used.filter((l) => l !== play.letter)
  const alive = p.alive.filter((id) => id !== play.playerId)
  const out = p.alive.includes(play.playerId) ? [...p.out, play.playerId] : p.out
  if (alive.length <= 1 && p.order.length > 1) {
    // Sobrou só um (ou ninguém): fecha a rodada sem nova janela
    const { closing: _c, ...rest } = p
    await teclaFinalize(room, { ...rest, alive, out, used, plays, current: '' }, 'last')
    return
  }
  if (p.closing) {
    // A palavra derrubada liberou a letra e ainda há gente: o jogo continua
    const { closing: _c, ...rest } = p
    const current = nextInOrder(p, alive, play.playerId)
    await updateDoc(roomRef(room.code), {
      currentPayload: { ...rest, alive, out, used, plays, current, turn: p.turn + 1 },
      ...teclaTiming((room.config as TeclaConfig).seconds),
      updatedAt: serverTimestamp(),
    })
    return
  }
  let current = p.current
  const extra: Record<string, unknown> = {}
  if (current === play.playerId || !alive.includes(current)) {
    current = nextInOrder(p, alive, play.playerId)
    Object.assign(extra, teclaTiming((room.config as TeclaConfig).seconds))
  }
  await updateDoc(roomRef(room.code), {
    currentPayload: { ...p, alive, out, used, plays, current, turn: current === p.current ? p.turn : p.turn + 1 },
    ...extra,
    updatedAt: serverTimestamp(),
  })
}

async function teclaFinalize(room: Room, p: TeclaPayload, reason: 'last' | 'letters') {
  const db = getDb()
  const batch = writeBatch(db)
  const gain = new Map<string, number>()
  for (const play of p.plays) if (!play.vetoed) gain.set(play.playerId, (gain.get(play.playerId) ?? 0) + TECLA_PLAY_POINTS)
  const winners = p.order.length > 1 || reason === 'letters' ? p.alive : []
  const bonus = reason === 'last' ? TECLA_WIN_POINTS : TECLA_SURVIVE_POINTS
  for (const id of winners) gain.set(id, (gain.get(id) ?? 0) + bonus)
  const present = new Set((await currentPlayers(room.code)).map((x) => x.id))
  for (const [id, pts] of gain) if (pts && present.has(id)) batch.update(doc(playersCol(room.code), id), { score: increment(pts) })
  batch.update(roomRef(room.code), {
    status: 'reveal',
    currentPayload: { ...p, winners, reason },
    endsAt: null,
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}
