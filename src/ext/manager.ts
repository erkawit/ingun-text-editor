/** Installs plugins, applies what they declare, and runs the ones that contain code. */
import { signal } from '@preact/signals'
import { unzip } from 'fflate'
import { platform } from '../platform'
import { ask, fail, load as stored, settings, store, toast, tr } from '../state'
import { addGrammar, resetGrammars } from '../editor/textmate'
import { clearContributed, contribute } from '../editor/languages'
import { snippets } from '../editor/editor'
import { extensionThemes, type ThemeInfo } from '../themes'
import { register, unregister } from '../commands'
import { details, download, type MarketItem } from './marketplace'
import { parseJsonc } from './jsonc'

export type Support = 'full' | 'partial' | 'none'
export interface Installed { id: string; manifest: any; title: string; description: string; version: string; icon?: string; enabled: boolean; support: Support; why: string[]; hasCode: boolean; error?: string }
export const installed = signal<Installed[]>([])
/** What an install is doing now. The percentage belongs to the stage: downloading, or writing files. */
export interface Progress { stage: 'wait' | 'download' | 'check' | 'ask' | 'install'; percent?: number; got?: number; total?: number; part?: string }
export const progress = signal<Record<string, Progress>>({})
function report(id: string, p: Progress | null) { const all = { ...progress.peek() }; if (p) all[id] = p; else delete all[id]; progress.value = all }
type Tell = (p: Progress) => void
export const extensionDefaults = signal<Record<string, unknown>>({})
export interface IconTheme { id: string; name: string; ext: string; path: string }
export const iconThemes = signal<IconTheme[]>([])

const dec = new TextDecoder()
const disabled = () => new Set(stored<string[]>('disabledExtensions', []))

/** Parts of the VS Code plugin model this app has no counterpart for. */
const UNSUPPORTED: Record<string, [string, string]> = {
  debuggers: ['ตัวดีบัก', 'debuggers'], views: ['แผงด้านข้างของปลั๊กอิน', 'side panels'], viewsContainers: ['แผงด้านข้างของปลั๊กอิน', 'side panels'], customEditors: ['ตัวแก้ไขเฉพาะแบบ', 'custom editors'],
  notebooks: ['โน้ตบุ๊ก', 'notebooks'], taskDefinitions: ['งานอัตโนมัติ', 'tasks'], authentication: ['การเข้าสู่ระบบ', 'sign-in providers'], productIconThemes: ['ไอคอนของตัวโปรแกรม', 'product icon themes'], semanticTokenScopes: ['สีตามความหมาย', 'semantic colours'], chatParticipants: ['แชต', 'chat participants'],
}
export function judge(m: any): { support: Support; why: string[]; hasCode: boolean } {
  const c = m.contributes ?? {}
  const hasCode = !!(m.main || m.browser)
  const missing = [...new Set(Object.keys(c).filter((k) => UNSUPPORTED[k]).map((k) => tr(...UNSUPPORTED[k])))]
  const declares = ['themes', 'grammars', 'languages', 'snippets', 'iconThemes'].some((k) => c[k]?.length) || m.extensionPack?.length
  if (hasCode && !platform.caps.nodeExtensions && !m.browser) return { hasCode, support: declares ? 'partial' : 'none', why: [tr('ส่วนที่เป็นโค้ดต้องใช้บนคอมพิวเตอร์', 'its code only runs on a computer')] }
  if (!hasCode) return { hasCode, support: missing.length && !declares ? 'none' : missing.length ? 'partial' : 'full', why: missing }
  if (missing.length) return { hasCode, support: 'partial', why: missing }
  return { hasCode, support: 'partial', why: [tr('คำสั่งพื้นฐานของ VS Code ใช้ได้ แต่บางความสามารถอาจยังไม่ทำงาน', 'common VS Code features work, but some may not yet')] }
}

const readText = async (id: string, rel: string) => { const b = await platform.extRead(id, clean(rel)); return b ? dec.decode(b) : null }
const clean = (rel: string) => { const out: string[] = []; for (const s of rel.replace(/\\/g, '/').split('/')) if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); return out.join('/') }
const readJson = async (id: string, rel: string) => { const t = await readText(id, rel); if (t === null) throw new Error(`Missing ${rel} in ${id}`); return parseJsonc(t) }

function localize(m: any, nls: Record<string, any>): any {
  if (typeof m === 'string') { const k = /^%(.+)%$/.exec(m)?.[1]; const v = k && nls[k]; return v ? (typeof v === 'string' ? v : v.message) : m }
  if (Array.isArray(m)) return m.map((x) => localize(x, nls))
  if (m && typeof m === 'object') return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, localize(v, nls)]))
  return m
}
const iconCache = new Map<string, string>()
export async function extUrl(id: string, rel: string): Promise<string | undefined> {
  const k = `${id}/${rel}`
  if (iconCache.has(k)) return iconCache.get(k)
  const b = await platform.extRead(id, clean(rel))
  if (!b) return
  const u = URL.createObjectURL(new Blob([b as BlobPart], { type: rel.endsWith('.svg') ? 'image/svg+xml' : 'image/png' }))
  iconCache.set(k, u)
  return u
}

export async function loadExtensions() {
  const off = disabled(), list: Installed[] = []
  for (const id of await platform.extList()) {
    try {
      const raw = await readJson(id, 'package.json')
      const nls = await readJson(id, 'package.nls.json').catch(() => ({}))
      const m = localize(raw, nls)
      list.push({ id, manifest: m, title: m.displayName || m.name, description: m.description ?? '', version: m.version, enabled: !off.has(id), ...judge(m), icon: m.icon ? await extUrl(id, m.icon) : undefined })
    } catch (e) { console.warn('extension skipped', id, e) }
  }
  installed.value = list.sort((a, b) => a.title.localeCompare(b.title))
  await contributeAll()
}

let extCommands: string[] = []
async function contributeAll() {
  resetGrammars(); clearContributed(); snippets.clear()
  extCommands.forEach(unregister); extCommands = []
  const themes: ThemeInfo[] = [], icons: IconTheme[] = [], conf: Record<string, unknown> = {}
  for (const x of installed.peek().filter((e) => e.enabled)) {
    const c = x.manifest.contributes ?? {}
    for (const l of c.languages ?? []) {
      contribute({ id: l.id, name: l.aliases?.[0], ext: l.extensions?.map((e: string) => e.toLowerCase()), files: l.filenames })
      if (l.configuration) readJson(x.id, l.configuration).then((cfg) => contribute({ id: l.id, lc: typeof cfg.comments?.lineComment === 'string' ? cfg.comments.lineComment : cfg.comments?.lineComment?.comment, bc: cfg.comments?.blockComment }), () => {})
    }
    for (const g of c.grammars ?? []) {
      addGrammar(g.scopeName, async () => {
        const t = await readText(x.id, g.path)
        if (t === null) return null
        if (!/\.json$/i.test(g.path)) return (await import('vscode-textmate')).parseRawGrammar(t, g.path)
        return { ...parseJsonc(t), scopeName: g.scopeName }
      }, g.injectTo)
      if (g.language) contribute({ id: g.language, scope: g.scopeName })
    }
    for (const s of c.snippets ?? []) {
      const t = await readJson(x.id, s.path).catch(() => ({}))
      for (const id of String(s.language ?? '*').split(',')) snippets.set(id, [...(snippets.get(id) ?? []), ...readSnippets(t)])
    }
    for (const t of c.themes ?? []) themes.push({ id: `${x.id}/${t.id ?? t.label}`, name: t.label ?? t.id, type: t.uiTheme === 'vs' || t.uiTheme === 'hc-light' ? 'light' : 'dark', load: () => loadTheme(x.id, t.path, t.uiTheme) })
    for (const t of c.iconThemes ?? []) icons.push({ id: `${x.id}/${t.id}`, name: t.label ?? t.id, ext: x.id, path: t.path })
    for (const cfg of [c.configuration ?? []].flat()) for (const [k, v] of Object.entries<any>(cfg.properties ?? {})) conf[k] = v.default ?? ({ string: '', boolean: false, number: 0, integer: 0, array: [], object: {} } as any)[Array.isArray(v.type) ? v.type[0] : v.type]
    if (x.hasCode && x.support !== 'none') {
      for (const cmd of c.commands ?? []) {
        const label = `${cmd.category ? cmd.category + ': ' : ''}${typeof cmd.title === 'string' ? cmd.title : cmd.title?.value}`
        const key = (c.keybindings ?? []).find((k: any) => k.command === cmd.command)
        const { normalKey } = await import('../commands')
        register({ id: cmd.command, title: [label, label], source: x.id, key: key && !/&&|\|\|/.test(key.when ?? '') ? normalKey(platform.os === 'mac' ? (key.mac ?? key.key) : key.key) : undefined, run: (...a) => hostHooks.command(cmd.command, a) })
        extCommands.push(cmd.command)
      }
    }
  }
  iconThemes.value = icons
  extensionDefaults.value = conf
  extensionThemes.value = themes
}
export const hostHooks = { command: async (_id: string, _args: unknown[]): Promise<unknown> => { throw new Error('Plugins are not running') }, restart: async () => {}, recolour: () => {} }

export function readSnippets(t: any): { prefix: string; body: string; description: string }[] {
  const out: { prefix: string; body: string; description: string }[] = []
  for (const [name, s] of Object.entries<any>(t)) {
    if (!s || typeof s !== 'object') continue
    if (!('body' in s)) { out.push(...readSnippets(s)); continue }
    const body = Array.isArray(s.body) ? s.body.join('\n') : String(s.body)
    for (const prefix of [s.prefix ?? []].flat()) out.push({ prefix, body, description: String(s.description ?? name) })
  }
  return out
}
async function loadTheme(id: string, rel: string, ui: string): Promise<any> {
  const path = clean(rel)
  const t = await readJson(id, path)
  const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : ''
  const base = t.include ? await loadTheme(id, dir + t.include, ui) : {}
  const tokens = Array.isArray(t.tokenColors) ? t.tokenColors : []
  return { type: ui === 'vs' || ui === 'hc-light' ? 'light' : 'dark', colors: { ...base.colors, ...t.colors }, tokenColors: [...(base.tokenColors ?? []), ...tokens] }
}

const unpack = (b: Uint8Array) => new Promise<Record<string, Uint8Array>>((ok, no) => unzip(b, { filter: (f) => f.name.startsWith('extension/') && !f.name.endsWith('/') && f.originalSize < 80e6 }, (e, d) => (e ? no(e) : ok(d))))

export async function installVsix(bytes: Uint8Array, opts: { trusted?: boolean; seen?: Set<string>; tell?: Tell } = {}): Promise<Installed | null> {
  const files = Object.fromEntries(Object.entries(await unpack(bytes)).map(([k, v]) => [k.slice('extension/'.length), v]))
  if (!files['package.json']) throw new Error(tr('ไฟล์นี้ไม่ใช่ปลั๊กอิน (.vsix)', 'This is not a plugin (.vsix) file'))
  const m = parseJsonc(dec.decode(files['package.json']))
  const id = `${m.publisher}.${m.name}`.toLowerCase()
  const j = judge(m)
  if (j.support === 'none') { await ask(tr('ใช้ปลั๊กอินนี้ไม่ได้บนเครื่องนี้', 'This plugin cannot work here'), `${m.displayName ?? m.name}: ${j.why.join(', ')}`, [{ label: tr('เข้าใจแล้ว', 'OK'), value: 'ok', primary: true }]); return null }
  if (j.hasCode && !opts.trusted) {
    opts.tell?.({ stage: 'ask' })
    const what = platform.caps.nodeExtensions
      ? tr('ปลั๊กอินนี้มีโค้ดที่ทำงานบนเครื่องของคุณ และเข้าถึงไฟล์ได้เหมือนโปรแกรมทั่วไป ติดตั้งเฉพาะเมื่อเชื่อถือผู้เผยแพร่', 'This plugin contains code that runs on your computer and can reach your files like any program. Install it only if you trust the publisher.')
      : tr('ปลั๊กอินนี้มีโค้ดที่อ่านไฟล์ที่คุณเปิดและต่ออินเทอร์เน็ตได้ ติดตั้งเฉพาะเมื่อเชื่อถือผู้เผยแพร่', 'This plugin contains code that can read the files you open and use the internet. Install it only if you trust the publisher.')
    const a = await ask(tr(`ติดตั้ง ${m.displayName ?? m.name} ไหม`, `Install ${m.displayName ?? m.name}?`), `${tr('ผู้เผยแพร่', 'Publisher')}: ${m.publisher}\n\n${what}`, [{ label: tr('ติดตั้ง', 'Install'), value: 'ok', primary: true }, { label: tr('ยกเลิก', 'Cancel'), value: '' }])
    if (a !== 'ok') return null
  }
  opts.tell?.({ stage: 'install' })
  await platform.extInstall(id, files, (done, total) => opts.tell?.({ stage: 'install', percent: Math.floor((done / total) * 100) }))
  for (const k of [...iconCache.keys()]) if (k.startsWith(id + '/')) iconCache.delete(k)
  // Packs and plugins that build on others bring those along.
  const seen = opts.seen ?? new Set<string>()
  seen.add(id)
  for (const dep of [...(m.extensionDependencies ?? []), ...(m.extensionPack ?? [])].map((d: string) => d.toLowerCase())) {
    if (seen.has(dep) || dep.startsWith('vscode.') || dep.startsWith('ms-vscode.') || installed.peek().some((e) => e.id === dep)) continue
    seen.add(dep)
    try { const m = await details(dep), tell: Tell | undefined = opts.tell && ((p) => opts.tell!({ ...p, part: m.title })); await installVsix(await fetchPlugin(m, tell), { seen, tell }) } catch (e: any) { void toast(`${dep}: ${e.message}`, 'warn') }
  }
  if (!opts.seen) { await refresh(); const x = installed.peek().find((e) => e.id === id); if (x) void toast(tr(`ติดตั้ง ${x.title} แล้ว`, `${x.title} installed`)); return x ?? null }
  return null
}
async function fetchPlugin(m: MarketItem, tell?: Tell) {
  tell?.({ stage: 'download', percent: 0 })
  const bytes = await download(m, tell && ((got, total) => tell(got < total || !total ? { stage: 'download', got, total, percent: total ? Math.floor((got / total) * 100) : undefined } : { stage: 'check' })))
  tell?.({ stage: 'check' })
  return bytes
}
// One at a time: each one ends by loading the plugins again, and may ask a question.
let queue: Promise<unknown> = Promise.resolve()
export function installFromMarket(m: MarketItem): Promise<void> {
  if (progress.peek()[m.id]) return Promise.resolve()
  report(m.id, { stage: 'wait' })
  const tell: Tell = (p) => report(m.id, p)
  const job = queue.then(async () => { try { await installVsix(await fetchPlugin(m, tell), { tell }) } catch (e) { fail(e) } finally { report(m.id, null) } })
  queue = job
  return job
}
export async function refresh() { await loadExtensions(); hostHooks.recolour(); await hostHooks.restart() }
export async function remove(id: string) { await platform.extRemove(id); await refresh() }
export async function setEnabled(id: string, on: boolean) { const d = disabled(); on ? d.delete(id) : d.add(id); store('disabledExtensions', [...d]); await refresh() }
export const extensionConfig = () => ({ 'editor.tabSize': settings.value.tabSize, 'editor.insertSpaces': settings.value.insertSpaces, 'editor.fontSize': settings.value.fontSize, 'editor.wordWrap': settings.value.wordWrap ? 'on' : 'off', 'editor.formatOnSave': settings.value.formatOnSave, 'files.eol': '\n', ...extensionDefaults.value, ...settings.value.extensions })
