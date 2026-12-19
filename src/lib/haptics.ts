import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

/** Vibração leve (só no app Android/iOS). Nunca lança erro. */
export function tap(strong = false) {
  if (!Capacitor.isNativePlatform()) return
  Haptics.impact({ style: strong ? ImpactStyle.Heavy : ImpactStyle.Light }).catch(() => {})
}
