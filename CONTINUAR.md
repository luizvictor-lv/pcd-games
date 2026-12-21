# PCD Games: como retomar

Guia rápido do estado do projeto (atualizado em 20/12/2026).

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

## Arquitetura
- `rooms/{codigo}` com `gameType`, `config`, `status` (`lobby|playing|stopping|voting|reveal|finished`), `currentRound`, `currentPayload`, `startedAt`, `endsAt`, `hostUid`.
- Subcoleções: `players`, `quizAnswers`, `stopAnswers`, `stopVotes`, `moves`, `cards`, `rounds`, `secrets` (inclui `secrets/bank`), `voice`.
- Dados de rodada marcados com `gr = "partida:rodada"`, para nada vazar entre rodadas.
- **Motor do anfitrião:** `src/hooks/useHostEngine.ts` roda no celular de quem comanda; troca de anfitrião após 30 s sem sinal.
- **Regras de cada jogo:** `src/services/gameService.ts`.

## Conforto dos jogadores
- **Tela sempre acesa** na sala (`src/hooks/useWakeLock.ts`), para o celular do anfitrião não apagar e travar a partida.
- **Voltar por outro aparelho/navegador:** quem entra com o mesmo apelido de alguém sem sinal há 45 s (`RECLAIM_AFTER_MS`) ocupa o lugar; o anfitrião junta os pontos e apaga o lugar antigo (`mergeReturningSeats` + `src/hooks/useSeatMerge.ts`). Não precisa mudar as regras do Firestore.
- **Perguntas adiantadas:** no lobby, o anfitrião já pede as perguntas da IA (`prefetchQuiz`), 2,5 s depois da última mudança na configuração. Ao começar, usa o que já chegou; se vier vazio, pede na hora.

## Jogos
Quiz Bíblico, Stop, Stop Relâmpago (`tecla`), Impostor, Quem sou eu? (`quemsou`), Verdade ou Mentira (`verdade`), Complete o versículo (`versiculo`).

## Detalhes importantes
- **Quiz:** perguntas novas por IA em lotes paralelos com foco por parte da Bíblia. Filtro por assunto (`sameSubject`) e por personagem (`entities`, no máximo um por partida). Histórico de 300 textos no celular do anfitrião. 3 s de "Prepare-se" antes de liberar as alternativas (`QUIZ_LEAD_MS`).
- **IA:** Haiku 5.5 **não aceita `temperature`** (dá erro 400). Gemini fica como reserva. Logs do Worker com "claude ok/erro" e "gemini ok".
- **Stop Relâmpago:**
  - Primeiro toca na letra, depois a palavra (opcional) e "Enviar".
  - 👎 Não vale: mais da metade dos outros jogadores derruba a palavra.
  - Janela de 6 s (`TECLA_CLOSING_MS`) para contestar a última palavra antes do placar.
- **Call de voz:**
  - Cloudflare Realtime (SFU), app `pcd-games-voz`, mais TURN como reserva.
  - Cliente em `src/lib/voice.ts` e `src/hooks/useVoice.ts`; interface em `src/components/VoiceBar.tsx`.
  - O Worker faz o repasse (`action: 'calls'`, operações `ice`, `new_session`, `tracks_new`, `renegotiate`, `tracks_close`).
  - `?voicetest=1` liga um modo de teste com som sintético e eco do próprio áudio.

## Pendente
- Testar a call com 2 ou mais celulares de verdade (o navegador de teste bloqueia WebRTC).
- Testar o "Não vale" do Stop Relâmpago com várias pessoas.
- Ideias para depois: Desenha e adivinha, Forca em equipe, APK.

## Publicar o Worker sem wrangler
1. Gerar o bundle: `cd worker && npx esbuild src/index.ts --bundle --format=esm --platform=neutral --minify --outfile=dist/worker.js`.
2. Enviar por PUT multipart para `/accounts/{id}/workers/scripts/gemini-helper`, com:
   - `keep_bindings: ["secret_text"]`;
   - `observability: { enabled: true }` (sem isso os logs desligam);
   - as variáveis de texto listadas acima.
