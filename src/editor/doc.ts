import { signal, type Signal } from '@preact/signals'
import type { EditorState, Text } from '@codemirror/state'
import type { Eol } from './encoding'
import type { Lang } from './languages'
import type { Tokenizer } from './textmate'

let next = 1
export type Kind = 'text' | 'hex' | 'image' | 'diff' | 'markdown' | 'extension' | 'settings'

/** One open tab. */
export class Doc {
  id = `d${next++}`
  dirty = signal(false)
  lang: Signal<Lang>
  encoding = signal('utf-8')
  eol: Signal<Eol> = signal('\n')
  title: Signal<string>
  changedOnDisk = signal(false)
  /** Text tabs */
  state!: EditorState
  saved!: Text
  tokenizer: Tokenizer | null = null
  scroll: unknown = null
  version = 1
  /** Hex and image tabs */
  bytes: Signal<Uint8Array> = signal(new Uint8Array())
  mtime = 0
  /** Diff, preview and extension tabs */
  data: any = null
  constructor(public kind: Kind, public path: string | null, name: string, lang: Lang) {
    this.title = signal(name)
    this.lang = signal(lang)
  }
  get text() { return this.state.doc }
  get uri(): string {
    if (!this.path) return `untitled:${encodeURIComponent(this.title.value)}`
    return pathToUri(this.path)
  }
}

export function pathToUri(p: string): string {
  if (/^content:|^untitled:/.test(p)) return p
  const s = p.replace(/\\/g, '/')
  return 'file://' + (s.startsWith('/') ? '' : '/') + s.split('/').map(encodeURIComponent).join('/').replace(/^(\/?)([a-zA-Z])%3A/, (_, a, d) => `${a}${d.toUpperCase()}:`)
}
/** Servers spell the same address differently (c%3A for C:), so bring theirs to our spelling. */
export const sameUris = (json: string) => json.replace(/"(file:\/\/[^"\\]*)"/g, (all, u) => { try { return `"${pathToUri(uriToPath(u))}"` } catch { return all } })
export function uriToPath(uri: string): string {
  if (!uri.startsWith('file:')) return uri
  let p = decodeURIComponent(uri.replace(/^file:\/\//, ''))
  if (/^\/[a-zA-Z]:/.test(p)) p = p[1].toUpperCase() + p.slice(2).replace(/\//g, '\\')
  return p
}
