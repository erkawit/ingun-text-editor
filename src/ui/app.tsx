import { signal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { platform } from '../platform'
import { bottom, claudeOpen, fail, folder, load, narrow, store, tr, view, type View } from '../state'
import { active, docs, open } from '../files'
import { command, exec, keyLabel, keyOf } from '../commands'
import { busy } from '../claude/agent'
import { openSettings } from '../builtin'
import { Claude } from './claude'
import { Icon } from './icons'
import { EditorArea, StatusBar, Tabs } from './main-area'
import { Menu, menuAt, type MenuItem } from './menu'
import { Dialog, Picker, Toasts } from './overlays'
import { Output, Problems, Search } from './panels'
import { Extensions, shownPlugin } from './plugins'
import { Files } from './tree'
import { lazyTerminal } from './lazy'

const sizes = signal<{ side: number; claude: number; bottom: number }>(load('sizes', { side: 300, claude: 380, bottom: 260 }))
function Grip({ k, axis, sign }: { k: 'side' | 'claude' | 'bottom'; axis: 'x' | 'y'; sign: 1 | -1 }) {
  const change = (v: number) => { sizes.value = { ...sizes.peek(), [k]: Math.max(k === 'bottom' ? 100 : 190, Math.min(v, (axis === 'x' ? innerWidth : innerHeight) * 0.6)) }; store('sizes', sizes.peek()) }
  return <div class={`grip ${axis}`} role="separator" tabIndex={0} aria-label={tr('ปรับขนาด', 'Resize')} aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'} aria-valuenow={sizes.value[k]}
    onKeyDown={(e) => { const d = { ArrowLeft: -16, ArrowUp: -16, ArrowRight: 16, ArrowDown: 16 }[e.key]; if (d) { e.preventDefault(); change(sizes.peek()[k] + d * sign) } }}
    onPointerDown={(e) => { const el = e.currentTarget, from = axis === 'x' ? e.clientX : e.clientY, was = sizes.peek()[k]; el.setPointerCapture(e.pointerId); el.onpointermove = (m) => change(was + ((axis === 'x' ? m.clientX : m.clientY) - from) * sign); el.onpointerup = () => { el.onpointermove = null } }} />
}
const ICONS: Record<string, string> = { 'file.new': 'newfile', 'file.open': 'file', 'file.openFolder': 'folderopen', 'file.save': 'save', 'file.saveAs': 'copy', 'file.close': 'close', 'edit.find': 'search', 'edit.replace': 'replace', 'edit.format': 'format', 'run.file': 'play', 'view.preview': 'eye', 'view.problems': 'warn', 'view.theme': 'palette', 'view.commands': 'terminal', 'view.settings': 'settings', 'help.manual': 'book' }
const item = (id: string): MenuItem => { const c = command(id); return { icon: ICONS[id], label: c ? tr(...c.title) : id, hint: c && !narrow.peek() ? keyLabel(keyOf(c)) : undefined, run: () => exec(id), disabled: !c || (c.when ? !c.when() : false) } }
const line: MenuItem = { label: '', line: true }
const mainMenu = () => [item('file.new'), item('file.open'), item('file.openFolder'), line, item('file.save'), item('file.saveAs'), ...(narrow.peek() ? [item('file.close')] : []), line, item('edit.find'), item('edit.replace'), item('edit.format'), ...(platform.caps.terminal ? [item('run.file')] : []), ...(active.peek()?.lang.peek().id === 'markdown' ? [item('view.preview')] : []), ...(narrow.peek() && active.peek()?.kind === 'text' ? [item('view.problems')] : []), line, item('view.theme'), item('view.commands'), item('view.settings'), item('help.manual')]

/** The bar of a phone says where you are: the page, or the file and its language. */
function PhoneBar() {
  const v = view.value, d = active.value, f = folder.value, plugin = v === 'extensions' ? shownPlugin.value : null, text = !v && d?.kind === 'text'
  const title = plugin ? tr('รายละเอียดปลั๊กอิน', 'Plugin details') : v === 'files' ? (f?.name ?? tr('ไฟล์', 'Files')) : v === 'search' ? tr('ค้นหาทุกไฟล์', 'Search files') : v === 'extensions' ? tr('ปลั๊กอิน', 'Plugins') : v === 'claude' ? 'Claude' : (d?.title.value ?? 'IngUn Text Editor')
  const button = (icon: string, label: string, run: (e: MouseEvent) => unknown) => <button class="ib" title={label} onClick={run}><Icon name={icon} size={21} /></button>
  return <header class="top">
    {plugin ? button('back', tr('กลับ', 'Back'), () => { shownPlugin.value = null }) : <img class="mark" src="./mark.png" alt="" width={30} height={30} />}
    <div class="where"><b>{title}</b>{!v && !d && <small>{tr('เปิดและแก้ได้ทุกไฟล์ ทุกภาษา', 'Opens and edits every file')}</small>}{text && <small>{d.dirty.value ? tr('ยังไม่บันทึก', 'Not saved') + ' • ' : ''}{d.lang.value.name}</small>}</div>
    <span class="gap" />
    {text ? <>{button('search', tr('ค้นหาในไฟล์', 'Find in file'), () => exec('edit.find'))}{button('save', tr('บันทึก', 'Save'), () => exec('file.save'))}</> : d?.kind !== 'settings' || v ? button('settings', tr('ตั้งค่า', 'Settings'), () => openSettings()) : null}
    <button class="ib" aria-haspopup="menu" title={tr('เมนู', 'Menu')} onClick={(e) => menuAt(e, mainMenu(), true)}><Icon name="more" size={22} /></button>
  </header>
}
function TitleBar() {
  const f = folder.value, d = active.value
  useEffect(() => { document.title = `${d ? `${d.dirty.value ? '● ' : ''}${d.title.value} - ` : ''}${f ? `${f.name} - ` : ''}IngUn Text Editor`; if (platform.setTitle) void import('../themes').then(({ themeColors: c, isDark }) => c.peek().act && platform.setTitle!(document.title, isDark.peek(), c.peek().act, c.peek()['act-fg'])) }, [d, f, d?.dirty.value, d?.title.value])
  if (narrow.value) return <PhoneBar />
  return <header class={`top os-${platform.os}`}>
    <button class="brand" aria-haspopup="menu" title={tr('เมนู', 'Menu')} onClick={(e) => menuAt(e, mainMenu(), true)}><img src="./mark.png" alt="" width={24} height={24} /><Icon name="down" size={13} /></button>
    <button class="find" onClick={() => exec('view.files')}><Icon name="search" size={14} /><span>{f ? f.name : tr('ค้นหาไฟล์หรือคำสั่ง', 'Search files or commands')}</span><kbd>{keyLabel('mod+p')}</kbd></button>
    <span class="gap" />
    <button class={`cl${claudeOpen.value ? ' on' : ''}`} aria-pressed={claudeOpen.value} onClick={() => exec('claude.toggle')}><Icon name="claude" size={16} />Claude{busy.value && <i />}</button>
  </header>
}
const VIEWS: [View, string, string, string][] = [['files', 'files', 'ไฟล์', 'Files'], ['search', 'search', 'ค้นหา', 'Search'], ['extensions', 'plugin', 'ปลั๊กอิน', 'Plugins']]
function Rail() {
  const list = narrow.value ? [...VIEWS, ['claude', 'claude', 'Claude', 'Claude'] as (typeof VIEWS)[0]] : VIEWS
  return <nav class="rail" aria-label={tr('แผงหลัก', 'Main panels')}>
    {narrow.value && <button class={!view.value ? 'on' : ''} aria-pressed={!view.value} onClick={() => { view.value = null }}><Icon name={docs.value.length ? 'edit' : 'home'} size={21} /><span>{docs.value.length ? tr('แก้ไข', 'Edit') : tr('หน้าแรก', 'Home')}</span></button>}
    {list.map(([v, icon, th, en]) => <button key={v} class={view.value === v ? 'on' : ''} aria-pressed={view.value === v} title={tr(th, en)} onClick={() => { shownPlugin.value = null; view.value = view.peek() === v && !narrow.peek() ? null : v }}><Icon name={icon} size={21} /><span>{tr(th, en)}</span></button>)}
    {!narrow.value && <><span class="gap" /><button title={tr('ตั้งค่า', 'Settings')} onClick={() => openSettings()}><Icon name="settings" size={21} /><span>{tr('ตั้งค่า', 'Settings')}</span></button></>}
  </nav>
}
function Bottom() {
  const b = bottom.value, Term = lazyTerminal.value
  useEffect(() => { if (b === 'terminal' && !lazyTerminal.peek()) void import('./terminal').then((m) => { lazyTerminal.value = m.TerminalPanel }) }, [b])
  if (!b) return null
  const tab = (k: typeof b, th: string, en: string) => <button role="tab" aria-selected={b === k} onClick={() => { bottom.value = k }}>{tr(th, en)}</button>
  return <><Grip k="bottom" axis="y" sign={-1} /><section class="bottom" style={{ height: `${sizes.value.bottom}px` }}><header>{platform.caps.terminal && tab('terminal', 'เทอร์มินัล', 'Terminal')}{tab('problems', 'ปัญหา', 'Problems')}{tab('output', 'ข้อความ', 'Output')}<span class="gap" /><button class="ib" title={tr('ปิดแผง', 'Close panel')} onClick={() => { bottom.value = null }}><Icon name="close" size={14} /></button></header>
    {b === 'terminal' && Term && <Term />}{b === 'problems' && <Problems />}{b === 'output' && <Output />}</section></>
}
export function App() {
  const v = view.value, n = narrow.value, side = v && (n || v !== 'claude') ? v : null
  const drop = async (e: DragEvent) => {
    if (!e.dataTransfer?.files.length) return
    e.preventDefault(); e.stopPropagation()
    for (const f of e.dataTransfer.files) {
      const path = window.ingun?.pathOf?.(f)
      if (path) await open({ path, name: f.name }).catch(fail)
    }
  }
  return <div class={`app${n ? ' narrow' : ''}`} onDropCapture={(e) => void drop(e)} onDragOver={(e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() }}>
    <TitleBar />
    <div class="body">
      {!n && <Rail />}
      {side && <><aside class="side" style={n ? undefined : { width: `${sizes.value.side}px` }}>{side === 'files' && <Files />}{side === 'search' && <Search />}{side === 'extensions' && <Extensions />}{side === 'claude' && <Claude />}</aside>{!n && <Grip k="side" axis="x" sign={1} />}</>}
      <main style={n && side ? { display: 'none' } : undefined}><Tabs /><EditorArea /><Bottom /></main>
      {!n && claudeOpen.value && <><Grip k="claude" axis="x" sign={-1} /><aside class="side right" style={{ width: `${sizes.value.claude}px` }}><Claude /></aside></>}
    </div>
    {n ? <Rail /> : <StatusBar />}
    <Picker /><Dialog /><Menu /><Toasts />
  </div>
}
