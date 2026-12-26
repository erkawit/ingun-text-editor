/** The `vscode` module that plugins import, running inside the extension host. It covers the parts most
 *  editing plugins use; anything else becomes a harmless stub and is reported once in the log. */
import { Rpc } from './rpc'

export interface HostExt { id: string; path: string; manifest: any; global?: Record<string, unknown> }
export interface HostInit { exts: HostExt[]; config: Record<string, unknown>; folder: { uri: string; name: string } | null; docs: DocData[]; active: ActiveData | null; language: string; appVersion: string; sep: string; dark: boolean; storage: string }
export interface DocData { uri: string; lang: string; version: number; text: string; eol: string; dirty: boolean }
export interface ActiveData { uri: string; sel: [number, number][]; tab: number; spaces: boolean }
export interface OffsetEdit { from: number; to: number; text: string }

// --- basic types ------------------------------------------------------------------
export class Disposable {
  constructor(private f?: () => any) {}
  dispose() { const f = this.f; this.f = undefined; return f?.() }
  static from(...d: { dispose(): any }[]) { return new Disposable(() => d.forEach((x) => x.dispose())) }
}
export class EventEmitter<T> {
  private ls = new Set<(e: T) => any>()
  event = (f: (e: T) => any, self?: any, subs?: any[]) => {
    const g = self ? f.bind(self) : f
    this.ls.add(g)
    const d = new Disposable(() => this.ls.delete(g))
    subs?.push(d)
    return d
  }
  fire(e: T) { for (const l of [...this.ls]) try { l(e) } catch (x) { console.error(x) } }
  dispose() { this.ls.clear() }
}
export class Position {
  constructor(public readonly line: number, public readonly character: number) {}
  isBefore(o: Position) { return this.line < o.line || (this.line === o.line && this.character < o.character) }
  isEqual(o: Position) { return this.line === o.line && this.character === o.character }
  isBeforeOrEqual(o: Position) { return this.isBefore(o) || this.isEqual(o) }
  isAfter(o: Position) { return !this.isBeforeOrEqual(o) }
  isAfterOrEqual(o: Position) { return !this.isBefore(o) }
  compareTo(o: Position) { return this.isBefore(o) ? -1 : this.isEqual(o) ? 0 : 1 }
  translate(a: any = 0, c = 0) { return typeof a === 'object' ? new Position(this.line + (a.lineDelta ?? 0), this.character + (a.characterDelta ?? 0)) : new Position(this.line + a, this.character + c) }
  with(a: any = this.line, c = this.character) { return typeof a === 'object' ? new Position(a.line ?? this.line, a.character ?? this.character) : new Position(a, c) }
}
export class Range {
  readonly start: Position; readonly end: Position
  constructor(a: Position | number, b: Position | number, c?: number, d?: number) {
    const s = typeof a === 'number' ? new Position(a, b as number) : a, e = typeof a === 'number' ? new Position(c!, d!) : (b as Position)
    ;[this.start, this.end] = e.isBefore(s) ? [e, s] : [s, e]
  }
  get isEmpty() { return this.start.isEqual(this.end) }
  get isSingleLine() { return this.start.line === this.end.line }
  contains(o: Position | Range): boolean { return o instanceof Range ? this.contains(o.start) && this.contains(o.end) : this.start.isBeforeOrEqual(o) && this.end.isAfterOrEqual(o) }
  isEqual(o: Range) { return this.start.isEqual(o.start) && this.end.isEqual(o.end) }
  intersection(o: Range) { const s = this.start.isAfter(o.start) ? this.start : o.start, e = this.end.isBefore(o.end) ? this.end : o.end; return s.isAfter(e) ? undefined : new Range(s, e) }
  union(o: Range) { return new Range(this.start.isBefore(o.start) ? this.start : o.start, this.end.isAfter(o.end) ? this.end : o.end) }
  with(a: any = this.start, e = this.end) { return a instanceof Position ? new Range(a, e) : new Range(a.start ?? this.start, a.end ?? this.end) }
}
export class Selection extends Range {
  readonly anchor: Position; readonly active: Position
  constructor(a: Position | number, b: Position | number, c?: number, d?: number) {
    super(a as any, b as any, c, d)
    this.anchor = typeof a === 'number' ? new Position(a, b as number) : a
    this.active = typeof a === 'number' ? new Position(c!, d!) : (b as Position)
  }
  get isReversed() { return this.active.isBefore(this.anchor) }
}
export class Uri {
  constructor(public readonly scheme: string, public readonly authority: string, public readonly path: string, public readonly query = '', public readonly fragment = '') {}
  static sep = '/'
  static file(p: string) { let s = p.replace(/\\/g, '/'); if (!s.startsWith('/')) s = '/' + s; return new Uri('file', '', s) }
  static parse(s: string) {
    const m = /^([a-zA-Z][\w+.-]*):(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/.exec(s)
    if (!m) return Uri.file(s)
    const dec = (x = '') => { try { return decodeURIComponent(x) } catch { return x } }
    // Android document addresses must survive unchanged.
    return m[1] === 'content' ? Object.assign(new Uri('content', m[2] ?? '', m[3]), { raw: s }) : new Uri(m[1], dec(m[2]), dec(m[3]), dec(m[4]), dec(m[5]))
  }
  static from(o: any) { return new Uri(o.scheme, o.authority ?? '', o.path ?? '', o.query ?? '', o.fragment ?? '') }
  static joinPath(u: Uri, ...p: string[]) { return u.with({ path: norm([u.path, ...p].join('/')) }) }
  raw?: string
  get fsPath() { return /^\/[a-zA-Z]:/.test(this.path) ? (Uri.sep === '\\' ? this.path.slice(1).replace(/\//g, '\\') : this.path.slice(1)) : Uri.sep === '\\' ? this.path.replace(/\//g, '\\') : this.path }
  with(o: any) { return new Uri(o.scheme ?? this.scheme, o.authority ?? this.authority, o.path ?? this.path, o.query ?? this.query, o.fragment ?? this.fragment) }
  toString() {
    if (this.raw) return this.raw
    const p = this.path.split('/').map(encodeURIComponent).join('/').replace(/^\/([a-zA-Z])%3A/, (_, d) => `/${d.toUpperCase()}:`)
    return `${this.scheme}:${this.authority || this.scheme === 'file' ? '//' + this.authority : ''}${p}${this.query ? '?' + encodeURIComponent(this.query) : ''}${this.fragment ? '#' + encodeURIComponent(this.fragment) : ''}`
  }
  toJSON() { return { $mid: 1, scheme: this.scheme, authority: this.authority, path: this.path, query: this.query, fragment: this.fragment, external: this.toString(), fsPath: this.fsPath } }
}
function norm(p: string) { const out: string[] = []; for (const s of p.split('/')) if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); return '/' + out.join('/') }
export class TextEdit {
  constructor(public range: Range, public newText: string) {}
  static replace(r: Range, t: string) { return new TextEdit(r, t) }
  static insert(p: Position, t: string) { return new TextEdit(new Range(p, p), t) }
  static delete(r: Range) { return new TextEdit(r, '') }
}
export class WorkspaceEdit {
  map = new Map<string, TextEdit[]>()
  private at(u: Uri) { const k = u.toString(); let l = this.map.get(k); if (!l) this.map.set(k, (l = [])); return l }
  replace(u: Uri, r: Range, t: string) { this.at(u).push(new TextEdit(r, t)) }
  insert(u: Uri, p: Position, t: string) { this.at(u).push(TextEdit.insert(p, t)) }
  delete(u: Uri, r: Range) { this.at(u).push(TextEdit.delete(r)) }
  set(u: Uri, e: TextEdit[]) { this.map.set(u.toString(), e) }
  get(u: Uri) { return this.map.get(u.toString()) ?? [] }
  has(u: Uri) { return this.map.has(u.toString()) }
  entries() { return [...this.map].map(([k, v]) => [Uri.parse(k), v]) }
  get size() { return this.map.size }
}
export class SnippetString {
  constructor(public value = '') {}
  private n = 1
  appendText(s: string) { this.value += s.replace(/[$}\\]/g, '\\$&'); return this }
  appendTabstop(n = this.n++) { this.value += `$${n}`; return this }
  appendPlaceholder(v: any, n = this.n++) { this.value += `\${${n}:${typeof v === 'string' ? v : ''}}`; return this }
  appendChoice(v: string[], n = this.n++) { this.value += `\${${n}|${v.join(',')}|}`; return this }
  appendVariable(n: string, d: any) { this.value += `\${${n}:${typeof d === 'string' ? d : ''}}`; return this }
}
export class MarkdownString {
  isTrusted = false; supportHtml = false; supportThemeIcons = false
  constructor(public value = '') {}
  appendText(s: string) { this.value += s.replace(/[\\`*_{}[\]()#+\-.!]/g, '\\$&'); return this }
  appendMarkdown(s: string) { this.value += s; return this }
  appendCodeblock(s: string, l = '') { this.value += `\n\`\`\`${l}\n${s}\n\`\`\`\n`; return this }
}
class Plain { constructor(...a: any[]) { Object.assign(this, { args: a }) } }
const record = (...keys: string[]) => class { constructor(...a: any[]) { keys.forEach((k, i) => { (this as any)[k] = a[i] }) } }
const enumOf = (...names: string[]) => { const o: any = {}; names.forEach((n, i) => { o[n] = i; o[i] = n }); return o }
class ThemeIcon { static File = new ThemeIcon('file'); static Folder = new ThemeIcon('folder'); constructor(public id: string, public color?: any) {} }
class CancellationTokenSource {
  private em = new EventEmitter<void>()
  token = { isCancellationRequested: false, onCancellationRequested: this.em.event }
  cancel() { this.token.isCancellationRequested = true; this.em.fire() }
  dispose() { this.em.dispose() }
}
class FileSystemError extends Error {
  code = 'Unknown'
  static FileNotFound(u?: any) { return Object.assign(new FileSystemError(`Not found: ${u ?? ''}`), { code: 'FileNotFound' }) }
  static FileExists(u?: any) { return Object.assign(new FileSystemError(`Exists: ${u ?? ''}`), { code: 'FileExists' }) }
  static NoPermissions(u?: any) { return Object.assign(new FileSystemError(`No permission: ${u ?? ''}`), { code: 'NoPermissions' }) }
}
class Diagnostic { source?: string; code?: any; relatedInformation?: any; tags?: any; constructor(public range: Range, public message: string, public severity = 0) {} }
class CompletionItem { [k: string]: any; constructor(public label: any, public kind?: number) {} }
class CompletionList { constructor(public items: any[] = [], public isIncomplete = false) {} }
class CodeActionKind {
  constructor(public value: string) {}
  append(s: string) { return new CodeActionKind(this.value ? `${this.value}.${s}` : s) }
  contains(o: CodeActionKind) { return o.value === this.value || o.value.startsWith(this.value + '.') }
  intersects(o: CodeActionKind) { return this.contains(o) || o.contains(this) }
  static Empty = new CodeActionKind(''); static QuickFix = new CodeActionKind('quickfix'); static Refactor = new CodeActionKind('refactor'); static RefactorExtract = new CodeActionKind('refactor.extract')
  static RefactorInline = new CodeActionKind('refactor.inline'); static RefactorRewrite = new CodeActionKind('refactor.rewrite'); static Source = new CodeActionKind('source'); static SourceOrganizeImports = new CodeActionKind('source.organizeImports'); static SourceFixAll = new CodeActionKind('source.fixAll')
}

// --- documents ------------------------------------------------------------------------
class TextDocument {
  uri: Uri; languageId: string; version: number; isDirty: boolean; isClosed = false; eol: number
  private starts: number[] | null = null
  constructor(public d: DocData, private rpc: Rpc) { this.uri = Uri.parse(d.uri); this.languageId = d.lang; this.version = d.version; this.isDirty = d.dirty; this.eol = d.eol === '\r\n' ? 2 : 1 }
  get fileName() { return this.uri.scheme === 'file' ? this.uri.fsPath : this.uri.path }
  get isUntitled() { return this.uri.scheme === 'untitled' }
  setText(t: string) { this.d.text = t; this.starts = null }
  private lines() { if (!this.starts) { this.starts = [0]; const t = this.d.text; for (let i = t.indexOf('\n'); i >= 0; i = t.indexOf('\n', i + 1)) this.starts.push(i + 1) } return this.starts }
  get lineCount() { return this.lines().length }
  getText(r?: Range) { return r ? this.d.text.slice(this.offsetAt(r.start), this.offsetAt(r.end)) : this.d.text }
  private end(n: number) { const s = this.lines(); return n + 1 < s.length ? s[n + 1] - 1 : this.d.text.length }
  lineAt(a: number | Position) {
    const n = typeof a === 'number' ? a : a.line, s = this.lines()
    if (n < 0 || n >= s.length) throw new Error('Illegal value for `line`')
    const text = this.d.text.slice(s[n], this.end(n)), first = text.search(/\S/)
    return { lineNumber: n, text, range: new Range(n, 0, n, text.length), rangeIncludingLineBreak: n + 1 < s.length ? new Range(n, 0, n + 1, 0) : new Range(n, 0, n, text.length), firstNonWhitespaceCharacterIndex: first < 0 ? text.length : first, isEmptyOrWhitespace: first < 0 }
  }
  offsetAt(p: Position) { const s = this.lines(); if (p.line < 0) return 0; if (p.line >= s.length) return this.d.text.length; return Math.min(s[p.line] + Math.max(0, p.character), this.end(p.line)) }
  positionAt(o: number) { const s = this.lines(); o = Math.max(0, Math.min(o, this.d.text.length)); let a = 0, b = s.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (s[m] <= o) a = m; else b = m - 1 } return new Position(a, o - s[a]) }
  validatePosition(p: Position) { return this.positionAt(this.offsetAt(p)) }
  validateRange(r: Range) { return new Range(this.validatePosition(r.start), this.validatePosition(r.end)) }
  getWordRangeAtPosition(p: Position, re = /[\p{L}\p{N}_]+/u) {
    const t = this.lineAt(p.line).text, g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')
    for (let m = g.exec(t); m; m = g.exec(t)) { if (m.index <= p.character && m.index + m[0].length >= p.character && m[0]) return new Range(p.line, m.index, p.line, m.index + m[0].length); if (!m[0]) g.lastIndex++ }
    return undefined
  }
  save() { return this.rpc.call('save', this.d.uri) }
}

function matches(sel: any, doc: TextDocument): boolean {
  if (Array.isArray(sel)) return sel.some((s) => matches(s, doc))
  if (typeof sel === 'string') return sel === '*' || sel === doc.languageId
  if (!sel) return false
  if (sel.language && sel.language !== '*' && sel.language !== doc.languageId) return false
  if (sel.scheme && sel.scheme !== '*' && sel.scheme !== doc.uri.scheme) return false
  if (sel.pattern) return glob(typeof sel.pattern === 'string' ? sel.pattern : sel.pattern.pattern).test(doc.uri.path)
  return true
}
function glob(g: string) {
  return new RegExp('^' + g.replace(/[.+^$()|[\]\\]/g, '\\$&').replace(/\{([^}]*)\}/g, (_, s) => `(?:${s.replace(/,/g, '|')})`).replace(/\*\*\/?/g, '\0').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\0/g, '(?:.*/)?') + '$')
}
const md = (c: any): string => (Array.isArray(c) ? c.map(md).join('\n\n') : typeof c === 'string' ? c : c?.language ? `\`\`\`${c.language}\n${c.value}\n\`\`\`` : (c?.value ?? ''))

export type Loader = (ext: HostExt, api: any) => Promise<any>

export function createHost(send: (m: unknown) => void, load: Loader) {
  let init!: HostInit
  const docs = new Map<string, TextDocument>()
  const commands = new Map<string, (...a: any[]) => any>()
  const providers = new Map<number, { kind: string; sel: any; p: any }>()
  const activated = new Map<string, Promise<any>>()
  const exportsOf = new Map<string, any>()
  let nextId = 1
  let active: any
  const ev = {
    open: new EventEmitter<any>(), close: new EventEmitter<any>(), change: new EventEmitter<any>(), save: new EventEmitter<any>(), editor: new EventEmitter<any>(), editors: new EventEmitter<any>(),
    sel: new EventEmitter<any>(), config: new EventEmitter<any>(), folders: new EventEmitter<any>(), files: new EventEmitter<void>(), diag: new EventEmitter<any>(), theme: new EventEmitter<any>(), willSave: new EventEmitter<any>(),
  }
  const rpc = new Rpc(send, {
    init: async (i: HostInit) => {
      init = i
      Uri.sep = i.sep
      for (const d of i.docs) docs.set(d.uri, new TextDocument(d, rpc))
      setActive(i.active)
      for (const e of i.exts) if ((e.manifest.activationEvents ?? []).some((a: string) => a === '*' || a === 'onStartupFinished' || a.startsWith('workspaceContains:'))) void activate(e.id)
      for (const l of new Set([...docs.values()].map((d) => d.languageId))) fire(`onLanguage:${l}`)
    },
    didOpen: (d: DocData) => { const t = new TextDocument(d, rpc); docs.set(d.uri, t); fire(`onLanguage:${d.lang}`); ev.open.fire(t) },
    didClose: (uri: string) => { const d = docs.get(uri); if (d) { d.isClosed = true; docs.delete(uri); ev.close.fire(d) } },
    didSave: (uri: string) => { const d = docs.get(uri); if (d) { d.isDirty = false; ev.save.fire(d) } },
    didChange: (uri: string, version: number, changes: OffsetEdit[]) => {
      const d = docs.get(uri)
      if (!d) return
      const contentChanges = changes.map((c) => ({ range: new Range(d.positionAt(c.from), d.positionAt(c.to)), rangeOffset: c.from, rangeLength: c.to - c.from, text: c.text }))
      let t = d.d.text
      for (const c of [...changes].sort((a, b) => b.from - a.from)) t = t.slice(0, c.from) + c.text + t.slice(c.to)
      d.setText(t); d.version = version; d.isDirty = true
      ev.change.fire({ document: d, contentChanges, reason: undefined })
    },
    active: (a: ActiveData | null) => {
      const before = active?.document
      setActive(a)
      if (active?.document !== before) { ev.editor.fire(active); ev.editors.fire(active ? [active] : []) } else if (active) ev.sel.fire({ textEditor: active, selections: active.selections, kind: 1 })
    },
    config: (c: Record<string, unknown>, keys: string[]) => { init.config = c; ev.config.fire({ affectsConfiguration: (s: string) => keys.some((k) => k === s || k.startsWith(s + '.') || s.startsWith(k + '.')) }) },
    folder: (f: HostInit['folder']) => { const old = folders(); init.folder = f; ev.folders.fire({ added: folders() ?? [], removed: old ?? [] }) },
    command: async (id: string, args: any[]) => runCommand(id, args),
    activate: (id: string) => activate(id),
    fire: (event: string) => fire(event),
    provide: (id: number, uri: string, pos: number, extra: any) => provide(id, uri, pos, extra),
    theme: (dark: boolean) => { init.dark = dark; ev.theme.fire({ kind: dark ? 2 : 1 }) },
  })
  const folders = () => (init.folder ? [{ uri: Uri.parse(init.folder.uri), name: init.folder.name, index: 0 }] : undefined)

  function setActive(a: ActiveData | null) {
    const d = a && docs.get(a.uri)
    if (!a || !d) { active = undefined; return }
    const sels = a.sel.map(([x, y]) => new Selection(d.positionAt(x), d.positionAt(y)))
    if (active?.document === d) { active._sel = sels; active._opt = { tabSize: a.tab, insertSpaces: a.spaces, indentSize: a.tab }; return }
    active = new Editor(d, sels, { tabSize: a.tab, insertSpaces: a.spaces, indentSize: a.tab })
  }
  class Editor {
    viewColumn = 1
    constructor(public document: TextDocument, public _sel: Selection[], public _opt: any) {}
    get options() { return this._opt }
    set options(o) { this._opt = { ...this._opt, ...o } }
    get selections() { return this._sel }
    set selections(s) { this._sel = s; rpc.tell('select', this.document.d.uri, s.map((x) => [this.document.offsetAt(x.anchor), this.document.offsetAt(x.active)])) }
    get selection() { return this._sel[0] }
    set selection(s) { this.selections = [s] }
    get visibleRanges() { return [new Range(0, 0, this.document.lineCount, 0)] }
    async edit(cb: (b: any) => void) {
      const edits: TextEdit[] = []
      cb({ replace: (r: any, t: string) => edits.push(new TextEdit(r instanceof Position ? new Range(r, r) : r, t)), insert: (p: Position, t: string) => edits.push(TextEdit.insert(p, t)), delete: (r: Range) => edits.push(TextEdit.delete(r)), setEndOfLine() {} })
      return rpc.call('applyEdit', [{ uri: this.document.d.uri, edits: offsets(this.document, edits) }])
    }
    insertSnippet(s: SnippetString, at?: any) { const r = Array.isArray(at) ? at[0] : at; const rg = r instanceof Position ? new Range(r, r) : (r ?? this.selection); return rpc.call('snippet', this.document.d.uri, this.document.offsetAt(rg.start), this.document.offsetAt(rg.end), s.value) }
    setDecorations(t: any, ranges: any[]) { rpc.tell('decorate', this.document.d.uri, t.key, t.opts, ranges.map((r) => { const g = r.range ?? r; return { from: this.document.offsetAt(g.start), to: this.document.offsetAt(g.end), hover: r.hoverMessage ? md(r.hoverMessage) : undefined, opts: plainDeco(r.renderOptions) } })) }
    revealRange(r: Range) { rpc.tell('reveal', this.document.d.uri, this.document.offsetAt(r.start)) }
    show() {} hide() {}
  }
  const colour = (c: any) => (typeof c === 'string' ? c : c?.id ? `var(--accent)` : undefined)
  function plainDeco(o: any): any {
    if (!o) return undefined
    const pick = (x: any) => x && { ...Object.fromEntries(['color', 'backgroundColor', 'borderColor'].filter((k) => x[k]).map((k) => [k, colour(x[k])])), ...Object.fromEntries(['border', 'borderWidth', 'borderStyle', 'borderRadius', 'fontStyle', 'fontWeight', 'textDecoration', 'opacity', 'letterSpacing', 'margin', 'width', 'height', 'contentText'].filter((k) => typeof x[k] === 'string').map((k) => [k, x[k]])) }
    const themed = { ...o, ...(init.dark ? o.dark : o.light) }
    return { ...pick(themed), isWholeLine: o.isWholeLine, before: pick(themed.before), after: pick(themed.after) }
  }
  const offsets = (d: TextDocument, e: TextEdit[]): OffsetEdit[] => e.filter((x) => x?.range).map((x) => ({ from: d.offsetAt(x.range.start), to: d.offsetAt(x.range.end), text: x.newText.replace(/\r\n/g, '\n') }))
  const token = () => new CancellationTokenSource().token

  async function provide(id: number, uri: string, pos: number, extra: any): Promise<any> {
    const pr = providers.get(id), d = docs.get(uri)
    if (!pr || !d) return null
    const at = d.positionAt(pos), p = pr.p
    switch (pr.kind) {
      case 'completion': {
        const r = await p.provideCompletionItems(d, at, token(), { triggerKind: extra?.trigger ? 1 : 0, triggerCharacter: extra?.trigger })
        const items = Array.isArray(r) ? r : (r?.items ?? [])
        const word = d.getWordRangeAtPosition(at)
        return items.slice(0, 500).map((i: any) => {
          const ins = i.insertText ?? (typeof i.label === 'string' ? i.label : i.label.label), rg = i.range?.replacing ?? i.range ?? i.textEdit?.range
          return {
            label: typeof i.label === 'string' ? i.label : i.label.label, kind: i.kind, detail: i.detail, doc: md(i.documentation), sort: i.sortText, filter: i.filterText, snippet: ins instanceof SnippetString || ins?.value !== undefined, text: ins?.value ?? ins,
            from: rg ? d.offsetAt(rg.start) : word ? d.offsetAt(word.start) : pos, to: rg ? d.offsetAt(rg.end) : pos, extra: i.additionalTextEdits ? offsets(d, i.additionalTextEdits) : undefined, command: i.command && { id: i.command.command, args: i.command.arguments },
          }
        })
      }
      case 'hover': { const r = await p.provideHover(d, at, token()); return r ? md(r.contents) : null }
      case 'format': { const o = { tabSize: extra.tab, insertSpaces: extra.spaces }; const r = p.provideDocumentFormattingEdits ? await p.provideDocumentFormattingEdits(d, o, token()) : await p.provideDocumentRangeFormattingEdits(d, new Range(new Position(0, 0), d.positionAt(d.d.text.length)), o, token()); return r ? offsets(d, r) : null }
      case 'definition': { const r = await p.provideDefinition(d, at, token()); return (Array.isArray(r) ? r : r ? [r] : []).map((l: any) => ({ uri: (l.targetUri ?? l.uri).toString(), line: (l.targetSelectionRange ?? l.targetRange ?? l.range).start.line + 1, col: (l.targetSelectionRange ?? l.targetRange ?? l.range).start.character + 1 })) }
      case 'action': {
        const rg = new Range(at, d.positionAt(extra?.to ?? pos))
        const r = (await p.provideCodeActions(d, rg, { diagnostics: allDiagnostics(uri).filter((x) => x.range.intersection(rg)), triggerKind: 1 }, token())) ?? []
        return Promise.all(r.map(async (a: any) => {
          if (a.command && typeof a.command === 'string') return { title: a.title, command: { id: a.command, args: a.arguments } }
          if (!a.edit && p.resolveCodeAction) a = (await p.resolveCodeAction(a, token())) ?? a
          return { title: a.title, edits: a.edit ? wsEdits(a.edit) : undefined, command: a.command && { id: a.command.command, args: a.command.arguments } }
        }))
      }
    }
  }
  const wsEdits = (e: WorkspaceEdit) => [...e.map].map(([uri, l]) => { const d = docs.get(uri); return d ? { uri, edits: offsets(d, l) } : { uri, positions: l.map((x) => ({ sl: x.range.start.line, sc: x.range.start.character, el: x.range.end.line, ec: x.range.end.character, text: x.newText })) } })

  // --- diagnostics
  const collections = new Map<string, Map<string, Diagnostic[]>>()
  const allDiagnostics = (uri: string) => [...collections.values()].flatMap((m) => m.get(uri) ?? [])
  function pushDiags(name: string, uri: string) {
    const d = docs.get(uri)
    rpc.tell('diagnostics', name, uri, d ? (collections.get(name)?.get(uri) ?? []).map((x) => ({ from: d.offsetAt(x.range.start), to: d.offsetAt(x.range.end), message: x.message, severity: x.severity, source: x.source })) : [])
    ev.diag.fire({ uris: [Uri.parse(uri)] })
  }

  // --- activation
  function fire(event: string) { for (const e of init.exts) if (events(e).includes(event)) void activate(e.id) }
  const events = (e: HostExt): string[] => [...(e.manifest.activationEvents ?? []), ...(e.manifest.contributes?.commands ?? []).map((c: any) => `onCommand:${c.command}`), ...(e.manifest.contributes?.languages ?? []).map((l: any) => `onLanguage:${l.id}`)]
  function activate(id: string): Promise<any> {
    let p = activated.get(id)
    if (!p) activated.set(id, (p = doActivate(id).then((r) => { rpc.tell('activated', id, null); return r }, (e) => { rpc.tell('activated', id, String(e?.stack ?? e).slice(0, 2000)) })))
    return p
  }
  async function doActivate(id: string) {
    const ext = init.exts.find((e) => e.id === id)
    if (!ext) throw new Error(`Unknown extension ${id}`)
    for (const dep of ext.manifest.extensionDependencies ?? []) if (init.exts.some((e) => e.id === dep.toLowerCase())) await activate(dep.toLowerCase())
    const mod = await load(ext, api)
    const memento = (scope: string) => {
      const data: Record<string, unknown> = { ...((ext.global?.[scope] as any) ?? {}) }
      return { get: (k: string, d?: any) => (k in data ? data[k] : d), update: async (k: string, v: unknown) => { if (v === undefined) delete data[k]; else data[k] = v; await rpc.call('memento', id, scope, data) }, keys: () => Object.keys(data), setKeysForSync() {} }
    }
    const secretEv = new EventEmitter<any>()
    const root = Uri.file(ext.path), store = Uri.file(`${init.storage}/${id}`)
    const context = {
      subscriptions: [] as any[], extensionPath: ext.path, extensionUri: root, extensionMode: 1, globalState: memento('global'), workspaceState: memento(`ws:${init.folder?.uri ?? ''}`), asAbsolutePath: (p: string) => Uri.joinPath(root, p).fsPath,
      globalStorageUri: store, globalStoragePath: store.fsPath, storageUri: store, storagePath: store.fsPath, logUri: store, logPath: store.fsPath, environmentVariableCollection: stub('environmentVariableCollection'), extension: extensionOf(ext),
      secrets: { get: (k: string) => rpc.call('secret', id, k), store: (k: string, v: string) => rpc.call('secretSet', id, k, v).then(() => secretEv.fire({ key: k })), delete: (k: string) => rpc.call('secretSet', id, k, null).then(() => secretEv.fire({ key: k })), onDidChange: secretEv.event },
    }
    const out = await (mod.activate ?? mod.default?.activate)?.call(mod, context)
    exportsOf.set(id, out)
    return out
  }
  const extensionOf = (e: HostExt) => ({ id: e.id, extensionPath: e.path, extensionUri: Uri.file(e.path), packageJSON: e.manifest, extensionKind: 1, get isActive() { return exportsOf.has(e.id) }, get exports() { return exportsOf.get(e.id) }, activate: () => activate(e.id) })

  // --- stubs
  const told = new Set<string>()
  function note(name: string) { if (!told.has(name)) { told.add(name); rpc.tell('unsupported', name) } }
  function stub(name: string): any {
    return new Proxy(function () {}, {
      get: (_t, k) => (k === 'then' || typeof k === 'symbol' ? undefined : k === 'dispose' ? () => {} : /^on[A-Z]/.test(String(k)) ? () => new Disposable() : stub(`${name}.${String(k)}`)),
      apply: () => { note(name); return stub(name) }, construct: () => stub(name), set: () => true,
    })
  }
  const open = (name: string, o: any) => new Proxy(o, { get: (t, k) => { if (k in t || typeof k === 'symbol' || k === 'then' || k === '__esModule' || k === 'default') return t[k]; if (/^on[A-Z]/.test(k)) { note(`${name}.${k}`); return () => new Disposable() } return stub(`${name}.${k}`) } })

  async function runCommand(id: string, args: any[]) {
    const f = commands.get(id)
    if (f) return f(...args)
    const owner = init.exts.find((e) => e.manifest.contributes?.commands?.some((c: any) => c.command === id))
    if (owner) { await activate(owner.id); const g = commands.get(id); if (g) return g(...args); throw new Error(`${owner.id} did not provide ${id}`) }
    return rpc.call('command', id, args.map((a) => (a instanceof Uri ? a.toString() : a)))
  }
  const provider = (kind: string) => (sel: any, p: any, ...rest: any[]) => {
    const id = nextId++
    providers.set(id, { kind, sel, p })
    rpc.tell('provider', id, kind, simple(sel), rest.flat().filter((x) => typeof x === 'string'))
    return new Disposable(() => { providers.delete(id); rpc.tell('unprovide', id) })
  }
  const simple = (s: any): any => (Array.isArray(s) ? s.map(simple) : typeof s === 'string' ? s : { language: s.language, scheme: s.scheme, pattern: typeof s.pattern === 'string' ? s.pattern : s.pattern?.pattern })

  function getConfiguration(section = '', _scope?: any) {
    const c = init.config
    const full = (k: string) => (section ? `${section}.${k}` : k)
    const get = (k: string): any => {
      if (k in c) return c[k]
      const sub = Object.keys(c).filter((x) => x.startsWith(k + '.'))
      if (!sub.length) return undefined
      const o: any = {}
      for (const x of sub) { const parts = x.slice(k.length + 1).split('.'); let t = o; while (parts.length > 1) t = t[parts.shift()!] ??= {}; if (t && typeof t === 'object') t[parts[0]] = c[x] }
      return o
    }
    const values = section ? get(section) : {}
    return Object.assign(Object.create({
      get: (k: string, d?: any) => get(full(k)) ?? d, has: (k: string) => get(full(k)) !== undefined, update: (k: string, v: unknown) => rpc.call('configSet', full(k), v),
      inspect: (k: string) => ({ key: full(k), defaultValue: init.config[full(k)], globalValue: init.config[full(k)] }),
    }), values && typeof values === 'object' && !Array.isArray(values) ? values : {})
  }
  const message = (kind: string) => async (text: string, ...rest: any[]) => {
    const opts = rest[0] && typeof rest[0] === 'object' && !('title' in rest[0]) ? rest.shift() : undefined
    const labels = rest.map((r) => (typeof r === 'string' ? r : r.title))
    const a = await rpc.call('message', kind, opts?.detail ? `${text}\n${opts.detail}` : String(text), labels)
    return a === null || a === undefined ? undefined : rest[labels.indexOf(a)]
  }
  const channel = (name: string) => {
    const w = (s: string) => rpc.tell('output', name, s)
    const line = (...a: any[]) => w(a.map(String).join(' ') + '\n')
    return { name, append: w, appendLine: line, replace: line, clear() {}, show: () => rpc.tell('showOutput', name), hide() {}, dispose() {}, trace: line, debug: line, info: line, warn: line, error: line, logLevel: 2, onDidChangeLogLevel: () => new Disposable() }
  }
  const fsCall = async (u: Uri, op: string, ...a: any[]) => { try { return await rpc.call('fs', op, u.toString(), ...a) } catch (e: any) { throw /not found|ENOENT/i.test(e.message) ? FileSystemError.FileNotFound(u) : e } }

  const api: any = open('vscode', {
    version: '1.96.0', Disposable, EventEmitter, Position, Range, Selection, Uri, TextEdit, WorkspaceEdit, SnippetString, MarkdownString, ThemeIcon, CancellationTokenSource, CancellationError: class extends Error { name = 'Canceled' }, FileSystemError, Diagnostic, CompletionItem, CompletionList, CodeActionKind,
    ThemeColor: record('id'), Hover: class { contents: any[]; constructor(c: any, public range?: Range) { this.contents = Array.isArray(c) ? c : [c] } }, Location: class { range: Range; constructor(public uri: Uri, r: any) { this.range = r instanceof Position ? new Range(r, r) : r } },
    SymbolInformation: record('name', 'kind', 'containerName', 'location'), DocumentSymbol: record('name', 'detail', 'kind', 'range', 'selectionRange'), CodeLens: record('range', 'command'), CodeAction: record('title', 'kind'), DocumentLink: record('range', 'target'), DocumentHighlight: record('range', 'kind'), FoldingRange: record('start', 'end', 'kind'),
    SelectionRange: record('range', 'parent'), InlayHint: record('position', 'label', 'kind'), Color: record('red', 'green', 'blue', 'alpha'), ColorInformation: record('range', 'color'), ColorPresentation: record('label'), RelativePattern: class { base: string; baseUri: Uri; constructor(b: any, public pattern: string) { this.baseUri = b.uri ?? (typeof b === 'string' ? Uri.file(b) : b); this.base = this.baseUri.fsPath } },
    TreeItem: record('label', 'collapsibleState'), SignatureHelp: Plain, SignatureInformation: record('label', 'documentation'), ParameterInformation: record('label', 'documentation'), DiagnosticRelatedInformation: record('location', 'message'), SemanticTokensLegend: record('tokenTypes', 'tokenModifiers'), SemanticTokensBuilder: class { push() {} build() { return { data: new Uint32Array() } } }, SemanticTokens: record('data', 'resultId'),
    Task: Plain, ShellExecution: Plain, ProcessExecution: Plain, InlineCompletionItem: record('insertText', 'range'), InlineCompletionList: record('items'), EvaluatableExpression: record('range', 'expression'), LinkedEditingRanges: record('ranges'), CallHierarchyItem: Plain, TabInputText: Plain, NotebookCellData: Plain, NotebookData: Plain, NotebookRange: Plain,
    DiagnosticSeverity: enumOf('Error', 'Warning', 'Information', 'Hint'), DiagnosticTag: { Unnecessary: 1, Deprecated: 2 }, EndOfLine: { LF: 1, CRLF: 2 }, StatusBarAlignment: { Left: 1, Right: 2 }, ViewColumn: { Active: -1, Beside: -2, One: 1, Two: 2, Three: 3 }, ConfigurationTarget: { Global: 1, Workspace: 2, WorkspaceFolder: 3 }, ProgressLocation: { SourceControl: 1, Window: 10, Notification: 15 },
    CompletionItemKind: enumOf('Text', 'Method', 'Function', 'Constructor', 'Field', 'Variable', 'Class', 'Interface', 'Module', 'Property', 'Unit', 'Value', 'Enum', 'Keyword', 'Snippet', 'Color', 'File', 'Reference', 'Folder', 'EnumMember', 'Constant', 'Struct', 'Event', 'Operator', 'TypeParameter', 'User', 'Issue'), CompletionTriggerKind: { Invoke: 0, TriggerCharacter: 1, TriggerForIncompleteCompletions: 2 }, CompletionItemTag: { Deprecated: 1 },
    SymbolKind: enumOf('File', 'Module', 'Namespace', 'Package', 'Class', 'Method', 'Property', 'Field', 'Constructor', 'Enum', 'Interface', 'Function', 'Variable', 'Constant', 'String', 'Number', 'Boolean', 'Array', 'Object', 'Key', 'Null', 'EnumMember', 'Struct', 'Event', 'Operator', 'TypeParameter'), SymbolTag: { Deprecated: 1 },
    FileType: { Unknown: 0, File: 1, Directory: 2, SymbolicLink: 64 }, TextDocumentSaveReason: { Manual: 1, AfterDelay: 2, FocusOut: 3 }, TextEditorRevealType: { Default: 0, InCenter: 1, InCenterIfOutsideViewport: 2, AtTop: 3 }, TextEditorCursorStyle: { Line: 1, Block: 2, Underline: 3 }, TextEditorSelectionChangeKind: { Keyboard: 1, Mouse: 2, Command: 3 }, TextEditorLineNumbersStyle: { Off: 0, On: 1, Relative: 2 },
    OverviewRulerLane: { Left: 1, Center: 2, Right: 4, Full: 7 }, DecorationRangeBehavior: { OpenOpen: 0, ClosedClosed: 1, OpenClosed: 2, ClosedOpen: 3 }, IndentAction: { None: 0, Indent: 1, IndentOutdent: 2, Outdent: 3 }, FoldingRangeKind: { Comment: 1, Imports: 2, Region: 3 }, DocumentHighlightKind: { Text: 0, Read: 1, Write: 2 }, InlayHintKind: { Type: 1, Parameter: 2 }, SignatureHelpTriggerKind: { Invoke: 1, TriggerCharacter: 2, ContentChange: 3 },
    CodeActionTriggerKind: { Invoke: 1, Automatic: 2 }, TreeItemCollapsibleState: { None: 0, Collapsed: 1, Expanded: 2 }, ExtensionKind: { UI: 1, Workspace: 2 }, ExtensionMode: { Production: 1, Development: 2, Test: 3 }, UIKind: { Desktop: 1, Web: 2 }, ColorThemeKind: { Light: 1, Dark: 2, HighContrast: 3, HighContrastLight: 4 }, QuickPickItemKind: { Separator: -1, Default: 0 }, LogLevel: { Off: 0, Trace: 1, Debug: 2, Info: 3, Warning: 4, Error: 5 }, LanguageStatusSeverity: { Information: 0, Warning: 1, Error: 2 }, InputBoxValidationSeverity: { Info: 1, Warning: 2, Error: 3 }, TaskScope: { Global: 1, Workspace: 2 }, TaskRevealKind: { Always: 1, Silent: 2, Never: 3 }, TaskPanelKind: { Shared: 1, Dedicated: 2, New: 3 }, EnvironmentVariableMutatorType: { Replace: 1, Append: 2, Prepend: 3 }, NotebookCellKind: { Markup: 1, Code: 2 }, FilePermission: { Readonly: 1 }, FileChangeType: { Changed: 1, Created: 2, Deleted: 3 },

    commands: open('commands', {
      registerCommand: (id: string, f: any, self?: any) => { commands.set(id, self ? f.bind(self) : f); rpc.tell('registerCommand', id); return new Disposable(() => { commands.delete(id); rpc.tell('unregisterCommand', id) }) },
      registerTextEditorCommand: (id: string, f: any, self?: any) => api.commands.registerCommand(id, async (...a: any[]) => { if (!active) return; const edits: TextEdit[] = []; const b = { replace: (r: any, t: string) => edits.push(new TextEdit(r instanceof Position ? new Range(r, r) : r, t)), insert: (p: Position, t: string) => edits.push(TextEdit.insert(p, t)), delete: (r: Range) => edits.push(TextEdit.delete(r)) }; const ed = active; const out = f.call(self, ed, b, ...a); if (edits.length) await rpc.call('applyEdit', [{ uri: ed.document.d.uri, edits: offsets(ed.document, edits) }]); return out }),
      executeCommand: (id: string, ...a: any[]) => runCommand(id, a), getCommands: async () => [...commands.keys()],
    }),
    window: open('window', {
      get activeTextEditor() { return active }, get visibleTextEditors() { return active ? [active] : [] }, get activeColorTheme() { return { kind: init.dark ? 2 : 1 } }, state: { focused: true, active: true }, terminals: [], activeTerminal: undefined, tabGroups: { all: [], activeTabGroup: { tabs: [], isActive: true, viewColumn: 1 }, onDidChangeTabs: () => new Disposable(), onDidChangeTabGroups: () => new Disposable() },
      onDidChangeActiveTextEditor: ev.editor.event, onDidChangeVisibleTextEditors: ev.editors.event, onDidChangeTextEditorSelection: ev.sel.event, onDidChangeActiveColorTheme: ev.theme.event,
      showInformationMessage: message('info'), showWarningMessage: message('warn'), showErrorMessage: message('error'),
      showQuickPick: async (items: any, o: any = {}) => {
        const list: any[] = (await items).filter((i: any) => i?.kind !== -1)
        const r = await rpc.call('quickPick', o.placeHolder ?? o.title ?? '', list.map((i) => (typeof i === 'string' ? { label: i } : { label: i.label, detail: i.description ?? i.detail })), !!o.canPickMany)
        return r === null ? undefined : o.canPickMany ? r.map((n: number) => list[n]) : list[r]
      },
      showInputBox: async (o: any = {}) => { const r = await rpc.call('inputBox', o.title ?? o.prompt ?? '', o.value ?? '', o.title ? (o.prompt ?? '') : (o.placeHolder ?? ''), !!o.password); if (r === null) return undefined; const bad = await o.validateInput?.(r); if (bad) { void rpc.call('message', 'error', bad.message ?? bad, []); return undefined } return r },
      createOutputChannel: channel, setStatusBarMessage: (t: string, x?: any) => { const id = `msg${nextId++}`; rpc.tell('status', { id, text: t }); const d = new Disposable(() => rpc.tell('status', { id, text: '' })); if (typeof x === 'number') setTimeout(() => d.dispose(), x); else x?.then?.(() => d.dispose(), () => d.dispose()); return d },
      createStatusBarItem: (...a: any[]) => {
        const id = typeof a[0] === 'string' ? a[0] : `s${nextId++}`
        let shown = false
        const it: any = { id, text: '', tooltip: undefined, command: undefined, alignment: 1, priority: 0 }
        const push = () => rpc.tell('status', { id, text: shown ? it.text : '', tooltip: typeof it.tooltip === 'string' ? it.tooltip : it.tooltip?.value, command: typeof it.command === 'string' ? it.command : it.command?.command, args: it.command?.arguments })
        return new Proxy(it, { set: (t, k, v) => { t[k] = v; if (shown) push(); return true }, get: (t, k) => (k === 'show' ? () => { shown = true; push() } : k === 'hide' || k === 'dispose' ? () => { shown = false; push() } : t[k]) })
      },
      withProgress: async (o: any, f: any) => { const id = `p${nextId++}`; const show = (t: string) => rpc.tell('status', { id, text: t }); show(`$(sync~spin) ${o.title ?? ''}`); try { return await f({ report: (r: any) => show(`$(sync~spin) ${o.title ?? ''} ${r.message ?? ''}`) }, token()) } finally { show('') } },
      showTextDocument: async (d: any, o?: any) => { const uri = d instanceof Uri ? d.toString() : (d.d?.uri ?? d.uri.toString()); await rpc.call('showDoc', uri); if (o?.selection && active) active.selection = new Selection(o.selection.start, o.selection.end); return active },
      createTextEditorDecorationType: (opts: any) => { const key = `deco${nextId++}`; return { key, opts: plainDeco(opts), dispose: () => rpc.tell('undecorate', key) } },
      createTerminal: (o: any = {}) => { const name = typeof o === 'string' ? o : (o.name ?? 'terminal'); return { name, sendText: (t: string) => rpc.tell('terminal', t), show: () => rpc.tell('terminal', ''), hide() {}, dispose() {}, processId: Promise.resolve(undefined) } },
    }),
    workspace: open('workspace', {
      get workspaceFolders() { return folders() }, get rootPath() { return folders()?.[0].uri.fsPath }, get name() { return init.folder?.name }, get textDocuments() { return [...docs.values()] }, isTrusted: true, notebookDocuments: [],
      getConfiguration, getWorkspaceFolder: (u: Uri) => folders()?.find((f) => u.toString().startsWith(f.uri.toString())), asRelativePath: (p: any) => { const s = typeof p === 'string' ? p : p.fsPath, r = folders()?.[0].uri.fsPath; return r && s.startsWith(r) ? s.slice(r.length + 1) : s },
      onDidOpenTextDocument: ev.open.event, onDidCloseTextDocument: ev.close.event, onDidChangeTextDocument: ev.change.event, onDidSaveTextDocument: ev.save.event, onDidChangeConfiguration: ev.config.event, onDidChangeWorkspaceFolders: ev.folders.event, onWillSaveTextDocument: ev.willSave.event,
      openTextDocument: async (x: any) => {
        const uri = x === undefined || (typeof x === 'object' && !(x instanceof Uri)) ? await rpc.call('newDoc', x?.content ?? '', x?.language) : (typeof x === 'string' ? Uri.file(x) : x).toString()
        if (!docs.has(uri)) { const r = await rpc.call('readDoc', uri); if (!docs.has(uri)) return new TextDocument(r, rpc) }
        return docs.get(uri)
      },
      applyEdit: (e: WorkspaceEdit) => rpc.call('applyEdit', wsEdits(e)),
      findFiles: async (inc: any, exc?: any, max = 1000) => (await rpc.call('findFiles', typeof inc === 'string' ? inc : inc.pattern, exc ? (typeof exc === 'string' ? exc : exc.pattern) : null, max)).map((u: string) => Uri.parse(u)),
      saveAll: () => rpc.call('command', 'file.saveAll', []), createFileSystemWatcher: () => ({ onDidChange: () => new Disposable(), onDidCreate: () => new Disposable(), onDidDelete: () => new Disposable(), dispose() {}, ignoreCreateEvents: false, ignoreChangeEvents: false, ignoreDeleteEvents: false }),
      fs: { readFile: (u: Uri) => fsCall(u, 'read'), writeFile: (u: Uri, d: Uint8Array) => fsCall(u, 'write', d), stat: async (u: Uri) => { const s = await fsCall(u, 'stat'); if (!s) throw FileSystemError.FileNotFound(u); return { type: s.dir ? 2 : 1, size: s.size, mtime: s.mtime, ctime: s.mtime } }, readDirectory: async (u: Uri) => (await fsCall(u, 'list')).map((e: any) => [e.name, e.dir ? 2 : 1]), createDirectory: (u: Uri) => fsCall(u, 'mkdir'), delete: (u: Uri) => fsCall(u, 'remove'), rename: (a: Uri, b: Uri) => fsCall(a, 'rename', b.toString()), isWritableFileSystem: () => true },
    }),
    languages: open('languages', {
      registerCompletionItemProvider: provider('completion'), registerHoverProvider: provider('hover'), registerDocumentFormattingEditProvider: provider('format'), registerDocumentRangeFormattingEditProvider: provider('format'), registerDefinitionProvider: provider('definition'), registerCodeActionsProvider: provider('action'),
      match: (s: any, d: TextDocument) => (matches(s, d) ? 10 : 0), getLanguages: async () => rpc.call('languages'), setTextDocumentLanguage: async (d: TextDocument, l: string) => { await rpc.call('setLanguage', d.d.uri, l); return docs.get(d.d.uri) }, setLanguageConfiguration: () => new Disposable(),
      getDiagnostics: (u?: Uri) => (u ? allDiagnostics(u.toString()) : [...new Set([...collections.values()].flatMap((m) => [...m.keys()]))].map((k) => [Uri.parse(k), allDiagnostics(k)])), onDidChangeDiagnostics: ev.diag.event,
      createDiagnosticCollection: (n?: string) => {
        const name = `${n ?? 'plugin'}#${nextId++}`, m = new Map<string, Diagnostic[]>()
        collections.set(name, m)
        const setOne = (u: Uri, l?: Diagnostic[]) => { if (l?.length) m.set(u.toString(), [...l]); else m.delete(u.toString()); pushDiags(name, u.toString()) }
        const clear = () => { const k = [...m.keys()]; m.clear(); k.forEach((u) => pushDiags(name, u)) }
        return { name: n, set: (a: any, l?: any) => (Array.isArray(a) ? a.forEach(([u, x]) => setOne(u, x)) : setOne(a, l)), delete: (u: Uri) => setOne(u), clear, get: (u: Uri) => m.get(u.toString()), has: (u: Uri) => m.has(u.toString()), forEach: (f: any) => m.forEach((v, k) => f(Uri.parse(k), v)), dispose: () => { clear(); collections.delete(name) } }
      },
    }),
    env: open('env', { appName: 'IngUn Text Editor', appHost: 'desktop', appRoot: '', uriScheme: 'ingun', get language() { return init.language }, machineId: 'ingun', sessionId: 'ingun', isTelemetryEnabled: false, isNewAppInstall: false, remoteName: undefined, shell: '', uiKind: 1, logLevel: 2, clipboard: { readText: () => rpc.call('clipboardRead'), writeText: (t: string) => rpc.call('clipboardWrite', t) }, openExternal: async (u: Uri) => { await rpc.call('openExternal', u.toString()); return true }, asExternalUri: async (u: Uri) => u, createTelemetryLogger: () => ({ logUsage() {}, logError() {}, dispose() {}, onDidChangeEnableStates: () => new Disposable() }), onDidChangeTelemetryEnabled: () => new Disposable() }),
    extensions: open('extensions', { get all() { return init.exts.map(extensionOf) }, getExtension: (id: string) => { const e = init.exts.find((x) => x.id === id.toLowerCase()); return e && extensionOf(e) }, onDidChange: () => new Disposable() }),
    l10n: { t: (m: any, ...a: any[]) => { const s = typeof m === 'string' ? m : m.message, args = typeof m === 'string' ? (a.length === 1 && typeof a[0] === 'object' ? a[0] : a) : (m.args ?? []); return s.replace(/\{(\w+)\}/g, (x: string, k: string) => args[k] ?? x) }, bundle: undefined, uri: undefined },
    debug: stub('debug'), tasks: stub('tasks'), scm: stub('scm'), tests: stub('tests'), comments: stub('comments'), authentication: stub('authentication'), notebooks: stub('notebooks'), chat: stub('chat'), lm: stub('lm'),
  })
  return { receive: (m: any) => rpc.receive(m), rpc }
}
