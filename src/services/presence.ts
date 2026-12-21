import { doc, getDocFromServer, serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore'
import { serverNow, setClockOffset } from '@/lib/clock'
import { ms, playersCol, roomRef } from '@/services/refs'
import type { Player, Room, Session } from '@/types'

/**
 * Presença: quem está na sala e quem comanda.
 *
 * Cada sinal grava o jogador, e TODOS os celulares da sala leem essa mudança
 * (8 pessoas = 8 leituras por sinal). Por isso só o anfitrião avisa com frequência;
 * os outros avisam pouco e, ao sair da tela, já deixam o sinal "quase vencido".
 */

/** Sem sinal do anfitrião por mais que isso, outra pessoa assume (as regras do Firestore exigem 30 s). */
export const HOST_TIMEOUT_MS = 30_000
export const HOST_BEAT_MS = 12_000

/** Sem sinal por mais que isso, o jogo não espera mais pela pessoa. */
export const ONLINE_TIMEOUT_MS = 90_000
export const PLAYER_BEAT_MS = 40_000
/** Quem sai da tela do jogo deixa de ser esperado depois deste tempo. */
export const AWAY_GRACE_MS = 30_000

const CLOCK_SYNC_MS = 10 * 60_000
let lastClockSync = 0

export function isOnline(p: Player, now = serverNow()): boolean {
  return now - p.lastSeen < ONLINE_TIMEOUT_MS
}

/** Pessoas na sala agora, por ordem de chegada. */
export function onlinePlayers(players: Player[], now = serverNow()): Player[] {
  return players.filter((p) => isOnline(p, now)).sort((a, b) => a.joinedAt - b.joinedAt)
}

const myRef = (s: Session) => doc(playersCol(s.code), s.uid)

/** "Estou aqui". De vez em quando aproveita para acertar o relógio com o servidor. */
export async function sendBeat(session: Session) {
  const t0 = Date.now()
  await updateDoc(myRef(session), { lastSeen: serverTimestamp() })
  if (lastClockSync && t0 - lastClockSync < CLOCK_SYNC_MS) return
  const sent = Date.now()
  try {
    const snap = await getDocFromServer(myRef(session))
    const server = ms(snap.data()?.lastSeen)
    if (!server) return
    // O servidor carimbou a hora entre o envio e a confirmação
    setClockOffset(server - (t0 + sent) / 2)
    lastClockSync = sent
  } catch {
    /* mantém o acerto anterior */
  }
}

/** Saiu da tela do jogo: o sinal vence logo, sem precisar de avisos frequentes. */
export async function sendAway(session: Session) {
  await updateDoc(myRef(session), { lastSeen: Timestamp.fromMillis(serverNow() - ONLINE_TIMEOUT_MS + AWAY_GRACE_MS) })
}

/** O anfitrião sumiu? */
export function hostIsGone(room: Room, players: Player[], now = serverNow()): boolean {
  const host = players.find((p) => p.id === room.hostUid)
  return !host || now - host.lastSeen > HOST_TIMEOUT_MS
}

/** Posição na fila para assumir (0 = o próximo). */
export function takeoverRank(uid: string, room: Room, players: Player[], now = serverNow()): number {
  const line = players
    .filter((p) => p.id !== room.hostUid && (p.id === uid || isOnline(p, now)))
    .sort((a, b) => a.joinedAt - b.joinedAt)
  return line.findIndex((p) => p.id === uid)
}

/** Assume a sala. Avisa que está presente antes, para ninguém achar que o novo anfitrião também sumiu. */
export async function takeOver(session: Session) {
  await sendBeat(session)
  await updateDoc(roomRef(session.code), { hostUid: session.uid, updatedAt: serverTimestamp() })
}
