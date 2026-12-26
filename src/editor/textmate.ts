import { INITIAL, Registry, type IGrammar, type IRawGrammar, type StateStack } from 'vscode-textmate'
import { createOnigScanner, createOnigString, loadWASM } from 'vscode-oniguruma'
import onigUrl from 'vscode-oniguruma/release/onig.wasm?url'
import { Annotation, RangeSetBuilder, type ChangeSet, type Text } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, type DecorationSet, type ViewUpdate } from '@codemirror/view'
import index from '../generated/grammars.json'
import type { Lang } from './languages'
import { genericGrammar, genericScope } from './generic'

const refresh = Annotation.define<boolean>()
const scopes = index.scopes as Record<string, string>
const injectTo = index.injectTo as Record<string, string[]>
/** Grammars from extensions win over the bundled ones. */
const extra = new Map<string, () => Promise<IRawGrammar | null>>()
const extraInjections = new Map<string, string[]>()
const generic = new Map<string, Lang>()

let registry: Registry | null = null
let currentTheme: { settings: any[] } = { settings: [] }

const onig = (async () => {
  await loadWASM(await (await fetch(onigUrl)).arrayBuffer())
  return { createOnigScanner, createOnigString }
})()

function make() {
  const r = new Registry({
    onigLib: onig,
    loadGrammar: async (scope) => {
      const ext = extra.get(scope)
      if (ext) return ext()
      if (generic.has(scope)) return genericGrammar(generic.get(scope)!) as unknown as IRawGrammar
      if (!scopes[scope]) return null
      const res = await fetch(`./grammars/${scopes[scope]}.json`)
      return res.ok ? res.json() : null
    },
    getInjections: (scope) => {
      const parts = scope.split('.')
      const out: string[] = []
      for (let i = 1; i <= parts.length; i++) {
        const s = parts.slice(0, i).join('.')
        out.push(...(injectTo[s] ?? []), ...(extraInjections.get(s) ?? []))
      }
      return out
    },
  })
  r.setTheme(currentTheme as any)
  return r
}

export function addGrammar(scope: string, load: () => Promise<IRawGrammar | null>, targets: string[] = []) {
  extra.set(scope, load)
  for (const t of targets) extraInjections.set(t, [...(extraInjections.get(t) ?? []), scope])
}
export function resetGrammars() { extra.clear(); extraInjections.clear(); registry = null }

/** Colour numbers inside tokens only make sense for the theme they were made with. */
let epoch = 0
export const themeHook = { changed: () => {} }

let styleEl: HTMLStyleElement | null = null
export function setTokenTheme(theme: { settings: any[] }) {
  currentTheme = theme
  registry ??= make()
  registry.setTheme(theme as any)
  const css = registry.getColorMap().map((c, i) => (c ? `.tk${i}{color:${c}}` : '')).join('')
  styleEl ??= document.head.appendChild(document.createElement('style'))
  styleEl.textContent = css + '.tki{font-style:italic}.tkb{font-weight:700}.tku{text-decoration:underline}.tks{text-decoration:line-through}'
  epoch++
  themeHook.changed()
}

export async function loadGrammar(l: Lang): Promise<IGrammar | null> {
  registry ??= make()
  let scope = l.scope
  if (!scope && l.grammar) scope = Object.keys(scopes).find((s) => scopes[s] === l.grammar)
  if (!scope) {
    if (l.id === 'plaintext' || (!l.lc && !l.bc)) return null
    scope = genericScope(l)
    generic.set(scope, l)
  }
  try { return await registry.loadGrammar(scope) } catch (e) { console.warn('grammar failed', scope, e); return null }
}

export const repaint = (view: EditorView) => view.dispatch({ annotations: refresh.of(true) })
interface LineTok { start: StateStack; end: StateStack; tokens: Uint32Array }
const MAX_LINE = 10000

/** Per-document token cache that survives switching tabs. */
export class Tokenizer {
  lines: (LineTok | null)[]
  /** Lines before this one are known to be up to date. */
  valid = 0
  private epoch = epoch
  constructor(public grammar: IGrammar, doc: Text) { this.lines = new Array(doc.lines).fill(null) }

  change(changes: ChangeSet, before: Text, after: Text) {
    const edits: { from: number; del: number; ins: number }[] = []
    changes.iterChanges((fa, ta, fb, tb) => {
      edits.push({ from: before.lineAt(fa).number - 1, del: before.lineAt(ta).number - before.lineAt(fa).number + 1, ins: after.lineAt(tb).number - after.lineAt(fb).number + 1 })
    }, true)
    for (const e of edits.reverse()) {
      const blank = new Array(e.ins).fill(null)
      if (e.ins < 5000) this.lines.splice(e.from, e.del, ...blank)
      else this.lines = [...this.lines.slice(0, e.from), ...blank, ...this.lines.slice(e.from + e.del)]
      this.valid = Math.min(this.valid, e.from)
    }
    if (this.lines.length !== after.lines) { this.lines = new Array(after.lines).fill(null); this.valid = 0 }
  }

  /** Tokenizes up to `to` (line index, exclusive). Returns false when time ran out. */
  run(doc: Text, to: number, budget: number): boolean {
    const stop = performance.now() + budget
    if (this.epoch !== epoch) { this.epoch = epoch; this.lines.fill(null); this.valid = 0 }
    let state: StateStack = this.valid ? this.lines[this.valid - 1]!.end : INITIAL
    while (this.valid < to) {
      const cur = this.lines[this.valid]
      if (cur && cur.start.equals(state)) state = cur.end
      else {
        const text = doc.line(this.valid + 1).text
        if (text.length > MAX_LINE) this.lines[this.valid] = { start: state, end: state, tokens: new Uint32Array(0) }
        else {
          const r = this.grammar.tokenizeLine2(text, state, 200)
          this.lines[this.valid] = { start: state, end: r.ruleStack, tokens: r.tokens }
          state = r.ruleStack
        }
        if (performance.now() > stop) { this.valid++; return this.valid >= to }
      }
      this.valid++
    }
    return true
  }
}

const marks = new Map<number, Decoration>()
function mark(meta: number): Decoration {
  const key = meta & 0x00fff800 // font style and foreground bits
  let d = marks.get(key)
  if (!d) {
    const style = (meta >>> 11) & 15
    const cls = `tk${(meta >>> 15) & 511}${style & 1 ? ' tki' : ''}${style & 2 ? ' tkb' : ''}${style & 4 ? ' tku' : ''}${style & 8 ? ' tks' : ''}`
    marks.set(key, (d = Decoration.mark({ class: cls })))
  }
  return d
}

export function highlighter(tok: Tokenizer) {
  return ViewPlugin.fromClass(class {
    decorations: DecorationSet = Decoration.none
    timer = 0
    constructor(view: EditorView) { this.build(view, 60) }
    update(u: ViewUpdate) {
      if (u.docChanged) tok.change(u.changes, u.startState.doc, u.state.doc)
      if (u.docChanged || u.viewportChanged || u.transactions.some((t) => t.annotation(refresh))) this.build(u.view, 25)
    }
    build(view: EditorView, budget: number) {
      const doc = view.state.doc
      const last = doc.lineAt(view.viewport.to).number
      const done = tok.run(doc, last, budget)
      const b = new RangeSetBuilder<Decoration>()
      for (const r of view.visibleRanges) {
        for (let n = doc.lineAt(r.from).number, end = doc.lineAt(r.to).number; n <= end; n++) {
          const t = tok.lines[n - 1]?.tokens
          if (!t) continue
          const line = doc.line(n)
          for (let i = 0; i < t.length; i += 2) {
            const from = line.from + t[i], to = i + 2 < t.length ? line.from + t[i + 2] : line.to
            if (to > from && to <= line.to) b.add(from, to, mark(t[i + 1]))
          }
        }
      }
      this.decorations = b.finish()
      if (!done) {
        clearTimeout(this.timer)
        this.timer = window.setTimeout(() => view.dispatch({ annotations: refresh.of(true) }), 10)
      }
    }
    destroy() { clearTimeout(this.timer) }
  }, { decorations: (v) => v.decorations })
}
