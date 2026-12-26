import type { Entry, SearchHit, SearchOptions } from './types'

export const SKIP = new Set(['node_modules', '.git', '.svn', '.hg', 'dist', 'build', '.gradle', '__pycache__', '.venv', 'target', '.next', '.cache'])

export async function walk(list: (p: string) => Promise<Entry[]>, root: string, limit: number): Promise<{ path: string; rel: string }[]> {
  const out: { path: string; rel: string }[] = []
  const queue: { path: string; rel: string }[] = [{ path: root, rel: '' }]
  while (queue.length && out.length < limit) {
    const d = queue.shift()!
    for (const e of await list(d.path).catch(() => [])) {
      const rel = d.rel ? `${d.rel}/${e.name}` : e.name
      if (e.dir) { if (!SKIP.has(e.name)) queue.push({ path: e.path, rel }) }
      else if (out.length < limit) out.push({ path: e.path, rel })
    }
  }
  return out
}

export function matcher(o: SearchOptions): RegExp {
  let src = o.regex ? o.query : o.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (o.word) src = `(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`
  return new RegExp(src, `gu${o.caseSensitive ? '' : 'i'}`)
}

export function globToRegExp(glob: string): RegExp {
  const parts = glob.split(',').map((g) => g.trim()).filter(Boolean).map((g) => {
    const src = g.replace(/[.+^$()|[\]\\]/g, '\\$&').replace(/\{([^}]*)\}/g, (_, s) => `(?:${s.replace(/,/g, '|')})`)
      .replace(/\*\*\/?/g, '\0').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\0/g, '(?:.*/)?')
    return g.includes('/') ? `^${src}$` : `(?:^|/)${src}$`
  })
  return new RegExp(parts.join('|') || '.*', 'i')
}

export function searchText(text: string, file: { path: string; rel: string }, re: RegExp, limit: number): SearchHit[] {
  const hits: SearchHit[] = []
  const lines = text.split(/\r\n?|\n/)
  for (let i = 0; i < lines.length && hits.length < limit; i++) {
    const line = lines[i]
    if (line.length > 20000) continue
    re.lastIndex = 0
    for (let m = re.exec(line); m && hits.length < limit; m = re.exec(line)) {
      hits.push({ ...file, line: i + 1, text: line, start: m.index, end: m.index + m[0].length })
      if (!m[0]) re.lastIndex++
    }
  }
  return hits
}

export async function searchFiles(list: (p: string) => Promise<Entry[]>, read: (p: string) => Promise<Uint8Array>, root: string, o: SearchOptions): Promise<SearchHit[]> {
  const re = matcher(o)
  const inc = o.include ? globToRegExp(o.include) : null
  const out: SearchHit[] = []
  for (const f of await walk(list, root, 5000)) {
    if (out.length >= o.limit) break
    if (inc && !inc.test(f.rel)) continue
    const bytes = await read(f.path).catch(() => null)
    if (!bytes || bytes.length > 4e6 || bytes.subarray(0, 8000).includes(0)) continue
    out.push(...searchText(new TextDecoder().decode(bytes), f, re, o.limit - out.length))
  }
  return out
}

/** Splits a relative path, rejecting anything that could leave the folder. */
export function safeParts(rel: string): string[] {
  const parts = rel.replace(/\\/g, '/').split('/').filter((p) => p && p !== '.')
  if (/^([a-z]:|\/)/i.test(rel) || parts.includes('..')) throw new Error(`Path is outside the folder: ${rel}`)
  return parts
}
