import { signal } from '@preact/signals'
import { fail, settings, tr } from './state'
import { platform } from './platform'

export interface Command { id: string; title: [string, string]; run: (...args: any[]) => unknown; key?: string; group?: string; hidden?: boolean; when?: () => boolean; source?: string }
const all = new Map<string, Command>()
export const commandsVersion = signal(0)

export function register(...cmds: Command[]) { for (const c of cmds) all.set(c.id, c); commandsVersion.value++ }
export function unregister(id: string) { all.delete(id); commandsVersion.value++ }
export const command = (id: string) => all.get(id)
export const commandList = () => [...all.values()]
export const titleOf = (c: Command) => tr(...c.title)

export async function run(id: string, ...args: unknown[]): Promise<unknown> {
  const c = all.get(id)
  if (!c) throw new Error(tr(`ไม่พบคำสั่ง ${id}`, `Command not found: ${id}`))
  return c.run(...args)
}
export const exec = (id: string, ...args: unknown[]) => { run(id, ...args).catch(fail) }

const isMac = platform.os === 'mac'
const names: Record<string, string> = isMac
  ? { mod: '⌘', ctrl: '⌃', alt: '⌥', shift: '⇧' }
  : { mod: 'Ctrl', ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift' }
export function keyLabel(key?: string): string {
  if (!key) return ''
  return key.split(' ').map((k) => k.split('+').map((p) => names[p] ?? ({ arrowup: '↑', arrowdown: '↓', escape: 'Esc', enter: 'Enter', '`': '`' }[p] ?? p.toUpperCase())).join(isMac ? '' : '+')).join(' ')
}
export function keyOf(c: Command) { const k = settings.value.keys[c.id]; return k === undefined ? c.key : k || undefined }

export function eventKey(e: KeyboardEvent): string {
  const mod = isMac ? e.metaKey : e.ctrlKey
  // The physical key keeps shortcuts working while a Thai keyboard layout is active.
  let k = e.key.toLowerCase()
  if (/^Key[A-Z]$/.test(e.code)) k = e.code.slice(3).toLowerCase()
  else if (/^Digit\d$/.test(e.code)) k = e.code.slice(5)
  else k = { Backquote: '`', Minus: '-', Equal: '=', Slash: '/', Backslash: '\\', Comma: ',', Period: '.', BracketLeft: '[', BracketRight: ']', Space: 'space' }[e.code] ?? k
  return `${mod ? 'mod+' : ''}${isMac && e.ctrlKey ? 'ctrl+' : ''}${e.altKey ? 'alt+' : ''}${e.shiftKey ? 'shift+' : ''}${k}`
}
export const normalKey = (k: string) => k.toLowerCase().trim().split(/\s+/).map((s) => {
  const parts = s.split('+').map((p) => ({ cmd: 'mod', command: 'mod', meta: 'mod', ctrl: isMac ? 'ctrl' : 'mod', control: 'mod', option: 'alt' }[p] ?? p))
  const last = parts.pop()
  return [...['mod', 'ctrl', 'alt', 'shift'].filter((m) => parts.includes(m)), last].join('+')
}).join(' ')

let chord = ''
window.addEventListener('keydown', (e: KeyboardEvent) => {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key) || e.isComposing) return
  const target = e.target as HTMLElement
  if (target.closest?.('[data-capture-keys]')) return
  const k = eventKey(e)
  const full = chord ? `${chord} ${k}` : k
  let prefix = false
  for (const c of all.values()) {
    const key = keyOf(c)
    if (!key) continue
    if (key === full) {
      if (c.when && !c.when()) continue
      e.preventDefault(); e.stopPropagation(); chord = ''
      exec(c.id)
      return
    }
    if (key.startsWith(full + ' ')) prefix = true
  }
  if (prefix) { chord = full; e.preventDefault(); e.stopPropagation(); setTimeout(() => { chord = '' }, 1500) } else chord = ''
}, true)
