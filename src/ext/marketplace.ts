/** Open VSX, the open plugin registry. Microsoft's own marketplace only allows its own products. */
import { platform } from '../platform'

const API = 'https://open-vsx.org/api'
export interface MarketItem { id: string; namespace: string; name: string; title: string; description: string; version: string; downloads: number; rating?: number; icon?: string; download: string; sha256?: string; engines?: Record<string, string>; repository?: string; license?: string; verified?: boolean }

const text = new TextDecoder()
async function json(url: string) {
  const r = await platform.fetch(url)
  if (r.status !== 200) throw new Error(`Open VSX: HTTP ${r.status}`)
  return JSON.parse(text.decode(r.bytes))
}
const item = (e: any): MarketItem => ({
  id: `${e.namespace}.${e.name}`.toLowerCase(), namespace: e.namespace, name: e.name, title: e.displayName || e.name, description: e.description ?? '', version: e.version, downloads: e.downloadCount ?? 0,
  rating: e.averageRating, icon: e.files?.icon, download: e.files?.download, sha256: e.files?.sha256, engines: e.engines, repository: e.repository, license: e.license, verified: e.verified,
})
export async function searchMarket(query: string, category = ''): Promise<MarketItem[]> {
  const q = new URLSearchParams({ size: '40', sortBy: query ? 'relevance' : 'downloadCount', sortOrder: 'desc', ...(query && { query }), ...(category && { category }) })
  // An identifier such as "esbenp.prettier-vscode" is looked up as well; the search itself does not know those.
  const [found, exact] = await Promise.all([json(`${API}/-/search?${q}`), /^[\w-]+\.[\w-]+$/.test(query) ? details(query).catch(() => null) : null])
  const list: MarketItem[] = found.extensions.map(item)
  return exact ? [exact, ...list.filter((x) => x.id !== exact.id)] : list
}
export const details = async (id: string): Promise<MarketItem> => { const [ns, ...n] = id.split('.'); return item(await json(`${API}/${encodeURIComponent(ns)}/${encodeURIComponent(n.join('.'))}`)) }

export interface MarketDetails extends MarketItem { categories: string[]; reviews: number; updated?: string; homepage?: string; bugs?: string; manifest?: any; files: Record<string, string> }
/** Everything the plugin's own page shows, except the texts, which follow with readFile. */
export async function describe(id: string): Promise<MarketDetails> {
  const [ns, ...n] = id.split('.'), e = await json(`${API}/${encodeURIComponent(ns)}/${encodeURIComponent(n.join('.'))}`)
  const manifest = e.files?.manifest ? await json(e.files.manifest).catch(() => undefined) : undefined
  return { ...item(e), categories: e.categories ?? [], reviews: e.reviewCount ?? 0, updated: e.timestamp, homepage: e.homepage, bugs: e.bugs, manifest, files: e.files ?? {} }
}
export async function readFile(url: string) { const r = await platform.fetch(url); if (r.status !== 200) throw new Error(`Open VSX: HTTP ${r.status}`); return text.decode(r.bytes) }

export async function download(m: MarketItem, onProgress?: (got: number, total: number) => void): Promise<Uint8Array> {
  const r = await platform.fetch(m.download, onProgress)
  if (r.status !== 200) throw new Error(`Download failed: HTTP ${r.status}`)
  if (m.sha256) {
    const s = await platform.fetch(m.sha256)
    const want = s.status === 200 ? text.decode(s.bytes).trim().split(/\s/)[0].toLowerCase() : ''
    const got = [...new Uint8Array(await crypto.subtle.digest('SHA-256', r.bytes as BufferSource))].map((b) => b.toString(16).padStart(2, '0')).join('')
    if (want && want !== got) throw new Error('The download does not match its checksum')
  }
  return r.bytes
}
