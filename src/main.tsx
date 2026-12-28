import { render } from 'preact'
import '@fontsource-variable/anuphan'
import '@fontsource-variable/jetbrains-mono'
import './style.css'
import { platform } from './platform'
import { dialog, fail, folder, narrow, picker, settings, treeVersion, update, view } from './state'
import { checkDisk, close, open, restore, touched } from './files'
import { hooks } from './editor/editor'
import { startThemes } from './themes'
import { loadExtensions } from './ext/manager'
import { connectExtensions, startHost } from './ext/client'
import { connectServers } from './lsp'
import { exec, register, run } from './commands'
import { registerCommands } from './builtin'
import { init as initClaude } from './claude/agent'
import { markdown } from './ui/markdown'
import { menuOpen } from './ui/menu'
import { App } from './ui/app'
import { shownPlugin } from './ui/plugins'
import { effect } from '@preact/signals'

hooks.renderMarkdown = markdown
hooks.changed.push(() => touched())
registerCommands()
connectExtensions()
connectServers()
startThemes()
effect(() => { document.documentElement.lang = settings.value.language })
if (narrow.peek()) view.value = null
render(<App />, document.getElementById('app')!)

let unwatch = () => {}
effect(() => { const f = folder.value; unwatch(); unwatch = f ? platform.watch(f.path, () => { treeVersion.value++; void checkDisk() }) : () => {} })
window.ingun?.on('command', (id: string) => exec(id))
platform.onUpdate((s) => { update.value = s })
platform.onBack?.(() => {
  if (menuOpen()) return true
  if (dialog.peek()) { dialog.peek()!.done(null); return true }
  if (picker.peek()) { picker.peek()!.done(null, ''); return true }
  if (view.peek() === 'extensions' && shownPlugin.peek()) { shownPlugin.value = null; return true }
  if (view.peek()) { view.value = null; return true }
  return false
})

async function start() {
  await loadExtensions().catch(fail)
  await restore().catch(fail)
  platform.onOpen((l) => { void (async () => { for (const e of l) await open(e).catch(fail) })() })
  await Promise.all([startHost().catch(fail), initClaude()])
  if (settings.peek().checkUpdates && platform.caps.updates) { setTimeout(() => platform.updateCheck(false), 4000); setInterval(() => platform.updateCheck(false), 6 * 3600e3) }
}
void start()
// For automated tests in the browser preview.
if (platform.kind === 'web') Object.assign(window, { __app: { run, open, close, register, platform } })
