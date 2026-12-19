# PCD Games: Quiz Bíblico + Stop em tempo real

App Android (APK) para jogar com amigos. React + TypeScript + Vite + Tailwind, empacotado com Capacitor.

- **Firebase** (plano grátis Spark): Firestore em tempo real + login anônimo.
- **IA (Gemini)**: um Cloudflare Worker (`worker/`) guarda a `GEMINI_API_KEY` e só atende quem está logado no seu Firebase. A chave nunca entra no app.
- **Fallback**: se a IA cair, demorar ou bater o limite (HTTP 429), o jogo segue com as perguntas e a validação locais.

## 1. Configurar o Firebase (uma vez)

1. No [console do Firebase](https://console.firebase.google.com), abra seu projeto → ⚙️ **Configurações do projeto** → **Seus apps** → **Adicionar app → Web**. Copie os valores do `firebaseConfig`.
2. Copie `.env.example` para `.env` e cole os valores.
3. **Authentication → Método de login → Anônimo → Ativar.**
4. **Firestore Database → Criar banco** (modo produção; região `southamerica-east1` fica mais perto de Sergipe).
5. **Regras do Firestore**: cole o conteúdo de `firestore.rules` na aba *Regras* e publique
   (ou: `npx firebase-tools login && npx firebase-tools deploy --only firestore:rules --project SEU_PROJETO`).

## 2. Subir a IA (opcional, mas recomendado)

```bash
cd worker
npm install
# edite wrangler.toml: FIREBASE_PROJECT_ID = "id-do-seu-projeto"
npx wrangler login
npx wrangler secret put GEMINI_API_KEY   # cole a chave do Google AI Studio
npx wrangler deploy                      # mostra a URL, ex.: https://gemini-helper.SEU.workers.dev
```

Coloque essa URL em `VITE_AI_URL` no `.env`. Sem ela o app funciona do mesmo jeito, só sem a IA.

Ações do Worker (POST JSON, `Authorization: Bearer <token do Firebase>`):

| action | entrada | saída |
|---|---|---|
| `reformulate_quiz` | `question`, `options[]`, `correct` | `{ ok, question }` |
| `validate_stop` | `theme`, `letter`, `word` | `{ ok, valid, reason }` |

Em erro ou 429 responde `{ ok:false, fallback:true }` com status 200. Para trocar o modelo, edite `GEMINI_MODEL` no `wrangler.toml` (lista em ordem de preferência; se um não existir, tenta o próximo).

## 3. Gerar o APK

### Opção A — GitHub Actions (sem instalar nada)
1. Suba esta pasta para um repositório **público** no GitHub (Actions é grátis em repositório público).
2. O `.env` já vai junto (a config do Firebase é pública), então não precisa de secrets.
3. Aba **Actions → Gerar APK Android → Run workflow**. No fim, baixe o artefato `rodada-apk`.

### Opção B — no seu Ubuntu
Precisa de Node 24, JDK 21 e Android SDK (o Android Studio instala o SDK).
```bash
npm install
npm run android:apk
# APK em android/app/build/outputs/apk/debug/app-debug.apk
```

## Desenvolvimento

```bash
npm run dev               # abre no navegador (use 2 abas anônimas para simular 2 jogadores)
npm run preview:screens   # prévia das telas com dados falsos (preview/preview.html?s=lobby|quiz|reveal|stop|voting|results|final)
```

### Organização
```
src/
  data/            perguntas do quiz (50), temas, letras e dicionário local do Stop
  services/
    gameService.ts todas as operações do Firestore (salas, rodadas, respostas, votos)
    scoring.ts     pontuação do Stop (função pura)
    aiService.ts   chamada ao Worker com timeout e fallback local
  hooks/
    useRoomState   tempo real da sala (onSnapshot) + presença + relógio do servidor
    useHostEngine  "juiz" que roda no celular do anfitrião (fecha rodadas, abre votação…)
  screens/         Home, Lobby, Quiz, Stop (escrever/votar/resultado), Final
firestore.rules    segurança: só o anfitrião controla a sala; cada um escreve só o que é seu
worker/            Cloudflare Worker gemini-helper
```

### Como funciona
- **Sala**: código de 5 letras. Até 20 jogadores. Quem cria é o anfitrião 👑.
- **Anfitrião caiu?** Se ficar 30s sem sinal, o jogador mais antigo assume sozinho.
- **Quiz**: 500 pontos por acertar + até 500 pela rapidez. A resposta certa fica em `secrets/`, que só o anfitrião lê.
- **Stop**: qualquer um com tudo preenchido aperta STOP (ou o tempo acaba). Depois vem a votação anônima:
  válida e única = 10, repetida = 5, inválida = 0. Sem votos, vale; se ninguém votou e a IA reprovou, não vale.
- Se o app fechar no meio, ao abrir de novo ele volta para a sala.

### Coleções do Firestore
```
rooms/{código}                 gameType, config, status, game, currentRound, currentPayload, startedAt, endsAt, hostUid
  players/{uid}                nickname, score, joinedAt, lastSeen
  quizAnswers/{gr}_{uid}       gr, round, playerId, selectedOption, answeredAt, isCorrect*, points*
  stopAnswers/{gr}_{uid}       gr, round, playerId, answers{tema: palavra}
  stopVotes/{gr}_{uid}         gr, round, voterId, votes{"uid|tema": valid|duplicate|invalid}
  rounds/{gr}                  ai{…}, results{…}          (escrito pelo anfitrião)
  secrets/{gr}                 correct                    (só o anfitrião lê)
```
`gr` = `partida:rodada` (ex.: `2:5`), para "jogar de novo" não misturar com a partida anterior.
