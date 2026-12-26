import data from '../generated/languages.json'

export interface Lang {
  id: string; name: string; grammar?: string; color?: string; ext: string[]; files: string[]; sh: string[]
  lc?: string; bc?: string[]
  /** Set for languages and grammars that come from an installed extension. */
  scope?: string
  brackets?: [string, string][]
}
const builtin = data.languages as unknown as Lang[]
const extMap = data.extMap as Record<string, string>
const contributed = new Map<string, Lang>()

export const plain: Lang = builtin.find((l) => l.id === 'plaintext')!
const byId = new Map(builtin.map((l) => [l.id, l]))
const byFile = new Map(builtin.flatMap((l) => l.files.map((f) => [f.toLowerCase(), l] as const)))
const alias: Record<string, string> = { shell: 'shellscript', sh: 'shellscript', bash: 'shellscript', docker: 'dockerfile', js: 'javascript', ts: 'typescript', py: 'python', jsx: 'javascriptreact', tsx: 'typescriptreact', text: 'plaintext', 'c++': 'cpp', 'c#': 'csharp', yml: 'yaml', md: 'markdown' }

export function language(id: string): Lang { return contributed.get(id) ?? byId.get(id) ?? byId.get(alias[id] ?? '') ?? plain }
export function allLanguages(): Lang[] {
  const m = new Map(builtin.map((l) => [l.id, l]))
  for (const [k, v] of contributed) m.set(k, v)
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name))
}
export function contribute(l: Partial<Lang> & { id: string }) {
  const old = contributed.get(l.id) ?? byId.get(l.id)
  const clean = Object.fromEntries(Object.entries(l).filter(([, v]) => v !== undefined)) as Partial<Lang>
  contributed.set(l.id, { name: l.id, sh: [], ...old, ...clean, id: l.id, ext: [...new Set([...(l.ext ?? []), ...(old?.ext ?? [])])], files: [...new Set([...(l.files ?? []), ...(old?.files ?? [])])] } as Lang)
}
export function clearContributed() { contributed.clear() }

export function detectLanguage(name: string, firstLine = ''): Lang {
  const n = name.toLowerCase()
  const exts: string[] = []
  for (let i = n.indexOf('.'); i >= 0; i = n.indexOf('.', i + 1)) exts.push(n.slice(i))
  for (const l of contributed.values()) if (l.files.some((f) => f.toLowerCase() === n)) return l
  if (byFile.has(n)) return language(byFile.get(n)!.id)
  if (n.startsWith('.env')) return language('dotenv')
  for (const e of exts) {
    // Only extensions a plugin added itself override the built-in choice.
    for (const l of contributed.values()) if (l.ext.includes(e) && (l.scope || !extMap[e])) return l
    if (extMap[e]) return language(extMap[e])
  }
  const bang = /^#!.*?([\w.+-]+)(?:\s+-\S+)*\s*$/.exec(firstLine.trim())
  if (bang) {
    const prog = bang[1]
    const l = builtin.find((x) => x.sh.includes(prog)) ?? builtin.find((x) => x.sh.includes(prog.replace(/[\d.]+$/, '')))
    if (l) return language(l.id)
  }
  if (/^<\?xml/.test(firstLine)) return language('xml')
  if (/^\s*<!doctype html/i.test(firstLine)) return language('html')
  return plain
}
