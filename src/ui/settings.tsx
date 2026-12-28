import { useState } from 'preact/hooks'
import { platform } from '../platform'
import { ask, fail, set, settings, toast, tr, update, type Settings } from '../state'
import { allThemes, setTheme } from '../themes'
import { commandList, commandsVersion, eventKey, keyLabel, keyOf, titleOf } from '../commands'
import { iconThemes, installed } from '../ext/manager'
import { hasKey, MODELS, setKey } from '../claude/agent'
import { KeySetup } from './claude'
import { available, retryServers, running, SERVERS } from '../lsp'
import stats from '../generated/stats.json'

function Row({ label, hint, children }: { label: string; hint?: string; children: any }) { return <label class="set"><span>{label}{hint && <small>{hint}</small>}</span>{children}</label> }
const Toggle = ({ k, label, hint }: { k: { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]; label: string; hint?: string }) => <Row label={label} hint={hint}><input type="checkbox" class="switch" checked={settings.value[k] as boolean} onChange={(e) => set(k, e.currentTarget.checked)} /></Row>
const Num = ({ k, label, min, max, step = 1 }: { k: 'fontSize' | 'tabSize' | 'lineHeight'; label: string; min: number; max: number; step?: number }) => <Row label={label}><input type="number" min={min} max={max} step={step} value={settings.value[k]} onChange={(e) => { const v = Number(e.currentTarget.value); if (v >= min && v <= max) set(k, v); else e.currentTarget.value = String(settings.peek()[k]) }} /></Row>

export function UpdateBox() {
  const u = update.value
  if (!platform.caps.updates) return null
  return <div class="upd" role="status">
    {(u.state === 'idle' || u.state === 'latest') && <><p>{u.state === 'latest' ? tr('ใช้เวอร์ชันล่าสุดอยู่แล้ว', 'You have the latest version') : ''}</p><button onClick={() => platform.updateCheck(true)}>{tr('ตรวจหาอัปเดต', 'Check for updates')}</button></>}
    {u.state === 'checking' && <p>{tr('กำลังตรวจ…', 'Checking…')}</p>}
    {u.state === 'available' && <><p><b>{tr(`มีเวอร์ชัน ${u.version}`, `Version ${u.version} is available`)}</b></p>{u.notes && <pre class="notes">{u.notes}</pre>}<button class="primary" onClick={() => (u.manual ? platform.openExternal(u.manual) : platform.updateInstall())}>{u.manual ? tr('ไปหน้าดาวน์โหลด', 'Open the download page') : tr('ดาวน์โหลดและอัปเดต', 'Download and update')}</button></>}
    {u.state === 'downloading' && <><p>{tr(`กำลังดาวน์โหลด ${u.version}`, `Downloading ${u.version}`)} {u.percent}%</p><progress max={100} value={u.percent} /></>}
    {u.state === 'ready' && <><p>{platform.os === 'mac' ? tr('ดับเบิลคลิกแอพในหน้าต่างที่เปิดขึ้น แล้วกดอัปเดต', 'Double-click the app in the window that opened, then press Update') : platform.os === 'android' ? tr('ยืนยันการติดตั้งในหน้าต่างของ Android', 'Confirm the install in the Android window') : tr(`เวอร์ชัน ${u.version} พร้อมแล้ว งานที่ยังไม่บันทึกจะยังอยู่`, `Version ${u.version} is ready. Unsaved work is kept.`)}</p><button class="primary" onClick={() => platform.updateInstall()}>{platform.os === 'windows' || platform.os === 'linux' ? tr('เปิดใหม่และอัปเดต', 'Restart and update') : tr('เปิดตัวติดตั้งอีกครั้ง', 'Open the installer again')}</button></>}
    {u.state === 'error' && <><p class="bad">{tr('อัปเดตไม่สำเร็จ', 'Update failed')}: {u.message}</p><button onClick={() => platform.updateCheck(true)}>{tr('ลองใหม่', 'Try again')}</button></>}
  </div>
}

function Keys() {
  const [q, setQ] = useState(''), [edit, setEdit] = useState<string | null>(null)
  commandsVersion.value
  const list = commandList().filter((c) => !c.hidden && `${c.title.join(' ')} ${keyLabel(keyOf(c))}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(!keyOf(a)) - Number(!keyOf(b)))
  const save = (id: string, k: string | null) => { const keys = { ...settings.peek().keys }; if (k === null) delete keys[id]; else { for (const c of commandList()) if (c.id !== id && keyOf(c) === k) keys[c.id] = ''; keys[id] = k } set('keys', keys); setEdit(null) }
  return <><input type="search" value={q} placeholder={tr('ค้นหาคำสั่งหรือปุ่ม', 'Search commands or keys')} aria-label={tr('ค้นหาคำสั่งหรือปุ่ม', 'Search commands or keys')} onInput={(e) => setQ(e.currentTarget.value)} />
    <div class="keys">{list.slice(0, 80).map((c) => <div key={c.id}><span>{titleOf(c)}</span>
      {edit === c.id ? <input autofocus readOnly data-capture-keys placeholder={tr('กดปุ่มที่ต้องการ', 'Press keys')} ref={(el) => { el?.focus() }} onBlur={() => setEdit(null)} onKeyDown={(e) => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') setEdit(null); else if (!['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) save(c.id, eventKey(e)) }} />
        : <button onClick={() => setEdit(c.id)} title={tr('เปลี่ยนปุ่ม', 'Change')}>{keyLabel(keyOf(c)) || '—'}</button>}{c.id in settings.value.keys && <button class="link" onClick={() => save(c.id, null)}>{tr('คืนค่าเดิม', 'Reset')}</button>}</div>)}</div></>
}
function PluginSettings() {
  const list = installed.value.filter((x) => x.enabled && x.manifest.contributes?.configuration)
  if (!list.length) return null
  const put = (k: string, v: unknown) => set('extensions', { ...settings.peek().extensions, [k]: v })
  return <section id="set-plugins"><h2>{tr('ค่าของปลั๊กอิน', 'Plugin settings')}</h2>{list.map((x) => <details key={x.id}><summary>{x.title}</summary>{[x.manifest.contributes.configuration].flat().flatMap((c: any) => Object.entries<any>(c.properties ?? {})).slice(0, 200).map(([k, p]) => {
    const v = settings.value.extensions[k] ?? p.default, type = Array.isArray(p.type) ? p.type[0] : p.type
    return <Row key={k} label={k} hint={String(p.description ?? p.markdownDescription ?? '').slice(0, 240)}>{type === 'boolean' ? <input type="checkbox" class="switch" checked={!!v} onChange={(e) => put(k, e.currentTarget.checked)} /> : p.enum ? <select value={String(v ?? '')} onChange={(e) => put(k, p.enum.find((o: any) => String(o) === e.currentTarget.value))}>{p.enum.map((o: any) => <option key={String(o)}>{String(o)}</option>)}</select>
      : type === 'string' || type === 'number' || type === 'integer' ? <input value={String(v ?? '')} {...({ type: type === 'string' ? 'text' : 'number' } as object)} onChange={(e) => put(k, type === 'string' ? e.currentTarget.value : Number(e.currentTarget.value))} />
        : <input value={JSON.stringify(v ?? null)} spellcheck={false} onChange={(e) => { try { put(k, JSON.parse(e.currentTarget.value)) } catch { void toast(tr('รูปแบบ JSON ไม่ถูกต้อง', 'Not valid JSON'), 'warn') } }} />}</Row>
  })}</details>)}</section>
}

export function SettingsPage() {
  const s = settings.value
  const parts: [string, string, boolean][] = [['set-look', tr('หน้าตา', 'Appearance'), true], ['set-edit', tr('การแก้ไข', 'Editing'), true], ['set-save', tr('การบันทึก', 'Saving'), true], ['set-claude', 'Claude', true], ['set-servers', tr('ตัวช่วยเขียนโค้ด', 'Language servers'), platform.caps.lsp], ['set-plugins', tr('ปลั๊กอิน', 'Plugins'), installed.value.some((x) => x.enabled && x.manifest.contributes?.configuration)], ['set-keys', tr('ปุ่มลัด', 'Shortcuts'), platform.kind !== 'android'], ['set-about', tr('เกี่ยวกับและอัปเดต', 'About and updates'), true]]
  return <div class="page scroll settings"><nav aria-label={tr('หมวดการตั้งค่า', 'Settings sections')}>{parts.filter((p) => p[2]).map(([id, name]) => <button key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{name}</button>)}</nav><div class="page-in">
    <h1>{tr('ตั้งค่า', 'Settings')}</h1>
    <section id="set-look"><h2>{tr('หน้าตา', 'Appearance')}</h2>
      <Row label="ภาษา / Language"><select value={s.language} onChange={(e) => set('language', e.currentTarget.value as 'th' | 'en')}><option value="th">ไทย</option><option value="en">English</option></select></Row>
      <Row label={tr('ธีมสี', 'Colour theme')}><select value={s.theme} onChange={(e) => setTheme(e.currentTarget.value)}>{(['dark', 'light'] as const).map((t) => <optgroup key={t} label={t === 'dark' ? tr('มืด', 'Dark') : tr('สว่าง', 'Light')}>{allThemes().filter((x) => x.type === t).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}</select></Row>
      <Toggle k="followSystem" label={tr('สลับมืดและสว่างตามเครื่อง', 'Follow the system light and dark mode')} />
      {iconThemes.value.length > 0 && <Row label={tr('ไอคอนไฟล์', 'File icons')}><select value={s.iconTheme} onChange={(e) => set('iconTheme', e.currentTarget.value)}><option value="">IngUn</option>{iconThemes.value.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Row>}
      <Num k="fontSize" label={tr('ขนาดตัวอักษร', 'Font size')} min={8} max={40} /><Num k="lineHeight" label={tr('ระยะบรรทัด', 'Line height')} min={1} max={3} step={0.1} />
      <Row label={tr('ฟอนต์โค้ด', 'Code font')} hint={tr('ชื่อฟอนต์ที่มีในเครื่อง เว้นว่างเพื่อใช้ JetBrains Mono', 'A font installed on this device. Leave empty for JetBrains Mono')}><input value={s.fontFamily} onChange={(e) => set('fontFamily', e.currentTarget.value.replace(/[;{}<>]/g, ''))} /></Row></section>
    <section id="set-edit"><h2>{tr('การแก้ไข', 'Editing')}</h2>
      <Num k="tabSize" label={tr('ความกว้างแท็บ', 'Tab size')} min={1} max={8} /><Toggle k="insertSpaces" label={tr('ใช้ช่องว่างแทนแท็บ', 'Indent with spaces')} hint={tr('ไฟล์ที่มีการย่อหน้าอยู่แล้วจะใช้แบบเดิมของไฟล์', 'Files that already have indentation keep their own style')} />
      <Toggle k="wordWrap" label={tr('ตัดบรรทัดยาวให้พอดีจอ', 'Wrap long lines')} /><Toggle k="lineNumbers" label={tr('แสดงเลขบรรทัด', 'Line numbers')} /><Toggle k="whitespace" label={tr('แสดงช่องว่าง', 'Show whitespace')} />
      {(platform.kind === 'android' || matchMedia('(pointer: coarse)').matches) && <Toggle k="symbolBar" label={tr('แถบสัญลักษณ์เหนือคีย์บอร์ด', 'Symbol bar above the keyboard')} />}</section>
    <section id="set-save"><h2>{tr('การบันทึก', 'Saving')}</h2>
      <Row label={tr('บันทึกอัตโนมัติ', 'Auto save')}><select value={s.autoSave} onChange={(e) => set('autoSave', e.currentTarget.value as Settings['autoSave'])}><option value="off">{tr('ปิด', 'Off')}</option><option value="delay">{tr('หลังหยุดพิมพ์', 'After a pause')}</option><option value="blur">{tr('เมื่อสลับหน้าต่าง', 'When leaving the window')}</option></select></Row>
      <Toggle k="formatOnSave" label={tr('จัดรูปแบบโค้ดเมื่อบันทึก', 'Format on save')} /><Toggle k="trimWhitespace" label={tr('ตัดช่องว่างท้ายบรรทัดเมื่อบันทึก', 'Trim trailing spaces on save')} /><Toggle k="finalNewline" label={tr('เติมบรรทัดว่างท้ายไฟล์เมื่อบันทึก', 'End files with a newline')} /></section>
    <section id="set-claude"><h2>Claude</h2>{hasKey.value ? <Row label={tr('คีย์ Claude API', 'Claude API key')} hint={tr('เชื่อมต่อแล้ว', 'Connected')}><button type="button" onClick={async () => { if ((await ask(tr('ลบคีย์ออกจากเครื่องนี้ไหม', 'Remove the key from this device?'), '', [{ label: tr('ลบคีย์', 'Remove'), value: 'ok', danger: true }, { label: tr('ยกเลิก', 'Cancel'), value: '' }])) === 'ok') await setKey(null).catch(fail) }}>{tr('ลบคีย์', 'Remove key')}</button></Row> : <KeySetup />}
      <Row label={tr('โมเดล', 'Model')}><select value={s.claudeModel} onChange={(e) => set('claudeModel', e.currentTarget.value)}>{MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}: {tr(...m.note)}</option>)}</select></Row>
      <Row label={tr('ความละเอียดในการคิด', 'Effort')} hint={tr('สูงขึ้นจะรอบคอบขึ้น แต่ช้าและใช้เงินมากขึ้น', 'Higher is more careful, slower and costs more')}><select value={s.claudeEffort} onChange={(e) => set('claudeEffort', e.currentTarget.value as Settings['claudeEffort'])}><option value="low">{tr('น้อย', 'Low')}</option><option value="medium">{tr('กลาง', 'Medium')}</option><option value="high">{tr('มาก', 'High')}</option></select></Row></section>
    {platform.caps.lsp && <section id="set-servers"><h2>{tr('ตัวช่วยเขียนโค้ดรายภาษา', 'Language servers')}</h2><Toggle k="languageServers" label={tr('แนะนำโค้ดและตรวจจุดผิดขณะพิมพ์', 'Suggest code and find errors as you type')} />
      <table><tbody>{SERVERS.map((x) => <tr key={x.id}><td>{x.name}</td><td>{running.value.has(x.id) ? tr('กำลังทำงาน', 'Running') : available.value.has(x.id) ? tr('พร้อมใช้', 'Ready') : x.install?.startsWith('http') ? <button class="link" onClick={() => platform.openExternal(x.install!)}>{tr('วิธีติดตั้ง', 'How to install')}</button> : <code>{x.install}</code>}</td></tr>)}</tbody></table>
      <button onClick={retryServers}>{tr('ตรวจหาใหม่', 'Look again')}</button></section>}
    <PluginSettings />
    {platform.kind !== 'android' && <section id="set-keys"><h2>{tr('ปุ่มลัด', 'Keyboard shortcuts')}</h2><Keys /></section>}
    <section id="set-about"><h2>{tr('เกี่ยวกับ', 'About')}</h2><div class="about"><img src="./mark.png" alt="" width={56} height={56} /><div><p><b>IngUn Text Editor {platform.version}</b></p><p class="meta">{tr(`รู้จัก ${stats.languages} ภาษา มีสีโค้ดเฉพาะ ${stats.withGrammar} ภาษา`, `Knows ${stats.languages} languages, ${stats.withGrammar} with their own highlighting`)}</p></div></div>
      {platform.caps.updates && <><Toggle k="checkUpdates" label={tr('ตรวจหาอัปเดตเมื่อเปิดแอพ', 'Check for updates at start')} /><UpdateBox /></>}
      <p><button class="link" onClick={() => platform.openExternal('https://ingun-text-editor.vercel.app/manual')}>{tr('คู่มือใช้งาน', 'User guide')}</button> <button class="link" onClick={() => platform.openExternal('https://github.com/erkawit/ingun-text-editor')}>GitHub</button></p></section>
  </div></div>
}
