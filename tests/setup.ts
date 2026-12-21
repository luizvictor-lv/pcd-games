import { vi } from 'vitest'

// Troca o Firestore de verdade por um na memória (tests/fakeFirestore.ts)
vi.mock('firebase/firestore', () => import('./fakeFirestore'))
vi.mock('@/lib/firebase', () => ({
  getDb: () => ({}),
  ensureUser: async () => ({ uid: 'host' }),
  getIdToken: async () => null,
  firebaseConfigured: true,
}))
vi.mock('@/lib/sound', () => ({
  sfx: new Proxy({}, { get: () => () => {} }),
  isMuted: () => true,
  setMuted: () => {},
  onMuteChange: () => () => {},
}))
