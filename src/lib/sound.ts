// Sons do jogo gerados na hora (Web Audio): nada para baixar, funciona offline.
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

const MUTE_KEY = 'pcd.muted'
let ctx: AudioContext | null = null
let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
})()
const listeners = new Set<(m: boolean) => void>()

export function isMuted() {
  return muted
}
export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0')
  } catch {
    /* ignora */
  }
  listeners.forEach((l) => l(m))
}
export function onMuteChange(fn: (m: boolean) => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function audio(): AudioContext | null {
  if (muted) return null
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

// O navegador só libera o áudio depois de um toque na tela
if (typeof window !== 'undefined') {
  const unlock = () => {
    audio()
    window.removeEventListener('pointerdown', unlock)
  }
  window.addEventListener('pointerdown', unlock)
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.18, slideTo?: number) {
  const a = audio()
  if (!a) return
  const t0 = a.currentTime + start
  const osc = a.createOscillator()
  const gain = a.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(gain).connect(a.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

/** Vibração: no app usa o motor nativo; no navegador, a API de vibração. */
export function vibrate(pattern: number | number[]) {
  if (muted) return
  try {
    if (Capacitor.isNativePlatform()) {
      const strong = Array.isArray(pattern) || pattern > 40
      void Haptics.impact({ style: strong ? ImpactStyle.Heavy : ImpactStyle.Light }).catch(() => {})
      return
    }
    navigator.vibrate?.(pattern)
  } catch {
    /* sem vibração */
  }
}

export const sfx = {
  tap() {
    tone(660, 0, 0.05, 'triangle', 0.08)
    vibrate(10)
  },
  tick(urgent = false) {
    tone(urgent ? 1046 : 880, 0, 0.06, 'square', 0.06)
    if (urgent) vibrate(15)
  },
  spin() {
    tone(520 + Math.random() * 300, 0, 0.04, 'triangle', 0.07)
  },
  land() {
    tone(523, 0, 0.12, 'triangle')
    tone(784, 0.1, 0.22, 'triangle')
    vibrate([30, 40, 60])
  },
  correct() {
    tone(659, 0, 0.12, 'triangle')
    tone(988, 0.1, 0.25, 'triangle')
    vibrate(40)
  },
  wrong() {
    tone(330, 0, 0.18, 'sawtooth', 0.1, 220)
    tone(196, 0.16, 0.3, 'sawtooth', 0.1)
    vibrate([60, 50, 60])
  },
  stop() {
    tone(880, 0, 0.12, 'square', 0.14)
    tone(660, 0.13, 0.12, 'square', 0.14)
    tone(440, 0.26, 0.35, 'square', 0.14)
    vibrate([150, 70, 150, 70, 250])
  },
  ready() {
    tone(587, 0, 0.08, 'triangle')
    tone(880, 0.07, 0.14, 'triangle')
    vibrate(25)
  },
  double() {
    ;[392, 523, 659, 784, 1047].forEach((n, i) => tone(n, i * 0.08, i === 4 ? 0.45 : 0.1, 'square', 0.08))
    vibrate([40, 40, 40, 40, 160])
  },
  join() {
    tone(784, 0, 0.08, 'sine', 0.1)
    tone(1175, 0.07, 0.12, 'sine', 0.1)
  },
  win() {
    const notes = [523, 659, 784, 1047, 784, 1047]
    notes.forEach((n, i) => tone(n, i * 0.13, i === notes.length - 1 ? 0.6 : 0.16, 'triangle', 0.16))
    vibrate([80, 60, 80, 60, 200])
  },
}
