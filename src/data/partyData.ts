// Impostor e Quem sou eu? — palavras e personagens bíblicos.

export const IMPOSTOR_WORDS: Record<string, string[]> = {
  Personagem: ['Moisés', 'Davi', 'Golias', 'Noé', 'Abraão', 'Sansão', 'Daniel', 'Jonas', 'Pedro', 'Paulo', 'Maria', 'José do Egito', 'Salomão', 'Elias', 'Ester', 'Rute', 'Zaqueu', 'Judas', 'Adão', 'Eva', 'Lázaro', 'Gideão', 'Samuel', 'Josué'],
  Lugar: ['Belém', 'Jerusalém', 'Egito', 'Jericó', 'Nazaré', 'Babilônia', 'Monte Sinai', 'Rio Jordão', 'Mar Vermelho', 'Jardim do Éden', 'Galileia', 'Getsêmani', 'Sodoma', 'Nínive', 'Cova dos leões'],
  Objeto: ['Arca de Noé', 'Cajado', 'Funda', 'Tábuas da Lei', 'Coroa de espinhos', 'Cruz', 'Manjedoura', 'Harpa', 'Trombeta', 'Arca da Aliança', 'Túnica colorida', 'Pães e peixes', 'Moedas de prata', 'Rede de pesca', 'Candelabro'],
  Animal: ['Serpente', 'Leão', 'Jumenta', 'Pomba', 'Corvo', 'Ovelha', 'Grande peixe', 'Camelo', 'Cordeiro', 'Gafanhoto', 'Rã'],
}

export interface Character {
  id: string
  name: string
  aliases: string[] // formas aceitas no palpite (sem acento, minúsculas)
  tip: string // ajuda para quem responde, se não lembrar da história
}

export const CHARACTERS: Character[] = [
  { id: 'p01', name: 'Moisés', aliases: ['moises'], tip: 'Tirou o povo do Egito e recebeu os Dez Mandamentos.' },
  { id: 'p02', name: 'Davi', aliases: ['davi', 'rei davi'], tip: 'Pastor que venceu Golias e virou rei.' },
  { id: 'p03', name: 'Golias', aliases: ['golias'], tip: 'Gigante filisteu derrotado por Davi.' },
  { id: 'p04', name: 'Noé', aliases: ['noe'], tip: 'Construiu a arca antes do dilúvio.' },
  { id: 'p05', name: 'Abraão', aliases: ['abraao', 'abrao'], tip: 'Pai da fé; pai de Isaque.' },
  { id: 'p06', name: 'Sara', aliases: ['sara', 'sarai'], tip: 'Esposa de Abraão; teve Isaque na velhice.' },
  { id: 'p07', name: 'Isaque', aliases: ['isaque'], tip: 'Filho prometido de Abraão e Sara.' },
  { id: 'p08', name: 'Jacó', aliases: ['jaco', 'israel'], tip: 'Pai das doze tribos; lutou com um anjo.' },
  { id: 'p09', name: 'José do Egito', aliases: ['jose', 'jose do egito'], tip: 'Vendido pelos irmãos; virou governador do Egito.' },
  { id: 'p10', name: 'Sansão', aliases: ['sansao'], tip: 'Juiz muito forte; força ligada aos cabelos.' },
  { id: 'p11', name: 'Dalila', aliases: ['dalila'], tip: 'Descobriu o segredo da força de Sansão.' },
  { id: 'p12', name: 'Daniel', aliases: ['daniel'], tip: 'Jogado na cova dos leões.' },
  { id: 'p13', name: 'Jonas', aliases: ['jonas'], tip: 'Engolido por um grande peixe.' },
  { id: 'p14', name: 'Elias', aliases: ['elias'], tip: 'Profeta que subiu ao céu num redemoinho.' },
  { id: 'p15', name: 'Eliseu', aliases: ['eliseu'], tip: 'Sucessor de Elias; pediu porção dobrada.' },
  { id: 'p16', name: 'Salomão', aliases: ['salomao', 'rei salomao'], tip: 'Rei sábio, filho de Davi; construiu o templo.' },
  { id: 'p17', name: 'Saul', aliases: ['saul', 'rei saul'], tip: 'Primeiro rei de Israel.' },
  { id: 'p18', name: 'Samuel', aliases: ['samuel'], tip: 'Profeta que ungiu Saul e Davi.' },
  { id: 'p19', name: 'Ester', aliases: ['ester', 'rainha ester'], tip: 'Rainha que salvou o povo judeu.' },
  { id: 'p20', name: 'Rute', aliases: ['rute'], tip: 'Moabita fiel à sogra Noemi.' },
  { id: 'p21', name: 'Débora', aliases: ['debora'], tip: 'Juíza e profetisa de Israel.' },
  { id: 'p22', name: 'Gideão', aliases: ['gideao'], tip: 'Venceu os midianitas com 300 homens.' },
  { id: 'p23', name: 'Josué', aliases: ['josue'], tip: 'Sucessor de Moisés; muralhas de Jericó.' },
  { id: 'p24', name: 'Adão', aliases: ['adao'], tip: 'Primeiro homem.' },
  { id: 'p25', name: 'Eva', aliases: ['eva'], tip: 'Primeira mulher.' },
  { id: 'p26', name: 'Caim', aliases: ['caim'], tip: 'Matou o irmão Abel.' },
  { id: 'p27', name: 'Maria, mãe de Jesus', aliases: ['maria', 'maria mae de jesus', 'virgem maria'], tip: 'Mãe de Jesus.' },
  { id: 'p28', name: 'Pedro', aliases: ['pedro', 'simao pedro', 'simao'], tip: 'Pescador; negou Jesus três vezes.' },
  { id: 'p29', name: 'Paulo', aliases: ['paulo', 'saulo', 'apostolo paulo'], tip: 'Ex-perseguidor; escreveu muitas cartas.' },
  { id: 'p30', name: 'João Batista', aliases: ['joao batista', 'joao'], tip: 'Batizou Jesus no Jordão.' },
  { id: 'p31', name: 'Judas Iscariotes', aliases: ['judas', 'judas iscariotes'], tip: 'Traiu Jesus por 30 moedas.' },
  { id: 'p32', name: 'Zaqueu', aliases: ['zaqueu'], tip: 'Cobrador de impostos que subiu na árvore.' },
  { id: 'p33', name: 'Lázaro', aliases: ['lazaro'], tip: 'Ressuscitado por Jesus após quatro dias.' },
  { id: 'p34', name: 'Marta', aliases: ['marta'], tip: 'Irmã de Lázaro; ocupada servindo.' },
  { id: 'p35', name: 'Maria Madalena', aliases: ['maria madalena', 'madalena'], tip: 'Viu Jesus ressuscitado primeiro.' },
  { id: 'p36', name: 'Tomé', aliases: ['tome'], tip: 'Duvidou até ver as marcas de Jesus.' },
  { id: 'p37', name: 'Mateus', aliases: ['mateus', 'levi'], tip: 'Cobrador de impostos que virou apóstolo.' },
  { id: 'p38', name: 'Nicodemos', aliases: ['nicodemos'], tip: 'Fariseu que visitou Jesus à noite.' },
  { id: 'p39', name: 'Pôncio Pilatos', aliases: ['pilatos', 'poncio pilatos'], tip: 'Governador que lavou as mãos.' },
  { id: 'p40', name: 'Estêvão', aliases: ['estevao'], tip: 'Primeiro mártir cristão.' },
  { id: 'p41', name: 'Jesus', aliases: ['jesus', 'cristo', 'jesus cristo'], tip: 'O Filho de Deus.' },
  { id: 'p42', name: 'Abel', aliases: ['abel'], tip: 'Filho de Adão, morto pelo irmão.' },
  { id: 'p43', name: 'Lot (Ló)', aliases: ['lo', 'lot'], tip: 'Sobrinho de Abraão; saiu de Sodoma.' },
  { id: 'p44', name: 'Raabe', aliases: ['raabe'], tip: 'Escondeu os espias em Jericó.' },
  { id: 'p45', name: 'Neemias', aliases: ['neemias'], tip: 'Reconstruiu os muros de Jerusalém.' },
]

export const CHARACTERS_BY_ID = new Map(CHARACTERS.map((c) => [c.id, c]))
