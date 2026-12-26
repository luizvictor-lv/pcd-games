/**
 * Firestore de mentira, na memória, com as regras que importam para o jogo:
 * - atualizar um documento que não existe falha, e um lote falha inteiro;
 * - cada documento entregue a uma escuta conta uma leitura (`stats.reads`).
 */
type Data = Record<string, unknown>
type Ref = { kind: 'doc'; path: string; id: string }
type Filter = [string, unknown, string]
type Query = { kind: 'query'; path: string; filters: Filter[] }

export class Timestamp {
  private value: number
  constructor(value: number) {
    this.value = value
  }
  static fromMillis(n: number) {
    return new Timestamp(n)
  }
  toMillis() {
    return this.value
  }
}

const store = new Map<string, Data>()
const listeners = new Set<{ target: Ref | Query; last: Map<string, string>; first: boolean; cb: (s: unknown) => void }>()
export const stats = { reads: 0, writes: 0 }

export function reset() {
  store.clear()
  listeners.clear()
  stats.reads = 0
  stats.writes = 0
}
export const peek = (path: string) => store.get(path)
export const seed = (path: string, data: Data) => void store.set(path, data)

const INC = Symbol('increment')
const NOW = Symbol('now')
export const increment = (n: number) => ({ [INC]: n })
export const serverTimestamp = () => ({ [NOW]: true })

export function collection(parent: unknown, ...parts: string[]): Query {
  void parent
  return { kind: 'query', path: parts.join('/'), filters: [] }
}
export function doc(parent: Query | object, ...parts: string[]): Ref {
  const base = (parent as Query).kind === 'query' ? `${(parent as Query).path}/` : ''
  const path = base + parts.join('/')
  return { kind: 'doc', path, id: path.split('/').pop()! }
}
export const where = (field: string, op: string, value: unknown): Filter => [field, value, op]
export const query = (q: Query, ...filters: Filter[]): Query => ({ ...q, filters: [...q.filters, ...filters] })

function resolve(v: unknown, old: unknown): unknown {
  if (v && typeof v === 'object') {
    if (INC in v) return ((old as number) ?? 0) + (v as Record<symbol, number>)[INC]
    if (NOW in v) return new Timestamp(Date.now())
  }
  return v
}
function apply(path: string, data: Data, mode: 'set' | 'merge' | 'update') {
  if (mode === 'update' && !store.has(path)) throw Object.assign(new Error(`not-found: ${path}`), { code: 'not-found' })
  const next: Data = mode === 'set' ? {} : structuredCloneish(store.get(path) ?? {})
  for (const [key, v] of Object.entries(data)) {
    if (mode === 'update' && key.includes('.')) {
      const path = key.split('.')
      const last = path.pop()!
      let at = next
      for (const k of path) at = at[k] = { ...((at[k] as Data) ?? {}) }
      at[last] = resolve(v, at[last])
    } else if (mode === 'merge' && isPlain(v)) next[key] = deepMerge(next[key] as Data, v as Data)
    else next[key] = resolve(v, next[key])
  }
  store.set(path, next)
  stats.writes++
}
const isPlain = (v: unknown) => !!v && Object.getPrototypeOf(v) === Object.prototype && !(INC in (v as object)) && !(NOW in (v as object))
const structuredCloneish = (d: Data): Data => ({ ...d })
function deepMerge(a: Data | undefined, b: Data): Data {
  const out: Data = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = isPlain(v) ? deepMerge(out[k] as Data, v as Data) : resolve(v, out[k])
  return out
}

const snap = (path: string) => ({
  id: path.split('/').pop()!,
  ref: doc({}, path),
  exists: () => store.has(path),
  data: () => store.get(path),
})
function match(q: Query): string[] {
  return [...store.keys()].filter((p) => {
    if (!p.startsWith(`${q.path}/`) || p.slice(q.path.length + 1).includes('/')) return false
    return q.filters.every(([f, v, op]) => (op === 'in' ? (v as unknown[]).includes(store.get(p)![f]) : store.get(p)![f] === v))
  })
}
function querySnap(q: Query) {
  const docs = match(q).map(snap)
  return { docs, size: docs.length, forEach: (f: (d: ReturnType<typeof snap>) => void) => docs.forEach(f) }
}
function notify() {
  for (const l of [...listeners]) {
    const paths = l.target.kind === 'doc' ? [l.target.path].filter((p) => store.has(p)) : match(l.target)
    const now = new Map(paths.map((p) => [p, JSON.stringify(store.get(p))]))
    const changed = [...now].filter(([p, v]) => l.last.get(p) !== v).length
    if (!l.first && !changed && now.size === l.last.size) continue
    l.first = false
    l.last = now
    stats.reads += changed
    l.cb(l.target.kind === 'doc' ? snap(l.target.path) : querySnap(l.target))
  }
}

export function onSnapshot(target: Ref | Query, cb: (s: unknown) => void) {
  const l = { target, last: new Map<string, string>(), first: true, cb }
  listeners.add(l)
  queueMicrotask(notify)
  return () => void listeners.delete(l)
}
export async function getDoc(ref: Ref) {
  stats.reads++
  return snap(ref.path)
}
export const getDocFromServer = getDoc
export async function getDocs(q: Query) {
  const s = querySnap(q)
  stats.reads += s.size
  return s
}
export async function setDoc(ref: Ref, data: Data, opts?: { merge?: boolean }) {
  apply(ref.path, data, opts?.merge ? 'merge' : 'set')
  notify()
}
export async function updateDoc(ref: Ref, data: Data) {
  apply(ref.path, data, 'update')
  notify()
}
export async function deleteDoc(ref: Ref) {
  store.delete(ref.path)
  notify()
}
export function writeBatch() {
  const ops: (() => void)[] = []
  return {
    set: (r: Ref, d: Data, o?: { merge?: boolean }) => void ops.push(() => apply(r.path, d, o?.merge ? 'merge' : 'set')),
    update: (r: Ref, d: Data) => void ops.push(() => apply(r.path, d, 'update')),
    delete: (r: Ref) => void ops.push(() => void store.delete(r.path)),
    commit: async () => {
      const before = new Map(store)
      try {
        ops.forEach((f) => f())
      } catch (e) {
        store.clear()
        before.forEach((v, k) => store.set(k, v))
        throw e
      }
      notify()
    },
  }
}
export async function runTransaction(_db: unknown, fn: (tx: unknown) => Promise<unknown>) {
  // Como no Firestore: se algo lido mudou antes de gravar, tenta de novo
  for (;;) {
    const b = writeBatch()
    const seen = new Map<string, Data | undefined>()
    const get = async (r: Ref) => {
      seen.set(r.path, store.get(r.path))
      return { ...(await getDoc(r)) }
    }
    const out = await fn({ get, set: b.set, update: b.update })
    if ([...seen].some(([p, v]) => store.get(p) !== v)) continue
    await b.commit()
    return out
  }
}
