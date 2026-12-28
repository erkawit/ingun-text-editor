import { signal } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import { platform, type Entry } from '../platform'
import { ask, dialog, fail, folder, narrow, prompt, recent, tr, treeVersion, view } from '../state'
import { active, closeWhere, open, openFolder, renamed } from '../files'
import { exec } from '../commands'
import { FileIcon } from './fileicon'
import { Icon } from './icons'
import { menuAt, type MenuItem } from './menu'
import { Recents } from './recents'

const expanded = signal<Set<string>>(new Set())
const focusPath = signal<string | null>(null)
const HIDE = new Set(['.git', '.DS_Store', 'Thumbs.db'])
const order = (a: Entry, b: Entry) => (a.dir === b.dir ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) : a.dir ? -1 : 1)

export async function newIn(dir: string, isDir: boolean) {
  const name = await prompt(isDir ? tr('ชื่อโฟลเดอร์ใหม่', 'New folder name') : tr('ชื่อไฟล์ใหม่', 'New file name'), '', { ok: tr('สร้าง', 'Create') })
  if (!name) return
  try {
    const p = await platform.create(dir, name, isDir)
    expanded.value = new Set([...expanded.peek(), dir, ...(isDir ? [p] : [])])
    treeVersion.value++
    if (!isDir) await open({ path: p, name: name.split('/').pop() })
  } catch (e) { fail(e) }
}
async function renameEntry(e: Entry) {
  const name = await prompt(tr('เปลี่ยนชื่อ', 'Rename'), e.name, { ok: tr('เปลี่ยนชื่อ', 'Rename') })
  if (!name || name === e.name) return
  try { renamed(e.path, await platform.rename(e.path, name)); treeVersion.value++ } catch (x) { fail(x) }
}
async function removeEntry(e: Entry) {
  const a = await ask(tr(`ลบ ${e.name} ไหม`, `Delete ${e.name}?`), platform.kind === 'electron' ? tr('จะย้ายไปถังขยะ กู้คืนได้จากที่นั่น', 'It goes to the trash, where you can restore it.') : tr('ลบแล้วกู้คืนไม่ได้', 'This cannot be undone.'), [{ label: tr('ลบ', 'Delete'), value: 'ok', danger: true }, { label: tr('ยกเลิก', 'Cancel'), value: '' }])
  if (a !== 'ok') return
  try { await platform.remove(e.path); treeVersion.value++; await closeWhere((d) => !!d.path && !d.dirty.peek() && (d.path === e.path || d.path.startsWith(e.path + '/') || d.path.startsWith(e.path + '\\'))) } catch (x) { fail(x) }
}
function menuFor(e: Entry, root = false): MenuItem[] {
  return [
    ...(e.dir ? [{ label: tr('ไฟล์ใหม่', 'New file'), run: () => newIn(e.path, false) }, { label: tr('โฟลเดอร์ใหม่', 'New folder'), run: () => newIn(e.path, true) }] : [{ label: tr('เปิด', 'Open'), run: () => open(e).catch(fail) }, { label: tr('เปิดแบบเลขฐานสิบหก', 'Open as hex'), run: () => open(e, { as: 'hex' }).catch(fail) }]),
    ...(root ? [] : [{ label: tr('เปลี่ยนชื่อ', 'Rename'), run: () => renameEntry(e) }, { label: tr('ลบ', 'Delete'), danger: true, run: () => removeEntry(e) }]),
    ...(platform.caps.reveal ? [{ label: tr('แสดงในโฟลเดอร์ของเครื่อง', 'Show in file manager'), run: () => platform.reveal(e.path) }] : []),
    ...(platform.kind !== 'android' ? [{ label: tr('คัดลอกที่อยู่ไฟล์', 'Copy path'), run: () => navigator.clipboard.writeText(e.path) }] : []),
  ]
}

function Rows({ dir, depth }: { dir: string; depth: number }) {
  const [list, setList] = useState<Entry[] | null>(null)
  const [error, setError] = useState('')
  const v = treeVersion.value
  useEffect(() => { let on = true; platform.list(dir).then((l) => { if (on) { setList(l.filter((e) => !HIDE.has(e.name)).sort(order)); setError('') } }, (e) => { if (on) { setList([]); setError(e.message) } }); return () => { on = false } }, [dir, v])
  if (error) return <p class="hint" style={{ paddingLeft: `${depth * 14 + 20}px` }}>{tr('เปิดโฟลเดอร์นี้ไม่ได้', 'This folder can’t be opened')}</p>
  return <>{list?.map((e) => {
    const on = expanded.value.has(e.path), sel = active.value?.path === e.path
    const act = () => { focusPath.value = e.path; if (e.dir) { const s = new Set(expanded.peek()); on ? s.delete(e.path) : s.add(e.path); expanded.value = s } else { open(e).catch(fail); if (narrow.peek()) view.value = null } }
    return <div key={e.path} role="none">
      <button class={`row${sel ? ' on' : ''}`} role="treeitem" aria-level={depth + 1} aria-expanded={e.dir ? on : undefined} aria-selected={sel} style={{ paddingLeft: `${depth * 14 + 8}px` }} title={e.name} onClick={act}
        onContextMenu={(ev) => { ev.preventDefault(); menuAt(ev, menuFor(e)) }}
        onKeyDown={(ev) => { if (ev.key === 'F2') void renameEntry(e); if (ev.key === 'Delete') void removeEntry(e) }}>
        <span class={`twist${on ? ' open' : ''}`}>{e.dir && <Icon name="chevron" size={12} />}</span><FileIcon name={e.name} dir={e.dir} open={on} /><span class="name">{e.name}</span>
      </button>
      {e.dir && on && <Rows dir={e.path} depth={depth + 1} />}
    </div>
  })}</>
}

export function Files() {
  const f = folder.value
  const ref = useRef<HTMLDivElement>(null)
  if (!f) return <><header class="side-head"><h2>{tr('ไฟล์', 'Files')}</h2></header><div class="scroll"><div class="empty">
    {narrow.value && <span class="pict"><Icon name="folderopen" size={34} /></span>}<p>{tr('เปิดโฟลเดอร์เพื่อดูไฟล์ทั้งโปรเจกต์ หรือเปิดทีละไฟล์ก็ได้', 'Open a folder to see a whole project, or open single files.')}</p>
    <button class="primary" onClick={() => exec('file.openFolder')}>{tr('เปิดโฟลเดอร์', 'Open folder')}</button>
    <button onClick={() => exec('file.open')}>{tr('เปิดไฟล์', 'Open file')}</button>
  </div>{recent.value.length > 0 && <div class="lately"><h3>{tr('เปิดล่าสุด', 'Recent')}</h3><Recents max={8} /></div>}</div></>
  const arrows = (e: KeyboardEvent) => {
    if (!/^Arrow(Up|Down|Left|Right)$/.test(e.key) || dialog.peek()) return
    const all = [...ref.current!.querySelectorAll<HTMLElement>('.row')], i = all.indexOf(document.activeElement as HTMLElement)
    if (i < 0) return
    e.preventDefault()
    if (e.key === 'ArrowDown') all[i + 1]?.focus(); else if (e.key === 'ArrowUp') all[i - 1]?.focus()
    else if ((e.key === 'ArrowRight') === (all[i].getAttribute('aria-expanded') === 'false')) { if (all[i].hasAttribute('aria-expanded')) all[i].click() }
  }
  return <>
    <header class="side-head tree-head"><h2 title={f.path}>{narrow.value ? tr('ไฟล์และโฟลเดอร์', 'Files and folders') : f.name}</h2>
      <button class="ib" title={tr('ไฟล์ใหม่', 'New file')} onClick={() => newIn(f.path, false)}><Icon name="newfile" size={16} /></button>
      <button class="ib" title={tr('โฟลเดอร์ใหม่', 'New folder')} onClick={() => newIn(f.path, true)}><Icon name="newfolder" size={16} /></button>
      <button class="ib" title={tr('โหลดใหม่', 'Refresh')} onClick={() => treeVersion.value++}><Icon name="refresh" size={16} /></button>
      <button class="ib" title={tr('พับทั้งหมด', 'Collapse all')} onClick={() => { expanded.value = new Set() }}><Icon name="collapse" size={16} /></button>
      <button class="ib" title={tr('ปิดโฟลเดอร์', 'Close folder')} onClick={() => { folder.value = null }}><Icon name="close" size={16} /></button>
    </header>
    <div class="scroll tree" role="tree" aria-label={f.name} ref={ref} onKeyDown={arrows} onContextMenu={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); menuAt(e, menuFor(f, true)) } }}><Rows dir={f.path} depth={0} /></div>
  </>
}
export { openFolder }
