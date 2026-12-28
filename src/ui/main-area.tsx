import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { platform } from '../platform'
import { cursor, fail, folder, narrow, recent, settings, statusItems, tr, update, view } from '../state'
import { activate, active, activeId, close, closeWhere, docs, open, openSpecial, reload, touched } from '../files'
import type { Doc } from '../editor/doc'
import { mount, reconfigure, show, view as ed } from '../editor/editor'
import { decode, ENCODINGS } from '../editor/encoding'
import { command, exec, keyLabel, keyOf } from '../commands'
import { problems } from '../problems'
import { Diff } from './diff'
import { FileIcon } from './fileicon'
import { Icon } from './icons'
import { markdown } from './markdown'
import { menuAt } from './menu'
import { PluginPage } from './plugins'
import { Recents } from './recents'
import { SettingsPage } from './settings'

export function Tabs() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [activeId.value, docs.value.length])
  const drop = (from: string, to: Doc) => { const l = docs.peek().slice(), a = l.findIndex((d) => d.id === from), b = l.indexOf(to); if (a >= 0 && a !== b) { const [x] = l.splice(a, 1); l.splice(b, 0, x); docs.value = l } }
  // The bar of a phone already names the only open file.
  if (narrow.value && docs.value.length < 2) return null
  return <div class="tabs" role="tablist" ref={ref} onWheel={(e) => { if (!e.deltaX) e.currentTarget.scrollLeft += e.deltaY }}>{docs.value.map((d) => { const on = d.id === activeId.value; return <div key={d.id} class={`tab${on ? ' on' : ''}`} draggable onDragStart={(e) => e.dataTransfer?.setData('tab', d.id)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const t = e.dataTransfer?.getData('tab'); if (t) { e.preventDefault(); e.stopPropagation(); drop(t, d) } }}
    onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); void close(d) } }} onContextMenu={(e) => { e.preventDefault(); menuAt(e, [{ label: tr('ปิด', 'Close'), run: () => close(d) }, { label: tr('ปิดแท็บอื่น', 'Close others'), run: () => closeWhere((x) => x !== d) }, { label: tr('ปิดทั้งหมด', 'Close all'), run: () => closeWhere(() => true) }, ...(d.path && platform.caps.reveal ? [{ label: tr('แสดงในโฟลเดอร์ของเครื่อง', 'Show in file manager'), run: () => platform.reveal(d.path!) }] : [])]) }}>
    <button role="tab" aria-selected={on} title={d.path ?? d.title.value} onClick={() => activate(d)}>{d.kind === 'settings' || d.kind === 'extension' ? <Icon name={d.kind === 'settings' ? 'settings' : 'plugin'} size={15} /> : <FileIcon name={d.title.value} />}<span>{d.title.value}</span></button>
    <button class={`x${d.dirty.value ? ' dirty' : ''}`} aria-label={d.dirty.value ? tr(`ปิด ${d.title.value} (ยังไม่บันทึก)`, `Close ${d.title.value} (unsaved)`) : tr(`ปิด ${d.title.value}`, `Close ${d.title.value}`)} onClick={() => void close(d)}><i /><Icon name="close" size={13} /></button></div> })}</div>
}

function Hex({ d }: { d: Doc }) {
  const b = d.bytes.value, W = narrow.value ? 8 : 16, H = 22
  const ref = useRef<HTMLDivElement>(null), [top, setTop] = useState(0), [h, setH] = useState(600), [sel, setSel] = useState(0), half = useRef('')
  const rows = Math.max(1, Math.ceil(b.length / W)), first = Math.max(0, Math.floor(top / H) - 5), n = Math.ceil(h / H) + 10
  // Very long files would exceed the tallest page a browser can lay out.
  const tall = Math.min(rows * H, 15e6), scale = tall < rows * H ? (rows * H - h) / (tall - h) : 1
  const start = scale > 1 ? Math.max(0, Math.floor((top * scale) / H)) : first
  useEffect(() => { const el = ref.current!; const ro = new ResizeObserver(() => setH(el.clientHeight)); ro.observe(el); return () => ro.disconnect() }, [])
  const key = (e: KeyboardEvent) => {
    const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -W, ArrowDown: W, PageUp: -W * 16, PageDown: W * 16 }[e.key]
    if (mv) { e.preventDefault(); half.current = ''; const s = Math.max(0, Math.min(b.length - 1, sel + mv)); setSel(s); const y = Math.floor(s / W) * H, el = ref.current!; if (scale === 1 && (y < el.scrollTop || y > el.scrollTop + h - H * 2)) el.scrollTop = y - h / 2; return }
    if (!/^[0-9a-f]$/i.test(e.key) || e.ctrlKey || e.metaKey || !b.length) return
    half.current += e.key
    if (half.current.length === 2) { const c = b.slice(); c[sel] = parseInt(half.current, 16); half.current = ''; d.bytes.value = c; d.dirty.value = true; setSel(Math.min(b.length - 1, sel + 1)); touched() }
  }
  return <div class="hexwrap"><p class="hint">{tr(`ไฟล์นี้ไม่ใช่ข้อความ จึงแสดงเป็นเลขฐานสิบหก (${b.length.toLocaleString()} ไบต์) คลิกที่ไบต์แล้วพิมพ์เลขสองตัวเพื่อแก้`, `This file isn’t text, so it is shown as hex (${b.length.toLocaleString()} bytes). Click a byte and type two digits to change it.`)} <button class="link" onClick={() => open({ path: d.path!, name: d.title.peek() }, { as: 'text' }).catch(fail)}>{tr('เปิดเป็นข้อความ', 'Open as text')}</button></p>
    <div class="hex" tabIndex={0} ref={ref} onScroll={(e) => setTop(e.currentTarget.scrollTop)} onKeyDown={key}><div style={{ height: `${tall}px`, position: 'relative' }}><div style={{ position: 'absolute', top: `${scale > 1 ? top : start * H}px`, left: 0 }}>{Array.from({ length: Math.min(n, rows - start) }, (_, r) => { const o = (start + r) * W, row = b.subarray(o, o + W); return <div class="hr" key={o} style={{ height: `${H}px` }}><s>{o.toString(16).padStart(8, '0')}</s><span onPointerDown={(e) => { const i = (e.target as HTMLElement).dataset.i; if (i) { setSel(Number(i)); half.current = '' } }}>{[...row].map((v, i) => <b key={i} data-i={o + i} class={o + i === sel ? 'on' : ''}>{v.toString(16).padStart(2, '0')}</b>)}</span><u>{[...row].map((v) => (v > 31 && v < 127 ? String.fromCharCode(v) : '·')).join('')}</u></div> })}</div></div></div></div>
}
function Picture({ d }: { d: Doc }) {
  const url = useMemo(() => URL.createObjectURL(new Blob([d.bytes.value as BlobPart], { type: { jpg: 'image/jpeg', ico: 'image/x-icon' }[d.title.peek().split('.').pop()!.toLowerCase()] ?? `image/${d.title.peek().split('.').pop()!.toLowerCase()}` })), [d.bytes.value])
  const [size, setSize] = useState('')
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  return <div class="pic"><img src={url} alt={d.title.value} onLoad={(e) => setSize(`${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight}`)} /><p class="hint">{size} • {(d.bytes.value.length / 1024).toFixed(1)} KB <button class="link" onClick={() => open({ path: d.path!, name: d.title.peek() }, { as: 'hex' }).catch(fail)}>{tr('ดูเป็นเลขฐานสิบหก', 'Open as hex')}</button></p></div>
}
function Preview({ d }: { d: Doc }) {
  const src = docs.value.find((x) => x.id === d.data.source), [html, setHtml] = useState('')
  useEffect(() => { let last = -1; const f = () => { if (src?.state && src.version !== last) { last = src.version; setHtml(markdown(src.state.doc.toString())) } }; f(); const t = setInterval(f, 500); return () => clearInterval(t) }, [src])
  return <div class="page scroll"><article class="page-in md" dangerouslySetInnerHTML={{ __html: html }} /></div>
}
function Welcome() {
  const act = (id: string, icon: string, note?: string) => { const c = command(id)!; return <button onClick={() => exec(id)}><Icon name={icon} size={22} /><span><b>{tr(...c.title)}</b>{note && <small>{note}</small>}</span>{!narrow.value && <kbd>{keyLabel(keyOf(c))}</kbd>}</button> }
  return <div class="welcome scroll"><div>
    <header><img src="./mark.png" alt="" width={72} height={72} /><div><h1>IngUn Text Editor</h1><p>{tr('เปิดและแก้ได้ทุกไฟล์ ทุกภาษา', 'Opens and edits every file, in every language')}</p></div></header>
    <div class="start">{act('file.new', 'newfile', tr('เริ่มเขียนได้ทันที', 'Start writing right away'))}{act('file.open', 'file', tr('เลือกจากในเครื่อง', 'Choose one on this device'))}{act('file.openFolder', 'folderopen', tr('ทำงานทั้งโปรเจกต์', 'Work on a whole project'))}{act('claude.toggle', 'claude', tr('ให้ช่วยเขียนและแก้โค้ด', 'Get help with your code'))}</div>
    <div class="more-start">
      {recent.value.length > 0 && <section><h2>{tr('เปิดล่าสุด', 'Recent')}</h2><Recents max={6} /></section>}
      <section><h2>{tr('ปรับแอพให้ถูกใจ', 'Make it yours')}</h2><div class="list">
        <button onClick={() => exec('view.theme')}><Icon name="palette" /><span>{tr('เปลี่ยนธีมสี', 'Change the colour theme')}</span></button>
        <button onClick={() => { view.value = 'extensions' }}><Icon name="plugin" /><span>{tr('หาปลั๊กอินเพิ่ม', 'Find plugins')}</span></button>
        <button onClick={() => exec('view.settings')}><Icon name="settings" /><span>{tr('ตั้งค่า', 'Settings')}</span></button>
        <button onClick={() => exec('help.manual')}><Icon name="book" /><span>{tr('คู่มือใช้งาน', 'User guide')}</span></button></div></section>
    </div>
  </div></div>
}

export function EditorArea() {
  const host = useRef<HTMLDivElement>(null), d = active.value, text = d?.kind === 'text'
  useEffect(() => { mount(host.current!); show(active.peek()?.kind === 'text' ? active.peek() : null) }, [])
  const s = settings.value
  useEffect(() => { reconfigure() }, [s.fontSize, s.fontFamily, s.lineHeight, s.tabSize, s.insertSpaces, s.wordWrap, s.lineNumbers, s.whitespace, s.languageServers])
  return <div class="area">
    {text && d.changedOnDisk.value && <div class="bar" role="alert"><Icon name="warn" size={16} /><span>{tr('ไฟล์นี้ถูกแก้จากที่อื่น', 'This file changed on disk')}</span><button onClick={() => reload(d).catch(fail)}>{tr('โหลดใหม่ ทิ้งที่แก้ไว้', 'Reload and lose my edits')}</button><button onClick={async () => { const b = await platform.read(d.path!); openSpecial('diff', `disk-${d.id}`, tr(`เทียบ ${d.title.peek()}`, `Compare ${d.title.peek()}`), { before: decode(b, d.encoding.peek()).replace(/\r\n?/g, '\n'), after: d.state.doc.toString(), name: d.title.peek() }) }}>{tr('เทียบความต่าง', 'Compare')}</button><button class="ib" aria-label={tr('ปิด', 'Close')} onClick={() => { d.changedOnDisk.value = false }}><Icon name="close" size={14} /></button></div>}
    <div class="cm-host" ref={host} style={{ display: text ? undefined : 'none' }} />
    {!d && <Welcome />}{d?.kind === 'hex' && <Hex key={d.id} d={d} />}{d?.kind === 'image' && <Picture key={d.id} d={d} />}{d?.kind === 'markdown' && <Preview key={d.id} d={d} />}{d?.kind === 'settings' && <SettingsPage />}{d?.kind === 'extension' && <PluginPage key={d.id} id={d.data.id} item={d.data.item} />}
    {d?.kind === 'diff' && <div class="page" key={d.id}><Diff before={d.data.before} after={d.data.after} name={d.data.name} /></div>}
    {text && s.symbolBar && (platform.kind === 'android' || matchMedia('(pointer: coarse)').matches) && <SymbolBar />}
  </div>
}
function SymbolBar() {
  const put = (t: string) => { const v = ed!; const pair = { '(': ')', '{': '}', '[': ']', '"': '"', "'": "'" }[t]; const sel = v.state.selection.main; if (pair) v.dispatch({ changes: [{ from: sel.from, insert: t }, { from: sel.to, insert: pair }], selection: { anchor: sel.from + 1, head: sel.to + 1 }, userEvent: 'input.type' }); else v.dispatch({ ...v.state.replaceSelection(t), userEvent: 'input.type' }) }
  const keep = (e: Event) => e.preventDefault()
  return <div class="symbols" onPointerDown={keep} onMouseDown={keep}><button onClick={() => exec('edit.undo')} aria-label={tr('เลิกทำ', 'Undo')}><Icon name="undo" /></button><button onClick={() => exec('edit.redo')} aria-label={tr('ทำซ้ำ', 'Redo')}><Icon name="redo" /></button><button onClick={() => exec('edit.indent')}>Tab</button><button onClick={() => exec('edit.left')} aria-label={tr('ไปซ้าย', 'Left')}>←</button><button onClick={() => exec('edit.right')} aria-label={tr('ไปขวา', 'Right')}>→</button>{['{', '}', '(', ')', '[', ']', '<', '>', '=', '"', "'", '`', ';', ':', '/', '\\', '|', '&', '!', '#', '$', '_', '-', '+', '*', '%'].map((c) => <button key={c} onClick={() => put(c)}>{c}</button>)}</div>
}

export function StatusBar() {
  const d = active.value, c = cursor.value, u = update.value
  let err = 0, warn = 0
  for (const m of problems.value.values()) for (const l of m.values()) for (const p of l) p.severity === 0 ? err++ : p.severity === 1 && warn++
  return <footer class="status">
    <button onClick={() => exec('view.problems')} title={tr('ปัญหาในโค้ด', 'Problems')}><Icon name="error" size={14} />{err}<Icon name="warn" size={14} />{warn}</button>
    {platform.caps.terminal && <button onClick={() => exec('view.terminal')} title={tr('เทอร์มินัล', 'Terminal')}><Icon name="terminal" size={14} /></button>}
    {statusItems.value.map((s) => <button key={s.id} class="ext" title={s.tooltip} disabled={!s.command} onClick={() => s.command && exec(s.command, ...(s.args ?? []))}>{s.text}</button>)}
    <span class="gap" />
    {(u.state === 'available' || u.state === 'ready') && <button class="new" onClick={() => exec('help.update')}><Icon name="download" size={14} />{tr(`มีเวอร์ชัน ${u.version}`, `${u.version} available`)}</button>}
    {d?.kind === 'text' && <>
      <button onClick={() => exec('view.line')} title={tr('ไปที่บรรทัด', 'Go to line')}>{narrow.value ? `${c.line}:${c.col}` : tr(`บรรทัด ${c.line} คอลัมน์ ${c.col}`, `Ln ${c.line}, Col ${c.col}`)}{c.selected > 0 && ` (${tr(`เลือก ${c.selected}`, `${c.selected} selected`)})`}</button>
      <button class="wide" onClick={() => exec('edit.indentation')}><Indent d={d} /></button>
      <button class="wide" onClick={() => exec('edit.encoding')} title={tr('รหัสอักขระ', 'Encoding')}>{ENCODINGS.find((e) => e.id === d.encoding.value)?.label ?? d.encoding.value}</button>
      <button class="wide" onClick={() => exec('edit.eol')} title={tr('ตัวจบบรรทัด', 'Line ending')}>{d.eol.value === '\r\n' ? 'CRLF' : d.eol.value === '\r' ? 'CR' : 'LF'}</button>
      <button onClick={() => exec('edit.language')} title={tr('ภาษาของไฟล์', 'Language')}>{d.lang.value.name}</button></>}
  </footer>
}
import { indentUnit } from '@codemirror/language'
function Indent({ d }: { d: Doc }) { cursor.value; const u = d.state.facet(indentUnit); return <>{u === '\t' ? tr('แท็บ', 'Tabs') : `${tr('ช่องว่าง', 'Spaces')} ${u.length}`}</> }
export { folder }
