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
import { normalize, STOP_LETTERS } from '../data/stopData'
import { generateQuiz, reformulateQuiz, validateStopWord, type GeneratedQuestion } from './aiService'
import { scoreStopRound } from './scoring'
export { scoreStopRound }
import type {
  AiVerdict,
  GameType,
  Player,
  QuizAnswer,
  QuizConfig,
  QuizPayload,
  Room,
  RoundDoc,
  Session,
  StopAnswerDoc,
  StopConfig,
  StopPayload,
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
export function defaultStopConfig(themes: string[]): StopConfig {
  return { rounds: 5, seconds: 90, votingSeconds: 25, themes, useAI: true }
}

function cleanNick(n: string): string {
  const v = n.replace(/\s+/g, ' ').trim().slice(0, 20)
  if (!v) throw new GameError('Digite um apelido.')
  return v
}

export async function createRoom(gameType: GameType, config: QuizConfig | StopConfig, nickname: string): Promise<Session> {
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
    const taken = players.docs.some((p) => normalize(p.data().nickname ?? '') === normalize(nick))
    if (taken) throw new GameError('Esse apelido já está na sala. Escolha outro.')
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
export async function updateConfig(code: string, config: QuizConfig | StopConfig) {
  await updateDoc(roomRef(code), { config, updatedAt: serverTimestamp() })
}

/** Começa uma nova partida a partir do lobby. */
// Perguntas já vistas neste aparelho (para não repetir entre salas diferentes)
const SEEN_KEY = 'pcd.quiz.seen'
function seenOnDevice(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
  } catch {
    return []
  }
}
function rememberSeen(ids: string[]) {
  try {
    const all = [...seenOnDevice().filter((id) => !ids.includes(id)), ...ids].slice(-400)
    localStorage.setItem(SEEN_KEY, JSON.stringify(all))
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

/** Monta o baralho do quiz: perguntas novas da IA + perguntas do jogo que ainda não saíram. */
async function buildQuizDeck(room: Room, c: QuizConfig): Promise<{ deck: string[]; used: string[]; rounds: number }> {
  const level = c.level ?? 'misto'
  const pool = QUIZ_QUESTIONS.filter((q) => level === 'misto' || q.level === level)
  const used = new Set([...(c.used ?? []), ...seenOnDevice()])

  // 1) Perguntas inéditas da IA (até metade+ da partida); se falhar, segue só com as locais
  let fresh: BankQuestion[] = []
  if (c.useAI) {
    const want = Math.min(15, Math.max(5, Math.ceil(c.rounds * 0.6)))
    const bank = await loadBank(room.code)
    const avoid = [...Object.values(bank).map((q) => q.question), ...pool.filter((q) => used.has(q.id)).map((q) => q.question)]
    const gen = await generateQuiz(level, want, avoid)
    const stamp = Date.now().toString(36)
    fresh = gen.map((q, i) => ({ ...q, id: `ai-${stamp}-${i}`, level }))
    if (fresh.length) {
      const merged = { ...bank, ...Object.fromEntries(fresh.map((q) => [q.id, q])) }
      bankCache.set(room.code, merged)
      await setDoc(doc(getDb(), 'rooms', room.code, 'secrets', 'bank'), { questions: merged }).catch(() => {})
    }
  }

  // 2) Completa com as do jogo que ainda não saíram; se acabarem, recomeça o ciclo
  const unseen = shuffle(pool.filter((q) => !used.has(q.id)).map((q) => q.id))
  const seenAgain = shuffle(pool.filter((q) => used.has(q.id)).map((q) => q.id))
  const localNeeded = Math.max(0, c.rounds - fresh.length)
  const local = [...unseen, ...seenAgain].slice(0, localNeeded)
  const deck = shuffle([...fresh.map((q) => q.id), ...local])
  const rounds = Math.min(c.rounds, deck.length)

  // Se o ciclo acabou, zera a lista de usadas da sala
  const cycleDone = unseen.length < localNeeded
  const roomUsed = cycleDone ? local : [...(c.used ?? []), ...local]
  rememberSeen(local)
  return { deck: deck.slice(0, rounds), used: roomUsed.slice(-300), rounds }
}

/** Começa uma nova partida a partir do lobby. */
export async function startGame(room: Room) {
  const game = room.game + 1
  let config: QuizConfig | StopConfig
  if (room.gameType === 'quiz') {
    const c = room.config as QuizConfig
    const { deck, used, rounds } = await buildQuizDeck(room, c)
    config = { ...c, rounds, deck, used }
  } else {
    const c = room.config as StopConfig
    const rounds = Math.min(c.rounds, STOP_LETTERS.length)
    config = { ...c, rounds, letters: shuffle(STOP_LETTERS).slice(0, rounds) }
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
  if (room.gameType === 'quiz') await startQuizRound(room, round)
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

async function startQuizRound(room: Room, round: number) {
  const config = room.config as QuizConfig
  const qid = config.deck?.[round - 1]
  const fromAI = !!qid && qid.startsWith('ai-')
  const aiQ = fromAI ? (await loadBank(room.code))[qid!] : undefined
  const q: { question: string; options: string[]; reference?: string; id?: string } =
    aiQ ?? (qid ? QUESTIONS_BY_ID.get(qid) : undefined) ?? QUIZ_QUESTIONS[Math.floor(Math.random() * QUIZ_QUESTIONS.length)]

  const order = shuffle(q.options.map((_, i) => i))
  const options = order.map((i) => q.options[i])
  const correct = order.indexOf(0)

  let question = q.question
  let reformulated = false
  if (config.useAI && !aiQ) {
    const r = await reformulateQuiz(q.question, options, correct)
    if (r) {
      question = r
      reformulated = true
    }
  }

  const payload: QuizPayload = { kind: 'quiz', questionId: q.id ?? qid ?? '', question, options, reformulated, reference: q.reference ?? '' }
  const gr = `${room.game}:${round}`
  const batch = writeBatch(getDb())
  batch.set(doc(getDb(), 'rooms', room.code, 'secrets', gr), { correct })
  batch.update(roomRef(room.code), {
    status: 'playing',
    currentRound: round,
    currentPayload: payload,
    ...timing(config.seconds),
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
  const answers = await getDocs(query(collection(db, 'rooms', room.code, 'quizAnswers'), where('gr', '==', gr)))

  const start = room.startedAt ?? (room.endsAt ?? serverNow()) - room.durationMs
  const total = Math.max(1, room.durationMs)
  const batch = writeBatch(db)
  answers.forEach((a) => {
    // 'estimate': a resposta do próprio anfitrião pode ainda estar pendente
    const v = a.data({ serverTimestamps: 'estimate' })
    const isCorrect = correct !== undefined && v.selectedOption === correct
    const elapsed = (ms(v.answeredAt) ?? start + total) - start
    const inTime = elapsed <= total + 1500 // tolerância para atraso de rede
    const points = isCorrect && inTime ? 500 + Math.round(500 * Math.max(0, 1 - elapsed / total)) : 0
    batch.update(a.ref, { isCorrect: isCorrect && inTime, points })
    if (points > 0) batch.update(doc(playersCol(room.code), v.playerId), { score: increment(points) })
  })
  batch.update(roomRef(room.code), {
    status: 'reveal',
    'currentPayload.correct': correct ?? -1,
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

/** Volta ao lobby com placar zerado (jogar de novo). */
export async function resetRoom(room: Room, players: Player[]) {
  const batch = writeBatch(getDb())
  for (const p of players) batch.update(doc(playersCol(room.code), p.id), { score: 0 })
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
