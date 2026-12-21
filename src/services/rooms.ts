import {
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { serverNow } from '@/lib/clock'
import { ensureUser, getDb } from '@/lib/firebase'
import { normalize } from '@/lib/text'
import { GameError } from '@/services/errors'
import { gameWinners } from '@/services/players'
import { ONLINE_TIMEOUT_MS, onlinePlayers } from '@/services/presence'
import { clearSession, myAvatar, saveSession } from '@/services/profile'
import { ms, playersCol, roomRef } from '@/services/refs'
import { toRoom } from '@/services/watch'
import type { GameType, Player, Room, Session } from '@/types'

export const MAX_PLAYERS = 20

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function randomCode(): string {
  let c = ''
  for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  return c
}

function cleanNick(n: string): string {
  const v = n.replace(/\s+/g, ' ').trim().slice(0, 20)
  if (!v) throw new GameError('Digite um apelido.')
  return v
}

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
    if (players.size >= MAX_PLAYERS) throw new GameError(`Sala cheia (máximo ${MAX_PLAYERS} jogadores).`)
    const same = players.docs.filter((p) => normalize(p.data().nickname ?? '') === normalize(nick))
    // Mesmo apelido de alguém que sumiu (trocou de navegador, limpou o app…): pode voltar no lugar dele.
    // O anfitrião junta os pontos do lugar antigo no novo (mergeReturningSeats).
    const now = serverNow()
    const busy = same.some((p) => now - (ms(p.data().lastSeen) ?? 0) < RECLAIM_AFTER_MS)
    if (busy) throw new GameError('Esse apelido já está na sala. Escolha outro. Se for você em outro celular, tente de novo em 1 minuto.')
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
export const RECLAIM_AFTER_MS = ONLINE_TIMEOUT_MS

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
      // Passa o comando para quem está na sala agora, não para quem já sumiu
      const next = onlinePlayers(others)[0] ?? others[0]
      await updateDoc(roomRef(session.code), { hostUid: next.id, updatedAt: serverTimestamp() })
    }
    await deleteDoc(doc(playersCol(session.code), session.uid))
  } catch {
    /* sair nunca deve travar o app */
  }
}

export async function updateConfig(code: string, config: Room['config']) {
  await updateDoc(roomRef(code), { config, updatedAt: serverTimestamp() })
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
