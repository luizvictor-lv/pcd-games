import { sfx, vibrate } from './sound'

/** Toque leve (com som) ou forte (só vibração). */
export function tap(strong = false) {
  if (strong) vibrate([60, 40, 60])
  else sfx.tap()
}
