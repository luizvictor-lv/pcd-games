/** Liga e desliga partes do app sem mexer no resto do código. */
export const FEATURES = {
  /**
   * Call de voz (src/features/voice). Desligada em 21/12/2026 para poupar o Firebase.
   * Para voltar: `true` aqui e VOICE_ENABLED = "true" no Worker.
   */
  voice: false,
}
