// Prévia das telas com dados falsos (só para desenvolvimento)
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import { Home } from '../src/screens/Home'
import { Lobby } from '../src/screens/Lobby'
import { QuizScreen } from '../src/screens/QuizScreen'
import { StopScreen } from '../src/screens/StopScreen'
import { FinalScreen } from '../src/screens/FinalScreen'
import type { RoomState } from '../src/hooks/useRoomState'
import { NightBoard } from '../src/components/NightBoard'
import { ReactionButton, ReactionLayer } from '../src/components/Reactions'
import { Logo } from '../src/components/ui'
import type { Room } from '../src/types'

const now = Date.now()
const players = [
  { id: 'me', nickname: 'Luiz', score: 1430, joinedAt: 1, lastSeen: now, avatar: '😎', readyFor: '1:3', night: 5200, wins: 1 },
  { id: 'p2', nickname: 'Ana Beatriz', score: 1720, joinedAt: 2, lastSeen: now, avatar: '🦄', readyFor: '1:3', night: 3900, wins: 1 },
  { id: 'p3', nickname: 'Carlos', score: 980, joinedAt: 3, lastSeen: now, avatar: '🤠', night: 4100 },
  { id: 'p4', nickname: 'Dani', score: 450, joinedAt: 4, lastSeen: now, avatar: '🐸', night: 2300 },
  { id: 'p5', nickname: 'Maria Eduarda', score: 300, joinedAt: 5, lastSeen: now, avatar: '🦊', night: 1200 },
]
const themes = ['Nome', 'Cidade/Estado/País', 'Animal', 'Fruta/Verdura/Legume']
const base = (r: Partial<Room>): RoomState => ({
  loading: false, roomGone: false, players, me: players[0], isHost: true, quizAnswers: [], stopAnswers: [], stopVotes: [],
  roundDoc: {}, error: null, online: true,
  room: { code: 'K7MPQ', gameType: 'quiz', config: { rounds: 10, seconds: 20, useAI: true }, status: 'lobby', game: 1, currentRound: 3,
    currentPayload: null, startedAt: now, endsAt: now + 12000, durationMs: 20000, hostUid: 'me', createdAt: now, ...r } as Room,
})
const quizPayload = { kind: 'quiz' as const, questionId: 'q33', question: 'Quem Jesus ressuscitou em Betânia depois de quatro dias?', options: ['Jairo', 'Lázaro', 'Eutico', 'Estêvão'], reformulated: true, reference: 'João 11' }
const stopAnswers = [
  { id: '1', round: 1, playerId: 'me', answers: { Nome: 'Marcos', 'Cidade/Estado/País': 'Maceió', Animal: 'Macaco', 'Fruta/Verdura/Legume': 'Manga' } },
  { id: '2', round: 1, playerId: 'p2', answers: { Nome: 'Mariana', 'Cidade/Estado/País': 'Manaus', Animal: 'Macaco', 'Fruta/Verdura/Legume': 'Melão' } },
  { id: '3', round: 1, playerId: 'p3', answers: { Nome: 'Maria', 'Cidade/Estado/País': 'Minas Gerais', Animal: 'Mosquito', 'Fruta/Verdura/Legume': 'Banana' } },
  { id: '4', round: 1, playerId: 'p4', answers: { Nome: 'Mel', 'Cidade/Estado/País': 'Mossoró', Animal: 'Baleia', 'Fruta/Verdura/Legume': 'Maçã' } },
]
const stopPayload = { kind: 'stop' as const, letter: 'M', themes, voteIndex: 2 }
const stopCfg = { rounds: 5, seconds: 90, votingSeconds: 60, themes, useAI: true }

const screens: Record<string, () => JSX.Element> = {
  home: () => <Home onEnter={() => {}} />,
  lobby: () => <Lobby state={base({ gameType: 'stop', config: stopCfg })} uid="me" />,
  quiz: () => <QuizScreen state={{ ...base({ status: 'playing', currentPayload: quizPayload }), quizAnswers: [{ id: 'x', round: 3, playerId: 'p2', selectedOption: 1, answeredAt: now }] }} uid="me" />,
  reveal: () => <QuizScreen state={{ ...base({ status: 'reveal', currentPayload: { ...quizPayload, correct: 1 } }), quizAnswers: [{ id: 'x', round: 3, playerId: 'me', selectedOption: 1, answeredAt: now, isCorrect: true, points: 812 }] }} uid="me" />,
  stop: () => <StopScreen state={base({ gameType: 'stop', config: stopCfg, status: 'playing', currentPayload: stopPayload, endsAt: now + 50000, durationMs: 90000 })} uid="me" />,
  voting: () => <StopScreen state={{ ...base({ gameType: 'stop', config: stopCfg, status: 'voting', currentPayload: stopPayload, endsAt: now + 40000, durationMs: 60000 }), stopAnswers,
    stopVotes: [{ id: 'v', round: 1, voterId: 'p2', votes: {}, confirmed: { Animal: true } }], roundReady: true,
    roundDoc: { ai: { 'Nome|maria': { valid: true, reason: 'Maria é um nome próprio comum.', source: 'ai' }, 'Fruta/Verdura/Legume|melao': { valid: true, reason: 'Melão é uma fruta.', source: 'ai' }, 'Animal|mosquito': { valid: false, reason: 'Mosquito é inseto, mas conta como animal.', source: 'ai' } } } }} uid="me" />,
  results: () => <StopScreen state={{ ...base({ gameType: 'stop', config: stopCfg, status: 'reveal', currentPayload: stopPayload }), stopAnswers,
    roundDoc: { results: { 'me|Nome': { result: 'valid', points: 10 }, 'p2|Nome': { result: 'valid', points: 10 }, 'p3|Nome': { result: 'valid', points: 10 }, 'me|Animal': { result: 'duplicate', points: 5 }, 'p2|Animal': { result: 'duplicate', points: 5 }, 'p3|Animal': { result: 'valid', points: 10 }, 'p3|Fruta/Verdura/Legume': { result: 'invalid', points: 0 }, 'me|Fruta/Verdura/Legume': { result: 'valid', points: 10 } } } }} uid="me" />,
  final: () => <FinalScreen state={base({ status: 'finished', game: 3 })} uid="me" onLeave={() => {}} />,
  lobbyquiz: () => <Lobby state={base({ game: 2, config: { rounds: 10, seconds: 20, useAI: true, level: 'misto' } })} uid="me" />,
  night: () => <NightBoard players={players} meId="me" games={3} includeCurrent final />,
  tf: () => <QuizScreen state={base({ gameType: 'verdade', status: 'reveal', currentPayload: { kind: 'quiz', variant: 'verdade', questionId: 'tf1', question: 'Jonas passou três dias e três noites dentro de um grande peixe.', options: ['Verdade', 'Mentira'], reformulated: false, correct: 0, explain: 'Jonas 1:17' } })} uid="me" />,
  reactions: () => (
    <>
      <ReactionLayer floating={[{ key: 'a', emoji: '😂', name: 'Ana Beatriz', x: 20, mine: false }, { key: 'b', emoji: '🔥', name: 'Carlos', x: 50, mine: false }, { key: 'c', emoji: '👏', name: 'Você', x: 82, mine: true }]} />
      <div className="flex justify-end pt-2"><ReactionButton onSend={() => {}} /></div>
    </>
  ),
}
const name = new URLSearchParams(location.search).get('s') ?? 'home'
const S = screens[name]
// Mesmo contêiner da tela da sala (RoomScreen), para conferir o layout em celular, tablet e computador
const wide = name === 'home'
createRoot(document.getElementById('root')!).render(
  wide ? <S /> : (
    <div className="safe-top safe-bottom mx-auto flex min-h-svh w-full max-w-md flex-col gap-4 px-4 sm:max-w-2xl sm:px-6 lg:max-w-6xl lg:px-8">
      <header className="flex items-center gap-2 pt-2 sm:gap-3">
        <span className="hidden min-[380px]:inline-flex"><Logo size="sm" /></span>
        <div className="min-w-0 flex-1 sm:pl-1"><p className="truncate text-lg leading-tight font-extrabold">Quiz Bíblico</p><p className="truncate text-sm font-medium text-paper/80">Sala K7MPQ, 5 pessoas, você comanda 👑</p></div>
        <ReactionButton onSend={() => {}} />
        <span className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-paper/60 text-lg">🔊</span>
        <span className="rounded-lg border-2 border-paper/60 px-3 py-1.5 text-sm font-bold">Sair</span>
      </header>
      <main className="flex-1 pb-4">{['stop', 'voting', 'results'].includes(name) ? <div className="mx-auto w-full max-w-2xl"><S /></div> : <S />}</main>
    </div>
  ),
)
