import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { dialog, folder, picker, toasts, tr, type PickItem } from '../state'
import { commandList, commandsVersion, keyLabel, keyOf, titleOf, exec } from '../commands'
import { platform } from '../platform'
import { docs, open } from '../files'
import { goTo } from '../editor/editor'
import { FileIcon } from './fileicon'
import { fail } from '../state'

/** Subsequence match that favours word starts and runs. */
export function fuzzy(q: string, s: string): { score: number; at: number[] } | null {
  if (!q) return { score: 0, at: [] }
  const a = q.toLowerCase().replace(/\s+/g, ''), b = s.toLowerCase(), at: number[] = []
  const whole = b.indexOf(q.toLowerCase())
  if (whole >= 0) return { score: 100 - whole * 0.1 - s.length * 0.01 + (whole === 0 || /[\W_]/.test(s[whole - 1]) ? 20 : 0), at: Array.from({ length: q.length }, (_, i) => whole + i) }
  let score = 0, j = 0
  for (let i = 0; i < b.length && j < a.length; i++) if (b[i] === a[j]) { score += (at.at(-1) === i - 1 ? 5 : 1) + (i === 0 || /[\W_]/.test(b[i - 1]) ? 4 : 0); at.push(i); j++ }
  return j === a.length ? { score: score - s.length * 0.01, at } : null
}
const Marked = ({ text, at }: { text: string; at: number[] }) => { const set = new Set(at); return <span>{[...text].map((c, i) => (set.has(i) ? <b key={i}>{c}</b> : c))}</span> }

let fileCache: { root: string; at: number; list: PickItem[] } | null = null
export function openPicker(mode: 'files' | 'commands' | 'line') {
  picker.peek()?.done(null, '')
  const initial = mode === 'commands' ? '>' : mode === 'line' ? ':' : ''
  picker.value = { placeholder: tr('พิมพ์ชื่อไฟล์  •  > คำสั่ง  •  : เลขบรรทัด', 'File name  •  > for commands  •  : for a line number'), items: [], mode, initial, done: () => { picker.value = null } }
}

export function Picker() {
  const p = picker.value
  const [q, setQ] = useState(''), [i, setI] = useState(0), [files, setFiles] = useState<PickItem[]>([]), [marked, setMarked] = useState<Set<PickItem>>(new Set())
  const list = useRef<HTMLDivElement>(null), box = useRef<HTMLInputElement>(null)
  // Before paint, so that nothing typed right after opening is lost.
  useLayoutEffect(() => {
    if (!p) return
    const back = document.activeElement as HTMLElement | null
    setQ(p.initial && p.mode !== 'list' ? p.initial : ''); setI(0); setMarked(new Set())
    box.current?.focus()
    if (p.mode === 'files' || p.mode === 'commands') {
      const f = folder.peek(), opened = docs.peek().filter((d) => d.path).map((d) => ({ label: d.title.peek(), detail: '', value: { path: d.path!, name: d.title.peek() } }))
      if (!f) setFiles(opened)
      else {
        if (fileCache?.root === f.path) setFiles(fileCache.list)
        if (!fileCache || fileCache.root !== f.path || Date.now() - fileCache.at > 3000) platform.files(f.path, 20000).then((l) => { fileCache = { root: f.path, at: Date.now(), list: l.map((x) => { const n = x.rel.split('/').pop()!; return { label: n, detail: x.rel.slice(0, -n.length - 1), value: { path: x.path, name: n }, search: x.rel } }) }; setFiles(fileCache.list) }, fail)
      }
    }
    return () => { setTimeout(() => { if (!picker.peek() && !dialog.peek() && back?.isConnected && document.activeElement === document.body) back.focus() }) }
  }, [p])
  commandsVersion.value
  const cmds = q.startsWith('>'), line = q.startsWith(':')
  const rows = useMemo(() => {
    if (!p || line) return []
    const needle = (cmds ? q.slice(1) : q).trim()
    const src: PickItem[] = p.mode === 'list' ? p.items : cmds ? commandList().filter((c) => !c.hidden && (!c.when || c.when())).map((c) => ({ label: titleOf(c), hint: keyLabel(keyOf(c)), value: c.id, search: `${c.title[0]} ${c.title[1]}` })) : files
    if (!needle) return src.slice(0, 200).map((item) => ({ item, at: [] as number[] }))
    const out: { item: PickItem; at: number[]; score: number }[] = []
    for (const item of src) {
      const a = fuzzy(needle, item.label), b = a ? null : fuzzy(needle, item.search ?? `${item.label} ${item.detail ?? ''}`)
      if (a || b) out.push({ item, at: a?.at ?? [], score: a ? a.score + 10 : b!.score })
    }
    return out.sort((x, y) => y.score - x.score).slice(0, 200)
  }, [p, q, files, commandsVersion.value])
  useEffect(() => { list.current?.children[i]?.scrollIntoView({ block: 'nearest' }); rows[i]?.item.preview?.() }, [i, rows])
  if (!p) return null
  const choose = (it?: PickItem) => {
    if (p.many) { p.done([...marked], q); return }
    if (p.mode === 'list') { if (it) p.done(it, q); return }
    p.done(null, q)
    if (line) { const [l, c] = q.slice(1).split(/[:,]/).map(Number); if (l) goTo(l, c || 1) } else if (it) { if (cmds) exec(it.value as string); else open(it.value as any).catch(fail) }
  }
  const toggle = (it: PickItem) => { const s = new Set(marked); s.has(it) ? s.delete(it) : s.add(it); setMarked(s) }
  return <div class="shade top" onPointerDown={(e) => { if (e.target === e.currentTarget) p.done(null, q) }}>
    <div class="picker" role="dialog" aria-label={p.placeholder}>
      <input ref={box} value={q} placeholder={p.placeholder} role="combobox" aria-expanded="true" aria-controls="picker-list" aria-activedescendant={`pick-${i}`} spellcheck={false} autocapitalize="off"
        onInput={(e) => { setQ(e.currentTarget.value); setI(0) }}
        onKeyDown={(e) => {
          if (e.isComposing) return
          if (e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % Math.max(1, rows.length)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((i - 1 + rows.length) % Math.max(1, rows.length)) }
          else if (e.key === 'Enter') { e.preventDefault(); choose(rows[i]?.item) } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); p.done(null, q) } else if (e.key === ' ' && p.many && rows[i] && !q) { e.preventDefault(); toggle(rows[i].item) }
        }} />
      <div class="picks" id="picker-list" role="listbox" ref={list}>{rows.map(({ item, at }, n) => <button key={n} id={`pick-${n}`} role="option" tabIndex={-1} aria-selected={n === i} class={n === i ? 'on' : ''} onPointerMove={() => { if (n !== i) setI(n) }} onClick={() => (p.many ? toggle(item) : choose(item))}>
        {p.many && <span class="tick">{marked.has(item) ? '✓' : ''}</span>}{p.mode !== 'list' && !cmds && <FileIcon name={item.label} />}<Marked text={item.label} at={at} />{item.detail && <small>{item.detail}</small>}{item.hint && <kbd>{item.hint}</kbd>}</button>)}</div>
      {!rows.length && <p class="hint">{line ? tr('พิมพ์เลขบรรทัดแล้วกด Enter', 'Type a line number and press Enter') : tr('ไม่พบรายการที่ตรงกัน', 'Nothing matches')}</p>}
      {p.many && <footer><button class="primary" onClick={() => choose()}>{tr('ตกลง', 'OK')}</button></footer>}
    </div>
  </div>
}

export function Dialog() {
  const d = dialog.value
  const [v, setV] = useState('')
  const box = useRef<HTMLInputElement>(null), main = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (!d) return
    const back = document.activeElement as HTMLElement | null
    setV(d.input ?? '')
    setTimeout(() => { const b = box.current; if (b) { b.focus(); const dot = b.value.lastIndexOf('.'); b.setSelectionRange(0, dot > 0 ? dot : b.value.length) } else main.current?.focus() })
    return () => { if (back?.isConnected) back.focus() }
  }, [d])
  if (!d) return null
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); d.done(null) } }
  return <div class="shade" role="dialog" aria-modal="true" aria-label={d.title} onKeyDown={esc}>
    <form class="dialog" onSubmit={(e) => { e.preventDefault(); d.done((d.buttons.find((b) => b.primary) ?? d.buttons[0]).value, v) }}>
      <h2>{d.title}</h2>{d.body && <p>{d.body}</p>}
      {d.input !== undefined && <input ref={box} {...({ type: d.password ? 'password' : 'text' } as object)} value={v} onInput={(e) => setV(e.currentTarget.value)} aria-label={d.title} spellcheck={false} autocapitalize="off" autocomplete="off" />}
      <footer>{d.input !== undefined && <button type="button" onClick={() => d.done(null)}>{tr('ยกเลิก', 'Cancel')}</button>}
        {[...d.buttons].reverse().map((b) => <button key={b.value} type={d.input !== undefined ? 'submit' : 'button'} ref={b.primary ? main : undefined} class={b.primary ? 'primary' : b.danger ? 'danger' : ''} onClick={d.input !== undefined ? undefined : () => d.done(b.value || null, v)}>{b.label}</button>)}</footer>
    </form>
  </div>
}

export function Toasts() {
  return <div class="toasts" role="status">{toasts.value.map((t) => <div key={t.id} class={`toast ${t.kind}`}><p>{t.text}</p>
    <div>{t.actions.map((a) => <button key={a} class="primary" onClick={() => t.done(a)}>{a}</button>)}<button onClick={() => t.done()}>{tr('ปิด', 'Close')}</button></div></div>)}</div>
}
