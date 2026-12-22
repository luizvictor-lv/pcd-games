// @imports
/**
 * O desenho viaja como um texto curto que só cresce, para gastar pouco:
 *   traço  = cor (1) + espessura (1) + pontos (4 letras cada: x e y na base 36)
 *   traços = separados por ";"
 * Como o texto novo começa igual ao anterior, quem assiste anima só o que chegou.
 */
export const BOARD_W = 1296
export const BOARD_H = 972
export const COLORS = ['#16142b', '#e5484d', '#2b6fe0', '#1fae5b', '#ffc31f', '#8a5a34', '#f27ab8', '#ffffff']
export const COLOR_NAMES = ['Preto', 'Vermelho', 'Azul', 'Verde', 'Amarelo', 'Marrom', 'Rosa', 'Borracha']
export const ERASER = 7
export const SIZES = [8, 18, 44]
/** Tamanho máximo do desenho (o Firestore aceita até 1 MB por documento). */
export const MAX_CHARS = 60_000

const two = (n: number, max: number) =>
  Math.max(0, Math.min(max - 1, Math.round(n)))
    .toString(36)
    .padStart(2, '0')

export const encodePoint = (x: number, y: number) => two(x, BOARD_W) + two(y, BOARD_H)

export interface Stroke {
  color: number
  size: number
  points: number[] // x, y, x, y…
}

/** Lê o texto, mesmo cortado no meio de um ponto (durante a animação). */
export function decode(text: string): Stroke[] {
  const out: Stroke[] = []
  for (const part of text.split(';')) {
    if (part.length < 6) continue
    const points: number[] = []
    for (let i = 2; i + 4 <= part.length; i += 4) points.push(parseInt(part.slice(i, i + 2), 36), parseInt(part.slice(i + 2, i + 4), 36))
    out.push({ color: Number(part[0]) || 0, size: Number(part[1]) || 0, points })
  }
  return out
}

export function undo(text: string): string {
  const i = text.lastIndexOf(';')
  return i < 0 ? '' : text.slice(0, i)
}

export function paint(ctx: CanvasRenderingContext2D, text: string, width: number, height: number) {
  ctx.setTransform(width / BOARD_W, 0, 0, height / BOARD_H, 0, 0)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, BOARD_W, BOARD_H)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of decode(text)) {
    const p = s.points
    ctx.strokeStyle = COLORS[s.color] ?? COLORS[0]
    ctx.lineWidth = SIZES[s.size] ?? SIZES[0]
    ctx.beginPath()
    ctx.moveTo(p[0], p[1])
    if (p.length === 2) ctx.lineTo(p[0] + 0.1, p[1])
    // Curvas entre os pontos do meio, para o traço ficar liso
    for (let i = 2; i < p.length - 2; i += 2) ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2)
    if (p.length > 2) ctx.lineTo(p[p.length - 2], p[p.length - 1])
    ctx.stroke()
  }
}
