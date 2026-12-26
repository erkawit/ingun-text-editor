/** What Claude may do in the editor, and how each action is carried out. */
import type Anthropic from '@anthropic-ai/sdk'
import { platform } from '../platform'
import { folder, treeVersion } from '../state'
import { active, checkDisk, close, docs, open, save } from '../files'
import { replaceText } from '../editor/editor'
import { decode, detectEncoding } from '../editor/encoding'
import type { Doc } from '../editor/doc'
import { problemsOf } from '../problems'

export type ToolInput = Record<string, any>
export interface Change { path: string; before: string | null; after: string | null }
interface Def { tool: Anthropic.Beta.BetaTool; kind: 'read' | 'edit' | 'run'; types: Record<string, 'string' | 'number' | 'boolean'>; when?: () => boolean }

const def = (name: string, kind: Def['kind'], description: string, props: Record<string, [('string' | 'number' | 'boolean'), string]>, required: string[], when?: () => boolean): Def => ({
  kind, when, types: Object.fromEntries(Object.entries(props).map(([k, [t]]) => [k, t])),
  tool: { name, description, eager_input_streaming: true, input_schema: { type: 'object', properties: Object.fromEntries(Object.entries(props).map(([k, [type, d]]) => [k, { type, description: d }])), required, additionalProperties: false } },
})
const P: [('string'), string] = ['string', 'Path relative to the open folder, with forward slashes.']
export const TOOLS: Def[] = [
  def('list_files', 'read', 'List files under the open folder. Dependency and build folders are left out. Use it to learn the layout of a project.', { path: ['string', 'Subfolder to list. Leave out for the whole folder.'] }, []),
  def('read_file', 'read', 'Read a text file, including unsaved changes the person has made in the editor. Each line is prefixed with its number and a tab. Long files are cut at 2000 lines; use start_line to read on.', { path: P, start_line: ['number', 'First line to return, from 1.'], line_count: ['number', 'How many lines to return.'] }, ['path']),
  def('search_text', 'read', 'Search the text of every file in the folder. Returns path, line number and line.', { query: ['string', 'Text or regular expression.'], regex: ['boolean', 'Treat query as a regular expression.'], include: ['string', 'Only files matching this glob, e.g. "*.ts" or "src/**".'] }, ['query']),
  def('get_problems', 'read', 'Get the errors and warnings the editor currently shows for open files.', {}, []),
  def('edit_file', 'edit', 'Replace text in an existing file. old_text must match the file exactly, without the line-number prefix, and occur once unless replace_all is true. Read the file first.', { path: P, old_text: ['string', 'Exact text to replace.'], new_text: ['string', 'Replacement text.'], replace_all: ['boolean', 'Replace every occurrence.'] }, ['path', 'old_text', 'new_text']),
  def('write_file', 'edit', 'Create a file, or replace the whole content of an existing one. Missing folders are made. Prefer edit_file for changes to existing files.', { path: P, content: ['string', 'Full content of the file.'] }, ['path', 'content']),
  def('delete_file', 'edit', 'Delete a file. On a computer it goes to the trash.', { path: P }, ['path']),
  def('run_command', 'run', 'Run a shell command in the open folder and return its output and exit code. Use it to run tests, builds and tools. It has no input, so do not start interactive programs or servers that keep running.', { command: ['string', 'The command line.'], timeout_seconds: ['number', 'Stop after this long. Default 120, at most 600.'] }, ['command'], () => platform.caps.exec),
]
export const toolDef = (name: string) => TOOLS.find((t) => t.tool.name === name && (t.when?.() ?? true))
export const toolList = () => TOOLS.filter((t) => t.when?.() ?? true).map((t) => t.tool)

/** Streamed input can arrive cut short, so check it before acting on it. */
export function invalid(d: Def, input: unknown): string | null {
  if (!input || typeof input !== 'object') return 'Input is not an object'
  for (const r of d.tool.input_schema.required ?? []) if (!(r in input)) return `Missing ${r}`
  for (const [k, v] of Object.entries(input)) { if (!d.types[k]) return `Unknown field ${k}`; if (typeof v !== d.types[k]) return `${k} must be a ${d.types[k]}` }
  return null
}

const root = () => { const f = folder.peek(); if (!f) throw new Error('No folder is open. Ask the person to open one, or answer in the chat.'); return f.path }
const docAt = (path: string) => docs.peek().find((d) => d.path === path && d.kind === 'text')
async function find(rel: string) { const p = await platform.resolve(root(), rel); if (!p) throw new Error(`File not found: ${rel}`); return p }
async function textOf(path: string): Promise<string> {
  const d = docAt(path)
  if (d) return d.state.doc.toString()
  const b = await platform.read(path), enc = detectEncoding(b)
  if (!enc) throw new Error('This is a binary file')
  return decode(b, enc).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n')
}

export async function readTool(name: string, i: ToolInput): Promise<string> {
  if (name === 'list_files') {
    const base = i.path && i.path !== '.' ? await find(i.path) : root()
    const l = await platform.files(base, 2000)
    return l.length ? l.map((f) => f.rel).join('\n') + (l.length === 2000 ? '\n(more files not shown)' : '') : '(no files)'
  }
  if (name === 'read_file') {
    const lines = (await textOf(await find(i.path))).split('\n'), from = Math.max(1, i.start_line ?? 1), n = Math.min(i.line_count ?? 2000, 2000)
    const part = lines.slice(from - 1, from - 1 + n)
    return part.map((l, k) => `${from + k}\t${l.length > 4000 ? l.slice(0, 4000) + ' (line cut)' : l}`).join('\n') + (from - 1 + n < lines.length ? `\n(${lines.length - from + 1 - n} more lines)` : '')
  }
  if (name === 'search_text') {
    const h = await platform.search(root(), { query: i.query, regex: !!i.regex, caseSensitive: false, word: false, include: i.include, limit: 200 })
    return h.length ? h.map((x) => `${x.rel}:${x.line}: ${x.text.slice(0, 300)}`).join('\n') : 'No matches'
  }
  if (name === 'get_problems') {
    const out = docs.peek().filter((d) => d.kind === 'text').flatMap((d) => problemsOf(d.uri).map((p) => `${d.title.peek()}:${d.state.doc.lineAt(Math.min(p.from, d.state.doc.length)).number}: ${['error', 'warning', 'info', 'hint'][p.severity]}: ${p.message}`))
    return out.join('\n') || 'No problems reported for the open files'
  }
  throw new Error(`Unknown tool ${name}`)
}

/** Works out an edit without applying it, so that the person can see it first. */
export async function planEdit(name: string, i: ToolInput): Promise<Change> {
  const at = await platform.resolve(root(), i.path)
  const before = at ? await textOf(at) : null
  if (name === 'write_file') return { path: i.path, before, after: i.content.replace(/\r\n?/g, '\n') }
  if (before === null) throw new Error(`File not found: ${i.path}`)
  if (name === 'delete_file') return { path: i.path, before, after: null }
  const old = i.old_text.replace(/\r\n?/g, '\n'), next = i.new_text.replace(/\r\n?/g, '\n')
  if (!old) throw new Error('old_text is empty')
  const n = before.split(old).length - 1
  if (!n) throw new Error('old_text was not found in the file. Read the file again and copy the text exactly.')
  if (n > 1 && !i.replace_all) throw new Error(`old_text occurs ${n} times. Include more surrounding text, or set replace_all.`)
  return { path: i.path, before, after: i.replace_all ? before.split(old).join(next) : before.replace(old, () => next) }
}
/** Carries out a change. `expect` guards against overwriting something that changed since it was shown. */
export async function applyChange(c: Change, expect = true): Promise<void> {
  const at = await platform.resolve(root(), c.path)
  if (expect) { const now = at ? await textOf(at) : null; if (now !== c.before) throw new Error('The file changed since this edit was prepared. Read it again.') }
  if (c.after === null) {
    if (!at) return
    const d = docAt(at)
    await platform.remove(at)
    if (d) await close(d, true)
  } else {
    const path = at ?? (await platform.resolve(root(), c.path, true))!
    const d: Doc | null = docAt(path) ?? (await open({ path }, { background: !!active.peek() && active.peek()!.dirty.peek(), as: 'text' }))
    if (!d) throw new Error('Could not open the file')
    replaceText(d, c.after)
    if (!(await save(d, { auto: true }))) throw new Error('The file could not be saved because it changed on disk')
  }
  treeVersion.value++
}
export async function runTool(i: ToolInput): Promise<{ text: string; ok: boolean }> {
  const r = await platform.exec(i.command, root(), Math.min(Math.max(1, i.timeout_seconds ?? 120), 600) * 1000)
  await checkDisk(); treeVersion.value++
  // eslint-disable-next-line no-control-regex
  const out = r.output.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '')
  const cut = out.length > 30000 ? `${out.slice(0, 10000)}\n(${out.length - 30000} characters left out)\n${out.slice(-20000)}` : out
  return { ok: r.code === 0, text: `${cut}\n${r.timedOut ? 'Stopped: time limit reached' : `Exit code ${r.code}`}`.trim() }
}
