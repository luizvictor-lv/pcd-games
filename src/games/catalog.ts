import type { GameType } from '@/types'

export interface GameInfo {
  type: GameType
  title: string
  emoji: string
  color: string
  text: string
  /** Abaixo disso não dá para começar. */
  minPlayers: number
  /** Aviso no lobby quando há menos pessoas que o ideal. */
  fewPlayers: { below: number; text: string }
  /** Coluna estreita e centralizada (jogos de digitar) ou tela larga. */
  layout: 'narrow' | 'wide'
}

const SOLO = { below: 2, text: 'Dá para começar sozinho e testar, mas a graça é com 2 ou mais.' }
const PAIR = { below: 2, text: 'Esse jogo precisa de pelo menos 2 pessoas (dá para testar sozinho).' }

/** Jogos na ordem em que aparecem na tela inicial. */
export const GAMES: GameInfo[] = [
  { type: 'quiz', emoji: '📖', color: 'bg-sky', title: 'Quiz Bíblico', text: 'Múltipla escolha. Quem acerta mais rápido leva mais pontos.', minPlayers: 1, fewPlayers: SOLO, layout: 'wide' },
  { type: 'licao', emoji: '🎓', color: 'bg-sun', title: 'Quiz da Lição', text: 'A lição da Escola Sabatina, com perguntas certificadas pelo professor da classe.', minPlayers: 1, fewPlayers: SOLO, layout: 'wide' },
  { type: 'geral', emoji: '🌎', color: 'bg-mint', title: 'Quiz Geral', text: 'Filmes, esportes, música, Brasil e mais. Não precisa conhecer a Bíblia.', minPlayers: 1, fewPlayers: SOLO, layout: 'wide' },
  { type: 'stop', emoji: '✋', color: 'bg-coral', title: 'Stop', text: 'Sorteia a letra, todo mundo escreve e a turma vota.', minPlayers: 1, fewPlayers: SOLO, layout: 'narrow' },
  { type: 'tecla', emoji: '⚡', color: 'bg-coral', title: 'Stop Relâmpago', text: 'Um tema por rodada. Na sua vez, escolha uma letra livre e diga uma palavra em 10s. Quem travar sai.', minPlayers: 1, fewPlayers: PAIR, layout: 'narrow' },
  { type: 'desenho', emoji: '🎨', color: 'bg-coral', title: 'Desenho e Mímica', text: 'Na sua vez, desenhe ou faça mímica. A turma tenta adivinhar.', minPlayers: 2, fewPlayers: { below: 3, text: 'Com 2 pessoas já dá para jogar, mas a graça é com 4 ou mais.' }, layout: 'narrow' },
  { type: 'impostor', emoji: '🤫', color: 'bg-ink', title: 'Impostor', text: 'Todos sabem a palavra, menos um. Dê dicas e descubra quem é. À distância ou presencial.', minPlayers: 3, fewPlayers: { below: 3, text: 'O Impostor precisa de pelo menos 3 pessoas (melhor com 4 ou mais).' }, layout: 'narrow' },
  { type: 'quemsou', emoji: '❓', color: 'bg-sun', title: 'Quem sou eu?', text: 'Descubra o personagem bíblico fazendo perguntas de sim ou não.', minPlayers: 1, fewPlayers: PAIR, layout: 'narrow' },
  { type: 'verdade', emoji: '⚖️', color: 'bg-mint', title: 'Verdade ou Mentira', text: 'Isso está na Bíblia ou não? Decida rápido.', minPlayers: 1, fewPlayers: SOLO, layout: 'wide' },
  { type: 'versiculo', emoji: '📜', color: 'bg-paper-2', title: 'Complete o versículo', text: 'Escolha o final certo de versículos conhecidos.', minPlayers: 1, fewPlayers: SOLO, layout: 'wide' },
]

const BY_TYPE = new Map(GAMES.map((g) => [g.type, g]))

export function gameInfo(type: GameType): GameInfo {
  return BY_TYPE.get(type) ?? GAMES[0]
}
