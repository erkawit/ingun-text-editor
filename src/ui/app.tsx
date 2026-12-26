import { signal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { platform } from '../platform'
import { bottom, claudeOpen, fail, folder, load, narrow, store, tr, view, type View } from '../state'
import { active, open } from '../files'
import { command, exec, keyLabel, keyOf } from '../commands'
import { busy } from '../claude/agent'
import { openSettings } from '../builtin'
import { Claude } from './claude'
import { Icon } from './icons'
import { EditorArea, StatusBar, Tabs } from './main-area'
import { Menu, menuAt, type MenuItem } from './menu'
import { Dialog, Picker, Toasts } from './overlays'
import { Extensions, Output, Problems, Search } from './panels'
import { Files } from './tree'
import { lazyTerminal } from './lazy'

const sizes = signal<{ side: number; claude: number; bottom: number }>(load('sizes', { side: 270, claude: 380, bottom: 260 }))
function Grip({ k, axis, sign }: { k: 'side' | 'claude' | 'bottom'; axis: 'x' | 'y'; sign: 1 | -1 }) {
  const change = (v: number) => { sizes.value = { ...sizes.peek(), [k]: Math.max(k === 'bottom' ? 100 : 190, Math.min(v, (axis === 'x' ? innerWidth : innerHeight) * 0.6)) }; store('sizes', sizes.peek()) }
  return <div class={`grip ${axis}`} role="separator" tabIndex={0} aria-label={tr('ปรับขนาด', 'Resize')} aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'} aria-valuenow={sizes.value[k]}
    onKeyDown={(e) => { const d = { ArrowLeft: -16, ArrowUp: -16, ArrowRight: 16, ArrowDown: 16 }[e.key]; if (d) { e.preventDefault(); change(sizes.peek()[k] + d * sign) } }}
    onPointerDown={(e) => { const el = e.currentTarget, from = axis === 'x' ? e.clientX : e.clientY, was = sizes.peek()[k]; el.setPointerCapture(e.pointerId); el.onpointermove = (m) => change(was + ((axis === 'x' ? m.clientX : m.clientY) - from) * sign); el.onpointerup = () => { el.onpointermove = null } }} />
}
const item = (id: string): MenuItem => { const c = command(id); return { label: c ? tr(...c.title) : id, hint: c && !narrow.peek() ? keyLabel(keyOf(c)) : undefined, run: () => exec(id), disabled: !c || (c.when ? !c.when() : false) } }
const line: MenuItem = { label: '', line: true }
const mainMenu = () => [item('file.new'), item('file.open'), item('file.openFolder'), line, item('file.save'), item('file.saveAs'), line, item('edit.find'), item('edit.replace'), item('edit.format'), ...(platform.caps.terminal ? [item('run.file')] : []), ...(active.peek()?.lang.peek().id === 'markdown' ? [item('view.preview')] : []), line, item('view.theme'), item('view.commands'), item('view.settings'), item('help.manual')]

function TitleBar() {
  const f = folder.value, d = active.value
  useEffect(() => { document.title = `${d ? `${d.dirty.value ? '● ' : ''}${d.title.value} - ` : ''}${f ? `${f.name} - ` : ''}IngUn Text Editor`; if (platform.setTitle) void import('../themes').then(({ themeColors: c, isDark }) => c.peek().act && platform.setTitle!(document.title, isDark.peek(), c.peek().act, c.peek()['act-fg'])) }, [d, f, d?.dirty.value, d?.title.value])
  return <header class={`top os-${platform.os}`}>
    <button class="brand" aria-haspopup="menu" title={tr('เมนู', 'Menu')} onClick={(e) => menuAt(e, mainMenu(), true)}><img src="./mark.png" alt="" width={24} height={24} /><Icon name={narrow.value ? 'menu' : 'down'} size={narrow.value ? 18 : 13} /></button>
    {narrow.value ? <span class="crumb">{d?.title.value ?? 'IngUn Text Editor'}{d?.dirty.value ? ' ●' : ''}</span> : <button class="find" onClick={() => exec('view.files')}><Icon name="search" size={14} /><span>{f ? f.name : tr('ค้นหาไฟล์หรือคำสั่ง', 'Search files or commands')}</span><kbd>{keyLabel('mod+p')}</kbd></button>}
    <span class="gap" />
    {narrow.value && d?.kind === 'text' && <button class="ib" title={tr('บันทึก', 'Save')} onClick={() => exec('file.save')}><Icon name="save" /></button>}
    {!narrow.value && <button class={`cl${claudeOpen.value ? ' on' : ''}`} aria-pressed={claudeOpen.value} onClick={() => exec('claude.toggle')}><Icon name="claude" size={16} />Claude{busy.value && <i />}</button>}
  </header>
}
const VIEWS: [View, string, string, string][] = [['files', 'files', 'ไฟล์', 'Files'], ['search', 'search', 'ค้นหา', 'Search'], ['extensions', 'plugin', 'ปลั๊กอิน', 'Plugins']]
function Rail() {
  const list = narrow.value ? [...VIEWS, ['claude', 'claude', 'Claude', 'Claude'] as (typeof VIEWS)[0]] : VIEWS
  return <nav class="rail" aria-label={tr('แผงหลัก', 'Main panels')}>
    {narrow.value && <button class={!view.value && active.value?.kind !== 'settings' ? 'on' : ''} onClick={() => { view.value = null }}><Icon name="edit" size={21} /><span>{tr('แก้ไข', 'Edit')}</span></button>}
    {list.map(([v, icon, th, en]) => <button key={v} class={view.value === v ? 'on' : ''} aria-pressed={view.value === v} title={tr(th, en)} onClick={() => { view.value = view.peek() === v ? null : v }}><Icon name={icon} size={21} /><span>{tr(th, en)}</span></button>)}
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
