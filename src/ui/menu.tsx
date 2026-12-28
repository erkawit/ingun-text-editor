import { signal } from '@preact/signals'
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'
import { narrow } from '../state'
import { Icon } from './icons'

export interface MenuItem { label: string; run?: () => unknown; danger?: boolean; hint?: string; line?: boolean; checked?: boolean; disabled?: boolean; icon?: string }
const menu = signal<{ x: number; y: number; items: MenuItem[] } | null>(null)
export function menuAt(e: MouseEvent, items: MenuItem[], below = false) {
  const r = below ? (e.currentTarget as HTMLElement).getBoundingClientRect() : null
  const at = { x: r ? r.left : e.clientX, y: r ? r.bottom + 4 : e.clientY, items }
  setTimeout(() => { menu.value = at })
}
export const menuOpen = () => { const o = !!menu.peek(); menu.value = null; return o }
export function Menu() {
  const m = menu.value, ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!m || !el) return
    if (narrow.peek()) { el.focus(); return }
    el.style.left = `${Math.max(4, Math.min(m.x, innerWidth - el.offsetWidth - 6))}px`
    el.style.top = `${Math.max(4, Math.min(m.y, innerHeight - el.offsetHeight - 6))}px`
    el.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
  }, [m])
  useEffect(() => {
    if (!m) return
    const back = document.activeElement as HTMLElement | null
    const off = (e: Event) => { if (!ref.current?.contains(e.target as Node)) menu.value = null }
    addEventListener('pointerdown', off, true); addEventListener('blur', off)
    return () => { removeEventListener('pointerdown', off, true); removeEventListener('blur', off); back?.isConnected && back.focus?.() }
  }, [m])
  if (!m) return null
  const move = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { menu.value = null; return }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const all = [...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')], i = all.indexOf(document.activeElement as HTMLElement)
    all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
  }
  // Phones get a sheet at the bottom, within reach of the thumb, without the items that do nothing now.
  const sheet = narrow.value, items = sheet ? m.items.filter((i) => !i.disabled).filter((i, n, all) => !i.line || (n > 0 && n < all.length - 1 && !all[n - 1].line)) : m.items
  return <>{sheet && <div class="menu-shade" />}<div class={`menu${sheet ? ' sheet' : ''}${sheet && items.length > 7 ? ' two' : ''}`} role="menu" tabIndex={-1} ref={ref} onKeyDown={move}>{items.map((i, n) => i.line ? <hr key={n} /> : <button key={n} role="menuitem" disabled={i.disabled} class={i.danger ? 'danger' : ''} onClick={() => { menu.value = null; void i.run?.() }}>
    <span class="tick">{i.checked ? '✓' : i.icon ? <Icon name={i.icon} size={sheet ? 20 : 15} /> : ''}</span><span>{i.label}</span>{i.hint && <kbd>{i.hint}</kbd>}</button>)}</div></>
}
