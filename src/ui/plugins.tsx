import { signal } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import { platform } from '../platform'
import { ask, fail, narrow, settings, set, toast, tr } from '../state'
import { openSpecial } from '../files'
import { installed, installFromMarket, installVsix, judge, progress, remove, setEnabled, type Installed, type Progress } from '../ext/manager'
import { describe, readFile, searchMarket, type MarketDetails, type MarketItem } from '../ext/marketplace'
import { setTheme } from '../themes'
import { exec } from '../commands'
import { Icon } from './icons'
import { markdown } from './markdown'

const found = signal<MarketItem[] | null>(null), marketError = signal(''), category = signal(''), query = signal(''), tab = signal<'market' | 'mine' | null>(null)
const CATS: [string, string, string][] = [['', 'ยอดนิยม', 'Popular'], ['Themes', 'ธีมสี', 'Themes'], ['Programming Languages', 'ภาษา', 'Languages'], ['Snippets', 'โค้ดสำเร็จ', 'Snippets'], ['Formatters', 'จัดรูปแบบ', 'Formatters'], ['Linters', 'ตรวจโค้ด', 'Linters']]
const MORE_CATS: Record<string, [string, string]> = { Debuggers: ['ดีบัก', 'Debuggers'], 'Extension Packs': ['ชุดปลั๊กอิน', 'Extension packs'], Keymaps: ['ชุดปุ่มลัด', 'Keymaps'], 'Language Packs': ['ภาษาของเมนู', 'Language packs'], AI: ['AI', 'AI'], Chat: ['แชต', 'Chat'], 'Data Science': ['วิทยาการข้อมูล', 'Data science'], 'Machine Learning': ['แมชชีนเลิร์นนิง', 'Machine learning'], Notebooks: ['โน้ตบุ๊ก', 'Notebooks'], Testing: ['ทดสอบ', 'Testing'], Visualization: ['แสดงข้อมูลเป็นภาพ', 'Visualization'], Education: ['การศึกษา', 'Education'], 'SCM Providers': ['จัดการเวอร์ชัน', 'Source control'], Other: ['อื่น ๆ', 'Other'] }
const catName = (c: string) => { const known = CATS.find((x) => x[0] === c); return known ? tr(known[1], known[2]) : MORE_CATS[c] ? tr(...MORE_CATS[c]) : c }
const count = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n))
const mb = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`)

let marketRun = 0
async function market() {
  const id = ++marketRun
  marketError.value = ''; found.value = null
  try { const r = await searchMarket(query.peek(), category.peek()); if (id === marketRun) found.value = r } catch (e: any) { if (id === marketRun) { found.value = []; marketError.value = e.message } }
}
export async function pickVsix() {
  for (const e of await platform.pickFiles()) {
    if (!/\.vsix$/i.test(e.name)) { void toast(tr('เลือกไฟล์ .vsix', 'Choose a .vsix file'), 'warn'); continue }
    await installVsix(await platform.read(e.path)).catch(fail)
  }
}

/** The plugin whose page fills the panel on a phone. Wider windows open it as a tab. */
export const shownPlugin = signal<{ id: string; title: string; item?: MarketItem } | null>(null)
function openPlugin(p: { id: string; title: string; item?: MarketItem }) {
  if (narrow.peek()) shownPlugin.value = p
  else openSpecial('extension', p.id, p.title, p)
}

const stageText = (p: Progress) => (p.stage === 'wait' ? tr('รอคิว', 'Waiting') : p.stage === 'download' ? tr('กำลังดาวน์โหลด', 'Downloading') : p.stage === 'check' ? tr('กำลังตรวจไฟล์', 'Checking') : p.stage === 'ask' ? tr('รอคุณยืนยัน', 'Waiting for your answer') : tr('กำลังติดตั้ง', 'Installing'))
function Bar({ p, title }: { p: Progress; title: string }) {
  const known = p.percent !== undefined
  return <div class={`dl ${known ? '' : p.stage === 'wait' || p.stage === 'ask' ? 'still' : 'busy'}`}>
    <p><span>{stageText(p)}{p.part ? ` ${p.part}` : ''}</span>{known ? <b>{p.percent}%</b> : p.got ? <b>{mb(p.got)}</b> : null}{known && p.total ? <small>{mb(p.got!)} / {mb(p.total)}</small> : null}</p>
    <div class="track" role="progressbar" aria-label={tr(`ติดตั้ง ${title}`, `Installing ${title}`)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.percent}><i style={known ? { width: `${p.percent}%` } : undefined} /></div>
  </div>
}
function Logo({ src, big }: { src?: string; big?: boolean }) {
  const [bad, setBad] = useState(false)
  return src && !bad ? <img class="plogo" src={src} alt="" loading="lazy" onError={() => setBad(true)} /> : <span class="plogo none"><Icon name="plugin" size={big ? 34 : 22} /></span>
}
const supportText = (s: Installed['support']) => (s === 'full' ? tr('ใช้ได้เต็มที่', 'Fully supported') : s === 'partial' ? tr('ใช้ได้บางส่วน', 'Partly supported') : tr('ใช้ไม่ได้', 'Not supported'))

/** Buttons for themes and icons, which do nothing until they are chosen. */
function Use({ x }: { x: Installed }) {
  const themes = x.manifest.contributes?.themes ?? [], icons = x.manifest.contributes?.iconThemes ?? []
  if (!x.enabled) return null
  return <>{themes.length > 0 && <button onClick={() => { setTheme(`${x.id}/${themes[0].id ?? themes[0].label}`); if (themes.length > 1) exec('view.theme') }}>{themes.length > 1 ? tr('เลือกธีม', 'Pick a theme') : tr('ใช้ธีมนี้', 'Use theme')}</button>}
    {icons.length > 0 && <button onClick={() => { const id = `${x.id}/${icons[0].id}`; set('iconTheme', settings.peek().iconTheme.startsWith(x.id + '/') ? '' : id) }}>{settings.value.iconTheme.startsWith(x.id + '/') ? tr('เลิกใช้ไอคอน', 'Stop using icons') : tr('ใช้ไอคอนนี้', 'Use icons')}</button>}</>
}
function InstallButton({ m }: { m: MarketItem }) {
  const have = installed.value.find((x) => x.id === m.id)
  if (have?.version === m.version) return null
  return <button class="primary" disabled={!!progress.value[m.id]} onClick={() => void installFromMarket(m)}>{have ? tr('อัปเดต', 'Update') : tr('ติดตั้ง', 'Install')}</button>
}

function MarketRow({ m }: { m: MarketItem }) {
  const p = progress.value[m.id], have = installed.value.find((x) => x.id === m.id)
  return <article class="plug">
    <Logo src={m.icon} />
    <div class="about-plug"><h3><button onClick={() => openPlugin({ id: m.id, title: m.title, item: m })}>{m.title}</button></h3>
      {p ? <Bar p={p} title={m.title} /> : <><p class="desc">{m.description}</p>
        <p class="meta"><span class="by">{m.namespace}</span><span title={tr('ดาวน์โหลด', 'Downloads')}><Icon name="download" size={12} />{count(m.downloads)}</span>{!!m.rating && <span title={tr('คะแนน', 'Rating')}><Icon name="star" size={12} />{m.rating.toFixed(1)}</span>}</p></>}</div>
    {!p && <div class="act">{have?.version === m.version ? <span class="have"><Icon name="check" size={14} />{tr('ติดตั้งแล้ว', 'Installed')}</span> : <InstallButton m={m} />}</div>}
  </article>
}
function InstalledRow({ x }: { x: Installed }) {
  const p = progress.value[x.id]
  return <article class={`plug${x.enabled ? '' : ' off'}`}>
    <Logo src={x.icon} />
    <div class="about-plug"><h3><button onClick={() => openPlugin({ id: x.id, title: x.title })}>{x.title}</button></h3>
      {p ? <Bar p={p} title={x.title} /> : <><p class="desc">{x.description}</p>
        <p class="meta"><span>{x.version}</span><span class={`sup ${x.support}`} title={x.why.join(', ')}>{supportText(x.support)}</span></p></>}
      {x.error && <p class="bad" title={x.error}>{tr('เริ่มทำงานไม่ได้', 'Could not start')}: {x.error.split('\n')[0]}</p>}
      <div class="acts"><Use x={x} /></div></div>
    <input type="checkbox" class="switch" checked={x.enabled} aria-label={tr(`เปิดใช้ ${x.title}`, `Turn on ${x.title}`)} onChange={() => void setEnabled(x.id, !x.enabled).catch(fail)} />
  </article>
}
export function Extensions() {
  const t = useRef(0), [first] = useState<'market' | 'mine'>(installed.peek().length ? 'mine' : 'market'), at = tab.value ?? first
  useEffect(() => { if (at === 'market' && !found.peek()) void market() }, [at])
  const shown = shownPlugin.value
  if (narrow.value && shown) return <PluginPage key={shown.id} id={shown.id} item={shown.item} />
  return <>
    <header class="side-head"><h2>{tr('ปลั๊กอิน', 'Plugins')}</h2><button class="ib" title={tr('ติดตั้งจากไฟล์ .vsix', 'Install from a .vsix file')} onClick={() => void pickVsix().catch(fail)}><Icon name="newfile" size={16} /></button></header>
    <div class="segs" role="tablist"><button role="tab" aria-selected={at === 'market'} onClick={() => { tab.value = 'market' }}>{tr('ค้นหาเพิ่ม', 'Find')}</button><button role="tab" aria-selected={at === 'mine'} onClick={() => { tab.value = 'mine' }}>{tr('ติดตั้งแล้ว', 'Installed')} {installed.value.length || ''}</button></div>
    {at === 'mine' ? <div class="scroll plugs">{installed.value.length ? installed.value.map((x) => <InstalledRow key={x.id} x={x} />) : <div class="empty"><p>{tr('ยังไม่มีปลั๊กอิน ธีมสีและไอคอนเป็นจุดเริ่มต้นที่ดี', 'No plugins yet. Colour themes and icons are a good place to start.')}</p></div>}
      {narrow.value && <div class="empty"><button onClick={() => void pickVsix().catch(fail)}>{tr('ติดตั้งจากไฟล์ .vsix', 'Install from a .vsix file')}</button></div>}</div>
      : <><div class="fields"><input value={query.value} type="search" placeholder={tr('ค้นหาปลั๊กอินใน Open VSX', 'Search plugins on Open VSX')} aria-label={tr('ค้นหาปลั๊กอิน', 'Search plugins')} onInput={(e) => { query.value = e.currentTarget.value; clearTimeout(t.current); t.current = window.setTimeout(() => void market(), 400) }} /></div>
        <div class="chips">{CATS.map(([id, th, en]) => <button key={id} class={category.value === id ? 'on' : ''} aria-pressed={category.value === id} onClick={(e) => { category.value = id; e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' }); void market() }}>{tr(th, en)}</button>)}</div>
        <div class="scroll plugs">
          {marketError.value && <div class="empty"><p>{tr('ต่อ Open VSX ไม่ได้', 'Open VSX can’t be reached')}: {marketError.value}</p><button onClick={() => void market()}>{tr('ลองใหม่', 'Try again')}</button></div>}
          {!found.value && <p class="hint" role="status">{tr('กำลังโหลด…', 'Loading…')}</p>}
          {found.value && !found.value.length && !marketError.value && <p class="hint">{tr('ไม่พบปลั๊กอินที่ตรงกัน', 'No plugins match')}</p>}
          {found.value?.map((m) => <MarketRow key={m.id} m={m} />)}
        </div></>}
  </>
}

// --- a plugin's own page ------------------------------------------------------------------
/** What a plugin brings, from its manifest: [icon, what, names]. */
function brings(m: any): [string, string, string[]][] {
  const c = m?.contributes ?? {}, out: [string, string, string[]][] = []
  const add = (icon: string, what: string, names: unknown[]) => { const all = [...new Set(names.map(String))].filter((n) => n && !/^%.*%$|undefined/.test(n)); if (names.length) out.push([icon, `${what} ${all.length > 1 || !all.length ? all.length || names.length : ''}`.trim(), all]) }
  add('palette', tr('ธีมสี', 'Colour themes'), (c.themes ?? []).map((t: any) => t.label ?? t.id))
  add('files', tr('ชุดไอคอนไฟล์', 'File icon sets'), (c.iconThemes ?? []).map((t: any) => t.label ?? t.id))
  add('file', tr('ภาษาที่รู้จัก', 'Languages'), (c.languages ?? []).filter((l: any) => l.extensions || l.aliases || l.filenames).map((l: any) => l.aliases?.[0] ?? l.id))
  add('eye', tr('สีของโค้ด', 'Syntax colours'), (c.grammars ?? []).map((g: any) => g.language).filter(Boolean))
  add('edit', tr('โค้ดสำเร็จสำหรับ', 'Snippets for'), (c.snippets ?? []).flatMap((s: any) => String(s.language ?? '').split(',')))
  add('terminal', tr('คำสั่ง', 'Commands'), (c.commands ?? []).map((x: any) => (typeof x.title === 'string' ? x.title : x.title?.value)))
  add('settings', tr('ค่าที่ตั้งได้', 'Settings'), [c.configuration ?? []].flat().flatMap((x: any) => Object.keys(x.properties ?? {})))
  add('plugin', tr('ติดตั้งปลั๊กอินเหล่านี้ให้ด้วย', 'Also installs'), [...(m?.extensionPack ?? []), ...(m?.extensionDependencies ?? [])])
  return out
}
/** Links and pictures in a README are written relative to its repository. Here they would point at nothing. */
function readme(text: string) {
  const d = new DOMParser().parseFromString(markdown(text), 'text/html')
  for (const i of d.querySelectorAll('img')) { if (/^(https:|data:)/i.test(i.getAttribute('src') ?? '')) i.setAttribute('loading', 'lazy'); else i.remove() }
  for (const a of d.querySelectorAll('a')) if (!/^(https?:|mailto:)/i.test(a.getAttribute('href') ?? '')) a.replaceWith(...a.childNodes)
  return d.body.innerHTML
}
async function ownFile(id: string, names: string[]) { for (const n of names) { const b = await platform.extRead(id, n).catch(() => null); if (b) return new TextDecoder().decode(b) } return null }
const README = ['README.md', 'readme.md', 'Readme.md', 'README.MD'], CHANGES = ['CHANGELOG.md', 'changelog.md', 'Changelog.md']

function Text({ load, none }: { load: () => Promise<string | null>; none: string }) {
  const [html, setHtml] = useState<string | null>(null), [err, setErr] = useState(''), [n, again] = useState(0)
  useEffect(() => { let on = true; setErr(''); setHtml(null); load().then((t) => { if (on) setHtml(t?.trim() ? readme(t) : '') }, (e) => { if (on) setErr(e.message) }); return () => { on = false } }, [n])
  if (err) return <div class="empty"><p>{tr('โหลดไม่ได้', 'This could not be loaded')}: {err}</p><button onClick={() => again(n + 1)}>{tr('ลองใหม่', 'Try again')}</button></div>
  if (html === null) return <p class="hint">{tr('กำลังโหลด…', 'Loading…')}</p>
  return html ? <div class="md" dangerouslySetInnerHTML={{ __html: html }} /> : <p class="hint">{none}</p>
}
const link = (u?: string) => (u && /^(git\+)?https:\/\//.test(u) ? u.replace(/^git\+/, '').replace(/\.git$/, '') : '')

export function PluginPage({ id, item }: { id: string; item?: MarketItem }) {
  const x = installed.value.find((e) => e.id === id), p = progress.value[id]
  const [m, setM] = useState<MarketDetails | null>(null), [err, setErr] = useState(''), [part, setPart] = useState<'read' | 'log'>('read')
  const load = () => { setErr(''); describe(id).then(setM, (e) => setErr(e.message)) }
  useEffect(load, [id])
  const s = m ?? item, title = s?.title ?? x?.title ?? id, manifest = m?.manifest ?? x?.manifest
  const j = x ?? (manifest && judge(manifest)), adds = brings(x?.manifest ?? manifest), repo = link(s?.repository ?? x?.manifest.repository?.url ?? x?.manifest.repository)
  const waiting = !m && !err
  const text = (kind: 'readme' | 'changelog', names: string[]) => async () => (x && (await ownFile(id, names))) ?? (m?.files[kind] ? readFile(m.files[kind]) : null)
  const facts: [string, any][] = [
    [tr('เวอร์ชัน', 'Version'), x && s && x.version !== s.version ? tr(`${x.version} (ใหม่สุด ${s.version})`, `${x.version} (latest ${s.version})`) : (x?.version ?? s?.version)],
    [tr('อัปเดตล่าสุด', 'Last updated'), m?.updated && new Date(m.updated).toLocaleDateString(tr('th-TH', 'en-GB'), { dateStyle: 'medium' })],
    [tr('ผู้เผยแพร่', 'Publisher'), s?.namespace ?? x?.manifest.publisher],
    [tr('หมวดหมู่', 'Category'), (m?.categories ?? x?.manifest.categories ?? []).map(catName).join(', ')],
    [tr('สัญญาอนุญาต', 'Licence'), s?.license ?? x?.manifest.license],
    [tr('รหัสปลั๊กอิน', 'Identifier'), id],
  ]
  return <div class="page scroll plugin-page"><div class="page-in">
    <header class="phead"><Logo big src={x?.icon ?? s?.icon} /><div><h1>{title}</h1>
      <p class="meta"><span class="by">{s?.namespace ?? x?.manifest.publisher}{s?.verified && <span class="verified" title={tr('ยืนยันผู้เผยแพร่แล้ว', 'Verified publisher')}><Icon name="check" size={13} />{tr('ยืนยันแล้ว', 'Verified')}</span>}</span></p></div></header>
    <p class="lead">{s?.description || x?.description}</p>
    {s && <div class="stats"><div><b>{count(s.downloads)}</b><span>{tr('ดาวน์โหลด', 'downloads')}</span></div><div><b>{s.rating ? <>{s.rating.toFixed(1)}<Icon name="star" size={15} /></> : '-'}</b><span>{m?.reviews ? tr(`${m.reviews} รีวิว`, `${m.reviews} reviews`) : tr('คะแนน', 'rating')}</span></div><div><b>{s.version}</b><span>{tr('เวอร์ชัน', 'version')}</span></div></div>}
    {p ? <Bar p={p} title={title} /> : <div class="acts">{s && <InstallButton m={s} />}{x && <><Use x={x} /><button onClick={() => void setEnabled(id, !x.enabled).catch(fail)}>{x.enabled ? tr('ปิดไว้ก่อน', 'Turn off') : tr('เปิดใช้', 'Turn on')}</button><button class="danger" onClick={async () => { if ((await ask(tr(`ถอน ${title} ออกไหม`, `Uninstall ${title}?`), tr('ติดตั้งใหม่ได้ทุกเมื่อ', 'You can install it again at any time.'), [{ label: tr('ถอนออก', 'Uninstall'), value: 'ok', danger: true }, { label: tr('ยกเลิก', 'Cancel'), value: '' }])) === 'ok') await remove(id).catch(fail) }}>{tr('ถอนออก', 'Uninstall')}</button></>}</div>}
    {x?.error && <p class="bad">{tr('เริ่มทำงานไม่ได้', 'Could not start')}: {x.error}</p>}
    {err && !x && <div class="empty"><p>{tr('โหลดรายละเอียดจาก Open VSX ไม่ได้', 'The details could not be loaded from Open VSX')}: {err}</p><button onClick={load}>{tr('ลองใหม่', 'Try again')}</button></div>}
    {j && <div class={`fit ${j.support}`}><Icon name={j.support === 'full' ? 'check' : j.support === 'partial' ? 'warn' : 'error'} /><div><b>{supportText(j.support)}{tr('บนเครื่องนี้', ' on this device')}</b>{j.why.length > 0 && <p>{j.why.join(', ')}</p>}</div></div>}
    {adds.length > 0 && <section><h2>{tr('สิ่งที่ปลั๊กอินนี้เพิ่มให้', 'What this plugin adds')}</h2><ul class="adds">{adds.map(([icon, what, names]) => <li key={what}><Icon name={icon} /><div><b>{what}</b>{names.length > 0 && <p>{names.slice(0, 12).join(', ')}{names.length > 12 && tr(` และอีก ${names.length - 12}`, ` and ${names.length - 12} more`)}</p>}</div></li>)}</ul></section>}
    <section><h2>{tr('ข้อมูล', 'Information')}</h2><dl class="facts">{facts.filter((f) => f[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p class="links">{m && <button class="link" onClick={() => platform.openExternal(`https://open-vsx.org/extension/${m.namespace}/${m.name}`)}>Open VSX</button>}{repo && <button class="link" onClick={() => platform.openExternal(repo)}>{tr('ซอร์สโค้ด', 'Source code')}</button>}{link(m?.homepage) && link(m?.homepage) !== repo && <button class="link" onClick={() => platform.openExternal(link(m!.homepage))}>{tr('เว็บไซต์', 'Website')}</button>}{link(m?.bugs) && <button class="link" onClick={() => platform.openExternal(link(m!.bugs))}>{tr('แจ้งปัญหา', 'Report a problem')}</button>}</p></section>
    <section class="texts"><div class="segs" role="tablist"><button role="tab" aria-selected={part === 'read'} onClick={() => setPart('read')}>{tr('คำอธิบายจากผู้พัฒนา', 'From the developer')}</button><button role="tab" aria-selected={part === 'log'} onClick={() => setPart('log')}>{tr('ประวัติเวอร์ชัน', 'Changes')}</button></div>
      {waiting && !x ? <p class="hint">{tr('กำลังโหลด…', 'Loading…')}</p> : part === 'read' ? <Text key={`r${!!m}${!!x}`} load={text('readme', README)} none={tr('ผู้พัฒนาไม่ได้เขียนคำอธิบายไว้', 'The developer wrote no description')} /> : <Text key={`l${!!m}${!!x}`} load={text('changelog', CHANGES)} none={tr('ผู้พัฒนาไม่ได้เขียนประวัติเวอร์ชันไว้', 'The developer wrote no change log')} />}</section>
  </div></div>
}
