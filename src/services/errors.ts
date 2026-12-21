export class GameError extends Error {}

export function friendlyError(e: unknown): string {
  if (e instanceof GameError) return e.message
  const code = (e as { code?: string })?.code ?? ''
  if (code.includes('permission-denied')) return 'Ação não permitida agora (a rodada pode ter mudado).'
  if (code.includes('resource-exhausted')) return 'O limite grátis de hoje acabou. O jogo volta amanhã de manhã.'
  if (code.includes('unavailable') || code.includes('network')) return 'Sem conexão. Tentando de novo…'
  if (code.includes('operation-not-allowed') || code.includes('admin-restricted'))
    return 'Ative o login Anônimo no Firebase Authentication.'
  const msg = (e as Error)?.message ?? ''
  if (msg.includes('não configurado')) return 'Firebase não configurado: preencha o arquivo .env.'
  return 'Algo deu errado. Tente de novo.'
}
