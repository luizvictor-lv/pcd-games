import { doc, getDocs, increment, updateDoc, type Transaction, type WriteBatch } from 'firebase/firestore'
import { onlinePlayers } from '@/services/presence'
import { ms, playersCol, roundKey } from '@/services/refs'
import type { Player, Room } from '@/types'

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

/** Marca "Estou pronto" para sair desta rodada. */
export async function setReady(room: Room, uid: string) {
  await updateDoc(doc(playersCol(room.code), uid), { readyFor: roundKey(room) })
}

/** Pessoas na sala agora, direto do servidor. Usado ao sortear papéis e vezes. */
export async function fetchOnlinePlayers(code: string): Promise<Player[]> {
  return onlinePlayers(await currentPlayers(code))
}

export async function currentPlayers(code: string): Promise<Player[]> {
  const snap = await getDocs(playersCol(code))
  return snap.docs.map((d) => {
    const v = d.data({ serverTimestamps: 'estimate' })
    return { id: d.id, nickname: v.nickname, score: v.score ?? 0, joinedAt: ms(v.joinedAt) ?? 0, lastSeen: ms(v.lastSeen) ?? 0, avatar: v.avatar }
  })
}

/**
 * Soma pontos numa gravação em lote. Quem saiu da sala é ignorado:
 * atualizar um jogador que não existe mais derruba o lote inteiro e trava a partida.
 * SEMPRE use esta função para pontuar (o `closeRound` já usa).
 */
export function addPoints(batch: WriteBatch | Transaction, code: string, players: Player[], points: Map<string, number>) {
  const present = new Set(players.map((p) => p.id))
  for (const [id, pts] of points) {
    if (pts > 0 && present.has(id)) (batch as WriteBatch).update(doc(playersCol(code), id), { score: increment(pts) })
  }
}
