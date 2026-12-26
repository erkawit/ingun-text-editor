import { signal } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import { platform, type SearchHit } from '../platform'
import { ask, bottom, fail, folder, narrow, output, settings, set, toast, tr, view } from '../state'
import { active, docs, open, openSpecial, save } from '../files'
import { goTo, replaceText } from '../editor/editor'
import { matcher } from '../platform/walk'
import { decode, detectEncoding } from '../editor/encoding'
import { busy as installing, installed, installFromMarket, installVsix, remove, setEnabled, type Installed } from '../ext/manager'
import { searchMarket, type MarketItem } from '../ext/marketplace'
import { problems } from '../problems'
import { setTheme } from '../themes'
import { exec } from '../commands'
import { FileIcon } from './fileicon'
import { Icon } from './icons'

// --- search across files --------------------------------------------------------------
export const query = signal('')
const hits = signal<SearchHit[] | null>(null), opts = signal({ regex: false, caseSensitive: false, word: false }), include = signal(''), replacement = signal(''), searching = signal(false)
let run = 0
async function search() {
  const f = folder.peek(), id = ++run
  if (!f || !query.peek()) { hits.value = null; return }
  searching.value = true
  try { const r = await platform.search(f.path, { query: query.peek(), ...opts.peek(), include: include.peek() || undefined, limit: 2000 }); if (id === run) hits.value = r } catch (e) { if (id === run) { hits.value = []; if (!opts.peek().regex) fail(e) } } finally { if (id === run) searching.value = false }
}
async function replaceAll() {
  const files = [...new Set(hits.peek()!.map((h) => h.path))], n = hits.peek()!.length
  const a = await ask(tr(`แทนที่ ${n} จุดใน ${files.length} ไฟล์ไหม`, `Replace ${n} matches in ${files.length} files?`), tr(`จาก “${query.peek()}” เป็น “${replacement.peek()}”`, `“${query.peek()}” becomes “${replacement.peek()}”`), [{ label: tr('แทนที่', 'Replace'), value: 'ok', primary: true }, { label: tr('ยกเลิก', 'Cancel'), value: '' }])
  if (a !== 'ok') return
  const re = matcher({ query: query.peek(), ...opts.peek(), limit: 0 }), to = opts.peek().regex ? replacement.peek() : () => replacement.peek()
  let done = 0
  for (const path of files) {
    try {
      const d = await open({ path }, { background: true })
      if (d?.kind !== 'text') continue
      replaceText(d, d.state.doc.toString().split('\n').map((l) => l.replace(re, to as string)).join('\n'))
      if (await save(d)) done++
    } catch (e) { fail(e) }
  }
  void toast(tr(`แทนที่แล้ว ${done} ไฟล์`, `Updated ${done} files`))
  void search()
}
export function Search() {
  const box = useRef<HTMLInputElement>(null), t = useRef(0), [more, setMore] = useState(false)
  useEffect(() => { box.current?.focus(); box.current?.select() }, [])
  const later = () => { clearTimeout(t.current); t.current = window.setTimeout(search, 300) }
  const groups = new Map<string, SearchHit[]>()
  for (const h of hits.value ?? []) groups.set(h.path, [...(groups.get(h.path) ?? []), h])
  const flag = (k: 'regex' | 'caseSensitive' | 'word', label: string, title: string) => <button class={`flag${opts.value[k] ? ' on' : ''}`} aria-pressed={opts.value[k]} title={title} onClick={() => { opts.value = { ...opts.value, [k]: !opts.value[k] }; void search() }}>{label}</button>
  if (!folder.value) return <><header class="side-head"><h2>{tr('ค้นหาทุกไฟล์', 'Search files')}</h2></header><div class="empty"><p>{tr('เปิดโฟลเดอร์ก่อน แล้วค้นข้อความในทุกไฟล์ได้ที่นี่', 'Open a folder, then search the text of every file here.')}</p><button class="primary" onClick={() => exec('file.openFolder')}>{tr('เปิดโฟลเดอร์', 'Open folder')}</button></div></>
  return <>
    <header class="side-head"><h2>{tr('ค้นหาทุกไฟล์', 'Search files')}</h2></header>
    <div class="fields">
      <div class="field"><input ref={box} value={query.value} placeholder={tr('ค้นหา', 'Find')} aria-label={tr('ค้นหา', 'Find')} spellcheck={false} onInput={(e) => { query.value = e.currentTarget.value; later() }} onKeyDown={(e) => { if (e.key === 'Enter') void search() }} />{flag('caseSensitive', 'Aa', tr('ตรงตัวพิมพ์', 'Match case'))}{flag('word', 'ab', tr('ทั้งคำ', 'Whole word'))}{flag('regex', '.*', 'Regex')}</div>
      <div class="field"><input value={replacement.value} placeholder={tr('แทนที่ด้วย', 'Replace with')} aria-label={tr('แทนที่ด้วย', 'Replace with')} spellcheck={false} onInput={(e) => { replacement.value = e.currentTarget.value }} /><button disabled={!hits.value?.length} onClick={() => void replaceAll()}>{tr('แทนที่ทั้งหมด', 'Replace all')}</button></div>
      <button class="link" aria-expanded={more} onClick={() => setMore(!more)}>{tr('เลือกเฉพาะบางไฟล์', 'Limit to some files')}</button>
      {more && <input value={include.value} placeholder="*.ts, src/**" aria-label={tr('ไฟล์ที่ค้น', 'Files to search')} spellcheck={false} onInput={(e) => { include.value = e.currentTarget.value; later() }} />}
    </div>
    <p class="hint" role="status">{searching.value ? tr('กำลังค้นหา…', 'Searching…') : hits.value ? (hits.value.length ? tr(`พบ ${hits.value.length}${hits.value.length >= 2000 ? '+' : ''} จุดใน ${groups.size} ไฟล์`, `${hits.value.length}${hits.value.length >= 2000 ? '+' : ''} matches in ${groups.size} files`) : tr('ไม่พบข้อความนี้', 'No matches')) : ''}</p>
    <div class="scroll">{[...groups].slice(0, 300).map(([path, l]) => <details key={path} open><summary><FileIcon name={l[0].rel} /><span class="name">{l[0].rel.split('/').pop()}</span><small>{l[0].rel.split('/').slice(0, -1).join('/')}</small><em>{l.length}</em></summary>
      {l.slice(0, 100).map((h, i) => { const cut = Math.max(0, h.start - 24); return <button class="hit" key={i} onClick={() => { open({ path: h.path }).then(() => { goTo(h.line, h.start + 1, h.end + 1); if (narrow.peek()) view.value = null }, fail) }}>{cut ? '…' : ''}{h.text.slice(cut, h.start).trimStart()}<mark>{h.text.slice(h.start, h.end)}</mark>{h.text.slice(h.end, h.end + 80)}</button> })}</details>)}</div>
  </>
}

// --- plugins ------------------------------------------------------------------------------
const found = signal<MarketItem[] | null>(null), marketError = signal(''), category = signal('')
const CATS: [string, string, string][] = [['', 'ทั้งหมด', 'All'], ['Themes', 'ธีมสี', 'Themes'], ['Programming Languages', 'ภาษา', 'Languages'], ['Snippets', 'โค้ดสำเร็จ', 'Snippets'], ['Formatters', 'จัดรูปแบบ', 'Formatters'], ['Linters', 'ตรวจโค้ด', 'Linters']]
const count = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n))
export const supportText = (s: Installed['support']) => (s === 'full' ? tr('ใช้ได้เต็มที่', 'Fully supported') : s === 'partial' ? tr('ใช้ได้บางส่วน', 'Partly supported') : tr('ใช้ไม่ได้', 'Not supported'))
let marketRun = 0
async function market(q: string) {
  const id = ++marketRun
  marketError.value = ''; found.value = null
  try { const r = await searchMarket(q, category.peek()); if (id === marketRun) found.value = r } catch (e: any) { if (id === marketRun) { found.value = []; marketError.value = e.message } }
}
export async function pickVsix() {
  for (const e of await platform.pickFiles()) {
    if (!/\.vsix$/i.test(e.name)) { void toast(tr('เลือกไฟล์ .vsix', 'Choose a .vsix file'), 'warn'); continue }
    await installVsix(await platform.read(e.path)).catch(fail)
  }
}
function InstalledRow({ x }: { x: Installed }) {
  const themes = x.manifest.contributes?.themes ?? [], icons = x.manifest.contributes?.iconThemes ?? []
  return <article class={`plug${x.enabled ? '' : ' off'}`}>
    {x.icon ? <img src={x.icon} alt="" /> : <span class="noicon"><Icon name="plugin" /></span>}
    <div><h3>{x.title}</h3><p>{x.description}</p>
      <p class="meta"><span>{x.version}</span><span class={`sup ${x.support}`} title={x.why.join(', ')}>{supportText(x.support)}</span></p>
      {x.support === 'partial' && <p class="meta">{x.why.join(', ')}</p>}
      {x.error && <p class="bad" title={x.error}>{tr('เริ่มทำงานไม่ได้', 'Could not start')}: {x.error.split('\n')[0]}</p>}
      <div class="acts">{x.enabled && themes.length > 0 && <button onClick={() => { setTheme(`${x.id}/${themes[0].id ?? themes[0].label}`); if (themes.length > 1) exec('view.theme') }}>{tr('ใช้ธีมนี้', 'Use theme')}</button>}
        {x.enabled && icons.length > 0 && <button onClick={() => { const id = `${x.id}/${icons[0].id}`; set('iconTheme', settings.peek().iconTheme === id ? '' : id) }}>{settings.value.iconTheme.startsWith(x.id + '/') ? tr('เลิกใช้ไอคอน', 'Stop using icons') : tr('ใช้ไอคอนนี้', 'Use icons')}</button>}
        <button onClick={() => void setEnabled(x.id, !x.enabled).catch(fail)}>{x.enabled ? tr('ปิดไว้ก่อน', 'Turn off') : tr('เปิดใช้', 'Turn on')}</button><button class="danger" onClick={() => void remove(x.id).catch(fail)}>{tr('ถอนออก', 'Uninstall')}</button></div></div>
  </article>
}
export function Extensions() {
  const [q, setQ] = useState(''), [tab, setTab] = useState<'market' | 'mine'>(installed.peek().length ? 'mine' : 'market'), t = useRef(0)
  useEffect(() => { if (tab === 'market' && !found.peek()) void market(q) }, [tab])
  return <>
    <header class="side-head"><h2>{tr('ปลั๊กอิน', 'Plugins')}</h2><button class="ib" title={tr('ติดตั้งจากไฟล์ .vsix', 'Install from a .vsix file')} onClick={() => void pickVsix().catch(fail)}><Icon name="download" size={16} /></button></header>
    <div class="segs" role="tablist"><button role="tab" aria-selected={tab === 'market'} onClick={() => setTab('market')}>{tr('ค้นหาเพิ่ม', 'Find')}</button><button role="tab" aria-selected={tab === 'mine'} onClick={() => setTab('mine')}>{tr('ติดตั้งแล้ว', 'Installed')} {installed.value.length || ''}</button></div>
    {tab === 'mine' ? <div class="scroll">{installed.value.length ? installed.value.map((x) => <InstalledRow key={x.id} x={x} />) : <div class="empty"><p>{tr('ยังไม่มีปลั๊กอิน ธีมสีและไอคอนเป็นจุดเริ่มต้นที่ดี', 'No plugins yet. Colour themes and icons are a good place to start.')}</p></div>}</div>
      : <><div class="fields"><input value={q} type="search" placeholder={tr('ค้นหาใน Open VSX', 'Search Open VSX')} aria-label={tr('ค้นหาปลั๊กอิน', 'Search plugins')} onInput={(e) => { const v = e.currentTarget.value; setQ(v); clearTimeout(t.current); t.current = window.setTimeout(() => void market(v), 400) }} />
        <div class="chips">{CATS.map(([id, th, en]) => <button key={id} class={category.value === id ? 'on' : ''} aria-pressed={category.value === id} onClick={() => { category.value = id; void market(q) }}>{tr(th, en)}</button>)}</div></div>
        <div class="scroll">
          {marketError.value && <div class="empty"><p>{tr('ต่อ Open VSX ไม่ได้', 'Open VSX can’t be reached')}: {marketError.value}</p><button onClick={() => void market(q)}>{tr('ลองใหม่', 'Try again')}</button></div>}
          {!found.value && <p class="hint">{tr('กำลังโหลด…', 'Loading…')}</p>}
          {found.value && !found.value.length && !marketError.value && <p class="hint">{tr('ไม่พบปลั๊กอินที่ตรงกัน', 'No plugins match')}</p>}
          {found.value?.map((m) => { const have = installed.value.find((x) => x.id === m.id); return <article class="plug" key={m.id}>
            {m.icon ? <img src={m.icon} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} /> : <span class="noicon"><Icon name="plugin" /></span>}
            <div><h3>{m.title}</h3><p>{m.description}</p><p class="meta"><span>{m.namespace}</span><span>{count(m.downloads)} {tr('ดาวน์โหลด', 'downloads')}</span></p>
              <div class="acts">{have && have.version === m.version ? <span class="meta">{tr('ติดตั้งแล้ว', 'Installed')}</span> : <button class="primary" disabled={!!installing.value} onClick={() => void installFromMarket(m)}>{installing.value === m.id ? tr('กำลังติดตั้ง…', 'Installing…') : have ? tr('อัปเดต', 'Update') : tr('ติดตั้ง', 'Install')}</button>}</div></div></article> })}
        </div></>}
  </>
}

// --- bottom panel ----------------------------------------------------------------------------
export function Problems() {
  const all = docs.value.filter((d) => d.kind === 'text').map((d) => ({ d, l: [...(problems.value.get(d.uri)?.values() ?? [])].flat().sort((a, b) => a.from - b.from) })).filter((x) => x.l.length)
  if (!all.length) return <p class="hint">{tr('ไม่พบปัญหาในไฟล์ที่เปิดอยู่', 'No problems in the open files')}</p>
  return <div class="scroll">{all.map(({ d, l }) => <details key={d.id} open><summary><FileIcon name={d.title.value} /><span class="name">{d.title.value}</span><em>{l.length}</em></summary>{l.map((p, i) => { const line = d.state.doc.lineAt(Math.min(p.from, d.state.doc.length)); return <button class={`prob s${p.severity}`} key={i} onClick={() => { void open({ path: d.path ?? '' }).catch(() => {}); goTo(line.number, p.from - line.from + 1) }}><Icon name={p.severity === 0 ? 'error' : 'warn'} size={14} /><span>{p.message}</span><small>{p.source} {line.number}:{p.from - line.from + 1}</small></button> })}</details>)}</div>
}
export function Output() {
  const [n, setN] = useState(''), all = output.value, o = all.find((x) => x.name === n) ?? all.at(-1), ref = useRef<HTMLPreElement>(null)
  useEffect(() => { ref.current?.scrollTo(0, 1e9) }, [o?.text])
  if (!o) return <p class="hint">{tr('ข้อความจากปลั๊กอินและตัวช่วยเขียนโค้ดจะแสดงที่นี่', 'Messages from plugins and language servers appear here')}</p>
  return <div class="out"><select aria-label={tr('แหล่งข้อความ', 'Source')} value={o.name} onChange={(e) => setN(e.currentTarget.value)}>{all.map((x) => <option key={x.name}>{x.name}</option>)}</select><pre ref={ref} class="scroll">{o.text}</pre></div>
}
export { bottom, active, openSpecial, detectEncoding, decode }
