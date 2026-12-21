export type Ans = 'sim' | 'nao' | 'talvez'

export const ANS_LABEL: Record<Ans, string> = { sim: 'Sim', nao: 'Não', talvez: 'Talvez' }

export const ANS_COLOR: Record<Ans, string> = { sim: 'bg-mint', nao: 'bg-coral text-paper', talvez: 'bg-sun' }
