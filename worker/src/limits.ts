import { DurableObject } from 'cloudflare:workers'

/**
 * Limites de uso da IA. O login do app é anônimo, então sem isto qualquer pessoa
 * poderia gastar as chaves. Ajuste os números aqui e publique o Worker de novo.
 *
 * - perMinute / perUserDay: por aparelho
 * - perIpDay: por rede (o Wi-Fi da igreja conta como uma só)
 * - perDay: soma de todo mundo; é o teto de gasto
 */
export const LIMITS = {
  // Gerar perguntas com a IA principal (Claude, paga). Uma partida usa até 4 pedidos.
  generate: { perMinute: 16, perUserDay: 120, perIpDay: 200, perDay: 400 },
  // Gerar perguntas com a reserva (Gemini), quando a principal falha ou chega ao limite
  reserve: { perMinute: 16, perUserDay: 120, perIpDay: 200, perDay: 400 },
  // Tarefas pequenas, sempre no Gemini: conferir palavra do Stop, variar o texto de uma pergunta
  small: { perMinute: 150, perUserDay: 1500, perIpDay: 2500, perDay: 5000 },
} as const

export type LimitKind = keyof typeof LIMITS

/** Um contador único para o app todo. */
export class UsageLimiter extends DurableObject {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never)
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS usage (k TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL)')
  }

  /** Conta o pedido e diz se pode seguir. Pedido recusado não conta. */
  take(kind: LimitKind, uid: string, ip: string, now = Date.now()): boolean {
    const sql = this.ctx.storage.sql
    const day = new Date(now).toISOString().slice(0, 10)
    const minute = Math.floor(now / 60_000)
    const max = LIMITS[kind]
    const checks: [string, number][] = [
      [`${kind}|min|${minute}|${uid}`, max.perMinute],
      [`${kind}|dia|${uid}`, max.perUserDay],
      [`${kind}|rede|${ip}`, max.perIpDay],
      [`${kind}|total`, max.perDay],
    ]
    for (const [k, limit] of checks) {
      const row = sql.exec<{ n: number }>('SELECT n FROM usage WHERE k = ? AND day = ?', k, day).toArray()[0]
      if ((row?.n ?? 0) >= limit) return false
    }
    // Limpa os dias anteriores na primeira contagem do dia
    sql.exec('DELETE FROM usage WHERE day <> ?', day)
    for (const [k] of checks) sql.exec('INSERT INTO usage (k, day, n) VALUES (?, ?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1', k, day)
    return true
  }
}
