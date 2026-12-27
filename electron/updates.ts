import { app, net, shell } from 'electron'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import electronUpdater, { type UpdateInfo } from 'electron-updater'
import type { UpdateState } from '../src/platform/types'

const DOWNLOAD_PAGE = 'https://ingun-text-editor.vercel.app/#download'
const RELEASES = 'https://github.com/erkawit/ingun-text-editor/releases/download'

/** Windows and Linux packages update in place. An unsigned Mac app cannot replace itself, so there
 *  the new disk image is downloaded, checked and opened; the app on it installs itself (setup.ts). */
export function setupUpdates(tell: (s: UpdateState) => void, handlers: Record<string, (...a: any[]) => unknown>) {
  const { autoUpdater } = electronUpdater
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.logger = null
  const mac = process.platform === 'darwin'
  // A portable copy (tar.gz, zip) has nothing that can replace it.
  const portable = process.platform === 'linux' && !process.env.APPIMAGE && !fs.existsSync(path.join(process.resourcesPath, 'package-type'))
  let info: UpdateInfo | null = null
  let quiet = true
  const notes = (i: UpdateInfo) => (typeof i.releaseNotes === 'string' ? i.releaseNotes.replace(/<[^>]+>/g, '').trim() : undefined)
  autoUpdater.on('update-available', (i) => { info = i; tell({ state: 'available', version: i.version, notes: notes(i), ...(portable && { manual: DOWNLOAD_PAGE }) }) })
  autoUpdater.on('update-not-available', () => tell({ state: 'latest' }))
  autoUpdater.on('download-progress', (p) => tell({ state: 'downloading', version: info?.version ?? '', percent: Math.round(p.percent) }))
  autoUpdater.on('update-downloaded', (i) => tell({ state: 'ready', version: i.version }))
  autoUpdater.on('error', (e) => { if (!quiet) tell({ state: 'error', message: e.message.split('\n')[0].slice(0, 300) }); else tell({ state: 'idle' }) })

  let dmg = ''
  async function macDownload(i: UpdateInfo) {
    const file = i.files.find((f) => f.url.endsWith('.dmg') && f.url.includes(process.arch === 'arm64' ? 'arm64' : 'x64'))
    if (!file) throw new Error('No Mac download in this release')
    const res = await net.fetch(`${RELEASES}/v${i.version}/${encodeURIComponent(path.basename(file.url))}`)
    if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`)
    const hash = createHash('sha512')
    const out = path.join(app.getPath('downloads'), path.basename(file.url))
    const f = await fs.promises.open(out, 'w')
    let got = 0
    try {
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
        hash.update(chunk); await f.write(chunk); got += chunk.length
        if (file.size) tell({ state: 'downloading', version: i.version, percent: Math.round((got / file.size) * 100) })
      }
    } finally { await f.close() }
    if (hash.digest('base64') !== file.sha512) { await fs.promises.rm(out, { force: true }); throw new Error('The download does not match its checksum and was deleted') }
    dmg = out
    tell({ state: 'ready', version: i.version })
  }
  handlers.updateCheck = async (manual: boolean) => {
    quiet = !manual
    if (!app.isPackaged && !process.env.INGUN_UPDATE_URL) { if (manual) tell({ state: 'latest' }); return }
    if (process.env.INGUN_UPDATE_URL) { autoUpdater.forceDevUpdateConfig = true; autoUpdater.setFeedURL({ provider: 'generic', url: process.env.INGUN_UPDATE_URL }) }
    if (manual) tell({ state: 'checking' })
    await autoUpdater.checkForUpdates().catch(() => {})
  }
  let ready = false
  autoUpdater.on('update-downloaded', () => { ready = true })
  handlers.updateInstall = async () => {
    quiet = false
    if (!info) return
    if (portable) { void shell.openExternal(DOWNLOAD_PAGE); return }
    if (mac) {
      if (dmg) { await shell.openPath(dmg); return }
      tell({ state: 'downloading', version: info.version, percent: 0 })
      await macDownload(info).catch((e) => tell({ state: 'error', message: e.message }))
      return
    }
    if (ready) { autoUpdater.quitAndInstall(true, true); return }
    tell({ state: 'downloading', version: info.version, percent: 0 })
    await autoUpdater.downloadUpdate().catch(() => {})
  }
}
