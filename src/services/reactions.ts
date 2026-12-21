import { collection, doc, onSnapshot, serverTimestamp, setDoc, Timestamp, type Unsubscribe } from 'firebase/firestore'
import { getDb } from '../lib/firebase'
import { serverNow } from './gameService'

export const REACTIONS = ['😂', '🔥', '👏', '😱', '🙏', '🤯'] as const

export interface Reaction {
  key: string // único por envio
  playerId: string
  emoji: string
}

/** Um documento por jogador (rooms/{code}/reactions/{uid}); cada envio sobrescreve o anterior. */
export async function sendReaction(code: string, uid: string, emoji: string, n: number) {
  await setDoc(doc(getDb(), 'rooms', code, 'reactions', uid), { emoji, n, at: serverTimestamp() })
}

/** Avisa cada reação nova de outros jogadores (as antigas, de quando entrou, são ignoradas). */
export function watchReactions(code: string, uid: string, cb: (r: Reaction) => void): Unsubscribe {
  return onSnapshot(
    collection(getDb(), 'rooms', code, 'reactions'),
    (qs) => {
      for (const ch of qs.docChanges()) {
        if (ch.type === 'removed' || ch.doc.id === uid) continue
        const v = ch.doc.data({ serverTimestamps: 'estimate' })
        const at = v.at instanceof Timestamp ? v.at.toMillis() : 0
        if (!at || serverNow() - at > 6000 || typeof v.emoji !== 'string') continue
        cb({ key: `${ch.doc.id}:${v.n}:${at}`, playerId: ch.doc.id, emoji: v.emoji })
      }
    },
    () => {
      /* regras antigas: sem reações dos outros, o resto do jogo segue */
    },
  )
}
