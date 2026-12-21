import type { Session } from '@/types'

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

export function saveSession(s: Session) {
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
