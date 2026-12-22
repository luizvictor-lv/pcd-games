// Verdade ou Mentira bíblica: frases para a turma decidir se estão na Bíblia.
export interface TFStatement {
  id: string
  text: string
  truth: boolean
  explain: string // aparece na revelação
}

export const TF_STATEMENTS: TFStatement[] = [
  { id: 'v01', truth: true, text: 'Davi venceu Golias usando uma funda e uma pedra.', explain: '1 Samuel 17:49-50' },
  { id: 'v02', truth: false, text: 'A Bíblia diz que os magos que visitaram Jesus eram três.', explain: 'Mateus 2 não diz quantos eram; o "três" vem dos três presentes.' },
  { id: 'v03', truth: false, text: 'A Bíblia diz que o fruto proibido do Éden era uma maçã.', explain: 'Gênesis 3 fala só de "fruto".' },
  { id: 'v04', truth: false, text: 'O ditado "Deus ajuda quem cedo madruga" está na Bíblia.', explain: 'É ditado popular.' },
  { id: 'v05', truth: false, text: 'A frase "Faz a tua parte que eu te ajudarei" está na Bíblia.', explain: 'É ditado popular.' },
  { id: 'v06', truth: true, text: 'Jesus transformou água em vinho num casamento em Caná.', explain: 'João 2:1-11' },
  { id: 'v07', truth: true, text: 'Noé soltou um corvo e uma pomba para fora da arca.', explain: 'Gênesis 8:7-8' },
  { id: 'v08', truth: true, text: 'Sansão matou mil homens com uma queixada de jumento.', explain: 'Juízes 15:15' },
  { id: 'v09', truth: false, text: 'Maria Madalena era irmã de Lázaro.', explain: 'A irmã de Lázaro era Maria de Betânia (João 11).' },
  { id: 'v10', truth: true, text: 'Moisés tinha um irmão chamado Arão.', explain: 'Êxodo 4:14' },
  { id: 'v11', truth: false, text: 'Adão e Eva tiveram apenas dois filhos.', explain: 'Gênesis 5:4 diz que tiveram filhos e filhas.' },
  { id: 'v12', truth: true, text: 'Zaqueu subiu numa árvore para conseguir ver Jesus.', explain: 'Lucas 19:4' },
  { id: 'v13', truth: true, text: 'O profeta Elias foi alimentado por corvos.', explain: '1 Reis 17:6' },
  { id: 'v14', truth: false, text: 'Pedro foi o primeiro apóstolo a ser morto por sua fé.', explain: 'Foi Tiago, irmão de João (Atos 12:2).' },
  { id: 'v15', truth: true, text: 'Paulo naufragou e chegou à ilha de Malta.', explain: 'Atos 28:1' },
  { id: 'v16', truth: false, text: 'Abraão teve doze filhos, que deram origem às tribos de Israel.', explain: 'Quem teve doze filhos foi Jacó.' },
  { id: 'v17', truth: true, text: 'Raabe escondeu os espias de Israel em Jericó.', explain: 'Josué 2' },
  { id: 'v18', truth: false, text: 'Daniel foi jogado na fornalha ardente.', explain: 'Na fornalha foram Sadraque, Mesaque e Abede-Nego (Daniel 3).' },
  { id: 'v19', truth: true, text: 'Uma jumenta falou com o profeta Balaão.', explain: 'Números 22:28' },
  { id: 'v20', truth: false, text: 'Jesus nasceu em Nazaré.', explain: 'Nasceu em Belém (Mateus 2:1).' },
  { id: 'v21', truth: true, text: 'Jesus chorou quando foi ao túmulo de Lázaro.', explain: 'João 11:35' },
  { id: 'v22', truth: false, text: 'Moisés entrou na Terra Prometida.', explain: 'Ele só a viu de longe (Deuteronômio 34:4).' },
  { id: 'v23', truth: true, text: 'Ester foi rainha no reino da Pérsia.', explain: 'Ester 2:17' },
  { id: 'v24', truth: false, text: 'Salomão foi o primeiro rei de Israel.', explain: 'O primeiro foi Saul.' },
  { id: 'v25', truth: true, text: 'Gideão pediu um sinal a Deus usando uma porção de lã.', explain: 'Juízes 6:37' },
  { id: 'v26', truth: false, text: 'A Bíblia diz que "o dinheiro é a raiz de todos os males".', explain: 'O texto fala do "amor ao dinheiro" (1 Timóteo 6:10).' },
  { id: 'v27', truth: true, text: 'Pedro andou sobre as águas por um momento.', explain: 'Mateus 14:29' },
  { id: 'v28b', truth: false, text: 'Noé levou só um casal de cada animal para a arca.', explain: 'Dos animais limpos, Deus mandou levar mais (Gênesis 7:2).' },
  { id: 'v29', truth: true, text: 'Judas traiu Jesus por trinta moedas de prata.', explain: 'Mateus 26:15' },
  { id: 'v30', truth: false, text: 'A Bíblia diz o nome dos pais de Maria, mãe de Jesus.', explain: 'Os nomes Joaquim e Ana vêm da tradição, não da Bíblia.' },
  { id: 'v31', truth: true, text: 'Rute era moabita.', explain: 'Rute 1:4' },
  { id: 'v32', truth: false, text: 'A Bíblia diz que Caim matou Abel com uma pedra.', explain: 'Gênesis 4:8 não diz como.' },
  { id: 'v33', truth: true, text: 'Josué pediu que o sol parasse, e ele parou.', explain: 'Josué 10:12-13' },
  { id: 'v34', truth: false, text: 'O livro de Ester cita o nome de Deus várias vezes.', explain: 'Ester não menciona Deus pelo nome.' },
  { id: 'v35', truth: true, text: 'Lázaro estava havia quatro dias no túmulo quando Jesus o ressuscitou.', explain: 'João 11:17' },
  { id: 'v36', truth: true, text: 'Jesus foi batizado no rio Jordão.', explain: 'Mateus 3:13' },
  { id: 'v37', truth: false, text: 'Paulo foi um dos doze apóstolos escolhidos enquanto Jesus pregava.', explain: 'Paulo se converteu depois da ressurreição (Atos 9).' },
  { id: 'v38', truth: true, text: 'Neemias liderou a reconstrução dos muros de Jerusalém.', explain: 'Neemias 2-6' },
  { id: 'v39', truth: false, text: 'A arca de Noé parou no monte Sinai.', explain: 'Parou nos montes de Ararate (Gênesis 8:4).' },
  { id: 'v40', truth: true, text: 'Eliseu pediu porção dobrada do espírito de Elias.', explain: '2 Reis 2:9' },
  { id: 'v41', truth: false, text: 'Jacó lutou com um leão durante a noite.', explain: 'Lutou com um homem até o amanhecer (Gênesis 32:24).' },
  { id: 'v42', truth: true, text: 'Saulo ficou três dias sem enxergar depois de ver Jesus.', explain: 'Atos 9:9' },
  { id: 'v43', truth: false, text: 'Golias era da cidade de Jerusalém.', explain: 'Era de Gate (1 Samuel 17:4).' },
  { id: 'v44', truth: true, text: 'Mateus era cobrador de impostos antes de seguir Jesus.', explain: 'Mateus 9:9' },
  { id: 'v45', truth: false, text: 'Jesus usou sete pães para alimentar cinco mil homens.', explain: 'Foram cinco pães e dois peixes (Mateus 14:17).' },
  { id: 'v46', truth: true, text: 'Débora foi juíza de Israel.', explain: 'Juízes 4:4' },
  { id: 'v47', truth: false, text: 'Herodes foi quem mandou crucificar Jesus.', explain: 'Quem entregou Jesus para ser crucificado foi Pilatos.' },
  { id: 'v48', truth: true, text: 'Na primeira praga do Egito, as águas viraram sangue.', explain: 'Êxodo 7:20' },
]

export const TF_BY_ID = new Map(TF_STATEMENTS.map((t) => [t.id, t]))
