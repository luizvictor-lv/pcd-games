// Prévia das telas com dados falsos (só para desenvolvimento): npm run dev e abrir /preview/preview.html?s=quiz
import { useEffect, useState, type JSX } from 'react'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { NightBoard } from '@/components/game/NightBoard'
import { ReactionButton } from '@/components/room/ReactionButton'
import { ReactionLayer } from '@/components/room/ReactionLayer'
import { RoomHeader } from '@/components/room/RoomHeader'
import { GamePickerSheet } from '@/components/room/GamePickerSheet'
import { PlayersSheet } from '@/components/room/PlayersSheet'
import { LeaveSheet } from '@/components/room/LeaveSheet'
import { encodePoint } from '@/games/desenho/strokes'
import { LESSONS, questionKey } from '@/games/quiz/data/licaoData'
import { RULES } from '@/games/rules'
import { VIEWS } from '@/games/views'
import type { RoomState } from '@/hooks/useRoomState'
import { FinalScreen } from '@/screens/FinalScreen'
import { Home } from '@/screens/Home'
import { Lobby } from '@/screens/Lobby'
import type { DesenhoPayload, GameType, LicaoConfig, Room } from '@/types'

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
  roundDoc: {}, moves: [], myCard: null, roundReady: true, error: null, online: true,
  room: { code: 'K7MPQ', gameType: 'quiz', config: { rounds: 10, seconds: 20, useAI: true }, status: 'lobby', game: 1, currentRound: 3,
    currentPayload: null, startedAt: now, endsAt: now + 12000, durationMs: 20000, hostUid: 'me', createdAt: now, ...r } as Room,
})
const quizPayload = { kind: 'quiz' as const, questionId: 'q33', question: 'Quem Jesus ressuscitou em Betânia depois de quatro dias?', options: ['Jairo', 'Lázaro', 'Eutico', 'Estêvão'], reformulated: true, reference: 'João 11' }
const st = (hits: number, misses: number, late: number, streak: number, best: number, ms: number, rushed: number) => ({ hits, misses, late, streak, best, ms, rushed })
const stats = { me: st(7, 3, 0, 3, 4, 52000, 1), p2: st(5, 5, 0, 0, 2, 31000, 1), p3: st(2, 8, 0, 0, 1, 48000, 4), p4: st(3, 3, 4, 0, 2, 60000, 0), p5: st(4, 5, 1, 0, 2, 70000, 1) }
const licaoKeys = LESSONS[0].questions.map(questionKey)
const licaoPayload = { kind: 'quiz' as const, variant: 'licao' as const, questionId: '', question: 'Em Daniel 8, que reino o bode representa?', options: ['Egito', 'Grécia', 'Roma', 'Babilônia'], reformulated: false, reference: 'Daniel 8:21', explain: 'Gabriel explicou a visão a Daniel. O grande chifre do bode era o primeiro rei daquele reino.', correct: 1, teacher: 'me', results: { p2: { ok: true, points: 870 }, p3: { ok: true, points: 640 }, p4: { ok: false, points: 0 } }, events: {}, stats: {} }
const stopAnswers = [
  { id: '1', round: 1, playerId: 'me', answers: { Nome: 'Marcos', 'Cidade/Estado/País': 'Maceió', Animal: 'Macaco', 'Fruta/Verdura/Legume': 'Manga' } },
  { id: '2', round: 1, playerId: 'p2', answers: { Nome: 'Mariana', 'Cidade/Estado/País': 'Manaus', Animal: 'Macaco', 'Fruta/Verdura/Legume': 'Melão' } },
  { id: '3', round: 1, playerId: 'p3', answers: { Nome: 'Maria', 'Cidade/Estado/País': 'Minas Gerais', Animal: 'Mosquito', 'Fruta/Verdura/Legume': 'Banana' } },
  { id: '4', round: 1, playerId: 'p4', answers: { Nome: 'Mel', 'Cidade/Estado/País': 'Mossoró', Animal: 'Baleia', 'Fruta/Verdura/Legume': 'Maçã' } },
]
const stopPayload = { kind: 'stop' as const, letter: 'M', themes, voteIndex: 2 }
const stopCfg = { rounds: 5, seconds: 90, votingSeconds: 60, themes, useAI: true }

const teclaPayload = { kind: 'tecla' as const, theme: 'Animal', order: ['me', 'p2', 'p3'], alive: ['me', 'p2'], out: ['p3'], turn: 2, current: 'me', used: ['M'], plays: [{ turn: 1, playerId: 'p2', letter: 'M', word: 'Macaco' }] }
const pt = (x: number, y: number) => encodePoint(x, y)
const ring = Array.from({ length: 41 }, (_, i) => pt(640 + 190 * Math.cos((i * Math.PI) / 20), 430 + 190 * Math.sin((i * Math.PI) / 20))).join('')
const SUN = [`41${ring}`, `22${pt(60, 700)}${pt(1240, 700)}`, `21${pt(200, 820)}${pt(420, 790)}${pt(640, 830)}`, ...[0, 1, 2, 3, 4, 5].map((i) => `40${pt(640 + 250 * Math.cos(Math.PI + (i * Math.PI) / 5), 430 + 250 * Math.sin(Math.PI + (i * Math.PI) / 5))}${pt(640 + 340 * Math.cos(Math.PI + (i * Math.PI) / 5), 430 + 340 * Math.sin(Math.PI + (i * Math.PI) / 5))}`)].join(';')
const dzAct = { stage: 'act' as const, turns: {}, hits: { p3: 180 }, theme: 'Natureza', mask: '___ __ ___', letter: 'P' }
const dz = (p: Omit<DesenhoPayload, 'kind'>, status: Room['status'] = 'playing') =>
  base({ gameType: 'desenho', config: RULES.desenho.defaultConfig(), status, currentPayload: { kind: 'desenho', ...p }, endsAt: Date.now() + 20000, durationMs: 60000 })
/** Desenho chegando em blocos, como na partida. */
const Live = () => {
  const [n, setN] = useState(60)
  useEffect(() => {
    const id = setInterval(() => setN((v) => Math.min(SUN.length, v + 60)), 2000)
    return () => clearInterval(id)
  }, [])
  const [state] = useState(() => dz({ ...dzAct, performerId: 'p2', mode: 'desenho' }))
  return <Game state={{ ...state, moves: [{ id: 'd', playerId: 'p2', data: { strokes: SUN.slice(0, n) } }] }} />
}
const Game = ({ state, uid = 'me' }: { state: RoomState; uid?: string }) => {
  const { Screen } = VIEWS[state.room!.gameType]
  return <Screen state={state} uid={uid} />
}

const screens: Record<string, () => JSX.Element> = {
  home: () => <Home onEnter={() => {}} />,
  ...Object.fromEntries((Object.keys(RULES) as GameType[]).map((g) => [`lobby-${g}`, () => <Lobby state={base({ gameType: g, game: 0, config: RULES[g].defaultConfig() })} uid="me" onPlayers={() => {}} />])),
  quiz: () => <Game state={{ ...base({ status: 'playing', currentPayload: quizPayload }), quizAnswers: [{ id: 'x', round: 3, playerId: 'p2', selectedOption: 1, answeredAt: now }] }} />,
  reveal: () => <Game state={{ ...base({ status: 'reveal', currentPayload: { ...quizPayload, correct: 1, results: { me: { ok: true, points: 812 }, p2: { ok: false, points: 0 } } } }), quizAnswers: [{ id: 'x', round: 3, playerId: 'me', selectedOption: 1, answeredAt: now }] }} />,
  erros: () => <Game state={{ ...base({ status: 'reveal', currentPayload: { ...quizPayload, correct: 1, double: true, results: { me: { ok: true, points: 1624 } }, stats, events: { me: 'hit', p2: 'miss', p3: 'miss', p4: 'late' } } }), quizAnswers: [{ id: 'x', round: 3, playerId: 'me', selectedOption: 1, answeredAt: now }] }} />,
  dobro: () => <Game state={base({ status: 'playing', currentPayload: { ...quizPayload, double: true }, startedAt: Date.now() + 3000, endsAt: Date.now() + 23000 })} />,
  finalerros: () => <FinalScreen state={base({ status: 'finished', currentPayload: { ...quizPayload, stats } })} uid="me" onLeave={() => {}} />,
  stop: () => <Game state={base({ gameType: 'stop', config: stopCfg, status: 'playing', currentPayload: stopPayload, endsAt: now + 50000, durationMs: 90000 })} />,
  voting: () => <Game state={{ ...base({ gameType: 'stop', config: stopCfg, status: 'voting', currentPayload: stopPayload, endsAt: now + 40000, durationMs: 60000 }), stopAnswers,
    stopVotes: [{ id: 'v', round: 1, voterId: 'p2', votes: {}, confirmed: { Animal: true } }],
    roundDoc: { ai: { 'Animal|mosquito': { valid: false, reason: 'Exemplo de aviso.', source: 'ai' } } } }} />,
  results: () => <Game state={{ ...base({ gameType: 'stop', config: stopCfg, status: 'reveal', currentPayload: stopPayload }), stopAnswers,
    roundDoc: { results: { 'me|Nome': { result: 'valid', points: 10 }, 'p2|Nome': { result: 'valid', points: 10 }, 'me|Animal': { result: 'duplicate', points: 5 }, 'p2|Animal': { result: 'duplicate', points: 5 }, 'p3|Fruta/Verdura/Legume': { result: 'invalid', points: 0 } } } }} />,
  escolher: () => <Game state={{ ...dz({ stage: 'choose', performerId: 'me', turns: {}, hits: {} }), myCard: { gr: '1:3', role: 'performer', words: [{ theme: 'Bíblia', word: 'Mar Vermelho se abrindo' }, { theme: 'Objetos', word: 'Guarda-chuva' }, { theme: 'Animais', word: 'Girafa' }] } }} />,
  esperando: () => <Game state={dz({ stage: 'choose', performerId: 'p2', turns: {}, hits: {} })} />,
  desenhar: () => <Game state={{ ...dz({ ...dzAct, performerId: 'me', mode: 'desenho' }), myCard: { gr: '1:3', role: 'performer', words: [{ theme: 'Natureza', word: 'Pôr do sol' }] } }} />,
  adivinhar: () => <Live />,
  mimica: () => <Game state={{ ...dz({ ...dzAct, performerId: 'me', mode: 'mimica', hits: {} }), myCard: { gr: '1:3', role: 'performer', words: [{ theme: 'Ações', word: 'Andar de bicicleta' }] } }} />,
  olhar: () => <Game state={dz({ ...dzAct, performerId: 'p2', mode: 'mimica', hits: {} })} />,
  desenhoresult: () => <Game state={{ ...dz({ ...dzAct, performerId: 'p2', mode: 'desenho', word: 'Pôr do sol', points: { me: 230, p3: 180, p2: 100 } }, 'reveal'), moves: [{ id: 'd', playerId: 'p2', data: { strokes: SUN } }] }} />,
  tecla: () => <Game state={base({ gameType: 'tecla', config: RULES.tecla.defaultConfig(), status: 'playing', currentPayload: teclaPayload })} />,
  teclaresult: () => <Game state={base({ gameType: 'tecla', config: RULES.tecla.defaultConfig(), status: 'reveal', currentPayload: { ...teclaPayload, winners: ['me'], reason: 'last' } })} />,
  impostor: () => <Game state={{ ...base({ gameType: 'impostor', config: RULES.impostor.defaultConfig(), status: 'playing', currentPayload: { kind: 'impostor', category: 'Lugar' } }), myCard: { gr: '1:3', role: 'player', category: 'Lugar', word: 'Jericó' } }} />,
  licaocert: () => <Lobby state={base({ gameType: 'licao', game: 0, config: { ...RULES.licao.defaultConfig(), approved: licaoKeys.slice(0, 14), rejected: licaoKeys.slice(14), certified: true } as LicaoConfig })} uid="me" onPlayers={() => {}} />,
  licaoprof: () => <Game state={{ ...base({ gameType: 'licao', status: 'reveal', currentPayload: licaoPayload }) }} />,
  licaoaluno: () => <Game uid="p2" state={{ ...base({ gameType: 'licao', status: 'reveal', currentPayload: licaoPayload }), isHost: false, quizAnswers: [{ id: 'x', round: 3, playerId: 'p2', selectedOption: 1, answeredAt: now }] }} />,
  impostorlive: () => <Game state={{ ...base({ gameType: 'impostor', config: { ...RULES.impostor.defaultConfig(), live: true }, status: 'playing', currentPayload: { kind: 'impostor', category: 'Personagem', players: ['me', 'p2', 'p3', 'p4', 'p5'], live: true, starter: 'p3' } }), myCard: { gr: '1:3', role: new URLSearchParams(location.search).has('imp') ? 'impostor' : 'player', category: 'Personagem', word: 'Zaqueu' }, moves: [{ id: 'a', playerId: 'p2', data: { seen: true } }] }} />,
  impostorlivefim: () => <Game state={base({ gameType: 'impostor', config: { ...RULES.impostor.defaultConfig(), live: true }, status: 'reveal', currentPayload: { kind: 'impostor', category: 'Personagem', word: 'Zaqueu', impostorId: 'p3', left: false, players: ['me', 'p2', 'p3', 'p4', 'p5'], live: true, starter: 'p3' } })} />,
  impostorvote: () => <Game state={{ ...base({ gameType: 'impostor', config: RULES.impostor.defaultConfig(), status: 'voting', currentPayload: { kind: 'impostor', category: 'Lugar' } }), moves: [{ id: 'a', playerId: 'p2', data: { clue: 'muralha' } }] }} />,
  impostorresult: () => <Game state={base({ gameType: 'impostor', config: RULES.impostor.defaultConfig(), status: 'reveal', currentPayload: { kind: 'impostor', category: 'Lugar', word: 'Jericó', impostorId: 'p2', caught: true } })} />,
  quemsou: () => <Game state={{ ...base({ gameType: 'quemsou', config: RULES.quemsou.defaultConfig(), status: 'playing', currentPayload: { kind: 'quemsou', guesserId: 'me' } }), moves: [{ id: 'a', playerId: 'me', data: { questions: ['Sou homem?'] } }, { id: 'b', playerId: 'p2', data: { answers: { 0: 'sim' } } }] }} />,
  quemsouhelp: () => <Game state={{ ...base({ gameType: 'quemsou', config: RULES.quemsou.defaultConfig(), status: 'playing', currentPayload: { kind: 'quemsou', guesserId: 'p2' } }), myCard: { gr: '1:3', role: 'helper', character: 'Moisés', tip: 'Tirou o povo do Egito.' }, moves: [{ id: 'a', playerId: 'p2', data: { questions: ['Sou homem?'] } }] }} />,
  players: () => <PlayersSheet state={base({ status: 'playing', ownerUid: 'me', removed: { z: 'Pedro' } })} uid="me" onClose={() => {}} />,
  picker: () => <GamePickerSheet current="quiz" busy={null} onPick={() => {}} onClose={() => {}} />,
  leave: () => <LeaveSheet room={base({ status: 'playing' }).room!} isHost leaving={false} onLeave={() => {}} onClose={() => {}} />,
  final: () => <FinalScreen state={base({ status: 'finished', game: 3 })} uid="me" onLeave={() => {}} />,
  night: () => <NightBoard players={players} meId="me" games={3} includeCurrent final />,
  geral: () => <Game state={base({ gameType: 'geral', status: 'reveal', currentPayload: { kind: 'quiz', variant: 'geral', questionId: 'g1', question: 'Quantos corações tem um polvo?', options: ['1', '3', '2', '8'], reformulated: false, correct: 1, explain: 'Dois mandam sangue para as brânquias e um para o corpo.' } })} />,
  tf: () => <Game state={base({ gameType: 'verdade', status: 'reveal', currentPayload: { kind: 'quiz', variant: 'verdade', questionId: 'tf1', question: 'Jonas passou três dias e três noites dentro de um grande peixe.', options: ['Verdade', 'Mentira'], reformulated: false, correct: 0, explain: 'Jonas 1:17' } })} />,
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
const inRoom = (
  <div className="safe-top safe-bottom mx-auto flex min-h-svh w-full max-w-md flex-col gap-4 px-4 sm:max-w-2xl sm:px-6 lg:max-w-6xl lg:px-8">
    <RoomHeader room={base({}).room!} count={5} isHost onReact={() => {}} onPlayers={() => {}} onLeave={() => {}} />
    <main className="flex-1 pb-4">
      <S />
    </main>
  </div>
)
createRoot(document.getElementById('root')!).render(name === 'home' ? <S /> : inRoom)
