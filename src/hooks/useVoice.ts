import { useCallback, useEffect, useRef, useState } from 'react'
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc, type Timestamp } from 'firebase/firestore'
import { getDb } from '../lib/firebase'
import { VoiceCall, voiceAvailable, type VoicePeer } from '../lib/voice'
import { serverNow } from '../services/gameService'

const STALE_MS = 45_000 // sem sinal por mais que isso = fora da call
const BEAT_MS = 15_000

export interface VoiceApi {
  available: boolean
  peers: VoicePeer[] // quem está na call (inclui eu)
  inCall: boolean
  joining: boolean
  muted: boolean
  speaking: Set<string>
  error: string | null
  join: () => void
  leave: () => void
  toggleMute: () => void
  clearError: () => void
}

function friendly(e: unknown): string {
  const name = (e as { name?: string })?.name ?? ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Permita o uso do microfone para entrar na call.'
  if (name === 'NotFoundError') return 'Nenhum microfone encontrado neste aparelho.'
  return (e as Error)?.message || 'Não deu para entrar na call.'
}

export function useVoice(code: string, uid: string): VoiceApi {
  const [peers, setPeers] = useState<VoicePeer[]>([])
  const [inCall, setInCall] = useState(false)
  const [joining, setJoining] = useState(false)
  const [muted, setMuted] = useState(false)
  const [speaking, setSpeaking] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const call = useRef<VoiceCall | null>(null)
  const peersRef = useRef<VoicePeer[]>([])
  const myRef = doc(getDb(), 'rooms', code, 'voice', uid)

  // Quem está na call (todo mundo vê, mesmo fora dela)
  useEffect(() => {
    return onSnapshot(
      collection(getDb(), 'rooms', code, 'voice'),
      (qs) => {
        const now = serverNow()
        const list: VoicePeer[] = []
        qs.forEach((d) => {
          const v = d.data() as { sessionId?: string; trackName?: string; muted?: boolean; updatedAt?: Timestamp }
          const at = v.updatedAt?.toMillis?.() ?? now
          if (!v.sessionId || now - at > STALE_MS) return
          list.push({ id: d.id, sessionId: v.sessionId, trackName: v.trackName ?? d.id, muted: !!v.muted })
        })
        peersRef.current = list
        setPeers(list)
        call.current?.sync(list)
      },
      () => {},
    )
  }, [code])

  const leave = useCallback(() => {
    call.current?.close()
    call.current = null
    setInCall(false)
    setJoining(false)
    setSpeaking(new Set())
    void deleteDoc(doc(getDb(), 'rooms', code, 'voice', uid)).catch(() => {})
  }, [code, uid])

  const join = useCallback(() => {
    if (call.current || joining) return
    setJoining(true)
    setError(null)
    const vc = new VoiceCall(
      uid,
      (s) => {
        setSpeaking(s.speaking)
        setMuted(s.muted)
      },
      () => {
        // conexão caiu de vez: sai e avisa (a pessoa pode entrar de novo)
        leave()
        setError('A call caiu. Toque em Entrar na call para voltar.')
      },
    )
    call.current = vc
    vc.start()
      .then(async (sessionId) => {
        await setDoc(myRef, { sessionId, trackName: uid, muted: false, updatedAt: serverTimestamp() })
        setInCall(true)
        setJoining(false)
        vc.sync(peersRef.current)
      })
      .catch((e) => {
        vc.close()
        call.current = null
        setJoining(false)
        setError(friendly(e))
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, joining, leave])

  const toggleMute = useCallback(() => {
    const vc = call.current
    if (!vc) return
    const m = !vc.muted
    vc.setMuted(m)
    void updateDoc(myRef, { muted: m, updatedAt: serverTimestamp() }).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, uid])

  // Sinal de vida enquanto está na call
  useEffect(() => {
    if (!inCall) return
    const id = setInterval(() => {
      void updateDoc(myRef, { updatedAt: serverTimestamp() }).catch(() => {})
    }, BEAT_MS)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inCall, code, uid])

  // Voltou para o app: retoma o áudio (o celular pausa ao trocar de app)
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'visible' || !call.current) return
      call.current.resume()
      void updateDoc(myRef, { updatedAt: serverTimestamp() }).catch(() => {})
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, uid])

  // Saiu da sala: sai da call
  useEffect(() => () => leave(), [leave])

  return {
    available: voiceAvailable,
    peers,
    inCall,
    joining,
    muted,
    speaking,
    error,
    join,
    leave,
    toggleMute,
    clearError: () => setError(null),
  }
}
