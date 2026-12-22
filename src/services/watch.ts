import { collection, doc, onSnapshot, query, where, type DocumentData, type DocumentSnapshot, type Unsubscribe } from 'firebase/firestore'
import { getDb } from '@/lib/firebase'
import { ms, playersCol, roomRef, snapData } from '@/services/refs'
import type { CardDoc, MoveDoc, Player, QuizAnswer, Room, RoundDoc, StopAnswerDoc, StopVoteDoc } from '@/types'

export function toRoom(s: DocumentSnapshot<DocumentData>): Room | null {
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
    ownerUid: d.ownerUid,
    configs: d.configs ?? {},
    removed: d.removed ?? {},
    createdAt: ms(d.createdAt) ?? 0,
  }
}

/** Escuta só o documento de uma pessoa (economiza leituras). */
const only = (field: string, uid?: string) => (uid ? [where(field, '==', uid)] : [])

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

export function watchQuizAnswers(code: string, gr: string, cb: (a: QuizAnswer[]) => void, onlyUid?: string): Unsubscribe {
  const q = query(collection(getDb(), 'rooms', code, 'quizAnswers'), where('gr', '==', gr), ...only('playerId', onlyUid))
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
        }
      }),
    ),
  )
}

export function watchStopAnswers(code: string, gr: string, cb: (a: StopAnswerDoc[]) => void, onlyUid?: string): Unsubscribe {
  const q = query(collection(getDb(), 'rooms', code, 'stopAnswers'), where('gr', '==', gr), ...only('playerId', onlyUid))
  return onSnapshot(q, (qs) =>
    cb(qs.docs.map((d) => ({ id: d.id, round: d.data().round, playerId: d.data().playerId, answers: d.data().answers ?? {} }))),
  )
}

export function watchStopVotes(code: string, gr: string, cb: (v: StopVoteDoc[]) => void, onlyUid?: string): Unsubscribe {
  const q = query(collection(getDb(), 'rooms', code, 'stopVotes'), where('gr', '==', gr), ...only('voterId', onlyUid))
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

export function watchMoves(code: string, gr: string, cb: (m: MoveDoc[]) => void, onlyUids?: string[]): Unsubscribe {
  const q = query(collection(getDb(), 'rooms', code, 'moves'), where('gr', '==', gr), ...(onlyUids ? [where('playerId', 'in', onlyUids)] : []))
  return onSnapshot(q, (qs) => cb(qs.docs.map((d) => ({ id: d.id, playerId: d.data().playerId, data: d.data().data ?? {} }))))
}

export function watchMyCard(code: string, uid: string, cb: (c: CardDoc | null) => void): Unsubscribe {
  return onSnapshot(
    doc(getDb(), 'rooms', code, 'cards', uid),
    (s) => cb((s.data() as CardDoc | undefined) ?? null),
    () => cb(null),
  )
}
