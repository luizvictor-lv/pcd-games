// gemini-helper — Cloudflare Worker
// POST JSON com Authorization: Bearer <ID token do Firebase>
//   { action: "reformulate_quiz", question, options: string[], correct: number }
//   { action: "validate_stop", theme, letter, word }
// Em erro ou limite (429) responde 200 { ok:false, fallback:true } para o app
// seguir com a lógica local sem travar a partida.

import { UsageLimiter, type LimitKind } from './limits'

export { UsageLimiter }

interface Env {
  LIMITER: DurableObjectNamespace<UsageLimiter>
  VOICE_ENABLED?: string // "true" liga a call de voz
  GEMINI_API_KEY: string
  FIREBASE_PROJECT_ID: string
  GEMINI_MODEL?: string
  ANTHROPIC_API_KEY?: string // opcional: se existir, gera perguntas com o Claude
  CLAUDE_MODEL?: string
  CALLS_APP_ID?: string // Cloudflare Realtime (áudio das salas)
  CALLS_APP_SECRET?: string
  TURN_KEY_ID?: string // TURN (caminho reserva quando a rede bloqueia UDP)
  TURN_KEY_TOKEN?: string
}

// ---------------------------------------------------------------------
// Verificação do ID token do Firebase (RS256) só com WebCrypto
// ---------------------------------------------------------------------
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
let jwksCache: { keys: (JsonWebKey & { kid: string })[]; until: number } | null = null

async function getKeys() {
  if (jwksCache && Date.now() < jwksCache.until) return jwksCache.keys
  const res = await fetch(JWKS_URL)
  const data = (await res.json()) as { keys: (JsonWebKey & { kid: string })[] }
  jwksCache = { keys: data.keys, until: Date.now() + 60 * 60 * 1000 }
  return data.keys
}

function b64urlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function verifyFirebaseToken(req: Request, env: Env): Promise<string | null> {
  const auth = req.headers.get('Authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])))
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])))
    if (header.alg !== 'RS256') return null
    const now = Math.floor(Date.now() / 1000)
    if (payload.aud !== env.FIREBASE_PROJECT_ID) return null
    if (payload.iss !== `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`) return null
    if (typeof payload.exp !== 'number' || payload.exp < now) return null
    if (typeof payload.iat !== 'number' || payload.iat > now + 300) return null
    if (typeof payload.sub !== 'string' || !payload.sub) return null

    const jwk = (await getKeys()).find((k) => k.kid === header.kid)
    if (!jwk) return null
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      b64urlToBytes(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    )
    return ok ? payload.sub : null
  } catch {
    return null
  }
}

const MAX_BODY = 80_000 // caracteres
const ACTIONS = ['generate_quiz', 'reformulate_quiz', 'validate_stop']

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

const FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite']

class RateLimited extends Error {}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

function modelList(env: Env): string[] {
  const custom = (env.GEMINI_MODEL ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  return [...new Set([...custom, ...FALLBACK_MODELS])]
}

async function askGemini(
  env: Env,
  prompt: string,
  schema: Record<string, unknown>,
  maxTokens = 400,
): Promise<Record<string, unknown>> {
  if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY ausente')
  let lastErr: unknown = null
  let limited = false
  for (const model of modelList(env)) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), maxTokens > 1000 ? 30000 : 8000)
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: maxTokens,
            responseMimeType: 'application/json',
            responseSchema: schema,
          },
        }),
      })
      if (res.status === 429) {
        limited = true // cada modelo tem a própria cota → tenta o próximo
        continue
      }
      if (res.status === 404 || res.status === 400) {
        lastErr = new Error(`${model}: HTTP ${res.status}`) // modelo indisponível → próximo
        continue
      }
      if (!res.ok) throw new Error(`${model}: HTTP ${res.status}`)
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
      return JSON.parse(text)
    } catch (e) {
      lastErr = e
    } finally {
      clearTimeout(timer)
    }
  }
  if (limited) throw new RateLimited()
  throw lastErr ?? new Error('nenhum modelo disponível')
}

// ---------------------------------------------------------------------
// Claude (Anthropic) — usado para gerar perguntas quando houver chave
// ---------------------------------------------------------------------
async function askClaude(env: Env, system: string, prompt: string, maxTokens = 8000): Promise<string> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 45000)
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': env.ANTHROPIC_API_KEY ?? '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: env.CLAUDE_MODEL || 'claude-haiku-5-5',
        max_tokens: maxTokens,
        system,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    if (res.status === 429) throw new RateLimited()
    if (!res.ok) throw new Error(`claude HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`)
    const data = (await res.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string }
    const text = (data.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('')
    if (!text.includes('{')) {
      const kinds = (data.content ?? []).map((c) => c.type).join(',')
      throw new Error(`claude sem JSON (stop=${data.stop_reason}, blocos=${kinds}): ${text.slice(0, 160)}`)
    }
    return text
  } finally {
    clearTimeout(timer)
  }
}

function extractJson(text: string): unknown {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('sem JSON')
  return JSON.parse(text.slice(start, end + 1))
}

const LEVEL_TEXT: Record<string, string> = {
  facil: 'FÁCIL: histórias e personagens muito conhecidos, que crianças da escola bíblica sabem.',
  medio: 'MÉDIO: fatos conhecidos por quem lê a Bíblia com frequência.',
  dificil: 'DIFÍCIL: detalhes menos lembrados (números, nomes secundários, lugares), mas ainda claros no texto.',
  impossivel:
    'IMPOSSÍVEL: detalhes muito específicos (idades, números exatos, parentes, reis pouco lembrados, ordem dos livros), sempre com resposta inequívoca no texto bíblico.',
  misto: 'MISTURADO: varie entre fácil, médio, difícil e muito difícil.',
}

interface GenQ {
  question: string
  options: string[]
  reference?: string
}

function cleanQuestions(raw: unknown, count: number, refMax = 40): GenQ[] {
  const list = (raw as { questions?: unknown[] })?.questions ?? []
  const out: GenQ[] = []
  for (const item of list) {
    const q = item as { question?: unknown; correct?: unknown; wrong?: unknown; reference?: unknown }
    const question = String(q.question ?? '').trim()
    const correct = String(q.correct ?? '').trim()
    const wrong = Array.isArray(q.wrong) ? q.wrong.map((w) => String(w).trim()).filter(Boolean) : []
    if (question.length < 10 || question.length > 220 || !correct || wrong.length < 3) continue
    const options = [correct, ...wrong.slice(0, 3)].map((o) => o.slice(0, 80))
    if (new Set(options.map((o) => o.toLowerCase())).size !== 4) continue
    out.push({ question, options, reference: String(q.reference ?? '').slice(0, refMax) })
    if (out.length >= count) break
  }
  return out
}

function cleanStatements(raw: unknown, count: number): GenQ[] {
  const list = (raw as { statements?: unknown[] })?.statements ?? []
  const out: GenQ[] = []
  for (const item of list) {
    const q = item as { text?: unknown; truth?: unknown; explain?: unknown }
    const text = String(q.text ?? '').trim()
    if (text.length < 10 || text.length > 200 || typeof q.truth !== 'boolean') continue
    out.push({
      question: text,
      options: q.truth ? ['Verdade', 'Mentira'] : ['Mentira', 'Verdade'],
      reference: String(q.explain ?? '').slice(0, 160),
    })
    if (out.length >= count) break
  }
  return out
}

/** Conta um uso e diz se ainda cabe no limite. */
type Allow = (kind: LimitKind) => Promise<boolean>

/**
 * Pede à IA principal (Claude). Se ela falhar ou passar do limite, usa a reserva (Gemini),
 * que tem um limite próprio. Só quando as duas acabam o app fica com as perguntas prontas.
 */
async function generateWithReserve(
  env: Env,
  allow: Allow,
  job: { name: string; system: string; prompt: string; schema: Record<string, unknown>; clean: (raw: unknown) => GenQ[] },
): Promise<GenQ[]> {
  if (env.ANTHROPIC_API_KEY) {
    try {
      if (!(await allow('generate'))) throw new RateLimited()
      const list = job.clean(extractJson(await askClaude(env, job.system, job.prompt)))
      console.log('claude ok', job.name, list.length)
      if (list.length) return list
    } catch (e) {
      console.log('claude fora, usando a reserva', e instanceof RateLimited ? 'limite' : String(e))
    }
  }
  if (!env.GEMINI_API_KEY || !(await allow('reserve'))) throw new RateLimited()
  const list = job.clean(await askGemini(env, `${job.system}\n\n${job.prompt}`, job.schema, 4000))
  console.log('gemini ok', job.name, list.length)
  if (!list.length) throw new Error('nada gerado')
  return list
}

async function generateStatements(env: Env, body: Record<string, unknown>, allow: Allow) {
  const level = String(body.level ?? 'misto')
  const count = Math.max(1, Math.min(15, Number(body.count) || 10))
  const avoid = Array.isArray(body.avoid) ? body.avoid.map((a) => String(a).slice(0, 120)).slice(0, 120) : []
  const focus = String(body.focus ?? '').slice(0, 160)
  const system = `Você cria frases para o jogo "Verdade ou Mentira" bíblico, em português do Brasil, para amigos da igreja.
Regras obrigatórias:
- Cada frase afirma um fato. Metade verdadeiras (está claramente na Bíblia) e metade falsas (troca de nome, número, lugar ou um mito popular que não está na Bíblia, como "a fruta proibida era uma maçã").
- Só use fatos claros do texto bíblico; nada de tradição ou opinião.
- Frases curtas (até 140 caracteres), sem "não" duplo nem pegadinha de palavra.
- "explain" diz em uma frase curta o que a Bíblia realmente diz, com a referência (ex.: "Foram 40 dias e 40 noites (Gênesis 7:12)").
- Confira cada frase antes; se tiver dúvida, descarte.
Responda só com JSON no formato {"statements":[{"text":"...","truth":true,"explain":"..."}]}`
  const prompt = `Crie ${count} frases diferentes entre si, misturando verdadeiras e falsas.
Nível: ${LEVEL_TEXT[level] ?? LEVEL_TEXT.misto}
${focus ? `Foque em: ${focus}.` : 'Varie bem os livros (Antigo e Novo Testamento).'}
Fuja dos fatos mais óbvios e batidos; prefira detalhes variados.
${avoid.length ? `Não repita nenhum destes fatos já usados (nem com outras palavras):\n- ${avoid.join('\n- ')}` : ''}`

  const questions = await generateWithReserve(env, allow, {
    name: 'frases',
    system,
    prompt,
    schema: {
      type: 'OBJECT',
      properties: {
        statements: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: { text: { type: 'STRING' }, truth: { type: 'BOOLEAN' }, explain: { type: 'STRING' } },
            required: ['text', 'truth', 'explain'],
          },
        },
      },
      required: ['statements'],
    },
    clean: (raw) => cleanStatements(raw, count),
  })
  return json({ ok: true, questions })
}

const GENERAL_LEVEL_TEXT: Record<string, string> = {
  facil: 'FÁCIL: coisas que quase todo brasileiro sabe.',
  medio: 'MÉDIO: conhecimento de quem acompanha o assunto de vez em quando.',
  dificil: 'DIFÍCIL: detalhes que só quem gosta do assunto lembra.',
  impossivel: 'IMPOSSÍVEL: detalhes muito específicos, mas com resposta certa e bem documentada.',
  misto: 'MISTURADO: varie entre fácil, médio e difícil, com mais fáceis e médias.',
}

const GENERAL_SYSTEM = `Você cria perguntas de quiz de conhecimentos gerais em português do Brasil para uma roda de amigos de todas as idades.
Regras obrigatórias:
- Use só fatos bem documentados e que não mudam com o tempo. Nada de "atual", "último", "mais recente", recorde que pode cair ou quem ocupa um cargo hoje.
- Cada pergunta tem UMA resposta correta inequívoca e 3 alternativas erradas plausíveis do mesmo tipo.
- Prefira assuntos conhecidos no Brasil.
- Conteúdo para toda a família: nada de sexo, violência pesada, bebida, política partidária ou religião.
- Perguntas curtas (até 160 caracteres), sem "não", sem pegadinha e sem citar a resposta no enunciado.
- "reference" é uma curiosidade verdadeira e curta sobre a resposta (até 110 caracteres).
- Antes de responder, confira cada pergunta: se tiver qualquer dúvida sobre a resposta, descarte-a.
Responda só com JSON no formato {"questions":[{"question":"...","correct":"...","wrong":["...","...","..."],"reference":"..."}]}`

async function generateQuiz(env: Env, body: Record<string, unknown>, allow: Allow) {
  if (body.mode === 'tf') return generateStatements(env, body, allow)
  const level = String(body.level ?? 'misto')
  const count = Math.max(1, Math.min(15, Number(body.count) || 10))
  const avoid = Array.isArray(body.avoid) ? body.avoid.map((a) => String(a).slice(0, 120)).slice(0, 120) : []
  const focus = String(body.focus ?? '').slice(0, 160)

  const general = body.mode === 'geral'
  const levels = general ? GENERAL_LEVEL_TEXT : LEVEL_TEXT

  const system = general ? GENERAL_SYSTEM : `Você cria perguntas de quiz bíblico em português do Brasil para um jogo entre amigos da igreja.
Regras obrigatórias:
- Use apenas fatos que estão claramente no texto bíblico (tradições protestantes, ARA/NVI). Nada de tradição, lenda ou opinião.
- Cada pergunta tem UMA resposta correta inequívoca e 3 alternativas erradas plausíveis do mesmo tipo (ex.: todas nomes de reis, todas números).
- Inclua a referência bíblica exata (ex.: "1 Reis 18:38").
- Evite fatos que mudam de tradução para tradução e perguntas com "não" ou pegadinhas.
- Perguntas curtas (até 160 caracteres), sem citar as alternativas no enunciado.
- Antes de responder, confira cada pergunta: se tiver qualquer dúvida sobre a resposta, descarte-a.
Responda só com JSON no formato {"questions":[{"question":"...","correct":"...","wrong":["...","...","..."],"reference":"..."}]}`

  const prompt = `Crie ${count} perguntas diferentes entre si.
Nível: ${levels[level] ?? levels.misto}
${focus ? `${general ? 'Use só estes temas, bem distribuídos' : 'Foque em'}: ${focus}.` : 'Varie bem os assuntos.'}
Fuja das perguntas mais óbvias e batidas; cada pergunta sobre um fato diferente.
${avoid.length ? `Não repita nenhum destes fatos já usados (nem com outras palavras):\n- ${avoid.join('\n- ')}` : ''}`

  const questions = await generateWithReserve(env, allow, {
    name: general ? 'geral' : 'quiz',
    system,
    prompt,
    schema: {
      type: 'OBJECT',
      properties: {
        questions: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              question: { type: 'STRING' },
              correct: { type: 'STRING' },
              wrong: { type: 'ARRAY', items: { type: 'STRING' } },
              reference: { type: 'STRING' },
            },
            required: ['question', 'correct', 'wrong', 'reference'],
          },
        },
      },
      required: ['questions'],
    },
    clean: (raw) => cleanQuestions(raw, count, general ? 160 : 40),
  })
  return json({ ok: true, questions })
}

async function reformulateQuiz(env: Env, body: Record<string, unknown>) {
  const question = String(body.question ?? '').slice(0, 400)
  const options = Array.isArray(body.options) ? body.options.map((o) => String(o).slice(0, 120)) : []
  const correct = Number(body.correct)
  if (!question || options.length < 2 || !(correct >= 0 && correct < options.length)) {
    return json({ ok: false, error: 'entrada inválida' }, 400)
  }
  const prompt = `Você reescreve perguntas de um quiz bíblico em português do Brasil.
Reescreva APENAS o enunciado com outras palavras, mantendo exatamente o mesmo sentido,
de modo que a mesma alternativa continue sendo a única correta. Não cite as alternativas,
não dê dicas da resposta e use no máximo 160 caracteres.

Enunciado: ${question}
Alternativas: ${options.map((o, i) => `${i + 1}) ${o}`).join(' | ')}
Correta: ${correct + 1}) ${options[correct]}`

  const out = await askGemini(env, prompt, {
    type: 'OBJECT',
    properties: { question: { type: 'STRING' } },
    required: ['question'],
  })
  const q = String(out.question ?? '').trim()
  if (!q || q.length > 220) throw new Error('resposta vazia')
  return json({ ok: true, question: q })
}

async function validateStop(env: Env, body: Record<string, unknown>) {
  const theme = String(body.theme ?? '').slice(0, 40)
  const letter = String(body.letter ?? '').slice(0, 1).toUpperCase()
  const word = String(body.word ?? '').trim().slice(0, 40)
  if (!theme || !letter || !word) return json({ ok: false, error: 'entrada inválida' }, 400)

  const prompt = `Você é juiz do jogo Stop (Adedonha) no Brasil.
Tema: "${theme}". Letra: "${letter}". Resposta do jogador: "${word}".
A resposta é válida se começa com a letra (ignorando acentos) e realmente pertence ao tema.
Aceite pequenos erros de digitação e nomes populares no Brasil.
Responda "valid" (true/false) e "reason": UMA frase curta em português explicando.`

  const out = await askGemini(env, prompt, {
    type: 'OBJECT',
    properties: { valid: { type: 'BOOLEAN' }, reason: { type: 'STRING' } },
    required: ['valid', 'reason'],
  })
  return json({ ok: true, valid: Boolean(out.valid), reason: String(out.reason ?? '').slice(0, 200) })
}

// ---------------------------------------------------------------------
// Áudio das salas: repassa ao Cloudflare Realtime (SFU) sem expor a chave
// ---------------------------------------------------------------------
const SFU = 'https://rtc.live.cloudflare.com/v1/apps'
const SESSION_RE = /^[A-Za-z0-9_-]{8,80}$/

async function calls(env: Env, body: Record<string, unknown>): Promise<Response> {
  if (!env.CALLS_APP_ID || !env.CALLS_APP_SECRET) return json({ ok: false, error: 'áudio não configurado' }, 503)
  const op = String(body.op ?? '')
  const sid = String(body.sessionId ?? '')
  const payload = body.body && typeof body.body === 'object' ? JSON.stringify(body.body) : undefined
  if (payload && payload.length > 60000) return json({ ok: false, error: 'pedido grande demais' }, 400)
  if (op === 'ice') {
    const base = [{ urls: 'stun:stun.cloudflare.com:3478' }]
    if (!env.TURN_KEY_ID || !env.TURN_KEY_TOKEN) return json({ iceServers: base })
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TURN_KEY_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 86400 }),
    })
    if (!r.ok) {
      console.log('turn erro', r.status, (await r.text()).slice(0, 200))
      return json({ iceServers: base })
    }
    return json(await r.json())
  }
  let method = 'POST'
  let path = ''
  if (op === 'new_session') path = '/sessions/new'
  else {
    if (!SESSION_RE.test(sid)) return json({ ok: false, error: 'sessão inválida' }, 400)
    if (op === 'tracks_new') path = `/sessions/${sid}/tracks/new`
    else if (op === 'renegotiate') [method, path] = ['PUT', `/sessions/${sid}/renegotiate`]
    else if (op === 'tracks_close') [method, path] = ['PUT', `/sessions/${sid}/tracks/close`]
    else return json({ ok: false, error: 'operação inválida' }, 400)
  }
  const res = await fetch(`${SFU}/${env.CALLS_APP_ID}${path}`, {
    method,
    headers: { Authorization: `Bearer ${env.CALLS_APP_SECRET}`, 'Content-Type': 'application/json' },
    body: payload,
  })
  const text = await res.text()
  if (!res.ok) console.log('calls erro', op, res.status, text.slice(0, 200))
  return new Response(text, { status: res.status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
    if (req.method !== 'POST') return json({ ok: false, error: 'use POST' }, 405)

    const uid = await verifyFirebaseToken(req, env)
    if (!uid) return json({ ok: false, error: 'não autorizado' }, 401)

    let body: Record<string, unknown>
    try {
      const text = await req.text()
      if (text.length > MAX_BODY) return json({ ok: false, error: 'pedido grande demais' }, 413)
      body = JSON.parse(text)
    } catch {
      return json({ ok: false, error: 'JSON inválido' }, 400)
    }

    if (body.action === 'calls') {
      if (env.VOICE_ENABLED !== 'true') return json({ ok: false, error: 'A call está desligada.' }, 403)
      try {
        return await calls(env, body)
      } catch (e) {
        console.log('calls falha', String(e))
        return json({ ok: false, error: 'falha no áudio' }, 502)
      }
    }

    if (!ACTIONS.includes(String(body.action))) return json({ ok: false, error: 'ação desconhecida' }, 400)

    try {
      // Sem conseguir contar, não gasta: o app segue com as perguntas dele
      const ip = req.headers.get('CF-Connecting-IP') ?? 'sem-ip'
      const limiter = env.LIMITER.get(env.LIMITER.idFromName('global'))
      const allow: Allow = async (kind) => limiter.take(kind, uid, ip)
      if (body.action === 'generate_quiz') return await generateQuiz(env, body, allow)

      if (!(await allow('small'))) throw new RateLimited()
      if (body.action === 'reformulate_quiz') return await reformulateQuiz(env, body)
      return await validateStop(env, body)
    } catch (e) {
      const limited = e instanceof RateLimited
      console.log('gemini-helper', limited ? 'rate_limited' : String(e))
      return json({ ok: false, fallback: true, reason: limited ? 'rate_limited' : 'ai_error' })
    }
  },
}
