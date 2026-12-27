# PCD Games: como retomar

Guia rápido do estado do projeto (atualizado em 22/12/2026). Padrão do código e como criar um jogo: `ARQUITETURA.md`.

## Onde está cada coisa
- **Site:** https://luizvictor-lv.github.io/pcd-games/ (push na `main` publica sozinho pelo GitHub Actions)
- **Repositório:** `luizvictor-lv/pcd-games`, público
- **Firebase:** projeto `pcd-games-fa2f6` (plano Spark). Login anônimo + Firestore.
  As regras ficam em `firestore.rules` e são publicadas colando no console (Firestore → Regras).
- **Servidor (Cloudflare Worker):** `gemini-helper`, código em `worker/src/index.ts`.
  URL: https://gemini-helper.luizvictormelo-14.workers.dev
  Secrets no painel da Cloudflare: `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `CALLS_APP_SECRET`, `TURN_KEY_TOKEN`.
  Variáveis: `FIREBASE_PROJECT_ID`, `GEMINI_MODEL`, `CLAUDE_MODEL=claude-haiku-5-5`, `CALLS_APP_ID`, `TURN_KEY_ID` (ver `worker/wrangler.toml`).
- **APK Android:** workflow "Gerar APK Android", roda manualmente (Capacitor 9, CLI pede Node 24).

## Stack
React 19 + TypeScript + Vite 8 + Tailwind v4, Firebase 13, Capacitor 9.
Fonte Bricolage Grotesque. Sons por WebAudio (`src/lib/sound.ts`).

## Dados no Firestore
- `rooms/{codigo}` com `gameType`, `config`, `status` (`lobby|playing|stopping|voting|reveal|finished`), `currentRound`, `currentPayload`, `startedAt`, `endsAt`, `hostUid`.
- Subcoleções: `players`, `quizAnswers`, `stopAnswers`, `stopVotes`, `moves`, `cards`, `rounds`, `secrets` (inclui `secrets/bank`), `reactions`, `voice`.
- Dados de rodada marcados com `gr = "partida:rodada"`, para nada vazar entre rodadas.
- O resultado do quiz vai em `currentPayload.results` (por jogador), não mais nas respostas.

## Correções de 21/12/2026
- **Trava ao sair:** pontos sempre por `addPoints` (`src/services/players.ts`), que ignora quem saiu.
- **Leituras do Firebase** (grátis: 50 mil por dia): presença com avisos mais raros (`src/services/presence.ts`) e só o anfitrião recebe as respostas de todos (`src/hooks/useRoomState.ts`).
- **Call de voz desligada** (`src/config/features.ts`). O código continua em `src/features/voice`.
- **Limites da IA:** `worker/src/limits.ts`. Ordem: Claude, depois Gemini (limite próprio), depois as perguntas do jogo.

## Melhorias de 22/12/2026
- **Trocar de jogo sem sair da sala** (`changeGame` e `resetRoom` em `src/services/rooms.ts`): no lobby e no fim da partida. A configuração de cada jogo fica em `rooms.configs`.
- **Anfitrião fora do app** (`src/services/presence.ts`): `ownerUid` é o dono da sala e `hostUid` é quem comanda agora. No meio da partida, ao sair da tela, o comando passa na hora (`handOver`) e volta quando o dono retorna (`giveBack`).
- **Remover jogador** (`PlayersSheet`): fica em `rooms.removed` e não entra de novo até o anfitrião deixar.
- **Entrar com a partida encerrada** e **marcação de erro por 2 pessoas** (`FLAGS_TO_REMOVE`; documento `flags/{pergunta}~{uid}`).
- **Quiz Geral** (`geral`): temas fora da Bíblia, no mesmo motor do quiz. Perguntas prontas em `src/games/quiz/data/geralData.ts` (126, em 9 temas); as novas usam `mode: "geral"` no Worker. A regra de criação de sala no `firestore.rules` já inclui os jogos novos; enquanto não for publicada, o app cria a sala como quiz e troca em seguida.
- **Desenho e Mímica** (`src/games/desenho/`): fases `choose` e `act` no mesmo `playing`. O desenho é um texto que só cresce (`strokes.ts`), enviado a cada 2 s (`SEND_MS`), e quem assiste anima o trecho novo. Só o anfitrião recebe os palpites e conhece a palavra (`secrets`). Cerca de 4.500 leituras em 8 rodadas com 8 pessoas.
- **Prévia do link** (WhatsApp): etiquetas `og:` no `index.html` e imagem `public/convite-1.jpg`.
- **Complete o versículo:** 90 itens, conferidos com o texto da Almeida.
- As regras do Firestore mudaram: publicar `firestore.rules` no console.

## Correções de 26/12/2026
- **Stop Relâmpago:** temas próprios (`AddThemeField`, comum ao Stop); quem sai da sala sai da rodada na hora; "Não vale" junto com outra jogada não apaga a jogada.
- **Pontos em dobro:** todo fechamento de rodada passa por `closeRound` (transação).
- **Stop:** palavra igual recebe o mesmo resultado para todos que a escreveram.
- **Quem sou eu?:** palpite certo no último segundo vale.
- **Temas criados no Relâmpago** sempre entram no sorteio, se couberem nas rodadas (`themeSequence`).
- **Impostor:** se o impostor sai da sala, a rodada acaba e ninguém pontua.
- **Brincadeiras dos jogos de pergunta** (`src/games/quiz/jokes.ts`, todas as frases ficam lá): 3, 5 e 7+ erros; 3, 5 e 7+ acertos seguidos; quem deixou o tempo acabar. No máximo 2 por pergunta, e as frases mudam a cada partida. O Quiz Geral usa frases neutras e não zoa quem erra.
- **Troféus e "Dever de casa"** no fim da partida. Números de cada um em `currentPayload.stats` (`stats.ts`).
- **Pergunta em dobro:** uma por partida, na segunda metade (`config.doubleRound`), a partir de 4 perguntas.
- Testes em `tests/corridas.test.ts` e `tests/brincadeiras.test.ts`.

## Quiz da Lição (Escola Sabatina)
- Jogo separado (`licao`). Perguntas em `src/games/quiz/data/licaoData.ts`, por lição; regras em `licao.ts`. Hoje só a Lição 1 do 1º tri de 2027 tem perguntas.
- **O anfitrião é o professor.** Ele decide pergunta por pergunta e certifica (`LicaoReview.tsx`). Sem certificar, não começa. A revisão fica no celular dele, então dá para fazer em casa.
- Mudou o texto de uma pergunta? A chave muda e a certificação cai, de propósito.
- O professor não pontua (`payload.teacher`) e passa cada pergunta (`HostNextBar`). Sozinho na sala, ele joga para testar.
- Fonte dos títulos e datas: github.com/Adventech/sabbath-school-lessons (`src/pt/AAAA-TT`). **Não copiar o texto da lição**: direitos da Associação Geral. As perguntas são nossas, feitas dos textos bíblicos.

## Impostor presencial
- Temas extras (Harry Potter, Marvel) em `EXTRA_WORDS`, `src/games/impostor/data.ts`. Vêm desmarcados.
- Escolha "Presencial" nas regras do Impostor (`config.live`). O app só entrega as cartas: sem tempo, votação ou pontos, e rodadas sem limite.
- Tela em `LiveScreen.tsx` e `LiveCard.tsx`. A carta tem a mesma cor e o mesmo som para todos, para não entregar o impostor de longe.
- O anfitrião revela e começa a próxima (`manualNext` em `src/games/types.ts`).

## Conforto dos jogadores
- **Tela sempre acesa** na sala (`src/hooks/useWakeLock.ts`), para o celular do anfitrião não apagar e travar a partida.
- **Voltar por outro aparelho/navegador:** quem entra com o mesmo apelido de alguém sem sinal há 90 s (`RECLAIM_AFTER_MS`) ocupa o lugar; o anfitrião junta os pontos e apaga o lugar antigo (`mergeReturningSeats` + `src/hooks/useSeatMerge.ts`). Não precisa mudar as regras do Firestore.
- **Perguntas adiantadas:** no lobby, o anfitrião já pede as perguntas da IA (`prefetchQuiz`), 2,5 s depois da última mudança na configuração. Ao começar, usa o que já chegou; se vier vazio, pede na hora.

## Bloco 2 (21/12/2026)
- **Placar da noite:** campos `night` (pontos de partidas anteriores) e `wins` em cada jogador; `resetRoom` soma o placar da partida antes de zerar. Aparece no lobby entre partidas e no final a partir da 2ª partida (`src/components/game/NightBoard.tsx`).
- **Reações rápidas:** botão 😀 no topo; `rooms/{código}/reactions/{uid}` (um documento por jogador, sobrescrito a cada emoji). Código em `src/services/reactions.ts`, `src/hooks/useReactions.ts` e `src/components/room/Reaction*.tsx`.
- **Quiz:** referência bíblica em destaque na revelação ("📖 Está em …"). Botão "Viu algum erro nesta pergunta?" grava em `flags/{id}` (coleção fora das salas); perguntas marcadas por 2 pessoas saem do baralho de todas as salas e entram na lista que a IA evita.
- **Regras novas no `firestore.rules`:** `flags` e `reactions`. Precisam ser coladas no console. Sem elas, o jogo segue: as reações só aparecem no próprio celular e a marcação de erro fica só no aparelho.
- **Layout:** celular primeiro; tablet com coluna mais larga; computador com lobby, revelação do quiz e tela final em duas colunas. Jogos de festa ficam numa coluna centralizada de até 2xl.
- **Prévia:** `npm run dev` e abrir `/preview/preview.html?s=` com `home`, `lobby-<jogo>`, `quiz`, `reveal`, `tf`, `final`, `night`, `reactions`, `stop`, `voting`, `results`.

## Jogos
Quiz Bíblico, Stop, Stop Relâmpago (`tecla`), Impostor, Quem sou eu? (`quemsou`), Verdade ou Mentira (`verdade`), Complete o versículo (`versiculo`).

## Detalhes importantes
- **Quiz:** perguntas novas por IA em lotes paralelos com foco por parte da Bíblia. Filtro por assunto (`sameSubject`) e por personagem (`entities`, no máximo um por partida). Histórico de 300 textos no celular do anfitrião. 3 s de "Prepare-se" antes de liberar as alternativas (`QUIZ_LEAD_MS`).
- **IA:** Haiku 5.5 **não aceita `temperature`** (dá erro 400). Gemini fica como reserva. Logs do Worker com "claude ok/erro" e "gemini ok".
- **Stop Relâmpago:**
  - Primeiro toca na letra, depois a palavra (opcional) e "Enviar".
  - 👎 Não vale: mais da metade dos outros jogadores derruba a palavra.
  - Janela de 6 s (`TECLA_CLOSING_MS`) para contestar a última palavra antes do placar.
- **Call de voz (desligada):** para voltar, `FEATURES.voice = true` e `VOICE_ENABLED = "true"` no Worker.
  - Cloudflare Realtime (SFU), app `pcd-games-voz`, mais TURN como reserva.
  - Cliente em `src/features/voice/`.
  - O Worker faz o repasse (`action: 'calls'`, operações `ice`, `new_session`, `tracks_new`, `renegotiate`, `tracks_close`).
  - `?voicetest=1` liga um modo de teste com som sintético e eco do próprio áudio.

## Pendente
- Testar o "Não vale" do Stop Relâmpago com várias pessoas.
- Ideias para depois: Desenha e adivinha, Forca em equipe, APK.

## Publicar o Worker sem wrangler
1. Gerar o bundle: `cd worker && npx esbuild src/index.ts --bundle --format=esm --platform=neutral --minify --outfile=dist/worker.js`.
2. Enviar por PUT multipart para `/accounts/{id}/workers/scripts/gemini-helper`, com:
   - `keep_bindings: ["secret_text"]`;
   - `observability: { enabled: true }` (sem isso os logs desligam);
   - as variáveis de texto listadas acima, `VOICE_ENABLED` e o binding `LIMITER` (Durable Object `UsageLimiter`). A migração `v1` já foi aplicada: não envie de novo.
