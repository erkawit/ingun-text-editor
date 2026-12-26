/** Opening, saving and closing files, and bringing the session back after a restart. */
import { batch, computed, effect, signal } from '@preact/signals'
import { platform, type Entry } from './platform'
import { addRecent, ask, fail, folder, settings, toast, tr, treeVersion } from './state'
import { Doc, type Kind } from './editor/doc'
import { decode, detectEncoding, detectEol, encode, EncodeError } from './editor/encoding'
import { detectLanguage, plain } from './editor/languages'
import { edit, editorState, replaceText, show, view } from './editor/editor'
import { kvGet, kvSet } from './idb'

export const docs = signal<Doc[]>([])
export const activeId = signal<string | null>(null)
export const active = computed(() => docs.value.find((d) => d.id === activeId.value) ?? null)
export const activeText = () => { const d = active.peek(); return d?.kind === 'text' ? d : null }
/** Hooks for plugins and language servers. */
export const events = { opened: [] as ((d: Doc) => void)[], closed: [] as ((d: Doc) => void)[], saved: [] as ((d: Doc) => void)[], activated: [] as ((d: Doc | null) => void)[] }
export const formatHook: { run: ((d: Doc) => Promise<boolean>) | null } = { run: null }

const IMAGE = /\.(png|jpe?g|gif|webp|bmp|ico|avif)$/i
const MAX = 400e6

export function activate(d: Doc | null) {
  activeId.value = d?.id ?? null
  if (d?.kind === 'text') show(d)
  for (const h of events.activated) h(d)
}

function loadText(d: Doc, bytes: Uint8Array, encoding: string) {
  let text = decode(bytes, encoding)
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  d.encoding.value = encoding
  d.eol.value = detectEol(text, platform.os === 'windows' ? '\r\n' : '\n')
  return text
}
function makeText(path: string | null, name: string, text: string): Doc {
  const d = new Doc('text', path, name, detectLanguage(name, text.slice(0, 300).split('\n', 1)[0]))
  d.state = editorState(d, text)
  d.saved = d.state.doc
  return d
}

const opening = new Map<string, Promise<Doc | null>>()
export function open(e: { path: string; name?: string }, opts: { as?: 'text' | 'hex'; background?: boolean } = {}): Promise<Doc | null> {
  const running = opening.get(e.path)
  if (running) return running
  const p = openNow(e, opts).finally(() => opening.delete(e.path))
  opening.set(e.path, p)
  return p
}
async function openNow(e: { path: string; name?: string }, opts: { as?: 'text' | 'hex'; background?: boolean }): Promise<Doc | null> {
  const old = docs.peek().find((d) => d.path === e.path && (d.kind === 'text' || d.kind === 'hex' || d.kind === 'image'))
  if (old && (!opts.as || old.kind === opts.as)) { if (!opts.background) activate(old); return old }
  const name = e.name ?? baseName(e.path)
  const st = await platform.stat(e.path)
  if (st?.dir) { await openFolder({ name, path: e.path, dir: true }); return null }
  if (st && st.size > MAX) throw new Error(tr(`ไฟล์ใหญ่เกินไป (${Math.round(st.size / 1e6)} MB) เปิดได้ไม่เกิน ${MAX / 1e6} MB`, `File too large (${Math.round(st.size / 1e6)} MB). The limit is ${MAX / 1e6} MB`))
  const bytes = await platform.read(e.path)
  const enc = opts.as === 'hex' ? null : (detectEncoding(bytes) ?? (opts.as === 'text' ? 'windows-1252' : null))
  let d: Doc
  if (enc && !IMAGE.test(name)) {
    d = makeText(e.path, name, '')
    const text = loadText(d, bytes, enc)
    d.lang.value = detectLanguage(name, text.slice(0, 300).split('\n', 1)[0])
    d.state = editorState(d, text)
    d.saved = d.state.doc
  } else {
    d = new Doc(IMAGE.test(name) && opts.as !== 'hex' ? 'image' : 'hex', e.path, name, plain)
    d.bytes.value = bytes
  }
  d.mtime = st?.mtime ?? 0
  if (old) replaceDoc(old, d)
  else add(d, opts.background)
  addRecent({ name, path: e.path, dir: false })
  return d
}
function replaceDoc(old: Doc, d: Doc) {
  docs.value = docs.peek().map((x) => (x === old ? d : x))
  for (const h of events.closed) h(old)
  for (const h of events.opened) h(d)
  activate(d)
}
export function add(d: Doc, background = false) {
  batch(() => {
    const all = docs.peek().slice()
    const at = all.findIndex((x) => x.id === activeId.peek())
    // An untouched blank tab gives way to the file being opened.
    const cur = all[at]
    if (cur?.kind === 'text' && !cur.path && !cur.dirty.peek() && !cur.state.doc.length && d.path) all[at] = d
    else all.splice(at + 1, 0, d)
    docs.value = all
    if (!background || !activeId.peek()) activate(d)
  })
  for (const h of events.opened) h(d)
}

let untitled = 0
export function newFile(text = '', lang?: string, name?: string): Doc {
  const used = new Set(docs.peek().map((d) => d.title.peek()))
  let title = name
  if (!title) do title = tr(`ไฟล์ใหม่-${++untitled}`, `Untitled-${++untitled}`); while (used.has(title))
  const d = makeText(null, title, text)
  if (lang) d.lang.value = detectLanguage(`x.${lang}`)
  d.eol.value = platform.os === 'windows' ? '\r\n' : '\n'
  if (text) { d.saved = d.state.toText(''); d.dirty.value = true }
  add(d)
  view?.focus()
  return d
}
/** Opens (or refreshes) a tab that is not a file: a comparison, a preview, a plugin page. */
export function openSpecial(kind: Kind, key: string, title: string, data: any): Doc {
  const old = docs.peek().find((d) => d.kind === kind && d.data?.key === key)
  if (old) { old.data = { key, ...data }; old.title.value = title; docs.value = docs.peek().slice(); activate(old); return old }
  const d = new Doc(kind, null, title, plain)
  d.data = { key, ...data }
  add(d)
  return d
}

export async function openDialog() { for (const e of await platform.pickFiles()) await open(e).catch(fail) }
export async function openFolder(e?: Entry | null) {
  e ??= await platform.pickFolder()
  if (!e) return
  folder.value = e
  addRecent(e)
  treeVersion.value++
}

export const baseName = (p: string) => decodeURIComponent(/^content:/.test(p) ? p : '').split(/[/:]/).pop() || p.split(/[\\/]/).pop() || p

function finalText(d: Doc): string {
  const s = settings.peek()
  let t = d.state.doc.toString()
  if (s.trimWhitespace && d.lang.peek().id !== 'markdown') t = t.replace(/[ \t]+$/gm, '')
  if (s.finalNewline && t && !t.endsWith('\n')) t += '\n'
  return t
}
export async function save(d: Doc | null = active.peek(), opts: { as?: boolean; auto?: boolean } = {}): Promise<boolean> {
  if (!d || !['text', 'hex'].includes(d.kind)) return false
  let path = d.path
  if (!path || opts.as) {
    if (opts.auto) return false
    const ext = d.lang.peek().ext[0] ?? '.txt'
    const name = d.title.peek()
    const e = await platform.pickSave(/\.\w+$/.test(name) ? name : name + ext)
    if (!e) return false
    path = e.path
    const wasNew = !d.path
    d.path = path
    d.title.value = e.name
    d.mtime = 0
    if (wasNew || opts.as) d.lang.value = d.kind === 'text' ? (d.lang.peek() === plain || opts.as ? detectLanguage(e.name, d.state.doc.line(1).text) : d.lang.peek()) : plain
    if (d === active.peek() && d.kind === 'text') show(d)
    for (const h of events.opened) h(d)
    addRecent(e)
  } else if (d.mtime) {
    const st = await platform.stat(path)
    if (st && st.mtime && Math.abs(st.mtime - d.mtime) > 2) {
      if (opts.auto) { d.changedOnDisk.value = true; return false }
      const a = await ask(tr('ไฟล์นี้ถูกแก้จากที่อื่น', 'This file changed on disk'), tr(`${d.title.peek()} ถูกแก้โดยโปรแกรมอื่นหลังจากที่คุณเปิด`, `${d.title.peek()} was changed by another program after you opened it.`), [
        { label: tr('บันทึกทับ', 'Overwrite'), value: 'over', danger: true }, { label: tr('โหลดจากดิสก์', 'Load from disk'), value: 'load' }, { label: tr('ยกเลิก', 'Cancel'), value: '' },
      ])
      if (a === 'load') { await reload(d); return false }
      if (a !== 'over') return false
    }
  }
  let bytes: Uint8Array
  if (d.kind === 'hex') bytes = d.bytes.peek()
  else {
    if (settings.peek().formatOnSave && !opts.auto && formatHook.run) await formatHook.run(d).catch(() => false)
    replaceText(d, finalText(d))
    const text = d.state.doc.toString()
    try { bytes = encode(d.eol.peek() === '\n' ? text : text.replace(/\n/g, d.eol.peek()), d.encoding.peek()) } catch (e) {
      if (!(e instanceof EncodeError) || opts.auto) throw e
      const a = await ask(tr('เก็บเป็นรหัสอักขระเดิมไม่ได้', 'Cannot keep the current encoding'), tr(`ตัวอักษร “${e.char}” ไม่มีใน ${d.encoding.peek()}`, `The character “${e.char}” does not exist in ${d.encoding.peek()}`), [
        { label: tr('บันทึกเป็น UTF-8', 'Save as UTF-8'), value: 'utf8', primary: true }, { label: tr('ยกเลิก', 'Cancel'), value: '' }])
      if (a !== 'utf8') return false
      d.encoding.value = 'utf-8'
      return save(d, opts)
    }
  }
  const snapshot = d.kind === 'text' ? d.state.doc : null
  const version = d.version
  await platform.write(path, bytes)
  d.mtime = (await platform.stat(path))?.mtime ?? 0
  if (snapshot) { d.saved = snapshot; d.dirty.value = d.version !== version && !d.state.doc.eq(snapshot) } else d.dirty.value = false
  d.changedOnDisk.value = false
  for (const h of events.saved) h(d)
  return true
}
export async function saveAll() { for (const d of docs.peek()) if (d.dirty.peek()) await save(d) }

export async function reload(d: Doc, encoding?: string) {
  if (!d.path) return
  const bytes = await platform.read(d.path)
  d.mtime = (await platform.stat(d.path))?.mtime ?? 0
  d.changedOnDisk.value = false
  if (d.kind !== 'text') { d.bytes.value = bytes; d.dirty.value = false; return }
  replaceText(d, loadText(d, bytes, encoding ?? detectEncoding(bytes) ?? d.encoding.peek()))
  d.saved = d.state.doc
  d.dirty.value = false
}

export async function close(d: Doc | null = active.peek(), force = false): Promise<boolean> {
  if (!d) return true
  if (d.dirty.peek() && !force) {
    const a = await ask(tr(`บันทึก ${d.title.peek()} ก่อนปิดไหม`, `Save ${d.title.peek()} before closing?`), tr('ถ้าไม่บันทึก สิ่งที่แก้ไว้จะหายไป', 'Your changes will be lost if you don’t save them.'), [
      { label: tr('บันทึก', 'Save'), value: 'save', primary: true }, { label: tr('ไม่บันทึก', 'Don’t save'), value: 'no', danger: true }, { label: tr('ยกเลิก', 'Cancel'), value: '' }])
    if (!a || (a === 'save' && !(await save(d)))) return false
  }
  const all = docs.peek(), i = all.indexOf(d)
  if (i < 0) return true
  batch(() => {
    docs.value = all.filter((x) => x !== d)
    if (activeId.peek() === d.id) activate(docs.peek()[Math.min(i, docs.peek().length - 1)] ?? null)
  })
  for (const h of events.closed) h(d)
  return true
}
export async function closeWhere(test: (d: Doc) => boolean) { for (const d of docs.peek().filter(test)) if (!(await close(d))) return }

/** Something on disk changed: reload clean tabs and flag dirty ones. */
export async function checkDisk() {
  for (const d of docs.peek()) {
    if (!d.path || !d.mtime) continue
    const st = await platform.stat(d.path).catch(() => null)
    if (!st || !st.mtime || Math.abs(st.mtime - d.mtime) <= 2) continue
    if (d.dirty.peek()) d.changedOnDisk.value = true
    else await reload(d).catch(() => {})
  }
}
export function renamed(from: string, to: string) {
  for (const d of docs.peek()) {
    if (!d.path || !(d.path === from || d.path.startsWith(from + '/') || d.path.startsWith(from + '\\'))) continue
    d.path = to + d.path.slice(from.length)
    d.title.value = baseName(d.path)
    if (d.kind === 'text') { d.lang.value = detectLanguage(d.title.peek(), d.state.doc.line(1).text); if (d === active.peek()) show(d) }
  }
}

// --- session -------------------------------------------------------------------
interface SavedTab { path: string | null; name: string; kind: Kind; lang: string; text?: string; encoding: string; eol: string; mtime: number; active: boolean; pos: number }
let ready = false, timer = 0
export async function restore() {
  const tabs = (await kvGet<SavedTab[]>('session').catch(() => undefined)) ?? []
  let act: Doc | null = null
  for (const t of tabs) {
    try {
      let d: Doc | null = null
      if (t.path && t.text === undefined) d = await open({ path: t.path, name: t.name }, { background: true, as: t.kind === 'hex' ? 'hex' : undefined })
      else if (t.text !== undefined) {
        // Unsaved work comes back as it was, and still counts as unsaved.
        d = makeText(t.path, t.name, t.text)
        const disk = t.path ? await platform.read(t.path).catch(() => null) : null
        d.saved = d.state.toText(disk ? decode(disk, t.encoding).replace(/^\ufeff/, '') : '')
        d.dirty.value = !d.saved.eq(d.state.doc)
        d.encoding.value = t.encoding; d.eol.value = t.eol as any; d.mtime = t.mtime
        docs.value = [...docs.peek(), d]
        for (const h of events.opened) h(d)
      }
      if (d?.kind === 'text' && t.pos <= d.state.doc.length) edit(d, { selection: { anchor: t.pos } })
      if (d && t.active) act = d
    } catch { /* the file is gone */ }
  }
  activate(act ?? docs.peek()[0] ?? null)
  ready = true
}
export async function persist() {
  if (!ready) return
  const tabs: SavedTab[] = docs.peek().filter((d) => d.kind === 'text' || (d.path && d.kind !== 'diff')).filter((d) => d.path || d.dirty.peek()).map((d) => ({
    path: d.path, name: d.title.peek(), kind: d.kind, lang: d.lang.peek().id, encoding: d.encoding.peek(), eol: d.eol.peek(), mtime: d.mtime, active: d.id === activeId.peek(),
    pos: d.kind === 'text' ? d.state.selection.main.head : 0, ...(d.kind === 'text' && d.dirty.peek() && { text: d.state.doc.toString() }),
  }))
  await kvSet('session', tabs)
}
export const persistSoon = () => { clearTimeout(timer); timer = window.setTimeout(() => persist().catch(console.error), 600) }
effect(() => { docs.value; activeId.value; persistSoon() })
addEventListener('pagehide', () => void persist())
document.addEventListener('visibilitychange', () => { if (document.hidden) { void persist(); if (settings.peek().autoSave === 'blur') autoSaveAll() } })
addEventListener('blur', () => { if (settings.peek().autoSave === 'blur') autoSaveAll() })
addEventListener('focus', () => void checkDisk())

let autoTimer = 0
function autoSaveAll() { for (const d of docs.peek()) if (d.dirty.peek() && d.path && d.kind === 'text') save(d, { auto: true }).catch((e) => void toast(String(e.message ?? e), 'error')) }
export function touched() {
  persistSoon()
  if (settings.peek().autoSave === 'delay') { clearTimeout(autoTimer); autoTimer = window.setTimeout(autoSaveAll, 1200) }
}
