import type { GameType } from '@/types'

/** Começa uma nova partida a partir do lobby. */
// Itens já vistos neste aparelho (para não repetir entre salas diferentes)
const seenKey = (t: GameType) => (t === 'quiz' ? 'pcd.quiz.seen' : `pcd.${t}.seen`)

export function seenOnDevice(t: GameType): string[] {
  try {
    return JSON.parse(localStorage.getItem(seenKey(t)) ?? '[]')
  } catch {
    return []
  }
}

export function rememberSeen(t: GameType, ids: string[]) {
  try {
    const all = [...seenOnDevice(t).filter((id) => !ids.includes(id)), ...ids].slice(-400)
    localStorage.setItem(seenKey(t), JSON.stringify(all))
  } catch {
    /* ignora */
  }
}

// Textos já jogados neste aparelho (perguntas da IA incluídas), para a IA não repetir assunto
const histKey = (t: GameType) => `pcd.${t}.history`

export function textHistory(t: GameType): string[] {
  try {
    return JSON.parse(localStorage.getItem(histKey(t)) ?? '[]')
  } catch {
    return []
  }
}

export function rememberTexts(t: GameType, texts: string[]) {
  try {
    localStorage.setItem(histKey(t), JSON.stringify([...textHistory(t), ...texts].slice(-300)))
  } catch {
    /* ignora */
  }
}
