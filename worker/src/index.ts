// gemini-helper — Cloudflare Worker
// POST JSON com Authorization: Bearer <ID token do Firebase>
//   { action: "reformulate_quiz", question, options: string[], correct: number }
//   { action: "validate_stop", theme, letter, word }
// Em erro ou limite (429) responde 200 { ok:false, fallback:true } para o app
// seguir com a lógica local sem travar a partida.

interface Env {
  GEMINI_API_KEY: string
  FIREBASE_PROJECT_ID: string
  GEMINI_MODEL?: string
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

async function askGemini(env: Env, prompt: string, schema: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY ausente')
  let lastErr: unknown = null
  for (const model of modelList(env)) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000)
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 400,
            responseMimeType: 'application/json',
            responseSchema: schema,
          },
        }),
      })
      if (res.status === 429) throw new RateLimited()
      if (res.status === 404 || res.status === 400) {
        lastErr = new Error(`${model}: HTTP ${res.status}`) // modelo indisponível → próximo
        continue
      }
      if (!res.ok) throw new Error(`${model}: HTTP ${res.status}`)
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
      return JSON.parse(text)
    } catch (e) {
      if (e instanceof RateLimited) throw e
      lastErr = e
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastErr ?? new Error('nenhum modelo disponível')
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

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
    if (req.method !== 'POST') return json({ ok: false, error: 'use POST' }, 405)

    const uid = await verifyFirebaseToken(req, env)
    if (!uid) return json({ ok: false, error: 'não autorizado' }, 401)

    let body: Record<string, unknown>
    try {
      body = await req.json()
    } catch {
      return json({ ok: false, error: 'JSON inválido' }, 400)
    }

    try {
      if (body.action === 'reformulate_quiz') return await reformulateQuiz(env, body)
      if (body.action === 'validate_stop') return await validateStop(env, body)
      return json({ ok: false, error: 'ação desconhecida' }, 400)
    } catch (e) {
      const limited = e instanceof RateLimited
      console.log('gemini-helper', limited ? 'rate_limited' : String(e))
      return json({ ok: false, fallback: true, reason: limited ? 'rate_limited' : 'ai_error' })
    }
  },
}
