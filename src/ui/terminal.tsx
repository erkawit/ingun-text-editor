import { signal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import { Terminal as XTerm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import { platform, type Terminal } from '../platform'
import { bottom, fail, folder, settings, tr } from '../state'
import { themeColors } from '../themes'
import { Icon } from './icons'

interface Term { id: number; title: string; x: XTerm; fit: FitAddon; pty: Terminal | null; el: HTMLDivElement }
const terms = signal<Term[]>([]), current = signal(0)
let next = 1

const palette = () => {
  const p = themeColors.peek(), t: Record<string, string> = { background: p.panel, foreground: p.fg, cursor: p.caret, selectionBackground: p.sel }
  for (const n of ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']) { if (p[`t-${n}`]) t[n] = p[`t-${n}`]; const B = n[0].toUpperCase() + n.slice(1); if (p[`t-bright${B}`]) t[`bright${B}`] = p[`t-bright${B}`] }
  return t
}
export async function newTerminal(command?: string): Promise<Term> {
  const s = settings.peek()
  const x = new XTerm({ fontFamily: '"JetBrains Mono Variable", "Anuphan Variable", monospace', fontSize: Math.max(11, s.fontSize - 1), theme: palette(), cursorBlink: true, allowProposedApi: true, scrollback: 5000 })
  const fit = new FitAddon()
  x.loadAddon(fit)
  const el = document.createElement('div')
  el.className = 'term'
  const t: Term = { id: next++, title: command?.split(' ')[0] || tr('เทอร์มินัล', 'Terminal'), x, fit, pty: null, el }
  terms.value = [...terms.peek(), t]; current.value = t.id
  bottom.value = 'terminal'
  try {
    t.pty = await platform.terminal(folder.peek()?.path ?? null, x.cols, x.rows, command)
    t.pty.onData((d) => x.write(d)); t.pty.onExit(() => kill(t)); x.onData((d) => t.pty?.write(d)); x.onResize(({ cols, rows }) => t.pty?.resize(cols, rows))
    t.pty.resize(x.cols, x.rows)
  } catch (e) { kill(t); fail(e) }
  return t
}
function kill(t: Term) { t.pty?.kill(); t.x.dispose(); terms.value = terms.peek().filter((x) => x !== t); if (current.peek() === t.id) current.value = terms.peek().at(-1)?.id ?? 0; if (!terms.peek().length && bottom.peek() === 'terminal') bottom.value = null }
export async function sendToTerminal(text: string) { const t = terms.peek().find((x) => x.id === current.peek()); if (t) { bottom.value = 'terminal'; t.pty?.write(text + '\r') } else await newTerminal(text) }

export function TerminalPanel() {
  const host = useRef<HTMLDivElement>(null)
  const t = terms.value.find((x) => x.id === current.value)
  useEffect(() => { if (!terms.peek().length) void newTerminal() }, [])
  useEffect(() => {
    if (!t || !host.current) return
    host.current.replaceChildren(t.el)
    if (!t.x.element) t.x.open(t.el)
    const fit = () => { try { t.fit.fit() } catch { /* hidden */ } }
    const ro = new ResizeObserver(fit)
    ro.observe(host.current); fit(); t.x.focus()
    return () => ro.disconnect()
  }, [t])
  useEffect(() => { for (const x of terms.peek()) x.x.options.theme = palette() }, [themeColors.value])
  return <div class="terms"><div class="term-host" ref={host} data-capture-keys={undefined} />
    <div class="term-list">{terms.value.map((x) => <div key={x.id} class={x.id === current.value ? 'on' : ''}><button onClick={() => { current.value = x.id }}>{x.title}</button><button class="ib" title={tr('ปิดเทอร์มินัล', 'Close terminal')} onClick={() => kill(x)}><Icon name="close" size={12} /></button></div>)}
      <button class="add" onClick={() => void newTerminal()}><Icon name="plus" size={14} />{tr('เพิ่ม', 'New')}</button></div></div>
}
