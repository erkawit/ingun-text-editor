/** The app's side of the extension host: keeps it informed and carries out what plugins ask for. */
import { effect } from '@preact/signals'
import { Decoration, WidgetType } from '@codemirror/view'
import { EditorSelection } from '@codemirror/state'
import { snippet, type Completion } from '@codemirror/autocomplete'
import { getIndentUnit } from '@codemirror/language'
import { platform, type Pipe } from '../platform'
import { bottom, folder, log, pick, pickMany, prompt, set, settings, statusItems, store, toast, load as stored, tr } from '../state'
import { active, activeText, docs, events, newFile, open, save } from '../files'
import { convertSnippet, edit, goTo, hooks, setPluginMarks, shownDoc, view } from '../editor/editor'
import { allLanguages, language } from '../editor/languages'
import { decode, detectEncoding } from '../editor/encoding'
import { pathToUri, uriToPath, type Doc } from '../editor/doc'
import { extensionConfig, extensionDefaults, hostHooks, installed } from './manager'
import { register, run as runCommand, unregister } from '../commands'
import { setProblems } from '../problems'
import { isDark } from '../themes'
import { globToRegExp } from '../platform/walk'
import type { ActiveData, DocData, OffsetEdit } from './api'
import { Rpc } from './rpc'

interface Provider { id: number; kind: string; sel: any; triggers: string[] }
let rpc: Rpc | null = null, pipe: Pipe | null = null
let providers: Provider[] = []
let dynamic: string[] = []
const known = new Set<string>()

const textDocs = () => docs.peek().filter((d) => d.kind === 'text')
const byUri = (uri: string) => textDocs().find((d) => d.uri === uri)
const docData = (d: Doc): DocData => ({ uri: d.uri, lang: d.lang.peek().id, version: d.version, text: d.state.doc.toString(), eol: d.eol.peek(), dirty: d.dirty.peek() })
function activeData(): ActiveData | null {
  const d = activeText()
  return d && { uri: d.uri, sel: d.state.selection.ranges.map((r) => [r.anchor, r.head]), tab: getIndentUnit(d.state), spaces: d.state.facet(indentFacet) !== '\t' }
}
import { indentUnit as indentFacet } from '@codemirror/language'

export async function startHost() {
  stopHost()
  const exts = installed.peek().filter((e) => e.enabled && e.hasCode && e.support !== 'none')
  if (!exts.length) return
  const p = await platform.extHost()
  pipe = p
  const r = (rpc = new Rpc((m) => p.send(m), handlers))
  p.onMessage((m) => void r.receive(m))
  p.onClose((why) => {
    if (rpc !== r) return
    r.closeAll('stopped')
    log('Plugins', `Plugin host stopped: ${why}\n`)
    stopHost()
    void toast(tr('ปลั๊กอินหยุดทำงาน', 'Plugins stopped working'), 'error', [tr('เริ่มใหม่', 'Restart')]).then((a) => { if (a) void startHost() })
  })
  // The desktop host reads plugins from disk; the paths are only labels elsewhere.
  const dir = platform.caps.nodeExtensions ? await (window.ingun.call('extPath') as Promise<string>) : '/extensions'
  for (const d of textDocs()) known.add(d.uri)
  void r.call('init', {
    exts: exts.map((e) => ({ id: e.id, path: `${dir}/${e.id}`, manifest: e.manifest, global: stored(`ext:${e.id}`, {}) })), config: extensionConfig(), folder: folder.peek() && { uri: pathToUri(folder.peek()!.path), name: folder.peek()!.name },
    docs: textDocs().map(docData), active: activeData(), language: settings.peek().language, appVersion: platform.version, sep: platform.os === 'windows' ? '\\' : '/', dark: isDark.peek(), storage: `${dir}/.storage`,
  }).catch((e) => log('Plugins', `${e.message}\n`))
}
export function stopHost() {
  const p = pipe
  pipe = null; rpc = null; providers = []; known.clear()
  dynamic.forEach(unregister); dynamic = []
  statusItems.value = []
  p?.close()
}

const applyOffsets = (d: Doc, edits: OffsetEdit[]) => {
  const len = d.state.doc.length
  edit(d, { changes: edits.filter((e) => e.to <= len).map((e) => ({ from: e.from, to: e.to, insert: e.text })), userEvent: 'input.plugin' })
}
async function applyEdits(list: { uri: string; edits?: OffsetEdit[]; positions?: { sl: number; sc: number; el: number; ec: number; text: string }[] }[]) {
  for (const l of list) {
    const d = byUri(l.uri) ?? (await open({ path: uriToPath(l.uri) }, { background: true }))
    if (d?.kind !== 'text') return false
    const at = (line: number, ch: number) => { const x = d.state.doc.line(Math.min(line + 1, d.state.doc.lines)); return Math.min(x.to, x.from + ch) }
    applyOffsets(d, l.edits ?? l.positions!.map((p) => ({ from: at(p.sl, p.sc), to: at(p.el, p.ec), text: p.text })))
  }
  return true
}

class Label extends WidgetType {
  constructor(private o: any) { super() }
  eq(o: Label) { return JSON.stringify(o.o) === JSON.stringify(this.o) }
  toDOM() { const s = document.createElement('span'); s.textContent = this.o.contentText ?? ''; style(s, this.o); return s }
}
const css = (o: any) => Object.entries(o ?? {}).filter(([k, v]) => k !== 'contentText' && typeof v === 'string' && !/url\(|expression/i.test(v)).map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}:${v}`).join(';')
const style = (el: HTMLElement, o: any) => { el.style.cssText = css(o) }

const handlers: Record<string, (...a: any[]) => any> = {
  registerCommand: (id: string) => { if (!commandKnown(id)) { register({ id, title: [id, id], hidden: true, run: (...a) => rpc!.call('command', id, a) }); dynamic.push(id) } },
  unregisterCommand: (id: string) => { if (dynamic.includes(id)) unregister(id) },
  command: (id: string, args: any[]) => vscodeCommand(id, args),
  provider: (id: number, kind: string, sel: any, triggers: string[]) => { providers.push({ id, kind, sel, triggers }) },
  unprovide: (id: number) => { providers = providers.filter((p) => p.id !== id) },
  activated: (id: string, error: string | null) => {
    installed.value = installed.peek().map((e) => (e.id === id ? { ...e, error: error ?? undefined } : e))
    if (error) log('Plugins', `${id}: ${error}\n`)
  },
  unsupported: (name: string) => log('Plugins', `Not available yet: ${name}\n`),
  applyEdit: applyEdits,
  snippet: (uri: string, from: number, to: number, body: string) => { const d = byUri(uri); if (!d || shownDoc() !== d || !view) return false; snippet(convertSnippet(body, d))(view, null, from, to); return true },
  select: (uri: string, sel: [number, number][]) => { const d = byUri(uri); if (d) { const n = d.state.doc.length; edit(d, { selection: EditorSelection.create(sel.map(([a, b]) => EditorSelection.range(Math.min(a, n), Math.min(b, n)))), scrollIntoView: true }) } },
  reveal: (uri: string, pos: number) => { const d = byUri(uri); if (d && shownDoc() === d) { const l = d.state.doc.lineAt(Math.min(pos, d.state.doc.length)); goTo(l.number, pos - l.from + 1) } },
  decorate: (uri: string, key: string, opts: any, ranges: any[]) => {
    const d = byUri(uri)
    if (!d) return
    const len = d.state.doc.length, out: any[] = []
    for (const r of ranges.slice(0, 5000)) {
      const o = { ...opts, ...r.opts }
      if (r.to > len) continue
      const st = css({ ...o, before: undefined, after: undefined })
      if (o.isWholeLine) out.push(Decoration.line({ attributes: { style: st } }).range(d.state.doc.lineAt(r.from).from))
      else if (r.to > r.from && (st || r.hover)) out.push(Decoration.mark({ attributes: { style: st, ...(r.hover && { title: r.hover }) } }).range(r.from, r.to))
      if (o.before?.contentText || o.before?.backgroundColor) out.push(Decoration.widget({ widget: new Label(o.before), side: -1 }).range(r.from))
      if (o.after?.contentText) out.push(Decoration.widget({ widget: new Label(o.after), side: 1 }).range(o.isWholeLine ? d.state.doc.lineAt(r.from).to : r.to))
    }
    edit(d, { effects: setPluginMarks.of({ key, set: Decoration.set(out, true) }) })
  },
  undecorate: (key: string) => { for (const d of textDocs()) edit(d, { effects: setPluginMarks.of({ key, set: Decoration.none }) }) },
  diagnostics: (name: string, uri: string, list: any[]) => setProblems(name, uri, list),
  status: (s: { id: string; text: string }) => { const rest = statusItems.peek().filter((x) => x.id !== s.id); statusItems.value = s.text ? [...rest, { ...s, text: s.text.replace(/\$\([\w~-]+\)\s*/g, '') }].filter((x) => x.text) : rest },
  output: (name: string, t: string) => log(name, t),
  showOutput: () => { bottom.value = 'output' },
  message: async (kind: 'info' | 'warn' | 'error', text: string, actions: string[]) => (await toast(text, kind, actions)) ?? null,
  quickPick: async (ph: string, items: { label: string; detail?: string }[], many: boolean) => {
    const list = items.map((i, n) => ({ label: i.label.replace(/\$\([\w~-]+\)\s*/g, ''), detail: i.detail, value: n }))
    if (many) return (await pickMany(ph, list))?.map((i) => i.value) ?? null
    return (await pick(ph, list))?.value ?? null
  },
  inputBox: (title: string, value: string, body: string, password: boolean) => prompt(title, value, { body, password }),
  save: async (uri: string) => { const d = byUri(uri); return d ? save(d) : false },
  showDoc: async (uri: string) => { const d = byUri(uri); if (d) (await import('../files')).activate(d); else await open({ path: uriToPath(uri) }) },
  newDoc: (text: string, lang?: string) => { const d = newFile(text); if (lang) d.lang.value = language(lang); return d.uri },
  readDoc: async (uri: string) => { const b = await platform.read(uriToPath(uri)); return { uri, lang: 'plaintext', version: 1, text: decode(b, detectEncoding(b) ?? 'utf-8').replace(/\r\n?/g, '\n'), eol: '\n', dirty: false } },
  findFiles: async (inc: string, exc: string | null, max: number) => { const f = folder.peek(); if (!f) return []; const a = globToRegExp(inc), b = exc ? globToRegExp(exc) : null; return (await platform.files(f.path, 20000)).filter((x) => a.test(x.rel) && !b?.test(x.rel)).slice(0, max).map((x) => pathToUri(x.path)) },
  fs: async (op: string, uri: string, a?: any) => {
    const p = uriToPath(uri), dir = p.replace(/[\\/][^\\/]*$/, ''), name = p.slice(dir.length + 1)
    if (op === 'read') return platform.read(p)
    if (op === 'write') { if (!(await platform.stat(p))) await platform.create(dir, name, false).catch(() => {}); return platform.write(p, a) }
    if (op === 'stat') return platform.stat(p)
    if (op === 'list') return platform.list(p)
    if (op === 'mkdir') return platform.create(dir, name, true).catch(() => {})
    if (op === 'remove') return platform.remove(p)
    if (op === 'rename') return platform.rename(p, uriToPath(a).split(/[\\/]/).pop()!)
  },
  languages: () => allLanguages().map((l) => l.id),
  setLanguage: (uri: string, id: string) => { const d = byUri(uri); if (d) setLanguage(d, id) },
  configSet: (k: string, v: unknown) => { const e = { ...settings.peek().extensions }; if (v === undefined) delete e[k]; else e[k] = v; set('extensions', e) },
  memento: (id: string, scope: string, data: unknown) => { store(`ext:${id}`, { ...stored<object>(`ext:${id}`, {}), [scope]: data }) },
  // A plugin only ever reaches its own secrets, never the Claude key.
  secret: async (id: string, k: string) => (await platform.secretGet(`ext:${id}:${k}`)) ?? undefined,
  secretSet: (id: string, k: string, v: string | null) => platform.secretSet(`ext:${id}:${k}`, v),
  clipboardRead: () => navigator.clipboard.readText(), clipboardWrite: (t: string) => navigator.clipboard.writeText(t), openExternal: (u: string) => platform.openExternal(u),
  extFile: (id: string, rel: string) => platform.extRead(id, rel),
  terminal: (t: string) => { bottom.value = 'terminal'; if (t) void import('../ui/terminal').then((m) => m.sendToTerminal(t)) },
}
const commandKnown = (id: string) => installed.peek().some((e) => e.manifest.contributes?.commands?.some((c: any) => c.command === id))
async function vscodeCommand(id: string, args: any[]): Promise<unknown> {
  const same: Record<string, string> = { 'workbench.action.files.save': 'file.save', 'workbench.action.files.saveAll': 'file.saveAll', 'workbench.action.files.newUntitledFile': 'file.new', 'workbench.action.closeActiveEditor': 'file.close', 'workbench.action.showCommands': 'view.commands', 'workbench.action.quickOpen': 'view.files', 'editor.action.formatDocument': 'edit.format', 'workbench.action.openSettings': 'view.settings', 'editor.action.commentLine': 'edit.comment', 'workbench.action.terminal.toggleTerminal': 'view.terminal', undo: 'edit.undo', redo: 'edit.redo' }
  if (id === 'setContext') return
  if (id === 'vscode.open') return void (await open({ path: uriToPath(String(args[0])) }))
  if (id === 'type' && view) { view.dispatch(view.state.replaceSelection(String(args[0]?.text ?? ''))); return }
  return runCommand(same[id] ?? id, ...args)
}
export function setLanguage(d: Doc, id: string) {
  tellClosed(d); events.closed.forEach((h) => h(d))
  d.lang.value = language(id)
  if (shownDoc() === d) void import('../editor/editor').then((m) => { m.reconfigure(); void m.colour(d) })
  events.opened.forEach((h) => h(d))
}

// --- keeping the host informed -------------------------------------------------------
const tellClosed = (d: Doc) => { if (known.delete(d.uri)) rpc?.tell('didClose', d.uri) }
export function connectExtensions() {
  hostHooks.command = (id, args) => { if (!rpc) throw new Error(tr('ปลั๊กอินยังไม่เริ่มทำงาน', 'Plugins are not running')); return rpc.call('command', id, args) }
  hostHooks.restart = startHost
  hostHooks.recolour = () => { for (const d of textDocs()) { d.lang.value = language(d.lang.peek().id); if (shownDoc() === d) void import('../editor/editor').then((m) => m.colour(d, true)); else d.tokenizer = null } }
  const tellOpen = (d: Doc) => { if (d.kind === 'text' && rpc && !known.has(d.uri)) { known.add(d.uri); rpc.tell('didOpen', docData(d)) } }
  events.opened.push(tellOpen)
  events.closed.push(tellClosed)
  events.saved.push((d) => rpc?.tell('didSave', d.uri))
  // A file can come to the front before its "opened" event; the host has to know it first.
  events.activated.push((d) => { if (d) tellOpen(d); rpc?.tell('active', activeData()) })
  hooks.changed.push((d, before) => {
    if (!rpc || !known.has(d.uri)) return
    const a = before.toString(), b = d.state.doc.toString()
    let s = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++
    let e = 0; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++
    rpc.tell('didChange', d.uri, d.version, [{ from: s, to: a.length - e, text: b.slice(s, b.length - e) }])
  })
  let t = 0
  hooks.selection.push(() => { if (rpc) { clearTimeout(t); t = window.setTimeout(() => rpc?.tell('active', activeData()), 60) } })
  let last: Record<string, unknown> = {}
  effect(() => { const c: Record<string, unknown> = extensionConfig(); extensionDefaults.value; const keys = [...new Set([...Object.keys(c), ...Object.keys(last)])].filter((k) => JSON.stringify(c[k]) !== JSON.stringify(last[k])); last = c; if (keys.length) rpc?.tell('config', c, keys) })
  effect(() => { const f = folder.value; rpc?.tell('folder', f && { uri: pathToUri(f.path), name: f.name }) })
  effect(() => { rpc?.tell('theme', isDark.value) })

  hooks.completions.push(async (cx, doc) => {
    const list = providersFor('completion', doc)
    if (!list.length) return null
    const ch = cx.pos ? cx.state.sliceDoc(cx.pos - 1, cx.pos) : ''
    const word = cx.matchBefore(/[\p{L}\p{N}_$]+/u)
    if (!cx.explicit && !word && !list.some((p) => p.triggers.includes(ch))) return null
    const got = (await Promise.all(list.map((p) => rpc!.call('provide', p.id, doc.uri, cx.pos, { trigger: p.triggers.includes(ch) ? ch : undefined }).catch(() => [])))).flat().filter(Boolean)
    if (!got.length || cx.aborted) return null
    const types = ['text', 'method', 'function', 'function', 'property', 'variable', 'class', 'interface', 'namespace', 'property', 'constant', 'constant', 'enum', 'keyword', 'snippet', 'constant', 'text', 'text', 'text', 'constant', 'constant', 'class', 'function', 'keyword', 'type']
    const from = Math.min(...got.map((i: any) => i.from))
    return { from, options: got.filter((i: any) => i.from === from).map((i: any): Completion => ({
      label: i.filter ?? i.label, displayLabel: i.label, detail: i.detail, type: types[i.kind] ?? 'text', info: i.doc ? () => { const d = document.createElement('div'); d.className = 'hover-doc'; d.innerHTML = hooks.renderMarkdown(i.doc); return d } : undefined, sortText: i.sort,
      apply: (v, c, f, to) => { if (i.snippet) snippet(convertSnippet(i.text, doc))(v, c, f, to); else v.dispatch({ changes: { from: f, to, insert: i.text }, selection: { anchor: f + i.text.length }, userEvent: 'input.complete' }); if (i.extra?.length) applyOffsets(doc, i.extra); if (i.command) void vscodeCommand(i.command.id, i.command.args ?? []).catch(() => {}) },
    })), validFor: /^[\p{L}\p{N}_$-]*$/u }
  })
  hooks.hovers.push(async (doc, pos) => { const r = await Promise.all(providersFor('hover', doc).map((p) => rpc!.call('provide', p.id, doc.uri, pos, null))); return r.filter(Boolean).join('\n\n') || null })
}
export function providersFor(kind: string, d: Doc): Provider[] {
  const test = (s: any): boolean => (Array.isArray(s) ? s.some(test) : typeof s === 'string' ? s === '*' || s === d.lang.peek().id : (!s.language || s.language === '*' || s.language === d.lang.peek().id) && (!s.scheme || s.scheme === d.uri.split(':')[0]) && (!s.pattern || globToRegExp(s.pattern.replace(/^\*\*\//, '')).test(d.path ?? d.title.peek())))
  return rpc ? providers.filter((p) => p.kind === kind && test(p.sel)) : []
}
export async function pluginFormat(d: Doc): Promise<boolean> {
  const p = providersFor('format', d).pop()
  if (!p) return false
  const v = d.version
  const edits: OffsetEdit[] | null = await rpc!.call('provide', p.id, d.uri, 0, { tab: getIndentUnit(d.state), spaces: d.state.facet(indentFacet) !== '\t' })
  if (edits?.length && d.version === v) applyOffsets(d, edits)
  return !!edits
}
export const pluginDefinition = async (d: Doc, pos: number): Promise<{ uri: string; line: number; col: number }[]> => (await Promise.all(providersFor('definition', d).map((p) => rpc!.call('provide', p.id, d.uri, pos, null)))).flat()
export async function pluginActions(d: Doc, from: number, to: number) {
  const r = (await Promise.all(providersFor('action', d).map((p) => rpc!.call('provide', p.id, d.uri, from, { to }).catch(() => [])))).flat().filter(Boolean)
  return r.map((a: any) => ({ title: a.title as string, run: async () => { if (a.edits) await applyEdits(a.edits); if (a.command) await vscodeCommand(a.command.id, a.command.args ?? []) } }))
}
export { active }
