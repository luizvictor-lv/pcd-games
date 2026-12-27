// Impostor e Quem sou eu? — palavras bíblicas e temas extras.
const BIBLE_WORDS: Record<string, string[]> = {
  Personagem: ['Moisés', 'Davi', 'Golias', 'Noé', 'Abraão', 'Sansão', 'Daniel', 'Jonas', 'Pedro', 'Paulo', 'Maria', 'José do Egito', 'Salomão', 'Elias', 'Ester', 'Rute', 'Zaqueu', 'Judas', 'Adão', 'Eva', 'Lázaro', 'Gideão', 'Samuel', 'Josué', 'Jacó', 'Isaque', 'Sara', 'Raquel', 'Jó', 'João Batista', 'Tomé', 'Maria Madalena', 'Dalila', 'Faraó', 'Rei Saul', 'Pilatos', 'Herodes', 'Nicodemos', 'Mateus', 'Débora'],
  Lugar: ['Belém', 'Jerusalém', 'Egito', 'Jericó', 'Nazaré', 'Babilônia', 'Monte Sinai', 'Rio Jordão', 'Mar Vermelho', 'Jardim do Éden', 'Galileia', 'Getsêmani', 'Sodoma', 'Nínive', 'Cova dos leões', 'Torre de Babel', 'Templo de Salomão', 'Deserto', 'Gólgota', 'Mar da Galileia', 'Fornalha ardente', 'Tanque de Betesda'],
  Objeto: ['Arca de Noé', 'Cajado', 'Funda', 'Tábuas da Lei', 'Coroa de espinhos', 'Cruz', 'Manjedoura', 'Harpa', 'Trombeta', 'Arca da Aliança', 'Túnica colorida', 'Pães e peixes', 'Moedas de prata', 'Rede de pesca', 'Candelabro', 'Maná', 'Bezerro de ouro', 'Vara de Arão', 'Escada de Jacó', 'Túmulo vazio', 'Incenso', 'Espada', 'Vinho', 'Sarça ardente'],
  Animal: ['Serpente', 'Leão', 'Jumenta', 'Pomba', 'Corvo', 'Ovelha', 'Grande peixe', 'Camelo', 'Cordeiro', 'Gafanhoto', 'Rã', 'Galo', 'Porco', 'Bode', 'Cavalo', 'Formiga', 'Urso'],
}

/** Temas fora da Bíblia: só entram se o anfitrião marcar. Para criar outro, é só acrescentar aqui. */
const EXTRA_WORDS: Record<string, string[]> = {
  'Harry Potter': ['Rony Weasley', 'Hermione', 'Dumbledore', 'Voldemort', 'Snape', 'Hagrid', 'Draco Malfoy', 'Sirius Black', 'Dobby', 'Gina Weasley', 'Neville', 'Luna Lovegood', 'Professora Minerva', 'Belatriz', 'Edwiges', 'Bicuço', 'Dementador', 'Basilisco', 'Hogwarts', 'Beco Diagonal', 'Azkaban', 'Floresta Proibida', 'Plataforma 9¾', 'Expresso de Hogwarts', 'Câmara Secreta', 'Salgueiro Lutador', 'Varinha', 'Chapéu Seletor', 'Capa da Invisibilidade', 'Pomo de Ouro', 'Quadribol', 'Vassoura voadora', 'Pedra Filosofal', 'Horcrux', 'Mapa do Maroto', 'Cálice de Fogo', 'Vira-tempo', 'Espelho de Ojesed', 'Cerveja amanteigada', 'Grifinória', 'Sonserina', 'Corvinal', 'Lufa-Lufa'],
  Marvel: ['Homem de Ferro', 'Capitão América', 'Thor', 'Hulk', 'Homem-Aranha', 'Viúva Negra', 'Gavião Arqueiro', 'Pantera Negra', 'Doutor Estranho', 'Feiticeira Escarlate', 'Visão', 'Loki', 'Thanos', 'Groot', 'Rocket', 'Senhor das Estrelas', 'Gamora', 'Drax', 'Homem-Formiga', 'Capitã Marvel', 'Soldado Invernal', 'Nick Fury', 'Ultron', 'Wolverine', 'Deadpool', 'Professor Xavier', 'Magneto', 'Tempestade', 'Ciclope', 'Venom', 'Duende Verde', 'Doutor Octopus', 'Demolidor', 'Justiceiro', 'Motoqueiro Fantasma', 'Surfista Prateado', 'Quarteto Fantástico', 'Wakanda', 'Asgard', 'Manopla do Infinito', 'Joias do Infinito', 'Martelo do Thor', 'Escudo do Capitão América', 'Torre dos Vingadores'],
}

export const BIBLE_CATEGORIES = Object.keys(BIBLE_WORDS)
export const EXTRA_CATEGORIES = Object.keys(EXTRA_WORDS)
export const IMPOSTOR_WORDS: Record<string, string[]> = { ...BIBLE_WORDS, ...EXTRA_WORDS }

/** Sorteia uma palavra do tema que não saiu há pouco. Se todas já saíram, evita só a metade mais recente. */
export function pickWord(category: string, seen: string[]): string {
  const words = IMPOSTOR_WORDS[category]
  const fresh = words.filter((w) => !seen.includes(w))
  const recent = seen.filter((w) => words.includes(w)).slice(-Math.floor(words.length / 2))
  const list = fresh.length ? fresh : words.filter((w) => !recent.includes(w))
  return list[Math.floor(Math.random() * list.length)]
}
