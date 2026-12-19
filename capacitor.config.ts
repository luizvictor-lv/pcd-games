import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.luizvictor.rodada',
  appName: 'PCD Games',
  webDir: 'dist',
  android: { backgroundColor: '#2b3fe0' },
  plugins: {
    Keyboard: { resize: 'body' },
  },
}

export default config
