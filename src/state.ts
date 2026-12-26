import { effect, signal } from '@preact/signals'
import type { Entry, UpdateState } from './platform/types'

export interface Settings {
  language: 'th' | 'en'
  theme: string
  followSystem: boolean
  iconTheme: string
  fontSize: number
  fontFamily: string
  lineHeight: number
  tabSize: number
  insertSpaces: boolean
  wordWrap: boolean
  lineNumbers: boolean
  whitespace: boolean
  autoSave: 'off' | 'delay' | 'blur'
  formatOnSave: boolean
  trimWhitespace: boolean
  finalNewline: boolean
  symbolBar: boolean
  checkUpdates: boolean
  languageServers: boolean
  claudeModel: string
  claudeEffort: 'low' | 'medium' | 'high'
  claudeMode: 'ask' | 'auto' | 'plan'
  keys: Record<string, string>
  /** Values for settings that extensions define, e.g. "prettier.semi". */
  extensions: Record<string, unknown>
}
export const defaults: Settings = {
  language: 'th', theme: 'ingun-night', followSystem: false, iconTheme: '', fontSize: 14, fontFamily: '', lineHeight: 1.6, tabSize: 2, insertSpaces: true,
  wordWrap: false, lineNumbers: true, whitespace: false, autoSave: 'off', formatOnSave: false, trimWhitespace: false, finalNewline: false,
  symbolBar: true, checkUpdates: true, languageServers: true, claudeModel: 'claude-opus-5-6', claudeEffort: 'medium', claudeMode: 'ask', keys: {}, extensions: {},
}

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback } catch { return fallback }
}
export function store(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}
export { load }

export const settings = signal<Settings>({ ...defaults, ...load<Partial<Settings>>('settings', {}) })
export function set<K extends keyof Settings>(key: K, value: Settings[K]) { settings.value = { ...settings.value, [key]: value } }
effect(() => { store('settings', settings.value) })

/** Interface text, Thai first. Reading it in a component keeps the component in step with the language. */
export const tr = (th: string, en: string) => (settings.value.language === 'th' ? th : en)

export type View = 'files' | 'search' | 'extensions' | 'claude' | 'settings'
export const folder = signal<Entry | null>(load('folder', null))
export const recent = signal<Entry[]>(load('recent', []))
effect(() => { store('folder', folder.value) })
effect(() => { store('recent', recent.value) })
export function addRecent(e: Entry) { recent.value = [e, ...recent.value.filter((r) => r.path !== e.path)].slice(0, 12) }

export const view = signal<View | null>(load('view', 'files'))
export const claudeOpen = signal<boolean>(load('claudeOpen', false))
effect(() => { store('view', view.value) })
effect(() => { store('claudeOpen', claudeOpen.value) })
export const narrow = signal(innerWidth < 760)
addEventListener('resize', () => { narrow.value = innerWidth < 760 })

export const bottom = signal<'terminal' | 'problems' | 'output' | null>(null)
export const treeVersion = signal(0)
export const update = signal<UpdateState>({ state: 'idle' })
export const cursor = signal({ line: 1, col: 1, selected: 0 })
export const statusItems = signal<{ id: string; text: string; tooltip?: string; command?: string; args?: unknown[] }[]>([])
export const output = signal<{ name: string; text: string }[]>([])
export function log(name: string, text: string) {
  const all = output.value.slice()
  const i = all.findIndex((o) => o.name === name)
  if (i < 0) all.push({ name, text }); else all[i] = { name, text: (all[i].text + text).slice(-200000) }
  output.value = all
}

// --- questions and messages --------------------------------------------------
export interface Toast { id: number; kind: 'info' | 'warn' | 'error'; text: string; actions: string[]; done: (a?: string) => void }
export const toasts = signal<Toast[]>([])
let nextId = 1
export function toast(text: string, kind: Toast['kind'] = 'info', actions: string[] = []): Promise<string | undefined> {
  return new Promise((resolve) => {
    const id = nextId++
    const done = (a?: string) => { toasts.value = toasts.value.filter((t) => t.id !== id); resolve(a) }
    toasts.value = [...toasts.value.slice(-3), { id, kind, text, actions, done }]
    if (!actions.length) setTimeout(done, kind === 'error' ? 9000 : 4500)
  })
}
export const fail = (e: unknown) => { console.error(e); void toast(e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(e), 'error') }

export interface Dialog { title: string; body?: string; input?: string; password?: boolean; buttons: { label: string; value: string; primary?: boolean; danger?: boolean }[]; done: (v: string | null, input?: string) => void }
export const dialog = signal<Dialog | null>(null)
export function ask(title: string, body: string, buttons: Dialog['buttons']): Promise<string | null> {
  return new Promise((res) => { dialog.value?.done(null); dialog.value = { title, body, buttons, done: (v) => { dialog.value = null; res(v) } } })
}
export function prompt(title: string, initial = '', opts: { body?: string; password?: boolean; ok?: string } = {}): Promise<string | null> {
  return new Promise((res) => {
    dialog.value?.done(null)
    dialog.value = {
      title, body: opts.body, input: initial, password: opts.password,
      buttons: [{ label: opts.ok ?? tr('ตกลง', 'OK'), value: 'ok', primary: true }],
      done: (v, input) => { dialog.value = null; res(v === 'ok' ? (input ?? '') : null) },
    }
  })
}

export interface PickItem { label: string; detail?: string; hint?: string; value: unknown; search?: string; preview?: () => void }
export interface Picker { placeholder: string; items: PickItem[]; mode?: 'files' | 'commands' | 'line' | 'list'; many?: boolean; initial?: string; done: (v: PickItem | PickItem[] | null, text: string) => void }
export const picker = signal<Picker | null>(null)
export function pick(placeholder: string, items: PickItem[], initial?: string): Promise<PickItem | null> {
  return new Promise((res) => { picker.value?.done(null, ''); picker.value = { placeholder, items, initial, mode: 'list', done: (v) => { picker.value = null; res(v as PickItem | null) } } })
}
export function pickMany(placeholder: string, items: PickItem[]): Promise<PickItem[] | null> {
  return new Promise((res) => { picker.value?.done(null, ''); picker.value = { placeholder, items, many: true, mode: 'list', done: (v) => { picker.value = null; res(v as PickItem[] | null) } } })
}
