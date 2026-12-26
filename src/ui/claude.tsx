import { signal } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import { platform } from '../platform'
import { ask as askDialog, fail, folder, set, settings, tr } from '../state'
import { active, newFile, openSpecial } from '../files'
import { view as editorView, shownDoc } from '../editor/editor'
import { answer, ask, busy, clear, draftTool, hasKey, input, items, MODELS, setKey, stop, undoChange, usage, type Item } from '../claude/agent'
import { cursor } from '../state'
import { Diff } from './diff'
import { Icon } from './icons'
import { chatMarkdown } from './markdown'

const toolText = (n: string, i: any): [string, string] => ({
  list_files: [tr('ดูรายชื่อไฟล์', 'Listed files'), i.path ?? ''], read_file: [tr('อ่านไฟล์', 'Read'), i.path], search_text: [tr('ค้นหา', 'Searched'), i.query], get_problems: [tr('ดูปัญหาในโค้ด', 'Checked problems'), ''],
  edit_file: [tr('แก้ไฟล์', 'Edit'), i.path], write_file: [tr('เขียนไฟล์', 'Write'), i.path], delete_file: [tr('ลบไฟล์', 'Delete'), i.path], run_command: [tr('รันคำสั่ง', 'Run'), i.command],
} as Record<string, [string, string]>)[n] ?? [n, '']

export function KeySetup() {
  const [v, setV] = useState(''), [err, setErr] = useState(''), [wait, setWait] = useState(false)
  const save = async (e: Event) => { e.preventDefault(); setErr(''); setWait(true); try { await setKey(v.trim()); setV('') } catch (x: any) { setErr(x.message) } finally { setWait(false) } }
  return <form class="keyform" onSubmit={save}>
    <label for="api-key">{tr('คีย์ Claude API', 'Claude API key')}</label>
    <input id="api-key" type="password" value={v} onInput={(e) => setV(e.currentTarget.value)} placeholder="sk-ant-…" autocomplete="off" spellcheck={false} />
    {err && <p class="bad" role="alert">{err}</p>}
    <button class="primary" disabled={!v.trim() || wait}>{wait ? tr('กำลังตรวจคีย์…', 'Checking…') : tr('เชื่อมต่อ', 'Connect')}</button>
    <button type="button" class="link" onClick={() => platform.openExternal('https://platform.claude.com/settings/keys')}>{tr('สร้างคีย์ที่ Claude Console', 'Create a key in the Claude Console')}</button>
    <p class="hint">{tr('คีย์เก็บแบบเข้ารหัสในเครื่องนี้ และส่งไปที่ Anthropic เท่านั้น ค่าใช้งานคิดตามบัญชี API ของคุณ', 'The key is stored encrypted on this device and sent only to Anthropic. Use is billed to your API account.')}</p>
  </form>
}

function Tool({ i }: { i: Extract<Item, { type: 'tool' }> }) {
  const [label, what] = toolText(i.name, i.input), edit = !!i.change
  const [open, setOpen] = useState(false)
  const show = open || i.status === 'waiting'
  const full = () => openSpecial('diff', `claude-${i.id}`, `${i.change!.path} (Claude)`, { before: i.change!.before ?? '', after: i.change!.after ?? '', name: i.change!.path })
  return <div class={`tool ${i.status}`}>
    <button class="tool-head" aria-expanded={show} onClick={() => setOpen(!open)}><span class={`dot ${i.status}`} /><b>{label}</b><span class="what">{what}</span><Icon name="chevron" size={12} /></button>
    {show && <div class="tool-body">{edit ? <Diff compact before={i.change!.before ?? ''} after={i.change!.after ?? ''} name={i.change!.path} /> : i.name === 'run_command' ? <pre class="cmd">$ {i.input.command}</pre> : null}
      {!edit && i.result && <pre>{i.result}</pre>}{edit && i.status === 'failed' && <p class="bad">{i.result}</p>}</div>}
    {i.status === 'waiting' && <div class="approve" role="group" aria-label={tr('อนุญาตไหม', 'Allow this?')}>
      <button class="primary" onClick={() => answer('yes')}>{i.name === 'run_command' ? tr('รัน', 'Run') : i.name === 'delete_file' ? tr('ลบไฟล์', 'Delete file') : tr('ใช้การแก้นี้', 'Apply')}</button>
      {i.name !== 'delete_file' && <button onClick={() => answer('always')}>{i.name === 'run_command' ? tr('รันคำสั่งนี้ได้เสมอในแชตนี้', 'Always run this one in this chat') : tr('ใช้ทุกการแก้ในแชตนี้', 'Apply all in this chat')}</button>}
      <button onClick={() => answer('no')}>{tr('ไม่ใช้', 'Decline')}</button>{edit && <button class="link" onClick={full}>{tr('ดูเต็มจอ', 'Full view')}</button>}</div>}
    {i.status === 'declined' && <p class="meta">{tr('คุณไม่อนุญาต', 'Declined')}</p>}
    {edit && i.status === 'done' && show && <div class="approve">{i.undone ? <span class="meta">{tr('ย้อนกลับแล้ว', 'Undone')}</span> : <button onClick={() => void undoChange(i).catch(fail)}><Icon name="undo" size={14} />{tr('ย้อนกลับ', 'Undo')}</button>}<button class="link" onClick={full}>{tr('ดูเต็มจอ', 'Full view')}</button></div>}
  </div>
}
function Answer({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    for (const pre of ref.current?.querySelectorAll('pre') ?? []) {
      if (pre.querySelector('.code-acts')) continue
      const code = pre.textContent ?? '', bar = document.createElement('div')
      bar.className = 'code-acts'
      const b = (label: string, f: () => void) => { const x = document.createElement('button'); x.textContent = label; x.onclick = f; bar.append(x) }
      b(tr('คัดลอก', 'Copy'), () => void navigator.clipboard.writeText(code))
      b(tr('แทรก', 'Insert'), () => { const d = shownDoc(); if (d && active.peek() === d && editorView) { editorView.dispatch(editorView.state.replaceSelection(code.replace(/\n$/, ''))); editorView.focus() } else newFile(code) })
      pre.append(bar)
    }
  })
  return <div class="answer" ref={ref} dangerouslySetInnerHTML={{ __html: chatMarkdown(text) }} />
}
const IDEAS: [string, string][] = [['อธิบายไฟล์นี้ให้เข้าใจง่าย', 'Explain this file simply'], ['หาจุดผิดในไฟล์นี้แล้วแก้ให้', 'Find and fix the bugs in this file'], ['เขียนเทสต์ให้โค้ดที่เลือก', 'Write tests for the selected code'], ['สร้างหน้าเว็บแนะนำตัวแบบง่ายในโฟลเดอร์นี้', 'Build a simple personal web page in this folder']]
const follow = signal(true)

export function Claude() {
  const box = useRef<HTMLTextAreaElement>(null), list = useRef<HTMLDivElement>(null), s = settings.value
  // Comparisons grow after they appear, so follow the size and not only the messages.
  useEffect(() => { const l = list.current!, r = new ResizeObserver(() => { if (follow.peek()) l.scrollTo(0, 1e9) }); r.observe(l.firstElementChild!); r.observe(l); return () => r.disconnect() }, [])
  useEffect(() => { box.current?.focus() }, [hasKey.value])
  useEffect(() => { const t = box.current; if (t) { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 200)}px` } }, [input.value])
  const send = () => { const t = input.peek(); if (!t.trim() || busy.peek()) return; input.value = ''; follow.value = true; void ask(t) }
  const u = usage.value, d = active.value
  cursor.value
  const sel = d?.kind === 'text' && d.state && !d.state.selection.main.empty
  return <section class="claude" aria-label="Claude">
    <header class="side-head"><h2><Icon name="claude" size={16} />Claude</h2>
      {platform.caps.terminal && <button class="ib" title={tr('เปิด Claude Code ในเทอร์มินัล (ใช้บัญชี Claude ที่ล็อกอินไว้)', 'Open Claude Code in the terminal (uses your Claude sign-in)')} onClick={() => void import('./terminal').then((m) => m.newTerminal('claude'))}><Icon name="terminal" size={16} /></button>}
      {items.value.length > 0 && <button class="ib" title={tr('เริ่มแชตใหม่', 'New chat')} onClick={async () => { if ((await askDialog(tr('เริ่มแชตใหม่ไหม', 'Start a new chat?'), tr('แชตนี้จะถูกลบออกจากเครื่อง ไฟล์ที่แก้ไปแล้วไม่เปลี่ยน', 'This chat is removed from this device. Files already changed stay as they are.'), [{ label: tr('เริ่มใหม่', 'Start new'), value: 'ok', primary: true }, { label: tr('ยกเลิก', 'Cancel'), value: '' }])) === 'ok') clear() }}><Icon name="plus" size={16} /></button>}</header>
    <div class="scroll" ref={list} onScroll={(e) => { const t = e.currentTarget; follow.value = t.scrollHeight - t.scrollTop - t.clientHeight < 60 }}><div class="chat">
      {hasKey.value === false && <div class="empty left"><h3>{tr('ให้ Claude ช่วยเขียนและแก้ไฟล์', 'Let Claude write and edit files')}</h3><p>{tr('สั่งเป็นภาษาไทยได้เลย Claude จะอ่านไฟล์ในโฟลเดอร์ เสนอการแก้ให้ดูก่อน แล้วค่อยบันทึกเมื่อคุณอนุญาต', 'Ask in your own words. Claude reads the files in your folder, shows each change first, and saves it once you allow it.')}</p><KeySetup /></div>}
      {hasKey.value && !items.value.length && <div class="empty left"><h3>{tr('อยากให้ช่วยอะไร', 'What would you like done?')}</h3>{!folder.value && <p>{tr('เปิดโฟลเดอร์ก่อน ถ้าอยากให้ Claude สร้างหรือแก้ไฟล์ให้', 'Open a folder first if you want Claude to create or change files.')}</p>}<div class="ideas">{IDEAS.map(([th, en]) => <button key={en} onClick={() => { input.value = tr(th, en); box.current?.focus() }}>{tr(th, en)}</button>)}</div></div>}
      {items.value.map((i) => i.type === 'user' ? <div class="me" key={i.id}>{i.text}</div> : i.type === 'text' ? <Answer key={i.id} text={i.text} /> : i.type === 'thinking' ? (i.text ? <details class="think" key={i.id}><summary>{tr('วิธีคิด', 'Reasoning')}</summary><p>{i.text}</p></details> : null) : i.type === 'tool' ? <Tool key={i.id} i={i} /> : <p class={`note ${i.kind}`} key={i.id}>{i.text}</p>)}
      {busy.value && !items.value.some((i) => i.type === 'tool' && i.status === 'waiting') && <p class="working" role="status"><span />{draftTool.value ? `${toolText(draftTool.value, {})[0]}…` : tr('กำลังทำงาน…', 'Working…')}</p>}
    </div></div>
    {hasKey.value && <form class="ask" onSubmit={(e) => { e.preventDefault(); send() }}>
      {d && <p class="ctx">{sel ? tr('ส่งข้อความที่เลือกใน ', 'Sending the selection in ') : tr('กำลังดู ', 'Looking at ')}<b>{d.title.value}</b></p>}
      <textarea ref={box} rows={2} value={input.value} placeholder={tr('สั่ง Claude…', 'Ask Claude…')} aria-label={tr('ข้อความถึง Claude', 'Message to Claude')} onInput={(e) => { input.value = e.currentTarget.value }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && platform.kind !== 'android') { e.preventDefault(); send() } }} />
      <div class="ask-row">
        <select value={s.claudeMode} aria-label={tr('การอนุญาต', 'Permission')} onChange={(e) => set('claudeMode', e.currentTarget.value as any)}><option value="ask">{tr('ถามก่อนแก้', 'Ask first')}</option><option value="auto">{tr('แก้ไฟล์ได้เลย', 'Edit freely')}</option><option value="plan">{tr('วางแผนอย่างเดียว', 'Plan only')}</option></select>
        <select value={s.claudeModel} aria-label={tr('โมเดล', 'Model')} onChange={(e) => set('claudeModel', e.currentTarget.value)}>{MODELS.map((m) => <option key={m.id} value={m.id} title={tr(...m.note)}>{m.name}</option>)}</select>
        {busy.value ? <button type="button" class="round" title={tr('หยุด', 'Stop')} onClick={stop}><Icon name="stop" /></button> : <button class="round primary" title={tr('ส่ง', 'Send')} disabled={!input.value.trim()}><Icon name="send" /></button>}
      </div>
      {u.context > 0 && <p class="meta" title={tr('โทเคนที่ใช้ในแชตนี้', 'Tokens used in this chat')}>{tr('บทสนทนา', 'Context')} {Math.round(u.context / 1000)}K • {tr('ตอบ', 'output')} {(u.output / 1000).toFixed(1)}K{u.context > 400000 ? ` • ${tr('แชตยาวมาก เริ่มใหม่จะประหยัดกว่า', 'Long chat; a new one costs less')}` : ''}</p>}
    </form>}
  </section>
}
