/** Code intelligence from language servers: completion, errors, hover help, go to definition, rename. */
import { signal } from '@preact/signals'
import {
  findReferencesKeymap, formatDocument, hoverTooltips, jumpToDefinition, LSPClient, LSPPlugin, renameSymbol, serverCompletionSource, serverDiagnostics, showSignatureHelp, signatureHelp, Workspace,
  type WorkspaceFile,
} from '@codemirror/lsp-client'
import { keymap, type EditorView } from '@codemirror/view'
import type { ChangeSet, Extension, Text } from '@codemirror/state'
import DOMPurify from 'dompurify'
import { platform } from './platform'
import { ask, folder, load, log, settings, store, tr } from './state'
import { pathToUri, sameUris, uriToPath, type Doc } from './editor/doc'
import { hooks, reconfigure, shownDoc, view as mainView } from './editor/editor'
import { SERVERS, serverFor } from './ext/servers'
import { open } from './files'
import { setProblems } from './problems'

export const available = signal<Set<string>>(new Set())
export const running = signal<Set<string>>(new Set())
const clients = new Map<string, LSPClient>()
const failed = new Set<string>()

class File implements WorkspaceFile { constructor(public uri: string, public languageId: string, public version: number, public doc: Text, public view: EditorView) {} getView() { return this.view } }
class Files extends Workspace {
  files: File[] = []
  private versions = new Map<string, number>()
  private bump(uri: string) { const v = (this.versions.get(uri) ?? -1) + 1; this.versions.set(uri, v); return v }
  syncFiles() {
    const out: { file: File; prevDoc: Text; changes: ChangeSet }[] = []
    for (const f of this.files) {
      const p = LSPPlugin.get(f.view)
      if (!p || p.unsyncedChanges.empty) continue
      out.push({ file: f, prevDoc: f.doc, changes: p.unsyncedChanges })
      f.doc = f.view.state.doc; f.version = this.bump(f.uri); p.clear()
    }
    return out
  }
  openFile(uri: string, lang: string, view: EditorView) { if (this.getFile(uri)) this.closeFile(uri); const f = new File(uri, lang, this.bump(uri), view.state.doc, view); this.files.push(f); this.client.didOpen(f) }
  closeFile(uri: string) { if (this.getFile(uri)) { this.files = this.files.filter((f) => f.uri !== uri); this.client.didClose(uri) } }
  async displayFile(uri: string) { const d = await open({ path: uriToPath(uri) }); return d && shownDoc() === d ? mainView : null }
}

const inFolder = (d: Doc) => { const f = folder.peek(); return !!(f && d.path?.startsWith(f.path)) }
const rootOf = (d: Doc) => (inFolder(d) ? folder.peek()!.path : d.path!.replace(/[\\/][^\\/]*$/, ''))

function clientFor(d: Doc): LSPClient | null {
  if (!platform.caps.lsp || !settings.peek().languageServers || !d.path || d.state.doc.length > 3e6) return null
  const s = serverFor(d.lang.peek().id)
  if (!s || !available.peek().has(s.id)) return null
  const root = rootOf(d), key = `${s.id}|${root}`
  const have = clients.get(key)
  if (have) return have
  if (failed.has(key)) return null
  if (!s.bundled) {
    // Tools like rust-analyzer build the project to understand it, so ask once per folder.
    const trust = load<Record<string, boolean>>('trusted', {})
    if (trust[root] === undefined) {
      failed.add(key)
      void ask(tr(`เปิดตัวช่วยเขียน ${s.name} ในโฟลเดอร์นี้ไหม`, `Turn on ${s.name} help in this folder?`), tr(`ตัวช่วยอาจรันโค้ดของโปรเจกต์เพื่อวิเคราะห์ เปิดเฉพาะโปรเจกต์ที่คุณเชื่อถือ\n\n${root}`, `It may run the project’s own code to analyse it. Turn it on only for projects you trust.\n\n${root}`), [
        { label: tr('เชื่อถือและเปิด', 'Trust and turn on'), value: 'yes', primary: true }, { label: tr('ไม่เปิด', 'Not now'), value: 'no' }]).then((a) => { if (a) store('trusted', { ...trust, [root]: a === 'yes' }); if (a === 'yes') { failed.delete(key); reconfigure() } })
      return null
    }
    if (!trust[root]) return null
  }
  const client = new LSPClient({
    rootUri: pathToUri(root), timeout: 15000, workspace: (c) => new Files(c), sanitizeHTML: (h) => DOMPurify.sanitize(h), initializationOptions: s.init,
    notificationHandlers: {
      'textDocument/publishDiagnostics': (c, p) => {
        const f = c.workspace.getFile(p.uri) as File | null, plug = f && LSPPlugin.get(f.view)
        if (!f || !plug) return true
        const at = (x: any) => plug.unsyncedChanges.mapPos(plug.fromPosition(x, plug.syncedDoc))
        setProblems(s.id, p.uri, p.diagnostics.map((x: any) => ({ from: at(x.range.start), to: at(x.range.end), message: x.message, severity: (x.severity ?? 1) - 1, source: x.source ?? s.id })))
        return true
      },
    },
    unhandledNotification: () => {},
    extensions: [serverDiagnostics(), hoverTooltips(), signatureHelp(), keymap.of([...findReferencesKeymap])],
  })
  clients.set(key, client)
  platform.lsp(s.id, root).then((pipe) => {
    const map = new Map<(v: string) => void, true>()
    pipe.onMessage((raw) => { const m = sameUris(raw); for (const h of map.keys()) h(m) })
    pipe.onClose((why) => { log(s.name, `stopped: ${why}\n`); clients.delete(key); failed.add(key); running.value = new Set([...running.peek()].filter((x) => x !== s.id)); client.disconnect(); reconfigure() })
    client.connect({ send: (m) => pipe.send(m), subscribe: (h) => { map.set(h, true) }, unsubscribe: (h) => { map.delete(h) } })
    client.initializing.then(() => { running.value = new Set([...running.peek(), s.id]) }, (e) => log(s.name, `${e?.message ?? e}\n`))
  }).catch((e) => { clients.delete(key); failed.add(key); log(s.name, `${e.message}\n`); reconfigure() })
  return client
}

export function connectServers() {
  if (!platform.caps.lsp) return
  const wire = { typescriptreact: 'typescriptreact', javascriptreact: 'javascriptreact' } as Record<string, string>
  hooks.lsp = (d): Extension => { const c = clientFor(d); return c ? c.plugin(d.uri, wire[d.lang.peek().id] ?? d.lang.peek().id) : [] }
  hooks.completions.unshift((cx) => serverCompletionSource(cx) as any)
  void platform.lspServers().then((l) => { available.value = new Set(l); reconfigure() })
}
export const hasLsp = () => !!mainView && !!LSPPlugin.get(mainView)
export const lspCan = (cap: string) => { const p = mainView && LSPPlugin.get(mainView); return !!(p?.client.serverCapabilities as any)?.[cap] }
export const lspCommands = { definition: jumpToDefinition, rename: renameSymbol, format: formatDocument, signature: showSignatureHelp }
export function retryServers() { failed.clear(); void platform.lspServers().then((l) => { available.value = new Set(l); reconfigure() }) }
export { SERVERS }
