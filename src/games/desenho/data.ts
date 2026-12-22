/**
 * Palavras para desenhar ou fazer mímica.
 * "Televisão/TV": a primeira aparece na tela; as outras também valem como resposta.
 */
export const DRAW_WORDS: Record<string, string[]> = {
  Bíblia: [
    'Arca de Noé/Arca', 'Davi e Golias/Davi/Golias', 'Jonas e o peixe/Jonas/Jonas e a baleia', 'Cova dos leões/Daniel na cova dos leões/Daniel',
    'Torre de Babel/Babel', 'Mar Vermelho se abrindo/Mar Vermelho/Abertura do Mar Vermelho', 'Sansão', 'Cruz', 'Coroa de espinhos', 'Manjedoura/Presépio',
    'Dez Mandamentos/10 mandamentos/Tábuas da Lei', 'Serpente no Éden/Serpente', 'Sarça ardente/Sarça', 'Última Ceia/Santa Ceia/Ceia', 'Pão e vinho',
    'Reis Magos/Três Reis Magos', 'Zaqueu na árvore/Zaqueu', 'Andar sobre as águas/Jesus andando sobre as águas', 'Batismo', 'Anjo', 'Ovelha perdida',
    'Multiplicação dos pães/Pães e peixes', 'Adão e Eva', 'Muralhas de Jericó/Muros de Jericó/Jericó', 'Harpa', 'Escada de Jacó/Jacó', 'Pomba com ramo/Pomba', 'Bom samaritano/Samaritano',
  ],
  Animais: [
    'Girafa', 'Elefante', 'Pinguim', 'Canguru', 'Tartaruga', 'Caranguejo', 'Polvo', 'Borboleta', 'Cobra', 'Macaco', 'Galinha', 'Jacaré', 'Aranha', 'Coruja', 'Coelho',
    'Tubarão', 'Porco', 'Sapo', 'Papagaio', 'Caracol/Caramujo', 'Bicho-preguiça/Preguiça', 'Tamanduá', 'Vaca', 'Morcego', 'Formiga', 'Abelha', 'Rinoceronte', 'Camelo',
  ],
  Objetos: [
    'Guarda-chuva/Sombrinha', 'Óculos', 'Televisão/TV', 'Geladeira', 'Tesoura', 'Ventilador', 'Escada', 'Vassoura', 'Relógio', 'Chave', 'Mochila', 'Espelho', 'Vela', 'Martelo',
    'Celular/Telefone', 'Rede de dormir/Rede', 'Escova de dentes/Escova', 'Liquidificador', 'Lâmpada', 'Panela', 'Travesseiro', 'Cadeado', 'Garrafa', 'Caneta', 'Tomada', 'Controle remoto/Controle', 'Chinelo/Sandália/Havaiana', 'Máquina de lavar',
  ],
  Comida: [
    'Pizza', 'Sorvete', 'Banana', 'Abacaxi', 'Pipoca', 'Cachorro-quente', 'Bolo de aniversário/Bolo', 'Churrasco', 'Coxinha', 'Melancia', 'Ovo frito/Ovo', 'Hambúrguer/Sanduíche',
    'Cuscuz', 'Milho', 'Coco', 'Caju', 'Macarrão/Espaguete', 'Pastel', 'Picolé', 'Café', 'Tapioca', 'Uva', 'Pirulito', 'Queijo', 'Feijoada', 'Cenoura', 'Brigadeiro', 'Açaí',
  ],
  Lugares: [
    'Praia', 'Igreja', 'Escola', 'Hospital', 'Aeroporto', 'Cinema', 'Supermercado/Mercado', 'Fazenda', 'Castelo', 'Ilha', 'Vulcão', 'Deserto', 'Cachoeira', 'Farol', 'Ponte',
    'Circo', 'Zoológico', 'Piscina', 'Padaria', 'Parque de diversões/Parque', 'Estádio de futebol/Estádio', 'Biblioteca', 'Pirâmides do Egito/Pirâmide/Pirâmides', 'Cristo Redentor', 'Ponto de ônibus', 'Caverna', 'Elevador', 'Cemitério',
  ],
  Profissões: [
    'Médico', 'Bombeiro', 'Professor', 'Cozinheiro/Chef', 'Policial', 'Dentista', 'Motorista', 'Pescador', 'Cabeleireiro/Barbeiro', 'Astronauta', 'Pintor', 'Palhaço', 'Garçom',
    'Carteiro', 'Pastor', 'Mecânico', 'Fotógrafo', 'Jogador de futebol/Jogador', 'Cantor', 'Pedreiro', 'Agricultor/Fazendeiro', 'Juiz', 'Mágico', 'Piloto de avião/Piloto', 'Costureira', 'Eletricista', 'Entregador/Motoboy', 'Bailarina',
  ],
  Ações: [
    'Dormir', 'Pescar', 'Dançar', 'Tomar banho/Banho', 'Escovar os dentes', 'Andar de bicicleta/Bicicleta', 'Tirar selfie/Selfie', 'Chorar', 'Nadar', 'Cozinhar', 'Dirigir', 'Jogar bola/Futebol',
    'Varrer a casa/Varrer', 'Pular corda', 'Espirrar', 'Tocar violão/Violão', 'Trocar pneu', 'Fazer a barba/Barbear', 'Andar a cavalo/Cavalgar', 'Passar roupa', 'Soltar pipa/Empinar pipa', 'Lavar a louça/Lavar louça', 'Subir na árvore',
    'Pentear o cabelo/Pentear', 'Orar/Rezar', 'Trocar fralda', 'Escorregar', 'Abraçar/Abraço',
  ],
  Natureza: [
    'Arco-íris', 'Sol', 'Lua', 'Chuva', 'Árvore', 'Flor', 'Nuvem', 'Raio/Relâmpago', 'Montanha', 'Rio', 'Estrela', 'Cacto', 'Coqueiro', 'Fogo', 'Neve', 'Onda', 'Vento', 'Girassol',
    'Folha', 'Planeta', 'Estrela cadente', 'Tornado/Furacão', 'Pôr do sol', 'Eclipse', 'Cogumelo', 'Rosa', 'Terremoto', 'Lagoa/Lago',
  ],
  Diversão: [
    'Amarelinha', 'Xadrez', 'Dominó', 'Bola de gude', 'Videogame', 'Roda-gigante', 'Montanha-russa', 'Esconde-esconde', 'Cabo de guerra', 'Boneco de neve', 'Pião', 'Balanço',
    'Fogueira de São João/Fogueira', 'Quadrilha/Festa junina', 'Trio elétrico', 'Sanfona', 'Bateria', 'Surfe/Surfar', 'Skate', 'Basquete', 'Vôlei', 'Boliche', 'Capoeira', 'Cama elástica/Pula-pula', 'Árvore de Natal', 'Papai Noel', 'Dado', 'Festa de aniversário/Aniversário',
  ],
}

export const DRAW_THEMES = Object.keys(DRAW_WORDS)
