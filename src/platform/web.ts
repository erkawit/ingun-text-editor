import type { Entry, Platform } from './types'
import { safeParts, searchFiles, walk } from './walk'
import { workerHost } from './worker-host'

/** Browser preview: files live in memory. Used for development, tests and screenshots. */
export function webPlatform(): Platform {
  const files = new Map<string, { data: Uint8Array; mtime: number }>()
  const dirs = new Set<string>(['/project'])
  const exts = new Map<string, Record<string, Uint8Array>>()
  const secrets = new Map<string, string>()
  const watchers = new Set<() => void>()
  const changed = () => watchers.forEach((w) => w())
  const enc = new TextEncoder()
  const put = (p: string, data: Uint8Array | string) => {
    const parts = p.split('/')
    for (let i = 2; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/'))
    files.set(p, { data: typeof data === 'string' ? enc.encode(data) : data, mtime: Date.now() })
  }
  const demo = (globalThis as any).__INGUN_FILES__ as Record<string, string> | undefined
  for (const [k, v] of Object.entries(demo ?? { 'hello.js': "// สวัสดี IngUn Text Editor\nconst name = 'IngUn'\nconsole.log(`Hello ${name}`)\n", 'README.md': '# IngUn\n' })) put(`/project/${k}`, v)
  const name = (p: string) => p.slice(p.lastIndexOf('/') + 1)
  const list = async (p: string): Promise<Entry[]> => {
    const kids = (all: Iterable<string>, dir: boolean) => [...all].filter((f) => f.startsWith(p + '/') && !f.slice(p.length + 1).includes('/')).map((f) => ({ name: name(f), path: f, dir }))
    return [...kids(dirs, true), ...kids(files.keys(), false)]
  }
  const read = async (p: string) => {
    const f = files.get(p)
    if (!f) throw new Error(`Not found: ${p}`)
    return f.data
  }
  const no = async (): Promise<never> => { throw new Error('Not available in the browser preview') }
  const api: Platform = {
    kind: 'web', os: 'web', version: __APP_VERSION__,
    caps: { terminal: false, exec: false, lsp: false, nodeExtensions: false, reveal: false, updates: false },
    pickFiles: () => new Promise((res) => {
      const i = document.createElement('input')
      i.type = 'file'; i.multiple = true
      i.onchange = async () => {
        const out: Entry[] = []
        for (const f of i.files ?? []) { put(`/opened/${f.name}`, new Uint8Array(await f.arrayBuffer())); out.push({ name: f.name, path: `/opened/${f.name}`, dir: false }) }
        res(out)
      }
      i.click()
    }),
    pickFolder: async () => ({ name: 'project', path: '/project', dir: true }),
    pickSave: async (n) => { put(`/project/${n}`, ''); changed(); return { name: n, path: `/project/${n}`, dir: false } },
    read, list,
    write: async (p, d) => { put(p, d.slice()); changed() },
    stat: async (p) => { const f = files.get(p); return f ? { size: f.data.length, mtime: f.mtime, dir: false } : dirs.has(p) ? { size: 0, mtime: 0, dir: true } : null },
    create: async (d, n, isDir) => { const p = `${d}/${n}`; if (files.has(p) || dirs.has(p)) throw new Error('Already exists'); isDir ? dirs.add(p) : put(p, ''); changed(); return p },
    rename: async (p, n) => {
      const to = p.slice(0, p.lastIndexOf('/') + 1) + n
      for (const [k, v] of [...files]) if (k === p || k.startsWith(p + '/')) { files.delete(k); files.set(to + k.slice(p.length), v) }
      for (const k of [...dirs]) if (k === p || k.startsWith(p + '/')) { dirs.delete(k); dirs.add(to + k.slice(p.length)) }
      changed(); return to
    },
    remove: async (p) => { for (const k of [...files.keys()]) if (k === p || k.startsWith(p + '/')) files.delete(k); for (const k of [...dirs]) if (k === p || k.startsWith(p + '/')) dirs.delete(k); changed() },
    resolve: async (root, rel, create) => {
      const p = [root, ...safeParts(rel)].join('/')
      if (files.has(p) || dirs.has(p)) return p
      if (!create) return null
      put(p, ''); changed(); return p
    },
    search: (root, o) => searchFiles(list, read, root, o),
    files: (root, limit) => walk(list, root, limit),
    watch: (_r, cb) => { watchers.add(cb); return () => watchers.delete(cb) },
    fetch: async (url, onProgress) => {
      const r = await fetch(url), parts: Uint8Array[] = [], total = Number(r.headers.get('content-length')) || 0
      let got = 0
      for (const s = r.body!.getReader(); ;) { const { done, value } = await s.read(); if (done) break; parts.push(value); got += value.length; onProgress?.(got, total) }
      return { status: r.status, bytes: new Uint8Array(await new Blob(parts as BlobPart[]).arrayBuffer()), headers: Object.fromEntries(r.headers as any) }
    },
    secretGet: async (k) => secrets.get(k) ?? null,
    secretSet: async (k, v) => { v === null ? secrets.delete(k) : secrets.set(k, v) },
    openExternal: (u) => { window.open(u, '_blank', 'noopener') },
    reveal: () => {},
    exec: no, terminal: no, lspServers: async () => [], lsp: no,
    extInstall: async (id, f) => { exts.set(id, f) },
    extRemove: async (id) => { exts.delete(id) },
    extList: async () => [...exts.keys()],
    extRead: async (id, rel) => exts.get(id)?.[rel] ?? null,
    extHost: async () => workerHost(),
    updateCheck: () => {}, updateInstall: () => {}, onUpdate: () => {}, onOpen: () => {},
  }
  return api
}
