import { Compartment, EditorSelection, EditorState, Prec, StateEffect, StateField, type Extension, type Text, type TransactionSpec } from '@codemirror/state'
import {
  crosshairCursor, Decoration, drawSelection, dropCursor, EditorView, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, highlightWhitespace, hoverTooltip,
  keymap, lineNumbers, rectangularSelection, scrollPastEnd, type DecorationSet,
} from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, codeFolding, foldGutter, foldKeymap, foldService, indentService, indentUnit } from '@codemirror/language'
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search'
import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap, completeAnyWord, completionKeymap, snippetCompletion, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete'
import { lintGutter, lintKeymap } from '@codemirror/lint'
import { cursor, settings, tr } from '../state'
import type { Doc } from './doc'
import { highlighter, loadGrammar, repaint, themeHook, Tokenizer } from './textmate'

const look = new Compartment(), langC = new Compartment(), hlC = new Compartment(), lspC = new Compartment(), roC = new Compartment()

/** Hooks filled in by the plugin and language-server modules. */
export const hooks = {
  completions: [] as ((ctx: CompletionContext, doc: Doc) => Promise<CompletionResult | null> | CompletionResult | null)[],
  hovers: [] as ((doc: Doc, pos: number) => Promise<string | null>)[],
  changed: [] as ((doc: Doc, before: Text) => void)[],
  selection: [] as ((doc: Doc) => void)[],
  lsp: (_doc: Doc): Extension => [],
  renderMarkdown: (md: string): string => md,
}

// --- decorations set by plugins ----------------------------------------------
export const setPluginMarks = StateEffect.define<{ key: string; set: DecorationSet }>()
const pluginMarks = StateField.define<Map<string, DecorationSet>>({
  create: () => new Map(),
  update(v, trn) {
    let next = v
    if (trn.docChanged && v.size) next = new Map([...v].map(([k, d]) => [k, d.map(trn.changes)]))
    for (const e of trn.effects) if (e.is(setPluginMarks)) { next = new Map(next); next.set(e.value.key, e.value.set) }
    return next
  },
  provide: (f) => EditorView.decorations.compute([f], (s) => { let out = Decoration.none; for (const d of s.field(f).values()) out = out.size ? out.update({ add: iter(d), sort: true }) : d; return out }),
})
function iter(d: DecorationSet) { const out: any[] = []; for (const c = d.iter(); c.value; c.next()) out.push(c.value.range(c.from, c.to)); return out }

// --- indentation and folding, by looking at the text ---------------------------
const indentOf = (text: string, tab: number) => { let n = 0; for (const c of text) { if (c === ' ') n++; else if (c === '\t') n += tab - (n % tab); else break } return n }
const foldByIndent = foldService.of((state, from) => {
  const line = state.doc.lineAt(from)
  if (!line.text.trim()) return null
  const base = indentOf(line.text, state.tabSize)
  let last = line.number, seen = false
  for (let n = line.number + 1, max = Math.min(state.doc.lines, line.number + 20000); n <= max; n++) {
    const t = state.doc.line(n).text
    if (!t.trim()) continue
    if (indentOf(t, state.tabSize) <= base) break
    last = n; seen = true
  }
  return seen ? { from: line.to, to: state.doc.line(last).to } : null
})
const colonIndent = /^(python|gdscript|nim|yaml|coffee|coffeescript|pug)$/
function indenter(doc: Doc) {
  return indentService.of((cx, pos) => {
    const s = cx.state
    // `pos` is the start of the new line; look at the closest text before it.
    let line = cx.lineAt(pos, -1)
    let n = s.doc.lineAt(Math.max(0, line.from)).number
    let text = line.text.slice(0, Math.max(0, pos - line.from)) || line.text
    if (!text.trim() || pos === line.from) { while (n > 1 && !s.doc.line(--n).text.trim()); text = s.doc.line(n).text }
    let ind = indentOf(text, s.tabSize)
    const code = text.replace(/\s+$/, '')
    const lang = doc.lang.peek()
    if (/[{([]$/.test(code) || (/^(javascriptreact|typescriptreact|html|xml|vue|svelte)$/.test(lang.id) && /<([\w.-]+)(?:\s[^<>]*)?>$/.test(code) && !/<(br|hr|img|input|link|meta)\b[^>]*>$/i.test(code)) || (colonIndent.test(lang.id) && /:$/.test(code))) ind += cx.unit
    const rest = cx.textAfterPos(pos)
    if (/^\s*[}\])]/.test(rest) && ind) ind -= cx.unit
    return Math.max(0, ind)
  })
}
/** Typing a closing bracket on a blank line moves it back under its opener. */
const dedent = EditorView.inputHandler.of((view, from, to, text) => {
  if (!/^[}\])]$/.test(text) || from !== to) return false
  const line = view.state.doc.lineAt(from)
  if (!/^\s+$/.test(line.text) || from !== line.to) return false
  const unit = view.state.facet(indentUnit).length
  const ind = indentOf(line.text, view.state.tabSize)
  let need = ind
  for (let n = line.number - 1; n > 0; n--) { const t = view.state.doc.line(n).text; if (t.trim()) { need = indentOf(t, view.state.tabSize) - (/[{([]\s*$/.test(t) ? 0 : unit); break } }
  if (need >= ind || need < 0) return false
  view.dispatch({ changes: { from: line.from, to: line.to, insert: (view.state.facet(indentUnit) === '\t' ? '\t'.repeat(need / view.state.tabSize) : ' '.repeat(need)) + text }, selection: { anchor: line.from + (view.state.facet(indentUnit) === '\t' ? need / view.state.tabSize : need) + 1 }, userEvent: 'input.type' })
  return true
})

function langExtension(doc: Doc): Extension {
  const l = doc.lang.peek()
  const quotes = /^(plaintext|markdown|log)$/.test(l.id) ? [] : l.lc === "'" ? ['"'] : ['"', "'", ...(/script|go|markdown|vue|svelte/.test(l.id) ? ['`'] : [])]
  return [
    EditorState.languageData.of(() => [{
      commentTokens: { ...(l.lc && { line: l.lc }), ...(l.bc && { block: { open: l.bc[0], close: l.bc[1] } }) },
      closeBrackets: { brackets: ['(', '[', '{', ...quotes] },
    }]),
    indenter(doc),
  ]
}

function lookExtension(doc: Doc): Extension {
  const s = settings.peek()
  const sniff = sniffIndent(doc)
  const spaces = sniff ? sniff.spaces : s.insertSpaces, size = sniff?.size ?? s.tabSize
  return [
    s.wordWrap || doc.lang.peek().id === 'markdown' ? EditorView.lineWrapping : [],
    s.lineNumbers ? [lineNumbers(), highlightActiveLineGutter(), foldGutter({ openText: '⌄', closedText: '›' })] : [],
    s.whitespace ? highlightWhitespace() : [],
    EditorState.tabSize.of(size), indentUnit.of(spaces ? ' '.repeat(size) : '\t'),
    EditorView.theme({
      '&': { fontSize: `${s.fontSize}px` },
      '.cm-scroller': { lineHeight: String(s.lineHeight), fontFamily: `${s.fontFamily ? s.fontFamily + ', ' : ''}"JetBrains Mono Variable", "Anuphan Variable", ui-monospace, monospace` },
    }),
  ]
}
/** Follows the indentation a file already uses. */
export function sniffIndent(doc: Doc): { spaces: boolean; size: number } | null {
  if (!doc.state) return null
  let tabs = 0, spaces = 0
  const steps = new Map<number, number>()
  let prev = 0
  for (let n = 1, max = Math.min(doc.state.doc.lines, 300); n <= max; n++) {
    const t = doc.state.doc.line(n).text
    if (!t.trim()) continue
    if (t[0] === '\t') tabs++
    const w = /^ */.exec(t)![0].length
    if (w) spaces++
    const d = Math.abs(w - prev)
    if (d > 1 && d <= 8) steps.set(d, (steps.get(d) ?? 0) + 1)
    prev = w
  }
  if (tabs + spaces < 2) return null
  if (tabs > spaces) return { spaces: false, size: settings.peek().tabSize === 2 ? 4 : settings.peek().tabSize }
  const best = [...steps].sort((a, b) => b[1] - a[1])[0]
  return best ? { spaces: true, size: best[0] } : null
}

const wordSource = async (cx: CompletionContext): Promise<CompletionResult | null> => {
  if (cx.state.doc.length > 2e6) return null
  const r = await completeAnyWord(cx)
  return r && { ...r, options: r.options.map((o) => ({ ...o, type: 'text', boost: -50 })) }
}
export interface SnippetDef { prefix: string; body: string; description: string }
export const snippets = new Map<string, SnippetDef[]>()
/** VS Code snippet syntax to CodeMirror's: choices become their first option, variables are filled in. */
export function convertSnippet(body: string, doc?: Doc | null): string {
  const vars: Record<string, string> = { TM_FILENAME: doc?.title.peek() ?? '', TM_FILENAME_BASE: (doc?.title.peek() ?? '').replace(/\.[^.]*$/, ''), CURRENT_YEAR: String(new Date().getFullYear()), CURRENT_MONTH: String(new Date().getMonth() + 1).padStart(2, '0'), CURRENT_DATE: String(new Date().getDate()).padStart(2, '0'), LINE_COMMENT: doc?.lang.peek().lc ?? '//' }
  let out = body.replace(/\\\$/g, '\u0001').replace(/\\([}|,])/g, '$1')
  for (let i = 0; i < 4; i++) {
    out = out.replace(/\$\{(\d+)\|([^|]*)\|\}/g, (_, n, c) => `\u0002${n}:${c.split(',')[0]}\u0003`)
      .replace(/\$\{([A-Z_]+)(?::([^${}]*))?\}/g, (_, v, d) => vars[v] || d || '')
      .replace(/\$\{(\d+):([^${}]*)\}/g, (_, n, d) => `\u0002${n}:${d.replace(/\u0002\d+:|\u0003/g, '')}\u0003`)
      .replace(/\$\{(\d+)(?:\/[^}]*)?\}/g, (_, n) => `\u0002${n}\u0003`)
  }
  out = out.replace(/\$([A-Z_]{3,})/g, (_, v) => vars[v] ?? '').replace(/\$(\d+)/g, (_, n) => `\u0002${n}\u0003`)
  // $0 is the final position, CodeMirror visits fields in numeric order.
  out = out.replace(/\u00020(:[^\u0003]*)?\u0003/g, (_, d) => `\u000299${d ?? ''}\u0003`)
  return out.replace(/([#$])\{/g, '$1\\{').replace(/\u0001/g, '$').replace(/\u0002/g, '${').replace(/\u0003/g, '}')
}
function snippetSource(doc: Doc) {
  return (cx: CompletionContext): CompletionResult | null => {
    const w = cx.matchBefore(/[\w!@#.$-]+/)
    if (!w && !cx.explicit) return null
    const defs = [...(snippets.get(doc.lang.peek().id) ?? []), ...(snippets.get('*') ?? [])]
    if (!defs.length) return null
    return { from: w?.from ?? cx.pos, options: defs.map((d): Completion => snippetCompletion(convertSnippet(d.body, doc), { label: d.prefix, detail: d.description, type: 'snippet', boost: 5, info: d.body })), validFor: /^[\w!@#.$-]*$/ }
  }
}

export function editorState(doc: Doc, text: string | Text): EditorState {
  const st = EditorState.create({
    doc: text,
    extensions: [
      look.of([]), langC.of([]), hlC.of([]), lspC.of([]), roC.of([]), pluginMarks,
      highlightSpecialChars(), history(), drawSelection(), dropCursor(), rectangularSelection(), crosshairCursor(), EditorState.allowMultipleSelections.of(true),
      foldByIndent, codeFolding(), bracketMatching(), closeBrackets(), dedent, highlightActiveLine(), highlightSelectionMatches(), lintGutter(), scrollPastEnd(),
      search({ top: true }),
      autocompletion({
        override: [snippetSource(doc), async (cx) => { for (const h of hooks.completions) { const r = await h(cx, doc); if (r) return r } return null }, wordSource],
        icons: true, maxRenderedOptions: 80,
      }),
      hoverTooltip(async (_view, pos) => {
        const parts = (await Promise.all(hooks.hovers.map((h) => h(doc, pos).catch(() => null)))).filter(Boolean) as string[]
        if (!parts.length) return null
        return { pos, above: true, create: () => { const dom = document.createElement('div'); dom.className = 'hover-doc'; dom.innerHTML = parts.map((p) => hooks.renderMarkdown(p)).join('<hr>'); return { dom } } }
      }),
      EditorView.contentAttributes.of({ autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'editor' }),
      Prec.high(keymap.of([{ key: 'Tab', run: acceptCompletion }])),
      keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, ...completionKeymap, ...lintKeymap, indentWithTab]),
      phrases(),
      EditorView.updateListener.of((u) => {
        doc.state = u.state
        if (u.docChanged) {
          doc.version++
          const dirty = u.state.doc.length !== doc.saved.length || !u.state.doc.eq(doc.saved)
          if (dirty !== doc.dirty.peek()) doc.dirty.value = dirty
          for (const h of hooks.changed) h(doc, u.startState.doc)
        }
        if (u.docChanged || u.selectionSet) { reportCursor(u.state); for (const h of hooks.selection) h(doc) }
      }),
    ],
  })
  return st
}
function phrases() {
  if (settings.peek().language !== 'th') return []
  return EditorState.phrases.of({
    Find: 'ค้นหา', Replace: 'แทนที่ด้วย', next: 'ถัดไป', previous: 'ก่อนหน้า', all: 'เลือกทั้งหมด', 'match case': 'ตรงตัวพิมพ์', 'by word': 'ทั้งคำ', regexp: 'regex', replace: 'แทนที่', 'replace all': 'แทนที่ทั้งหมด', close: 'ปิด',
    'current match': 'ผลที่เลือกอยู่', 'on line': 'ที่บรรทัด', 'replaced $ matches': 'แทนที่แล้ว $ จุด', 'Go to line': 'ไปที่บรรทัด', go: 'ไป', 'No diagnostics': 'ไม่มีปัญหา', Diagnostics: 'ปัญหา', 'Folded lines': 'บรรทัดที่พับ', 'Unfolded lines': 'บรรทัดที่ขยาย', unfold: 'ขยาย', 'folded code': 'โค้ดที่พับไว้', 'Fold line': 'พับ', 'Unfold line': 'ขยาย', Completions: 'คำแนะนำ', 'replaced match on line $': 'แทนที่ที่บรรทัด $ แล้ว',
  })
}
function reportCursor(s: EditorState) {
  const m = s.selection.main, line = s.doc.lineAt(m.head)
  cursor.value = { line: line.number, col: m.head - line.from + 1, selected: s.selection.ranges.reduce((n, r) => n + r.to - r.from, 0) }
}

// --- the single visible editor ---------------------------------------------------
export let view: EditorView | null = null
let shown: Doc | null = null
export const shownDoc = () => shown

themeHook.changed = () => { if (view) repaint(view) }
export function mount(parent: HTMLElement) { view = new EditorView({ parent }); return view }
export function show(doc: Doc | null) {
  if (!view) return
  if (shown && shown !== doc) shown.scroll = view.scrollSnapshot()
  const same = shown === doc
  shown = doc
  if (!doc) return
  if (!same) {
    doc.state = doc.state.update({ effects: configure(doc) }).state
    view.setState(doc.state)
    if (doc.scroll) view.dispatch({ effects: doc.scroll as StateEffect<unknown> })
    reportCursor(doc.state)
  }
  void colour(doc)
}
const configure = (doc: Doc) => [look.reconfigure(lookExtension(doc)), langC.reconfigure(langExtension(doc)), hlC.reconfigure(doc.tokenizer ? highlighter(doc.tokenizer) : []), lspC.reconfigure(hooks.lsp(doc))]
export function reconfigure() { if (view && shown) view.dispatch({ effects: configure(shown) }) }

const tokLang = new WeakMap<Doc, string>()
export async function colour(doc: Doc, force = false) {
  const l = doc.lang.peek()
  const key = `${l.id}:${l.scope ?? ''}`
  if (!force && tokLang.get(doc) === key) return
  tokLang.set(doc, key)
  const g = doc.state.doc.length > 3e7 ? null : await loadGrammar(l)
  if (tokLang.get(doc) !== key) return
  doc.tokenizer = g ? new Tokenizer(g, doc.state.doc) : null
  if (shown === doc) reconfigure()
}

/** Applies changes to a document whether or not it is the visible one. */
export function edit(doc: Doc, spec: TransactionSpec) {
  if (shown === doc && view) { view.dispatch(spec); return }
  const before = doc.state.doc
  const t = doc.state.update(spec)
  doc.state = t.state
  if (t.docChanged) {
    doc.tokenizer?.change(t.changes, before, t.state.doc)
    doc.version++
    doc.dirty.value = !t.state.doc.eq(doc.saved)
    for (const h of hooks.changed) h(doc, before)
  }
}
/** Replaces the whole text but only touches the part that differs, so the cursor and undo history survive. */
export function replaceText(doc: Doc, text: string) {
  const next = doc.state.toText(text)
  const a = doc.state.doc.toString(), b = next.toString()
  if (a === b) return
  let s = 0
  while (s < a.length && s < b.length && a[s] === b[s]) s++
  let e = 0
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++
  edit(doc, { changes: { from: s, to: a.length - e, insert: b.slice(s, b.length - e) }, userEvent: 'input.replace' })
}
export function goTo(line: number, col = 1, endCol?: number) {
  if (!view) return
  const l = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines)))
  const at = Math.min(l.to, l.from + col - 1), end = endCol ? Math.min(l.to, l.from + endCol - 1) : at
  view.dispatch({ selection: EditorSelection.single(at, end), effects: EditorView.scrollIntoView(at, { y: 'center' }) })
  view.focus()
}
export { tr }
