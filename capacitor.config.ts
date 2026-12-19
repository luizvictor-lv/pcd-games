import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.luizvictor.rodada',
  appName: 'Rodada',
  webDir: 'dist',
  android: { backgroundColor: '#0f0a1f' },
  plugins: {
    Keyboard: { resize: 'body' },
  },
}

export default config
