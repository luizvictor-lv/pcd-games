# Padrão do código

Leia antes de mudar o app. Imports usam `@/`, que aponta para `src/`.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `src/games/<jogo>/` | Tudo de um jogo: `rules.ts`, `actions.ts`, `data.ts`, telas e `…Settings.tsx` |
| `src/games/catalog.ts` | Nome, emoji, cor, texto e mínimo de pessoas de cada jogo |
| `src/games/rules.ts` e `views.tsx` | Registro das regras e das telas |
| `src/components/ui/` | Peças visuais sem regra de jogo: `Button`, `Card`, `HeroCard`, `ChipPicker`, `Stepper`, `Sheet`, `StickyTop`… |
| `src/components/game/` | Peças comuns das partidas: `RoundHeader`, `RoundTimer`, `ScoreCard`, `ReadyBar`, `SettingsCard`… |
| `src/components/room/` e `home/` | Partes da sala e da tela inicial |
| `src/screens/` | Só montam componentes: `Home`, `RoomScreen`, `Lobby`, `FinalScreen` |
| `src/hooks/` | Estado e efeitos: `useRoomState`, `useHostEngine`, `usePresence`… |
| `src/services/` | Conversa com o Firestore |
| `src/config/features.ts` | Liga e desliga partes do app |
| `src/lib/` | Funções soltas (relógio, texto, som) |

## Como uma partida anda
1. `gameFlow.ts` chama `prepare` e `startRound` do jogo.
2. No celular do anfitrião, `useHostEngine` chama o `tick` do jogo a cada meio segundo.
3. O `tick` só decide **quando** mudar de fase e chama uma ação de `actions.ts` dentro de `run(chave, …)`.
4. Na fase `reveal`, a passagem para a próxima rodada é comum a todos os jogos.

## Criar um jogo novo
1. Acrescente o tipo em `GameType` e a configuração em `src/types.ts`.
2. Crie `src/games/<jogo>/` com `actions.ts`, `rules.ts`, a tela e as regras do lobby.
3. Registre em `catalog.ts`, `rules.ts` e `views.tsx`. O TypeScript acusa se faltar algum.
4. Se ele usa `moves` ou cartas secretas, inclua em `usesMoves`/`usesCards` no `useRoomState.ts`.
5. Aceite o tipo na criação de sala em `firestore.rules` e publique as regras no console.
6. Coloque a tela em `preview/preview.tsx` e um teste em `tests/`.

## Regras que evitam problemas
- **Fechar rodada: sempre com `closeRound`** (`src/services/closeRound.ts`). Soma os pontos uma vez só, mesmo com dois celulares comandando, e ignora quem já saiu (via `addPoints`).
- **Leituras custam caro.** Um documento escutado por 8 celulares gasta 8 leituras a cada mudança. Escute só o necessário e não grave a cada tecla.
- **`rules.ts` e `actions.ts` não importam telas.**
- **Nada de repetir visual.** Se a mesma marcação aparecer pela segunda vez, vira componente em `ui/` ou `game/`.
- **Nas telas, não dizer que algo foi feito por IA.**

## Antes de publicar
`npm test`, `npm run lint` e `npm run build`. Push na `main` roda os testes e publica o site.
Para ver as telas: `npm run dev` e abrir `/preview/preview.html?s=quiz`.
