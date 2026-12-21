// Complete o versículo: começo do versículo + final certo + 3 finais errados.
// Texto baseado na tradução de Almeida (edição clássica, domínio público).
export interface VerseItem {
  id: string
  start: string
  end: string
  wrong: string[]
  ref: string
}

export const VERSES: VerseItem[] = [
  { id: 'c01', ref: 'João 3:16', start: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito,', end: 'para que todo aquele que nele crê não pereça, mas tenha a vida eterna.', wrong: ['para que o mundo fosse salvo pela lei.', 'a fim de julgar as nações da terra.', 'para que todos os povos o servissem.'] },
  { id: 'c02', ref: 'Salmos 23:1', start: 'O Senhor é o meu pastor;', end: 'nada me faltará.', wrong: ['a ele clamarei.', 'nele confiarei.', 'meu refúgio e fortaleza.'] },
  { id: 'c03', ref: 'Filipenses 4:13', start: 'Posso todas as coisas', end: 'naquele que me fortalece.', wrong: ['pela fé que tenho.', 'quando oro sem cessar.', 'se eu não desanimar.'] },
  { id: 'c04', ref: 'Gênesis 1:1', start: 'No princípio criou Deus', end: 'os céus e a terra.', wrong: ['a luz e as trevas.', 'o homem e a mulher.', 'os mares e os rios.'] },
  { id: 'c05', ref: 'João 14:6', start: 'Eu sou o caminho,', end: 'e a verdade e a vida; ninguém vem ao Pai senão por mim.', wrong: ['e a porta das ovelhas; quem entrar será salvo.', 'e o pão da vida; quem vem a mim não terá fome.', 'e a luz do mundo; quem me segue não andará em trevas.'] },
  { id: 'c06', ref: 'Salmos 119:105', start: 'Lâmpada para os meus pés é tua palavra', end: 'e luz para o meu caminho.', wrong: ['e força para as minhas mãos.', 'e alegria para o meu coração.', 'e escudo contra os meus inimigos.'] },
  { id: 'c07', ref: 'Provérbios 3:5', start: 'Confia no Senhor de todo o teu coração', end: 'e não te estribes no teu próprio entendimento.', wrong: ['e ele te dará os desejos do teu coração.', 'e serás como a árvore plantada junto às águas.', 'e todos os teus inimigos fugirão.'] },
  { id: 'c08', ref: 'Mateus 6:33', start: 'Buscai primeiro o reino de Deus, e a sua justiça,', end: 'e todas estas coisas vos serão acrescentadas.', wrong: ['e achareis descanso para as vossas almas.', 'e a porta vos será aberta.', 'e vivereis em paz com todos os homens.'] },
  { id: 'c09', ref: 'Romanos 8:28', start: 'E sabemos que todas as coisas contribuem juntamente para o bem', end: 'daqueles que amam a Deus.', wrong: ['de todos os que pedem com fé.', 'dos que guardam a lei.', 'de quem não desiste.'] },
  { id: 'c10', ref: 'Josué 1:9', start: 'Esforça-te, e tem bom ânimo; não pasmes, nem te espantes;', end: 'porque o Senhor, teu Deus, é contigo, por onde quer que andares.', wrong: ['porque a batalha já está ganha.', 'porque os teus inimigos são poucos.', 'porque o teu exército é forte.'] },
  { id: 'c11', ref: 'Mateus 11:28', start: 'Vinde a mim, todos os que estais cansados e oprimidos,', end: 'e eu vos aliviarei.', wrong: ['e eu vos darei pão.', 'e sereis salvos.', 'e eu vos ensinarei a lei.'] },
  { id: 'c12', ref: 'Salmos 46:1', start: 'Deus é o nosso refúgio e fortaleza,', end: 'socorro bem presente na angústia.', wrong: ['luz que brilha nas trevas.', 'pastor que guia as ovelhas.', 'rocha que não se abala.'] },
  { id: 'c13', ref: '1 João 4:8', start: 'Aquele que não ama não conhece a Deus;', end: 'porque Deus é amor.', wrong: ['porque Deus é luz.', 'porque Deus é santo.', 'porque não guardou a lei.'] },
  { id: 'c14', ref: 'Hebreus 11:1', start: 'Ora, a fé é o firme fundamento das coisas que se esperam,', end: 'e a prova das coisas que se não veem.', wrong: ['e a esperança dos que sofrem.', 'e o caminho para a salvação.', 'e a força dos que oram.'] },
  { id: 'c15', ref: 'João 8:32', start: 'E conhecereis a verdade,', end: 'e a verdade vos libertará.', wrong: ['e vivereis para sempre.', 'e sereis meus discípulos.', 'e a luz vos guiará.'] },
  { id: 'c16', ref: 'Mateus 5:14', start: 'Vós sois a luz do mundo;', end: 'não se pode esconder uma cidade edificada sobre um monte.', wrong: ['brilhai como as estrelas no céu.', 'e a vossa luz nunca se apagará.', 'e o sal da terra.'] },
  { id: 'c17', ref: 'Romanos 6:23', start: 'Porque o salário do pecado é a morte,', end: 'mas o dom gratuito de Deus é a vida eterna, por Cristo Jesus, nosso Senhor.', wrong: ['mas a obediência traz a vida.', 'mas quem se arrepende será perdoado.', 'e todos pecaram e estão destituídos da glória de Deus.'] },
  { id: 'c18', ref: 'Salmos 37:5', start: 'Entrega o teu caminho ao Senhor;', end: 'confia nele, e ele tudo fará.', wrong: ['e ele te guardará de todo mal.', 'e não temerás mal algum.', 'e terás paz todos os dias.'] },
  { id: 'c19', ref: 'Isaías 41:10', start: 'Não temas, porque eu sou contigo;', end: 'não te assombres, porque eu sou teu Deus.', wrong: ['sou a tua luz e a tua salvação.', 'te levarei sobre asas de águia.', 'e nada te faltará.'] },
  { id: 'c20', ref: 'Mateus 28:20', start: 'E eis que eu estou convosco todos os dias,', end: 'até à consumação dos séculos.', wrong: ['até que eu volte.', 'enquanto houver fé na terra.', 'até o fim da vossa vida.'] },
  { id: 'c21', ref: 'Efésios 2:8', start: 'Porque pela graça sois salvos, por meio da fé;', end: 'e isso não vem de vós; é dom de Deus.', wrong: ['e pelas obras sois justificados.', 'e pela lei sois santificados.', 'e pela oração sois guardados.'] },
  { id: 'c22', ref: 'Salmos 133:1', start: 'Oh! Quão bom e quão suave é', end: 'que os irmãos vivam em união!', wrong: ['louvar ao Senhor pela manhã!', 'habitar na casa do Senhor!', 'descansar à sombra do Altíssimo!'] },
  { id: 'c23', ref: 'Provérbios 22:6', start: 'Instrui o menino no caminho em que deve andar,', end: 'e, até quando envelhecer, não se desviará dele.', wrong: ['e ele te honrará todos os dias.', 'e ele será sábio entre os homens.', 'e ele nunca passará necessidade.'] },
  { id: 'c24', ref: 'Marcos 16:15', start: 'Ide por todo o mundo,', end: 'pregai o evangelho a toda criatura.', wrong: ['curai os enfermos e expulsai os demônios.', 'e não leveis bolsa nem alforje.', 'e edificai igrejas em todas as cidades.'] },
  { id: 'c25', ref: 'Salmos 121:1', start: 'Elevo os meus olhos para os montes;', end: 'de onde me virá o socorro?', wrong: ['e vejo a glória do Senhor.', 'onde habita o Altíssimo.', 'e canto louvores ao meu Deus.'] },
  { id: 'c26', ref: 'João 11:25', start: 'Eu sou a ressurreição e a vida;', end: 'quem crê em mim, ainda que esteja morto, viverá.', wrong: ['quem me segue não andará em trevas.', 'quem come deste pão viverá para sempre.', 'ninguém vem ao Pai senão por mim.'] },
  { id: 'c27', ref: 'Eclesiastes 3:1', start: 'Tudo tem o seu tempo determinado,', end: 'e há tempo para todo o propósito debaixo do céu.', wrong: ['e o tempo de Deus é perfeito.', 'e tudo passa como a erva do campo.', 'e nada há de novo debaixo do sol.'] },
  { id: 'c28', ref: 'Lucas 1:37', start: 'Porque para Deus', end: 'nada é impossível.', wrong: ['tudo tem seu tempo.', 'não há acepção de pessoas.', 'mil anos são como um dia.'] },
  { id: 'c29', ref: 'Salmos 91:1', start: 'Aquele que habita no esconderijo do Altíssimo,', end: 'à sombra do Onipotente descansará.', wrong: ['nunca será abalado.', 'verá a glória do Senhor.', 'terá paz todos os dias.'] },
  { id: 'c30', ref: 'Mateus 7:7', start: 'Pedi, e dar-se-vos-á;', end: 'buscai, e encontrareis; batei, e abrir-se-vos-á.', wrong: ['crede, e sereis salvos; orai, e sereis ouvidos.', 'dai, e ser-vos-á dado; perdoai, e sereis perdoados.', 'vigiai e orai, para que não entreis em tentação.'] },
]

export const VERSES_BY_ID = new Map(VERSES.map((v) => [v.id, v]))
