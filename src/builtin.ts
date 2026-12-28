/** The app's own commands, their names in both languages and their shortcuts. */
import { cursorCharLeft, cursorCharRight, indentLess, indentMore, redo, toggleBlockComment, toggleComment, undo } from '@codemirror/commands'
import { foldAll, unfoldAll, indentUnit } from '@codemirror/language'
import { gotoLine, openSearchPanel } from '@codemirror/search'
import type { EditorView } from '@codemirror/view'
import { exec, register } from './commands'
import { platform } from './platform'
import { bottom, claudeOpen, fail, folder, narrow, pick, prompt, set, settings, toast, tr, treeVersion, update, view, type View } from './state'
import { active, activate, activeText, checkDisk, close, docs, newFile, open, openDialog, openFolder, openSpecial, reload, save, saveAll } from './files'
import { replaceText, view as ed, goTo } from './editor/editor'
import { allLanguages } from './editor/languages'
import { ENCODINGS } from './editor/encoding'
import { uriToPath } from './editor/doc'
import { allThemes, applyTheme, setTheme, wantedTheme } from './themes'
import { format } from './format'
import { hasLsp, lspCan, lspCommands } from './lsp'
import { pluginActions, pluginDefinition, setLanguage } from './ext/client'
import { pickVsix } from './ui/plugins'
import { openPicker } from './ui/overlays'
import { ask as askClaude, show as showClaude } from './claude/agent'

const cm = (f: (v: EditorView) => unknown) => () => { if (ed && activeText()) { f(ed); ed.focus() } }
const needText = () => !!activeText()
const toggleView = (v: View) => () => { view.value = view.peek() === v && !narrow.peek() ? null : v }
const toggleBottom = (b: 'terminal' | 'problems' | 'output') => () => { bottom.value = bottom.peek() === b ? null : b; if (!bottom.peek()) ed?.focus() }

export function openSettings(part?: string) { openSpecial('settings', 'settings', tr('ตั้งค่า', 'Settings'), {}); if (narrow.peek()) view.value = null; if (part) setTimeout(() => document.getElementById(part)?.scrollIntoView(), 60) }

/** Commands that run a file of each language in the terminal. */
const RUN: Record<string, string> = {
  javascript: 'node "$f"', typescript: 'npx tsx "$f"', python: platform.os === 'windows' ? 'python "$f"' : 'python3 "$f"', go: 'go run "$f"', ruby: 'ruby "$f"', php: 'php "$f"', perl: 'perl "$f"', lua: 'lua "$f"', r: 'Rscript "$f"', julia: 'julia "$f"', dart: 'dart run "$f"', swift: 'swift "$f"', shellscript: 'bash "$f"',
  powershell: 'pwsh -File "$f"', bat: '& "$f"', java: 'java "$f"', kotlin: 'kotlinc -script "$f"', csharp: 'dotnet run "$f"', rust: 'rustc "$f" -o "$o" && "$o"', c: 'cc "$f" -o "$o" && "$o"', cpp: 'c++ -std=c++20 "$f" -o "$o" && "$o"', elixir: 'elixir "$f"', haskell: 'runghc "$f"', scala: 'scala "$f"', zig: 'zig run "$f"', nim: 'nim r "$f"', groovy: 'groovy "$f"', clojure: 'clojure "$f"', crystal: 'crystal run "$f"',
}
async function runFile() {
  const d = activeText()
  if (!d) return
  const c = RUN[d.lang.peek().id]
  if (!c) { void toast(tr(`ยังไม่มีคำสั่งรันสำหรับ ${d.lang.peek().name} ใช้เทอร์มินัลแทนได้`, `No run command for ${d.lang.peek().name}. Use the terminal instead.`), 'warn'); return }
  if ((d.dirty.peek() || !d.path) && !(await save(d))) return
  // The shell must not interpret anything in the file name.
  if (/["$`\n]/.test(d.path!)) { void toast(tr('ชื่อไฟล์มีอักขระที่รันไม่ได้', 'The file name has characters that can’t be run'), 'warn'); return }
  const out = d.path!.replace(/\.[^./\\]*$/, '') + (platform.os === 'windows' ? '.exe' : '.out')
  const line = c.replaceAll('$f', d.path!).replaceAll('$o', out)
  void import('./ui/terminal').then((m) => m.sendToTerminal(platform.os === 'windows' ? line.replace(/&& "(.*)"$/, '; & "$1"') : line))
}
async function definition() {
  const d = activeText()
  if (!d || !ed) return
  if (hasLsp() && lspCan('definitionProvider')) { lspCommands.definition(ed); return }
  const [hit] = await pluginDefinition(d, ed.state.selection.main.head)
  if (hit) { await open({ path: uriToPath(hit.uri) }); goTo(hit.line, hit.col) } else void toast(tr('ไม่พบที่ประกาศ', 'No definition found'))
}
const askAbout = (th: string, en: string) => () => { showClaude(); void askClaude(tr(th, en)) }

export function registerCommands() {
  register(
    { id: 'file.new', title: ['ไฟล์ใหม่', 'New file'], key: 'mod+n', run: () => newFile() },
    { id: 'file.open', title: ['เปิดไฟล์', 'Open file'], key: 'mod+o', run: openDialog },
    { id: 'file.openFolder', title: ['เปิดโฟลเดอร์', 'Open folder'], key: 'mod+k mod+o', run: async () => { await openFolder(); if (folder.peek()) view.value = 'files' } },
    { id: 'file.closeFolder', title: ['ปิดโฟลเดอร์', 'Close folder'], when: () => !!folder.peek(), run: () => { folder.value = null } },
    { id: 'file.save', title: ['บันทึก', 'Save'], when: () => !!active.peek(), key: 'mod+s', run: () => save() },
    { id: 'file.saveAs', title: ['บันทึกเป็น…', 'Save as…'], when: () => !!active.peek(), key: 'mod+shift+s', run: () => save(undefined, { as: true }) },
    { id: 'file.saveAll', title: ['บันทึกทุกไฟล์', 'Save all'], key: 'mod+k s', run: saveAll },
    { id: 'file.close', title: ['ปิดแท็บ', 'Close tab'], when: () => !!active.peek(), key: 'mod+w', run: () => close() },
    { id: 'file.reload', title: ['โหลดไฟล์จากดิสก์ใหม่', 'Reload from disk'], when: () => !!active.peek()?.path, run: async () => { const d = active.peek()!; if (d.dirty.peek()) { d.changedOnDisk.value = true; return } await reload(d) } },
    { id: 'file.hex', title: ['เปิดเป็นเลขฐานสิบหก', 'Open as hex'], when: () => !!active.peek()?.path, run: () => { const d = active.peek()!; return d.dirty.peek() ? toast(tr('บันทึกไฟล์ก่อน', 'Save the file first'), 'warn') : open({ path: d.path!, name: d.title.peek() }, { as: 'hex' }) } },
    { id: 'file.refresh', title: ['โหลดรายการไฟล์ใหม่', 'Refresh files'], run: () => { treeVersion.value++; return checkDisk() } },

    { id: 'edit.undo', title: ['เลิกทำ', 'Undo'], when: needText, run: cm(undo) }, { id: 'edit.redo', title: ['ทำซ้ำ', 'Redo'], when: needText, run: cm(redo) },
    { id: 'edit.find', title: ['ค้นหาในไฟล์', 'Find in file'], key: 'mod+f', when: needText, run: () => { if (ed) openSearchPanel(ed) } },
    { id: 'edit.replace', title: ['ค้นหาและแทนที่', 'Find and replace'], key: platform.os === 'mac' ? 'mod+alt+f' : 'mod+h', when: needText, run: () => { if (ed) { openSearchPanel(ed); setTimeout(() => ed?.dom.querySelector<HTMLInputElement>('.cm-search [name=replace]')?.focus()) } } },
    { id: 'edit.comment', title: ['ใส่หรือเอาคอมเมนต์ออก', 'Toggle comment'], key: 'mod+/', when: needText, run: cm(toggleComment) }, { id: 'edit.blockComment', title: ['คอมเมนต์เป็นช่วง', 'Toggle block comment'], key: 'alt+shift+a', when: needText, run: cm(toggleBlockComment) },
    { id: 'edit.format', title: ['จัดรูปแบบเอกสาร', 'Format document'], key: 'alt+shift+f', when: needText, run: async () => { const d = activeText()!; if (!(await format(d))) void toast(tr(`ยังไม่มีตัวจัดรูปแบบสำหรับ ${d.lang.peek().name} ลองติดตั้งปลั๊กอิน`, `No formatter for ${d.lang.peek().name}. A plugin may add one.`), 'warn') } },
    { id: 'edit.indent', title: ['ย่อหน้าเข้า', 'Indent'], when: needText, run: cm((v) => (v.state.selection.main.empty ? v.dispatch(v.state.replaceSelection(v.state.facet(indentUnit))) : indentMore(v))) }, { id: 'edit.outdent', title: ['ย่อหน้าออก', 'Outdent'], when: needText, run: cm(indentLess) },
    { id: 'edit.left', title: ['เลื่อนซ้าย', 'Cursor left'], hidden: true, run: cm(cursorCharLeft) }, { id: 'edit.right', title: ['เลื่อนขวา', 'Cursor right'], hidden: true, run: cm(cursorCharRight) },
    { id: 'edit.foldAll', title: ['พับโค้ดทั้งหมด', 'Fold all'], key: 'mod+k mod+0', when: needText, run: cm(foldAll) }, { id: 'edit.unfoldAll', title: ['ขยายโค้ดทั้งหมด', 'Unfold all'], key: 'mod+k mod+j', when: needText, run: cm(unfoldAll) },
    { id: 'edit.definition', title: ['ไปที่ประกาศ', 'Go to definition'], key: 'f12', when: needText, run: definition },
    { id: 'edit.rename', title: ['เปลี่ยนชื่อตัวแปรทุกที่', 'Rename symbol'], key: 'f2', when: () => !!activeText() && hasLsp() && !!document.activeElement?.closest('.cm-editor'), run: cm(lspCommands.rename) },
    { id: 'edit.actions', title: ['การแก้ที่ปลั๊กอินแนะนำ', 'Quick fixes from plugins'], key: 'mod+.', when: needText, run: async () => { const s = ed!.state.selection.main, l = await pluginActions(activeText()!, s.from, s.to); if (!l.length) { void toast(tr('ไม่มีคำแนะนำตรงนี้', 'Nothing suggested here')); return } const p = await pick(tr('เลือกการแก้', 'Choose a fix'), l.map((a) => ({ label: a.title, value: a }))); await (p?.value as (typeof l)[0] | undefined)?.run() } },
    { id: 'edit.language', title: ['เปลี่ยนภาษาของไฟล์', 'Change language'], key: 'mod+k m', when: needText, run: async () => { const d = activeText()!; const p = await pick(tr('ภาษาของไฟล์', 'File language'), allLanguages().map((l) => ({ label: l.name, detail: l.ext.slice(0, 4).join(' '), value: l.id }))); if (p) setLanguage(d, p.value as string) } },
    { id: 'edit.encoding', title: ['เปลี่ยนรหัสอักขระ', 'Change encoding'], when: needText, run: async () => {
      const d = activeText()!
      const how = d.path ? await pick(tr('ต้องการทำอะไร', 'What would you like to do?'), [{ label: tr('เปิดใหม่ด้วยรหัสอื่น', 'Reopen with another encoding'), detail: tr('ใช้เมื่ออ่านแล้วเป็นตัวแปลกๆ', 'When the text looks garbled'), value: 'open' }, { label: tr('บันทึกเป็นรหัสอื่น', 'Save with another encoding'), value: 'save' }]) : { value: 'save' }
      if (!how) return
      const e = await pick(tr('รหัสอักขระ', 'Encoding'), ENCODINGS.map((x) => ({ label: x.label, value: x.id })))
      if (!e) return
      if (how.value === 'open') { if (d.dirty.peek()) { void toast(tr('บันทึกหรือทิ้งการแก้ก่อน', 'Save or discard your edits first'), 'warn'); return } await reload(d, e.value as string) } else { d.encoding.value = e.value as string; if (d.path) await save(d) }
    } },
    { id: 'edit.eol', title: ['เปลี่ยนตัวจบบรรทัด', 'Change line ending'], when: needText, run: async () => { const p = await pick(tr('ตัวจบบรรทัด', 'Line ending'), [{ label: 'LF', detail: 'Mac, Linux', value: '\n' }, { label: 'CRLF', detail: 'Windows', value: '\r\n' }]), d = activeText(); if (p && d && d.eol.peek() !== p.value) { d.eol.value = p.value as any; d.dirty.value = true } } },
    { id: 'edit.indentation', title: ['ตั้งค่าย่อหน้า', 'Indentation settings'], run: async () => { const p = await pick(tr('ย่อหน้าด้วย (ไฟล์ที่มีย่อหน้าอยู่แล้วจะใช้แบบเดิม)', 'Indent with (files with indentation keep their style)'), [2, 4, 8].flatMap((n) => [{ label: `${tr('ช่องว่าง', 'Spaces')} ${n}`, value: [true, n] }, { label: `${tr('แท็บ กว้าง', 'Tabs, width')} ${n}`, value: [false, n] }])); if (p) { const [sp, n] = p.value as [boolean, number]; set('insertSpaces', sp); set('tabSize', n) } } },

    { id: 'view.commands', title: ['แสดงคำสั่งทั้งหมด', 'Show all commands'], key: 'mod+shift+p', run: () => openPicker('commands') }, { id: 'view.commandsAlt', title: ['', ''], key: 'f1', hidden: true, run: () => openPicker('commands') },
    { id: 'view.files', title: ['ไปที่ไฟล์', 'Go to file'], key: 'mod+p', run: () => openPicker('files') }, { id: 'view.line', title: ['ไปที่บรรทัด', 'Go to line'], key: platform.os === 'mac' ? 'ctrl+g' : 'mod+g', when: needText, run: () => (narrow.peek() ? gotoLine(ed!) : openPicker('line')) },
    { id: 'view.sidebar', title: ['แสดงหรือซ่อนแถบข้าง', 'Toggle sidebar'], key: 'mod+b', run: () => { view.value = view.peek() ? null : 'files' } },
    { id: 'view.explorer', title: ['ไฟล์', 'Files'], key: 'mod+shift+e', run: toggleView('files') }, { id: 'view.search', title: ['ค้นหาทุกไฟล์', 'Search files'], key: 'mod+shift+f', run: () => { view.value = 'search' } }, { id: 'view.extensions', title: ['ปลั๊กอิน', 'Plugins'], key: 'mod+shift+x', run: toggleView('extensions') },
    { id: 'view.settings', title: ['ตั้งค่า', 'Settings'], key: 'mod+,', run: () => openSettings() },
    { id: 'view.terminal', title: ['เทอร์มินัล', 'Terminal'], key: platform.os === 'mac' ? 'ctrl+`' : 'mod+`', when: () => platform.caps.terminal, run: toggleBottom('terminal') }, { id: 'view.newTerminal', title: ['เปิดเทอร์มินัลใหม่', 'New terminal'], when: () => platform.caps.terminal, run: () => import('./ui/terminal').then((m) => m.newTerminal()) },
    { id: 'view.problems', title: ['ปัญหาในโค้ด', 'Problems'], key: 'mod+shift+m', run: toggleBottom('problems') }, { id: 'view.output', title: ['ข้อความจากปลั๊กอิน', 'Plugin output'], run: toggleBottom('output') },
    { id: 'view.preview', title: ['ดูตัวอย่าง Markdown', 'Preview Markdown'], key: 'mod+shift+v', when: () => activeText()?.lang.peek().id === 'markdown', run: () => { const d = activeText()!; openSpecial('markdown', d.id, `${d.title.peek()} (${tr('ตัวอย่าง', 'preview')})`, { source: d.id }) } },
    { id: 'view.theme', title: ['เปลี่ยนธีมสี', 'Change colour theme'], key: 'mod+k mod+t', run: async () => { const p = await pick(tr('ธีมสี', 'Colour theme'), allThemes().map((t) => ({ label: t.name, detail: t.type === 'dark' ? tr('มืด', 'Dark') : tr('สว่าง', 'Light'), value: t.id, preview: () => void applyTheme(t.id).catch(() => {}) }))); if (p) setTheme(p.value as string); void applyTheme(wantedTheme()).catch(fail) } },
    { id: 'view.wrap', title: ['ตัดบรรทัดยาว', 'Toggle line wrap'], key: 'alt+z', run: () => set('wordWrap', !settings.peek().wordWrap) },
    { id: 'view.zoomIn', title: ['ตัวอักษรใหญ่ขึ้น', 'Larger text'], key: 'mod+=', run: () => set('fontSize', Math.min(40, settings.peek().fontSize + 1)) }, { id: 'view.zoomOut', title: ['ตัวอักษรเล็กลง', 'Smaller text'], key: 'mod+-', run: () => set('fontSize', Math.max(8, settings.peek().fontSize - 1)) }, { id: 'view.zoomReset', title: ['ตัวอักษรขนาดปกติ', 'Reset text size'], key: 'mod+0', run: () => set('fontSize', 14) },
    { id: 'view.nextTab', title: ['แท็บถัดไป', 'Next tab'], key: platform.os === 'mac' ? 'ctrl+tab' : 'mod+tab', run: () => step(1) }, { id: 'view.prevTab', title: ['แท็บก่อนหน้า', 'Previous tab'], key: platform.os === 'mac' ? 'ctrl+shift+tab' : 'mod+shift+tab', run: () => step(-1) },
    { id: 'run.file', title: ['รันไฟล์นี้', 'Run this file'], key: 'f5', when: () => platform.caps.terminal && needText(), run: runFile },

    { id: 'claude.toggle', title: ['คุยกับ Claude', 'Chat with Claude'], key: 'mod+shift+i', run: () => { if (narrow.peek()) view.value = view.peek() === 'claude' ? null : 'claude'; else claudeOpen.value = !claudeOpen.peek() } },
    { id: 'claude.explain', title: ['Claude: อธิบายโค้ดนี้', 'Claude: Explain this code'], when: needText, run: askAbout('อธิบายส่วนที่เลือก หรือทั้งไฟล์ถ้าไม่ได้เลือก ให้เข้าใจง่าย', 'Explain the selection simply, or the whole file if nothing is selected.') },
    { id: 'claude.fix', title: ['Claude: หาและแก้จุดผิด', 'Claude: Find and fix problems'], when: needText, run: askAbout('ตรวจไฟล์นี้และปัญหาที่ตัวแก้ไขแจ้ง แล้วแก้ให้', 'Check this file and the problems the editor reports, then fix them.') },
    { id: 'claude.prompt', title: ['Claude: สั่งงานกับส่วนที่เลือก', 'Claude: Do something with the selection'], key: 'mod+i', when: needText, run: async () => { const t = await prompt(tr('อยากให้ Claude ทำอะไรกับส่วนนี้', 'What should Claude do with this?')); if (t) { showClaude(); void askClaude(t) } } },

    { id: 'ext.vsix', title: ['ติดตั้งปลั๊กอินจากไฟล์ .vsix', 'Install plugin from .vsix'], run: pickVsix },
    { id: 'help.update', title: ['ตรวจหาอัปเดต', 'Check for updates'], when: () => platform.caps.updates, run: () => { openSettings('set-about'); if (!['available', 'downloading', 'ready'].includes(update.peek().state)) platform.updateCheck(true) } },
    { id: 'help.manual', title: ['คู่มือใช้งาน', 'User guide'], run: () => platform.openExternal('https://ingun-text-editor.vercel.app/manual') },
  )
}
function step(n: number) { const l = docs.peek(), i = l.indexOf(active.peek()!); if (l.length) activate(l[(i + n + l.length) % l.length]) }
export { exec, replaceText }
