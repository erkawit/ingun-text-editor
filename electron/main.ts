import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, safeStorage, session, shell, utilityProcess, type UtilityProcess } from 'electron'
import { spawn, type ChildProcess } from 'node:child_process'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import type { IPty } from 'node-pty'
import { SKIP, safeParts } from '../src/platform/walk'
import { SERVERS } from '../src/ext/servers'
import { isSetup, runSetup } from './setup'
import { setupUpdates } from './updates'
import { serveWeb, WEB } from './web'

const DEV = process.env.INGUN_DEV_URL
if (process.env.INGUN_USER_DATA) app.setPath('userData', process.env.INGUN_USER_DATA)
// Chromium would otherwise fetch components of its own that this app has no use for.
app.commandLine.appendSwitch('disable-component-update')
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])

let win: BrowserWindow | null = null
let pendingOpen: string[] = []
let rendererReady = false
const send = (channel: string, ...args: unknown[]) => { if (win && !win.isDestroyed()) win.webContents.send(channel, ...args) }
const userFile = (...p: string[]) => path.join(app.getPath('userData'), ...p)
const entry = (p: string, dir = false) => ({ name: path.basename(p) || p, path: p, dir })

// --- files handed over by the system ---------------------------------------------
function filesFrom(argv: string[], cwd: string): string[] {
  return argv.slice(app.isPackaged ? 1 : 2).filter((a) => !a.startsWith('-')).map((a) => path.resolve(cwd, a)).filter((p) => fs.existsSync(p))
}
function handOver(paths: string[]) {
  pendingOpen.push(...paths)
  if (!rendererReady || !pendingOpen.length) return
  send('open', pendingOpen.map((p) => entry(p, fs.statSync(p, { throwIfNoEntry: false })?.isDirectory())))
  pendingOpen = []
}
app.on('open-file', (e, p) => { e.preventDefault(); handOver([p]) })

if (isSetup()) void runSetup()
else if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', (_e, argv, cwd) => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus() } else createWindow()
    handOver(filesFrom(argv, cwd))
  })
  pendingOpen.push(...filesFrom(process.argv, process.cwd()))
  void app.whenReady().then(start)
}

function start() {
  serveWeb()
  // Otherwise a dictionary is fetched from Google at every start.
  session.defaultSession.setSpellCheckerLanguages([])
  session.defaultSession.setSpellCheckerEnabled(false)
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'clipboard-sanitized-write' || permission === 'clipboard-read'))
  createWindow()
  setupUpdates((s) => send('update', s), handlers)
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow() })
}
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('before-quit', () => { for (const t of terms.values()) t.kill(); for (const c of lsps.values()) c.kill(); exthost?.kill() })

function createWindow() {
  let bounds: { width: number; height: number; x?: number; y?: number; max?: boolean } = { width: 1280, height: 820 }
  try { bounds = { ...bounds, ...JSON.parse(fs.readFileSync(userFile('window.json'), 'utf8')) } } catch { /* first run */ }
  rendererReady = false
  win = new BrowserWindow({
    ...bounds, minWidth: 420, minHeight: 360, show: false, backgroundColor: '#0B1030', title: 'IngUn Text Editor',
    icon: process.platform === 'linux' ? path.join(WEB, 'mark.png') : undefined,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    ...(process.platform !== 'darwin' && { titleBarOverlay: { color: '#060920', symbolColor: '#EAF0FF', height: 38 } }),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  })
  if (bounds.max) win.maximize()
  win.once('ready-to-show', () => win?.show())
  const save = () => { if (win && !win.isMinimized()) fs.writeFile(userFile('window.json'), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() }), () => {}) }
  win.on('close', save)
  // Pages never open inside the app window.
  win.webContents.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e, url) => { if (url !== win?.webContents.getURL()) { e.preventDefault(); external(url) } })
  win.webContents.on('context-menu', (_e, p) => {
    if (!p.isEditable && !p.selectionText) return
    Menu.buildFromTemplate([{ role: 'cut', enabled: p.editFlags.canCut }, { role: 'copy', enabled: p.editFlags.canCopy }, { role: 'paste', enabled: p.editFlags.canPaste }, { type: 'separator' }, { role: 'selectAll' }]).popup()
  })
  menu()
  void win.loadURL(DEV ?? 'app://ingun/index.html')
}
function menu() {
  if (process.platform !== 'darwin') { Menu.setApplicationMenu(null); return }
  const cmd = (label: string, id: string, accelerator?: string) => ({ label, accelerator, registerAccelerator: false, click: () => send('command', id) })
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' },
    { label: 'File', submenu: [cmd('New File', 'file.new', 'Cmd+N'), cmd('Open…', 'file.open', 'Cmd+O'), cmd('Open Folder…', 'file.openFolder'), { type: 'separator' }, cmd('Save', 'file.save', 'Cmd+S'), cmd('Save As…', 'file.saveAs', 'Shift+Cmd+S'), { type: 'separator' }, cmd('Close Tab', 'file.close', 'Cmd+W')] },
    { role: 'editMenu' },
    { label: 'View', submenu: [cmd('Command Palette…', 'view.commands', 'Shift+Cmd+P'), cmd('Terminal', 'view.terminal', 'Ctrl+`'), cmd('Claude', 'claude.toggle'), { type: 'separator' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
    { role: 'windowMenu' },
  ]))
}
const external = (url: string) => { if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url) }

// --- the environment a terminal would have ------------------------------------------
let envPromise: Promise<NodeJS.ProcessEnv> | null = null
/** Apps started from the Dock or a menu miss the PATH set in the shell profile. */
function shellEnv() {
  return (envPromise ??= new Promise((resolve) => {
    const clean: NodeJS.ProcessEnv = { ...process.env }
    for (const k of Object.keys(clean)) if (/^(ELECTRON_|CHROME_DESKTOP|APPDIR$|APPIMAGE$|ARGV0$|INGUN_)/.test(k)) delete clean[k]
    if (process.platform === 'win32') return resolve(clean)
    // Without a locale, shells mangle Thai text. Apps started from the Dock have none.
    const done = (e: NodeJS.ProcessEnv) => resolve(e.LC_ALL || e.LC_CTYPE || e.LANG ? e : { ...e, LANG: process.platform === 'darwin' ? 'en_US.UTF-8' : 'C.UTF-8' })
    const p = spawn(process.env.SHELL || '/bin/sh', ['-ilc', 'printf "\\n__INGUN__\\n"; env -0'], { env: clean, stdio: ['ignore', 'pipe', 'ignore'] })
    let out = ''
    const t = setTimeout(() => { p.kill(); done(clean) }, 5000)
    p.stdout.on('data', (d) => { out += d })
    p.on('error', () => { clearTimeout(t); done(clean) })
    p.on('close', () => {
      clearTimeout(t)
      const body = out.split('__INGUN__\n')[1]
      if (!body) return done(clean)
      done({ ...clean, ...Object.fromEntries(body.split('\0').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])) })
    })
  }))
}
async function which(cmd: string): Promise<string | null> {
  const env = await shellEnv()
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat'] : ['']
  for (const dir of (env.PATH ?? env.Path ?? '').split(path.delimiter)) {
    if (!path.isAbsolute(dir)) continue
    for (const e of exts) { const f = path.join(dir, cmd + e); try { await fsp.access(f, fs.constants.X_OK); return f } catch { /* next */ } }
  }
  return null
}

// --- processes ------------------------------------------------------------------------
let nextId = 1
const terms = new Map<number, IPty>()
const lsps = new Map<number, ChildProcess>()
let exthost: UtilityProcess | null = null
const serverDir = app.isPackaged ? path.join(process.resourcesPath, 'servers') : path.join(__dirname, '../../servers')

/** Copies a folder out of an archive. */
async function unpack(from: string, to: string) {
  await fs.promises.mkdir(to, { recursive: true })
  for (const f of await fs.promises.readdir(from, { withFileTypes: true })) {
    if (f.isDirectory()) await unpack(path.join(from, f.name), path.join(to, f.name))
    else await fs.promises.writeFile(path.join(to, f.name), await fs.promises.readFile(path.join(from, f.name)))
  }
}
/** Pyright reads its thousands of small files only from a real folder. They are unpacked when Python
 *  is first used, so that installing the app stays quick for everyone. */
let pyright: Promise<string> | null = null
const pyrightDir = () => pyright ??= (async () => {
  const from = path.join(`${serverDir}.asar`, 'node_modules/pyright'), all = path.join(app.getPath('userData'), 'servers')
  const name = `pyright-${JSON.parse(await fs.promises.readFile(path.join(from, 'package.json'), 'utf8')).version}`, to = path.join(all, name)
  if (!fs.existsSync(to)) {
    await fs.promises.rm(all, { recursive: true, force: true }).catch(() => {})
    await unpack(from, `${to}.new`)
    await fs.promises.rename(`${to}.new`, to)
  }
  return to
})().catch((e) => { pyright = null; throw e })

async function serverCommand(id: string): Promise<{ file: string; args: string[]; env?: NodeJS.ProcessEnv } | null> {
  const s = SERVERS.find((x) => x.id === id)
  if (!s) return null
  if (s.bundled) {
    const js = [serverDir, `${serverDir}.asar`].map((d) => path.join(d, 'node_modules', s.bundled!)).find((f) => fs.existsSync(f))
    if (js && app.isPackaged && s.id === 'python') return { file: process.execPath, args: [path.join(await pyrightDir(), path.basename(js)), ...s.args], env: { ELECTRON_RUN_AS_NODE: '1' } }
    if (js) return { file: process.execPath, args: [js, ...s.args], env: { ELECTRON_RUN_AS_NODE: '1' } }
  }
  const file = await which(s.command)
  return file ? { file, args: s.args } : null
}
/** Language server messages are framed with a Content-Length header. */
function frames(onMessage: (m: string) => void) {
  let buf = Buffer.alloc(0)
  return (chunk: Buffer) => {
    buf = Buffer.concat([buf, chunk])
    for (;;) {
      const h = buf.indexOf('\r\n\r\n')
      if (h < 0) return
      const m = /content-length: *(\d+)/i.exec(buf.toString('ascii', 0, h))
      if (!m) { buf = buf.subarray(h + 4); continue }
      const end = h + 4 + Number(m[1])
      if (buf.length < end) return
      onMessage(buf.toString('utf8', h + 4, end))
      buf = buf.subarray(end)
    }
  }
}
function killTree(p: ChildProcess) {
  if (!p.pid) return
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true })
  else try { process.kill(-p.pid, 'SIGKILL') } catch { p.kill('SIGKILL') }
}

// --- folder watching ---------------------------------------------------------------------
let stopWatch: (() => void) | null = null
function watch(root: string) {
  stopWatch?.()
  let timer: NodeJS.Timeout | null = null
  const ping = (_t: string, f: string | Buffer | null) => {
    if (f && String(f).split(/[\\/]/).some((s) => SKIP.has(s))) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => send('watch'), 250)
  }
  const ws = new Map<string, fs.FSWatcher>()
  let stopped = false
  const add = (dir: string, recursive: boolean) => { try { const w = fs.watch(dir, { recursive }, (t, f) => { ping(t, f); if (!recursive && t === 'rename') void deep(dir) }); w.on('error', () => { ws.delete(dir); w.close() }); ws.set(dir, w) } catch { /* out of watches, or no access */ } }
  // Linux has no cheap recursive watch, so skip the folders nobody edits and stop at a sane number.
  const deep = async (dir: string) => {
    if (stopped) return
    if (!ws.has(dir)) add(dir, false)
    for (const e of await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])) if (e.isDirectory() && !SKIP.has(e.name) && ws.size < 1500 && !ws.has(path.join(dir, e.name))) await deep(path.join(dir, e.name))
  }
  if (process.platform === 'linux') void deep(root)
  else add(root, true)
  stopWatch = () => { stopped = true; for (const w of ws.values()) w.close(); stopWatch = null }
}

async function readSecrets(): Promise<Record<string, string>> { try { return JSON.parse(await fsp.readFile(userFile('secrets.json'), 'utf8')) } catch { return {} } }
const sessionSecrets = new Map<string, string>()

const extDir = (id: string) => {
  if (!/^[\w.-]+$/.test(id) || id.includes('..')) throw new Error('Bad extension id')
  return userFile('extensions', id)
}
/** Resolves a path inside root, following links, and refuses anything that ends up outside. */
async function inside(root: string, rel: string): Promise<string> {
  const target = path.join(root, ...safeParts(rel))
  const real = await fsp.realpath(root)
  let probe = target
  for (;;) {
    try {
      const r = await fsp.realpath(probe)
      if (r !== real && !r.startsWith(real.endsWith(path.sep) ? real : real + path.sep)) throw new Error(`Path is outside the folder: ${rel}`)
      return target
    } catch (e: any) {
      if (e.code !== 'ENOENT') throw e
      const up = path.dirname(probe)
      if (up === probe) return target
      probe = up
    }
  }
}
function searchWorker(job: unknown): Promise<any> {
  return new Promise((resolve, reject) => {
    const w = new Worker(path.join(__dirname, 'search.cjs'), { workerData: job })
    const t = setTimeout(() => { void w.terminate(); reject(new Error('Search took too long')) }, 30000)
    w.once('message', (m) => { clearTimeout(t); resolve(m); void w.terminate() })
    w.once('error', (e) => { clearTimeout(t); reject(e) })
  })
}

export const handlers: Record<string, (...a: any[]) => unknown> = {
  info: () => ({ version: app.getVersion(), platform: process.platform, home: app.getPath('home') }),
  ready: () => { rendererReady = true; handOver([]) },
  pickFiles: async () => (await dialog.showOpenDialog(win!, { properties: ['openFile', 'multiSelections', 'showHiddenFiles'] })).filePaths.map((p) => entry(p)),
  pickFolder: async () => { const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'] }); return r.filePaths[0] ? entry(r.filePaths[0], true) : null },
  pickSave: async (name: string) => { const r = await dialog.showSaveDialog(win!, { defaultPath: name }); return r.filePath ? entry(r.filePath) : null },
  read: (p: string) => fsp.readFile(p),
  write: (p: string, d: Uint8Array) => fsp.writeFile(p, d),
  stat: async (p: string) => { try { const s = await fsp.stat(p); return { size: s.size, mtime: s.mtimeMs, dir: s.isDirectory() } } catch { return null } },
  list: async (p: string) => {
    const all = await fsp.readdir(p, { withFileTypes: true })
    return Promise.all(all.map(async (e) => ({ name: e.name, path: path.join(p, e.name), dir: e.isDirectory() || (e.isSymbolicLink() && !!(await fsp.stat(path.join(p, e.name)).catch(() => null))?.isDirectory()) })))
  },
  create: async (dir: string, name: string, isDir: boolean) => {
    const p = path.join(dir, ...safeParts(name))
    await fsp.mkdir(isDir ? path.dirname(p) : path.dirname(p), { recursive: true })
    if (isDir) await fsp.mkdir(p); else await fsp.writeFile(p, '', { flag: 'wx' })
    return p
  },
  rename: async (p: string, name: string) => {
    if (/[\\/]/.test(name)) throw new Error('Bad name')
    const to = path.join(path.dirname(p), name)
    if (to.toLowerCase() !== p.toLowerCase() && fs.existsSync(to)) throw new Error(`Already exists: ${name}`)
    await fsp.rename(p, to)
    return to
  },
  remove: (p: string) => shell.trashItem(p),
  resolve: async (root: string, rel: string, create?: boolean) => {
    const p = await inside(root, rel)
    if (fs.existsSync(p)) return p
    if (!create) return null
    await fsp.mkdir(path.dirname(p), { recursive: true })
    await fsp.writeFile(p, '', { flag: 'wx' })
    return p
  },
  search: (root: string, o: unknown) => searchWorker({ kind: 'search', root, o }),
  files: (root: string, limit: number) => searchWorker({ kind: 'files', root, limit }),
  watch: (root: string) => watch(root),
  unwatch: () => stopWatch?.(),
  fetch: async (url: string, id?: number) => {
    if (!/^https:\/\//.test(url)) throw new Error('Only https addresses can be fetched')
    const r = await net.fetch(url), total = Number(r.headers.get('content-length')) || 0, parts: Uint8Array[] = []
    let got = 0, told = 0
    const tell = () => { if (got !== told) send('fetch-progress', id, (told = got), total) }
    const timer = id ? setInterval(tell, 80) : undefined
    try { if (r.body) for await (const p of r.body as unknown as AsyncIterable<Uint8Array>) { parts.push(p); got += p.length } } finally { clearInterval(timer) }
    if (id) tell()
    return { status: r.status, bytes: new Uint8Array(Buffer.concat(parts)), headers: Object.fromEntries(r.headers.entries()) }
  },
  secretGet: async (k: string) => {
    if (sessionSecrets.has(k)) return sessionSecrets.get(k)
    const v = (await readSecrets())[k]
    if (!v) return null
    try { return safeStorage.decryptString(Buffer.from(v, 'base64')) } catch { return null }
  },
  secretSet: async (k: string, v: string | null) => {
    const all = await readSecrets()
    sessionSecrets.delete(k)
    delete all[k]
    if (v !== null) {
      // Without a system keychain the secret is kept for this run only, never written in the clear.
      if (safeStorage.isEncryptionAvailable()) all[k] = safeStorage.encryptString(v).toString('base64')
      else sessionSecrets.set(k, v)
    }
    await fsp.writeFile(userFile('secrets.json'), JSON.stringify(all), { mode: 0o600 })
  },
  openExternal: (u: string) => external(u),
  reveal: (p: string) => shell.showItemInFolder(p),
  title: (title: string, _dark: boolean, bg: string, fg: string) => {
    win?.setTitle(title)
    if (process.platform !== 'darwin') try { win?.setTitleBarOverlay({ color: bg, symbolColor: fg, height: 38 }) } catch { /* not supported here */ }
    win?.setBackgroundColor(bg)
  },
  exec: async (command: string, cwd: string | null, timeoutMs: number) => {
    const env = await shellEnv()
    return new Promise((resolve) => {
      const p = spawn(command, { shell: process.platform === 'win32' ? true : env.SHELL || '/bin/sh', cwd: cwd ?? app.getPath('home'), env, detached: process.platform !== 'win32', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
      let output = '', timedOut = false
      const add = (d: Buffer) => { output = (output + d.toString()).slice(-200000) }
      p.stdout.on('data', add); p.stderr.on('data', add)
      const t = setTimeout(() => { timedOut = true; killTree(p) }, timeoutMs)
      p.on('error', (e) => { clearTimeout(t); resolve({ code: null, output: output + e.message, timedOut }) })
      p.on('close', (code) => { clearTimeout(t); resolve({ code, output, timedOut }) })
    })
  },
  terminal: async (cwd: string | null, cols: number, rows: number, command?: string) => {
    const pty = await import('node-pty')
    const env = await shellEnv()
    const sh = process.platform === 'win32' ? ((await which('pwsh')) ?? 'powershell.exe') : env.SHELL || '/bin/bash'
    const t = pty.spawn(sh, process.platform === 'darwin' ? ['-l'] : [], { name: 'xterm-256color', cols, rows, cwd: cwd ?? app.getPath('home'), env: { ...env, TERM_PROGRAM: 'IngUn' } as Record<string, string> })
    const id = nextId++
    terms.set(id, t)
    t.onData((d) => send('term-data', id, d))
    t.onExit(() => { terms.delete(id); send('term-exit', id) })
    if (command) setTimeout(() => t.write(command + '\r'), 400)
    return id
  },
  termWrite: (id: number, d: string) => terms.get(id)?.write(d),
  termResize: (id: number, c: number, r: number) => { if (c > 1 && r > 0) terms.get(id)?.resize(c, r) },
  termKill: (id: number) => terms.get(id)?.kill(),
  lspServers: async () => (await Promise.all(SERVERS.map(async (s) => ((await serverCommand(s.id)) ? s.id : null)))).filter(Boolean),
  lspStart: async (id: string, root: string | null) => {
    const c = await serverCommand(id)
    if (!c) throw new Error(`Language server not found: ${id}`)
    const p = spawn(c.file, c.args, { cwd: root ?? app.getPath('home'), env: { ...(await shellEnv()), ...c.env }, windowsHide: true, shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(c.file) })
    const n = nextId++
    lsps.set(n, p)
    p.stdout.on('data', frames((m) => send('lsp-msg', n, m)))
    p.stderr.on('data', (d) => send('lsp-log', n, String(d)))
    p.stdin.on('error', () => {})
    const end = (why: string) => { if (lsps.delete(n)) send('lsp-exit', n, why) }
    p.on('error', (e) => end(e.message)); p.on('close', (code) => end(`exit ${code}`))
    return n
  },
  lspSend: (n: number, m: string) => { lsps.get(n)?.stdin?.write(`Content-Length: ${Buffer.byteLength(m)}\r\n\r\n${m}`) },
  lspStop: (n: number) => { const p = lsps.get(n); lsps.delete(n); p?.kill() },
  extInstall: async (id: string, files: Record<string, Uint8Array>) => {
    const dir = extDir(id)
    await fsp.rm(dir, { recursive: true, force: true })
    for (const [rel, data] of Object.entries(files)) {
      const f = path.join(dir, ...safeParts(rel))
      await fsp.mkdir(path.dirname(f), { recursive: true })
      await fsp.writeFile(f, data)
    }
  },
  extRemove: (id: string) => fsp.rm(extDir(id), { recursive: true, force: true }),
  extList: async () => (await fsp.readdir(userFile('extensions')).catch(() => [])),
  extRead: async (id: string, rel: string) => { try { return await fsp.readFile(path.join(extDir(id), ...safeParts(rel))) } catch { return null } },
  extPath: () => userFile('extensions').replace(/\\/g, '/'),
  extHostStart: async () => {
    exthost?.kill()
    const p = utilityProcess.fork(path.join(__dirname, 'exthost.cjs'), [userFile('extensions')], { serviceName: 'IngUn plugins', env: (await shellEnv()) as Record<string, string>, stdio: 'pipe' })
    exthost = p
    p.on('message', (m) => { if (exthost === p) send('ext-msg', m) })
    p.stdout?.on('data', (d) => send('ext-log', String(d))); p.stderr?.on('data', (d) => send('ext-log', String(d)))
    p.on('exit', (c) => { if (exthost === p) { exthost = null; send('ext-exit', `exit ${c}`) } })
  },
  extHostSend: (m: unknown) => exthost?.postMessage(m),
  extHostStop: () => { const p = exthost; exthost = null; p?.kill() },
}
ipcMain.handle('call', (e, name: string, args: unknown[]) => {
  // Only our own page, never a frame inside it.
  if (e.sender !== win?.webContents || e.senderFrame !== win.webContents.mainFrame) throw new Error('Refused')
  const h = Object.hasOwn(handlers, name) ? handlers[name] : null
  if (!h) throw new Error(`Unknown call: ${name}`)
  return h(...args)
})
