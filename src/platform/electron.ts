import type { Pipe, Platform, Terminal } from './types'

export function electronPlatform(b: { platform: string; call: (n: string, ...a: any[]) => Promise<any>; on: (c: string, cb: (...a: any[]) => void) => void }): Platform {
  const c = b.call
  const bus = new Map<string, Set<(...a: any[]) => void>>()
  const on = (ch: string, cb: (...a: any[]) => void) => {
    let s = bus.get(ch)
    if (!s) { bus.set(ch, (s = new Set())); b.on(ch, (...a) => { for (const f of [...s!]) f(...a) }) }
    s.add(cb)
    return () => { s!.delete(cb) }
  }
  let fetches = 0
  const early = new Map<number, string[]>()
  on('term-data', (id, d) => early.get(id)?.push(d))
  return {
    kind: 'electron', os: b.platform === 'win32' ? 'windows' : b.platform === 'darwin' ? 'mac' : 'linux', version: __APP_VERSION__,
    caps: { terminal: true, exec: true, lsp: true, nodeExtensions: true, reveal: true, updates: true },
    pickFiles: () => c('pickFiles'), pickFolder: () => c('pickFolder'), pickSave: (n) => c('pickSave', n),
    read: async (p) => new Uint8Array(await c('read', p)), write: (p, d) => c('write', p, d), stat: (p) => c('stat', p), list: (p) => c('list', p),
    create: (d, n, i) => c('create', d, n, i), rename: (p, n) => c('rename', p, n), remove: (p) => c('remove', p), resolve: (r, p, x) => c('resolve', r, p, x),
    search: (r, o) => c('search', r, o), files: (r, l) => c('files', r, l),
    watch: (r, cb) => { void c('watch', r); const off = on('watch', cb); return () => { off(); void c('unwatch') } },
    fetch: async (u, progress) => {
      if (!progress) return c('fetch', u)
      const id = ++fetches, off = on('fetch-progress', (n, got, total) => { if (n === id) progress(got, total) })
      try { return await c('fetch', u, id) } finally { off() }
    },
    secretGet: (k) => c('secretGet', k), secretSet: (k, v) => c('secretSet', k, v),
    openExternal: (u) => void c('openExternal', u), reveal: (p) => void c('reveal', p),
    exec: (cmd, cwd, t) => c('exec', cmd, cwd, t),
    terminal: async (cwd, cols, rows, command): Promise<Terminal> => {
      const id: number = await c('terminal', cwd, cols, rows, command)
      early.set(id, [])
      return {
        write: (d) => void c('termWrite', id, d), resize: (x, y) => void c('termResize', id, x, y), kill: () => void c('termKill', id),
        onData: (cb) => { early.get(id)?.forEach(cb); early.delete(id); on('term-data', (n, d) => { if (n === id) cb(d) }) },
        onExit: (cb) => { on('term-exit', (n) => { if (n === id) cb() }) },
      }
    },
    lspServers: () => c('lspServers'),
    lsp: async (s, root): Promise<Pipe> => {
      const id: number = await c('lspStart', s, root)
      return {
        send: (m) => void c('lspSend', id, m), onMessage: (cb) => { on('lsp-msg', (n, m) => { if (n === id) cb(m) }) },
        onClose: (cb) => { on('lsp-exit', (n, w) => { if (n === id) cb(w) }) }, close: () => void c('lspStop', id),
      }
    },
    extInstall: (id, f) => c('extInstall', id, f), extRemove: (id) => c('extRemove', id), extList: () => c('extList'),
    extRead: async (id, r) => { const d = await c('extRead', id, r); return d && new Uint8Array(d) },
    extHost: async (): Promise<Pipe> => {
      const offs: (() => void)[] = []
      await c('extHostStart')
      return {
        send: (m) => void c('extHostSend', m), onMessage: (cb) => { offs.push(on('ext-msg', cb)) }, onClose: (cb) => { offs.push(on('ext-exit', cb)) },
        close: () => { offs.forEach((f) => f()); void c('extHostStop') },
      }
    },
    updateCheck: (m) => void c('updateCheck', m), updateInstall: () => void c('updateInstall'), onUpdate: (cb) => { on('update', cb) },
    onOpen: (cb) => { on('open', cb); void c('ready') },
    setTitle: (t, d, bg, fg) => void c('title', t, d, bg, fg),
  }
}
