/**
 * Call de voz da sala, usando o Cloudflare Realtime (SFU).
 * Cada celular envia o próprio microfone uma vez e recebe o áudio dos outros
 * pelo servidor. A conversa com o SFU passa pelo nosso Worker (que guarda a chave).
 * Quem está na call é anunciado no Firestore em rooms/{code}/voice/{uid}.
 */
import { getIdToken } from './firebase'

const AI_URL = (import.meta.env.VITE_AI_URL as string | undefined)?.replace(/\/$/, '')
export const voiceAvailable = Boolean(AI_URL) && typeof RTCPeerConnection !== 'undefined'

/** Modo de teste (?voicetest=1): som sintético no lugar do microfone e escuta do próprio áudio pelo servidor. */
export const voiceTest = typeof location !== 'undefined' && new URLSearchParams(location.search).has('voicetest')

export interface VoicePeer {
  id: string // uid do jogador
  sessionId: string
  trackName: string
  muted: boolean
}

interface Remote {
  sessionId: string
  trackName: string
  mid?: string
  stream?: MediaStream
  audio?: HTMLAudioElement
  analyser?: AnalyserNode
  tries: number
}

type SessionDescription = { type: RTCSdpType; sdp: string }
interface TracksResponse {
  sessionDescription?: SessionDescription
  requiresImmediateRenegotiation?: boolean
  tracks?: { mid?: string; trackName?: string; sessionId?: string; errorCode?: string; errorDescription?: string }[]
  errorCode?: string
  errorDescription?: string
}

async function sfu<T>(op: string, sessionId?: string, body?: unknown): Promise<T> {
  if (!AI_URL) throw new Error('Áudio não configurado.')
  const token = await getIdToken()
  if (!token) throw new Error('Sem login.')
  const res = await fetch(AI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'calls', op, sessionId, body }),
  })
  const data = (await res.json().catch(() => ({}))) as T & { errorCode?: string; errorDescription?: string; error?: string }
  if (!res.ok || data.errorCode) throw new Error(data.errorDescription || data.error || `Falha no áudio (${res.status})`)
  return data
}

export interface VoiceState {
  connected: boolean
  muted: boolean
  speaking: Set<string>
}

export class VoiceCall {
  private pc: RTCPeerConnection | null = null
  private sessionId = ''
  private stream: MediaStream | null = null
  private remotes = new Map<string, Remote>()
  private byMid = new Map<string, string>() // mid → uid
  private queue: Promise<unknown> = Promise.resolve()
  private ctx: AudioContext | null = null
  private localAnalyser: AnalyserNode | null = null
  private meter: number | null = null
  private closed = false
  private wanted: VoicePeer[] = []
  private cand: Record<string, number> = {}
  private diag = ''
  muted = false

  private uid: string
  private onState: (s: VoiceState) => void
  private onBroken: () => void

  constructor(uid: string, onState: (s: VoiceState) => void, onBroken: () => void) {
    this.uid = uid
    this.onState = onState
    this.onBroken = onBroken
  }

  get session() {
    return this.sessionId
  }

  /** Liga o microfone e conecta no servidor. Chamar dentro de um toque (gesto do usuário). */
  async start(): Promise<string> {
    this.ctx = new AudioContext()
    void this.ctx.resume()
    if (voiceTest) {
      const osc = this.ctx.createOscillator()
      const gain = this.ctx.createGain()
      gain.gain.value = 0.3
      const dest = this.ctx.createMediaStreamDestination()
      osc.connect(gain).connect(dest)
      osc.start()
      this.stream = dest.stream
    } else {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
    }
    const track = this.stream.getAudioTracks()[0]
    this.localAnalyser = this.makeAnalyser(this.stream) ?? null

    let iceServers: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }]
    try {
      const r = await sfu<{ iceServers?: RTCIceServer[] | RTCIceServer }>('ice')
      if (r.iceServers) iceServers = Array.isArray(r.iceServers) ? r.iceServers : [r.iceServers]
    } catch {
      /* segue só com STUN */
    }
    const pc = new RTCPeerConnection({ iceServers, bundlePolicy: 'max-bundle' })
    this.pc = pc
    if (voiceTest) {
      pc.onicecandidate = (e) => {
        const t = e.candidate?.type
        if (t) this.cand[t] = (this.cand[t] ?? 0) + 1
      }
      this.diag = `servidores: ${iceServers.map((x) => [x.urls].flat().join('|')).join(' ; ').slice(0, 200)}`
    }
    pc.ontrack = (e) => {
      const mid = e.transceiver.mid ?? ''
      const id = this.byMid.get(mid)
      if (!id) return
      this.attach(id, e.track)
    }
    pc.onconnectionstatechange = () => {
      if (this.closed) return
      if (pc.connectionState === 'failed') this.onBroken()
      this.emit()
    }

    const { sessionId } = await sfu<{ sessionId: string }>('new_session')
    this.sessionId = sessionId
    const tx = pc.addTransceiver(track, { direction: 'sendonly' })
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    const r = await sfu<TracksResponse>('tracks_new', sessionId, {
      sessionDescription: { type: 'offer', sdp: offer.sdp },
      tracks: [{ location: 'local', mid: tx.mid, trackName: this.uid }],
    })
    if (r.sessionDescription) await pc.setRemoteDescription(r.sessionDescription)
    await this.waitConnected()
    this.startMeter()
    this.emit()
    return sessionId
  }

  private waitConnected(): Promise<void> {
    const pc = this.pc!
    if (pc.connectionState === 'connected') return Promise.resolve()
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        const extra = voiceTest
          ? ` [ice=${pc.iceConnectionState} conn=${pc.connectionState} gather=${pc.iceGatheringState} cand=${JSON.stringify(this.cand)} ${this.diag}]`
          : ''
        reject(new Error('Não conectou ao áudio. Verifique a internet.' + extra))
      }, 15000)
      const check = () => {
        if (pc.connectionState === 'connected') {
          clearTimeout(t)
          resolve()
        } else if (pc.connectionState === 'failed') {
          clearTimeout(t)
          reject(new Error('A conexão de áudio falhou.'))
        }
      }
      pc.addEventListener('connectionstatechange', check)
      check()
    })
  }

  /** Atualiza quem está na call (vindo do Firestore). */
  sync(peers: VoicePeer[]) {
    this.wanted = voiceTest
      ? peers.map((p) => (p.id === this.uid ? { ...p, id: `${p.id}#eco` } : p))
      : peers.filter((p) => p.id !== this.uid)
    this.enqueue(() => this.reconcile())
  }

  private enqueue(fn: () => Promise<void>) {
    this.queue = this.queue.then(fn).catch(() => {})
  }

  private async reconcile() {
    if (!this.pc || this.closed) return
    const want = new Map(this.wanted.map((p) => [p.id, p]))
    // Saíram (ou trocaram de sessão)
    for (const [id, r] of this.remotes) {
      const w = want.get(id)
      if (!w || w.sessionId !== r.sessionId) await this.dropRemote(id)
    }
    // Entraram
    for (const p of this.wanted) {
      if (!this.remotes.has(p.id)) await this.pull(p)
    }
    // Mudo/desmudo de quem fala só afeta o indicador
    this.emit()
  }

  private async pull(p: VoicePeer) {
    const pc = this.pc!
    const remote: Remote = this.remotes.get(p.id) ?? { sessionId: p.sessionId, trackName: p.trackName, tries: 0 }
    this.remotes.set(p.id, remote)
    try {
      const r = await sfu<TracksResponse>('tracks_new', this.sessionId, {
        tracks: [{ location: 'remote', sessionId: p.sessionId, trackName: p.trackName }],
      })
      const t = r.tracks?.[0]
      if (!t || t.errorCode || !t.mid) throw new Error(t?.errorDescription || 'faixa indisponível')
      remote.mid = t.mid
      this.byMid.set(t.mid, p.id)
      if (r.requiresImmediateRenegotiation && r.sessionDescription) {
        await pc.setRemoteDescription(r.sessionDescription)
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        await sfu('renegotiate', this.sessionId, { sessionDescription: { type: 'answer', sdp: answer.sdp } })
      }
      // Se a faixa chegou antes de sabermos o mid, procura de novo
      const tr = pc.getTransceivers().find((x) => x.mid === t.mid)
      if (tr?.receiver.track && !remote.stream) this.attach(p.id, tr.receiver.track)
    } catch {
      // A pessoa pode ainda estar conectando: tenta de novo daqui a pouco
      this.remotes.delete(p.id)
      remote.tries++
      if (remote.tries < 6) setTimeout(() => this.enqueue(() => this.reconcile()), 2000)
    }
  }

  private attach(id: string, track: MediaStreamTrack) {
    const r = this.remotes.get(id)
    if (!r || r.stream) return
    const stream = new MediaStream([track])
    r.stream = stream
    const audio = new Audio()
    audio.autoplay = true
    audio.setAttribute('playsinline', '')
    audio.srcObject = stream
    audio.style.display = 'none'
    document.body.appendChild(audio)
    void audio.play().catch(() => {})
    r.audio = audio
    r.analyser = this.makeAnalyser(stream)
    this.emit()
  }

  private async dropRemote(id: string) {
    const r = this.remotes.get(id)
    if (!r) return
    this.remotes.delete(id)
    r.audio?.pause()
    r.audio?.remove()
    if (!r.mid || !this.pc) return
    this.byMid.delete(r.mid)
    try {
      const tr = this.pc.getTransceivers().find((x) => x.mid === r.mid)
      tr?.stop()
      const offer = await this.pc.createOffer()
      await this.pc.setLocalDescription(offer)
      const res = await sfu<TracksResponse>('tracks_close', this.sessionId, {
        tracks: [{ mid: r.mid }],
        sessionDescription: { type: 'offer', sdp: offer.sdp },
        force: false,
      })
      if (res.sessionDescription) await this.pc.setRemoteDescription(res.sessionDescription)
    } catch {
      /* se falhar, a faixa só fica parada */
    }
  }

  setMuted(m: boolean) {
    this.muted = m
    this.stream?.getAudioTracks().forEach((t) => (t.enabled = !m))
    this.emit()
  }

  /** Recomeça o áudio dos outros depois de o app voltar do segundo plano. */
  resume() {
    void this.ctx?.resume()
    for (const r of this.remotes.values()) void r.audio?.play().catch(() => {})
  }

  get healthy() {
    return !!this.pc && !['failed', 'closed'].includes(this.pc.connectionState)
  }

  private makeAnalyser(stream: MediaStream): AnalyserNode | undefined {
    if (!this.ctx) return undefined
    try {
      const src = this.ctx.createMediaStreamSource(stream)
      const a = this.ctx.createAnalyser()
      a.fftSize = 512
      src.connect(a)
      return a
    } catch {
      return undefined
    }
  }

  private level(a?: AnalyserNode | null): number {
    if (!a) return 0
    const buf = new Uint8Array(a.fftSize)
    a.getByteTimeDomainData(buf)
    let sum = 0
    for (const v of buf) sum += (v - 128) * (v - 128)
    return Math.sqrt(sum / buf.length) / 128
  }

  private lastSpeaking = ''
  private startMeter() {
    this.meter = window.setInterval(() => this.emit(true), 200)
  }

  private emit(fromMeter = false) {
    const speaking = new Set<string>()
    if (!this.muted && this.level(this.localAnalyser) > 0.04) speaking.add(this.uid)
    for (const [id, r] of this.remotes) if (this.level(r.analyser) > 0.04) speaking.add(id)
    const key = [...speaking].sort().join(',')
    if (fromMeter && key === this.lastSpeaking) return
    this.lastSpeaking = key
    this.onState({ connected: this.pc?.connectionState === 'connected', muted: this.muted, speaking })
  }

  close() {
    this.closed = true
    if (this.meter) clearInterval(this.meter)
    for (const id of [...this.remotes.keys()]) {
      const r = this.remotes.get(id)
      r?.audio?.pause()
      r?.audio?.remove()
    }
    this.remotes.clear()
    this.stream?.getTracks().forEach((t) => t.stop())
    this.pc?.close()
    void this.ctx?.close().catch(() => {})
    this.pc = null
  }
}
