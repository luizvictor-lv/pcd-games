export const ALL_THEMES = [
  'Nome',
  'Cidade/Estado/País',
  'Animal',
  'Fruta/Verdura/Legume',
  'Objeto',
  'Profissão',
  'Cor',
  'Comida',
  'Marca',
  'Filme/Série',
  'Parte do corpo',
  'Personagem bíblico',
  'Time de futebol',
  'Minha sogra é…',
]

export const DEFAULT_THEMES = ['Nome', 'Cidade/Estado/País', 'Animal', 'Fruta/Verdura/Legume', 'Objeto', 'Profissão']

// Letras difíceis (K, Q, W, X, Y, Z) ficam de fora
export const STOP_LETTERS = 'ABCDEFGHIJLMNOPRSTUV'.split('')

/** Remove acentos, espaços extras e caixa. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

// Mini dicionário para o modo offline (validação local)
const LOCAL_DICT: Record<string, string[]> = {
  Animal: ['abelha', 'arara', 'baleia', 'boi', 'burro', 'cabra', 'cachorro', 'camelo', 'cavalo', 'cobra', 'coelho', 'elefante', 'ema', 'formiga', 'foca', 'galinha', 'gato', 'girafa', 'golfinho', 'hiena', 'hipopotamo', 'iguana', 'jacare', 'javali', 'jumento', 'lagarto', 'leao', 'lobo', 'macaco', 'mosquito', 'onca', 'ovelha', 'pato', 'peixe', 'pinguim', 'porco', 'rato', 'raposa', 'sapo', 'tatu', 'tigre', 'tubarao', 'urso', 'urubu', 'vaca', 'veado'],
  'Fruta/Verdura/Legume': ['abacate', 'abacaxi', 'abobora', 'acerola', 'alface', 'banana', 'batata', 'beterraba', 'brocolis', 'caju', 'cenoura', 'cebola', 'chuchu', 'couve', 'damasco', 'ervilha', 'espinafre', 'figo', 'goiaba', 'graviola', 'inhame', 'jabuticaba', 'jaca', 'jilo', 'laranja', 'limao', 'mamao', 'manga', 'maracuja', 'melancia', 'morango', 'nectarina', 'pepino', 'pera', 'pitanga', 'quiabo', 'repolho', 'rucula', 'seriguela', 'tomate', 'tangerina', 'umbu', 'uva', 'vagem'],
  Cor: ['amarelo', 'azul', 'bege', 'branco', 'bordo', 'cinza', 'ciano', 'dourado', 'esmeralda', 'fucsia', 'gelo', 'grafite', 'indigo', 'jambo', 'laranja', 'lilas', 'marrom', 'magenta', 'nude', 'ocre', 'preto', 'prata', 'rosa', 'roxo', 'salmao', 'turquesa', 'vermelho', 'verde', 'violeta', 'uva'],
  'Parte do corpo': ['antebraco', 'barriga', 'boca', 'braco', 'cabeca', 'cotovelo', 'coxa', 'dedo', 'dente', 'estomago', 'figado', 'gengiva', 'joelho', 'labio', 'lingua', 'mao', 'nariz', 'olho', 'ombro', 'orelha', 'pe', 'perna', 'pescoco', 'rim', 'sobrancelha', 'tornozelo', 'umbigo', 'unha', 'virilha'],
  'Personagem bíblico': ['abraao', 'adao', 'arao', 'barnabe', 'boaz', 'caim', 'daniel', 'davi', 'debora', 'elias', 'eliseu', 'ester', 'eva', 'ezequiel', 'gideao', 'golias', 'isaque', 'isaias', 'jaco', 'jeremias', 'jesus', 'jo', 'joao', 'jonas', 'jose', 'josue', 'judas', 'lazaro', 'lia', 'lucas', 'maria', 'marta', 'mateus', 'moises', 'noe', 'noemi', 'paulo', 'pedro', 'raquel', 'rute', 'salomao', 'samuel', 'sansao', 'sara', 'saul', 'tiago', 'tome', 'urias', 'zaqueu'],
}

export interface LocalVerdict {
  valid: boolean | null // null = não dá pra saber offline (os jogadores decidem)
  reason: string
}

/** Validação local usada quando a IA falha ou está desligada. */
export function validateLocally(theme: string, letter: string, word: string): LocalVerdict {
  const w = normalize(word)
  const l = normalize(letter)
  if (!w) return { valid: false, reason: 'Resposta em branco.' }
  if (w[0] !== l) return { valid: false, reason: `Não começa com a letra ${letter.toUpperCase()}.` }
  if (w.replace(/[^a-z]/g, '').length < 2) return { valid: false, reason: 'Resposta curta demais.' }
  const dict = LOCAL_DICT[theme]
  if (dict?.includes(w)) return { valid: true, reason: 'Encontrada no dicionário do jogo.' }
  return { valid: null, reason: 'Começa com a letra certa; a turma decide.' }
}
