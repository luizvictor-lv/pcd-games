/**
 * Atributos para campos dos jogos de palavras: pedem ao teclado do celular
 * para não corrigir, não completar e não sugerir palavras.
 * (O navegador repassa o pedido ao teclado; a maioria dos teclados respeita.)
 */
export const NO_ASSIST = {
  autoComplete: 'off',
  autoCorrect: 'off',
  autoCapitalize: 'none',
  spellCheck: false,
  'data-gramm': 'false',
  'data-enable-grammarly': 'false',
} as const
