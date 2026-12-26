/** Errors and warnings from every source, shown in the editor and the Problems panel. */
import { signal } from '@preact/signals'
import { setDiagnostics } from '@codemirror/lint'
import type { Doc } from './editor/doc'
import { docs, events } from './files'
import { shownDoc, view } from './editor/editor'

export interface Problem { from: number; to: number; message: string; severity: number; source?: string }
export const problems = signal<Map<string, Map<string, Problem[]>>>(new Map())

export function setProblems(source: string, uri: string, list: Problem[]) {
  const all = new Map(problems.peek())
  const m = new Map(all.get(uri))
  if (list.length) m.set(source, list); else m.delete(source)
  if (m.size) all.set(uri, m); else all.delete(uri)
  problems.value = all
  const d = shownDoc()
  if (d && d.uri === uri) paint(d)
}
export const problemsOf = (uri: string) => [...(problems.value.get(uri)?.values() ?? [])].flat()
export function paint(d: Doc) {
  if (!view || shownDoc() !== d) return
  const len = d.state.doc.length
  view.dispatch(setDiagnostics(view.state, problemsOf(d.uri).filter((p) => p.from <= len).map((p) => ({ from: p.from, to: Math.min(len, Math.max(p.to, p.from)), message: p.message, severity: (['error', 'warning', 'info', 'hint'] as const)[p.severity] ?? 'info', source: p.source })).sort((a, b) => a.from - b.from)))
}
events.activated.push((d) => { if (d?.kind === 'text') queueMicrotask(() => paint(d)) })
events.closed.push((d) => { const u = d.uri; if (!docs.peek().some((x) => x.uri === u)) { const all = new Map(problems.peek()); if (all.delete(u)) problems.value = all } })
