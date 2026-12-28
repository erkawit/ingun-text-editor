import { registerPlugin } from '@capacitor/core'
import type { Entry, FetchResult, Platform, Stat, UpdateState } from './types'
import { safeParts, searchFiles, walk } from './walk'
import { workerHost } from './worker-host'

interface Native {
  pickFiles(): Promise<{ files: Entry[] }>
  pickFolder(): Promise<{ folder: Entry | null }>
  pickSave(o: { name: string }): Promise<{ file: Entry | null }>
  read(o: { path: string }): Promise<{ data: string }>
  write(o: { path: string; data: string }): Promise<void>
  stat(o: { path: string }): Promise<{ stat: Stat | null }>
  list(o: { path: string }): Promise<{ entries: Entry[] }>
  create(o: { dir: string; name: string; isDir: boolean }): Promise<{ path: string }>
  rename(o: { path: string; name: string }): Promise<{ path: string }>
  remove(o: { path: string }): Promise<void>
  fetch(o: { url: string; id?: number }): Promise<{ status: number; data: string }>
  secretGet(o: { key: string }): Promise<{ value: string | null }>
  secretSet(o: { key: string; value: string | null }): Promise<void>
  openExternal(o: { url: string }): Promise<void>
  extWrite(o: { id: string; rel: string; data: string }): Promise<void>
  extRemove(o: { id: string }): Promise<void>
  extList(): Promise<{ ids: string[] }>
  extRead(o: { id: string; rel: string }): Promise<{ data: string | null }>
  update(o: { url: string; sha256: string; size: number }): Promise<void>
  bars(o: { bg: string; dark: boolean }): Promise<void>
  pending(): Promise<{ files: Entry[] }>
  exit(): Promise<void>
  addListener(name: string, cb: (e: any) => void): Promise<unknown>
}
const b64 = {
  to(b: Uint8Array) { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s) },
  from(s: string) { const t = atob(s); const b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b },
}
const LATEST = 'https://github.com/erkawit/ingun-text-editor/releases/latest/download/latest-android.json'
const newer = (a: string, b: string) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }

export function androidPlatform(): Platform {
  const n = registerPlugin<Native>('IngUn')
  const list = async (path: string) => (await n.list({ path })).entries
  const read = async (path: string) => b64.from((await n.read({ path })).data)
  const no = async (): Promise<never> => { throw new Error('ใช้ได้เฉพาะบนคอมพิวเตอร์ / Desktop only') }
  let tell: (s: UpdateState) => void = () => {}
  let latest: { version: string; url: string; sha256: string; size: number; notes?: string } | null = null
  const waiting = new Map<number, (got: number, total: number) => void>()
  let fetches = 0
  void n.addListener('fetchProgress', (e) => waiting.get(e.id)?.(e.got, e.total))
  const fetchUrl = async (url: string, progress?: (got: number, total: number) => void): Promise<FetchResult> => {
    const id = progress && ++fetches
    if (id) waiting.set(id, progress)
    try { const r = await n.fetch({ url, id }); return { status: r.status, bytes: b64.from(r.data), headers: {} } } finally { if (id) waiting.delete(id) }
  }
  const resolve = async (root: string, rel: string, create?: boolean) => {
    let at = root
    const parts = safeParts(rel)
    for (let i = 0; i < parts.length; i++) {
      const last = i === parts.length - 1
      const hit = (await list(at)).find((e) => e.name === parts[i] && (last || e.dir))
      if (hit) { at = hit.path; continue }
      if (!create) return null
      at = (await n.create({ dir: at, name: parts[i], isDir: !last })).path
    }
    return at
  }
  return {
    kind: 'android', os: 'android', version: __APP_VERSION__,
    caps: { terminal: false, exec: false, lsp: false, nodeExtensions: false, reveal: false, updates: true },
    pickFiles: async () => (await n.pickFiles()).files, pickFolder: async () => (await n.pickFolder()).folder, pickSave: async (name) => (await n.pickSave({ name })).file,
    read, list, write: (path, d) => n.write({ path, data: b64.to(d) }), stat: async (path) => (await n.stat({ path })).stat,
    create: async (dir, name, isDir) => (await n.create({ dir, name, isDir })).path, rename: async (path, name) => (await n.rename({ path, name })).path, remove: (path) => n.remove({ path }),
    resolve, search: (root, o) => searchFiles(list, read, root, o), files: (root, limit) => walk(list, root, limit),
    watch: () => () => {},
    fetch: fetchUrl, secretGet: async (key) => (await n.secretGet({ key })).value ?? null, secretSet: (key, value) => n.secretSet({ key, value }),
    openExternal: (url) => void n.openExternal({ url }), reveal: () => {},
    exec: no, terminal: no, lspServers: async () => [], lsp: no,
    extInstall: async (id, files, progress) => {
      await n.extRemove({ id })
      const all = Object.entries(files)
      for (const [i, [rel, d]] of all.entries()) { await n.extWrite({ id, rel, data: b64.to(d) }); progress?.(i + 1, all.length) }
    },
    extRemove: (id) => n.extRemove({ id }), extList: async () => (await n.extList()).ids,
    extRead: async (id, rel) => { const { data } = await n.extRead({ id, rel }); return data ? b64.from(data) : null },
    extHost: async () => workerHost(),
    updateCheck: (manual) => {
      if (manual) tell({ state: 'checking' })
      fetchUrl(LATEST).then((r) => {
        if (r.status !== 200) throw new Error(`HTTP ${r.status}`)
        const l = JSON.parse(new TextDecoder().decode(r.bytes))
        if (newer(l.version, __APP_VERSION__)) { latest = l; tell({ state: 'available', version: l.version, notes: l.notes }) } else tell({ state: 'latest' })
      }).catch((e) => tell(manual ? { state: 'error', message: e.message } : { state: 'idle' }))
    },
    updateInstall: () => {
      if (!latest) return
      const v = latest.version
      tell({ state: 'downloading', version: v, percent: 0 })
      // Android asks the person to confirm the install; the state goes back so it can be tried again.
      n.update(latest).then(() => tell({ state: 'ready', version: v })).catch((e) => tell({ state: 'error', message: e.message }))
    },
    onUpdate: (cb) => { tell = cb; void n.addListener('progress', (e) => tell({ state: 'downloading', version: latest?.version ?? '', percent: e.percent })) },
    onOpen: (cb) => { void n.addListener('open', (e) => cb(e.files)); void n.pending().then((r) => { if (r.files.length) cb(r.files) }) },
    onBack: (cb) => { void n.addListener('back', () => { if (!cb()) void n.exit() }) },
    setTitle: (_t, dark, bg) => void n.bars({ bg, dark }),
  }
}
