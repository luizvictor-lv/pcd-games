import { collection, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { CHARACTERS, CHARACTERS_BY_ID } from '@/games/quemsou/data'
import { serverNow } from '@/lib/clock'
import { getDb } from '@/lib/firebase'
import { normalize } from '@/lib/text'
import { addPoints, fetchOnlinePlayers } from '@/services/players'
import { roomRef, roundKey } from '@/services/refs'
import { timing } from '@/services/timing'
import type { CardDoc, Player, QuemSouConfig, QuemSouPayload, Room } from '@/types'

export function defaultQuemSouConfig(): QuemSouConfig {
  return { rounds: 6, seconds: 120 }
}

// ----- Quem sou eu? -----
export async function startQuemSouRound(room: Room, round: number) {
  const config = room.config as QuemSouConfig
  const players = await fetchOnlinePlayers(room.code)
  const guesser = players[(round - 1) % players.length]
  if (!guesser) throw new Error('Ninguém na sala para sortear')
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
    const card: CardDoc = p.id === guesser.id ? { gr, role: 'guesser' } : { gr, role: 'helper', character: ch.name, tip: ch.tip }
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
export async function quemSouFinalize(room: Room, right: boolean, players: Player[]) {
  if (room.status !== 'playing') return
  const payload = room.currentPayload as QuemSouPayload
  const gr = roundKey(room)
  const db = getDb()
  const sec = await getDoc(doc(db, 'rooms', room.code, 'secrets', gr))
  const ch = CHARACTERS_BY_ID.get(sec.data()?.characterId as string)
  const left = Math.max(0, (room.endsAt ?? serverNow()) - serverNow())
  const points = right ? 300 + Math.round(700 * (left / Math.max(1, room.durationMs))) : 0
  const batch = writeBatch(db)
  const totals = new Map([[payload.guesserId, points]])
  if (right) {
    // quem respondeu as perguntas também ganha um pouco
    const movesSnap = await getDocs(query(collection(db, 'rooms', room.code, 'moves'), where('gr', '==', gr)))
    movesSnap.forEach((d) => {
      const pid = d.data().playerId as string
      if (pid !== payload.guesserId && Object.keys(d.data().data?.answers ?? {}).length) {
        totals.set(pid, 50)
      }
    })
  }
  addPoints(batch, room.code, players, totals)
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
