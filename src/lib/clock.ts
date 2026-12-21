// Relógio do servidor, para os cronômetros baterem em todos os celulares
let clockOffset = 0

export function setClockOffset(ms: number) {
  clockOffset = ms
}

export function serverNow(): number {
  return Date.now() + clockOffset
}
