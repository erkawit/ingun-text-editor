import { app, BrowserWindow, dialog, ipcMain, nativeTheme } from 'electron'
import { execFile, spawn } from 'node:child_process'
// Electron's own fs shows app.asar as a folder; an installer needs the real files.
import fs from 'original-fs'
import os from 'node:os'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { SetupInfo, SetupOptions } from '../src/setup/api'
import { serveWeb, WEB } from './web'

const NAME = 'IngUn Text Editor'
const home = os.homedir()
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const flag = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? ''
const thai = () => app.getLocale().startsWith('th')

interface Installer {
  info: Omit<SetupInfo, 'version' | 'thai'>
  run(o: SetupOptions, progress: (part: number) => void): Promise<void>
  launch(): Promise<void>
}

/** Runs a program and gives its exit code and what it said about a failure. */
const run = (file: string, args: string[]) => new Promise<{ code: number; err: string }>((resolve) =>
  execFile(file, args, { windowsHide: true }, (e, _out, err) => resolve({ code: e ? (typeof e.code === 'number' ? e.code : 1) : 0, err: String(err).trim() })))

/** Bytes below a folder. Files that come and go meanwhile are skipped. */
async function size(dir: string, skip?: RegExp): Promise<number> {
  let n = 0
  const list = await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])
  for (const f of list) {
    const p = path.join(dir, f.name)
    if (f.isDirectory()) n += await size(p, skip)
    else if (f.isFile() && !skip?.test(f.name)) n += (await fs.promises.stat(p).catch(() => null))?.size ?? 0
  }
  return n
}
/** Asks for the progress again and again until the work is done. */
async function watching<T>(work: Promise<T>, look: () => Promise<number>, progress: (part: number) => void): Promise<T> {
  let on = true
  void (async () => { while (on) { const v = await look(); if (on) progress(Math.min(0.98, v)); await sleep(250) } })()
  try { return await work } finally { on = false }
}

// --- Windows ------------------------------------------------------------------------
/** The setup program unpacks the app, starts it with --setup, and is then called again without a
 *  window to do the actual work (build/installer.nsh). */
function windows(): Installer {
  const exe = flag('exe'), here = path.dirname(process.execPath)
  const link = () => path.join(app.getPath('desktop'), `${NAME}.lnk`)
  const updating = flag('old') === '1'
  const info: Installer['info'] = {
    os: 'windows', updating, folder: flag('dir'), choices: !updating, everyone: flag('all') === '1', portable: false,
    // An update leaves the desktop as it is.
    shortcut: !updating || fs.existsSync(link()) || fs.existsSync(path.join(process.env.PUBLIC ?? 'C:\\Users\\Public', 'Desktop', `${NAME}.lnk`)),
  }
  return {
    info,
    async run(o, progress) {
      let folder = path.normalize(o.folder.trim() || info.folder)
      if (o.everyone && !updating && folder === path.normalize(info.folder)) folder = path.join(process.env.ProgramW6432 ?? 'C:\\Program Files', NAME)
      if (!path.isAbsolute(folder)) throw new Error(thai() ? 'กรุณาใส่ที่อยู่โฟลเดอร์แบบเต็ม เช่น C:\\Apps' : 'Please give the full path of a folder, such as C:\\Apps')
      // Removing the app later removes this whole folder, so it must hold nothing else.
      if (folder !== path.normalize(info.folder) && path.basename(folder).toLowerCase() !== NAME.toLowerCase()) folder = path.join(folder, NAME)
      const args = ['/S', o.everyone ? '/allusers' : '/currentuser', ...(o.shortcut ? [] : ['--no-desktop-shortcut']), `/D=${folder}`].join(' ')
      const total = await size(here)
      const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ingun-setup-'))
      let code: number
      if (o.everyone) {
        // Windows asks for permission. The work then happens out of sight, so the bar only moves with the time.
        const q = (s: string) => `'${s.replace(/'/g, "''")}'`
        const from = Date.now()
        code = (await watching(run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `try { $p = Start-Process -FilePath ${q(exe)} -ArgumentList ${q(args)} -Verb RunAs -Wait -PassThru; exit $p.ExitCode } catch { exit 1223 }`]),
          async () => 1 - Math.exp(-(Date.now() - from) / 15000), progress)).code
      } else {
        code = await watching(new Promise<number>((resolve, reject) => {
          // The folder must come last and without quotes, or the setup program does not understand it.
          const p = spawn(exe, [args], { argv0: `"${exe}"`, windowsVerbatimArguments: true, stdio: 'ignore', env: { ...process.env, TEMP: work, TMP: work } })
          p.on('error', reject); p.on('exit', (c) => resolve(c ?? 1))
        }), async () => {
          // It unpacks to its own folder first and copies from there.
          const out = (await size(work, /\.7z$/)) / total
          return out < 0.98 ? out * 0.6 : 0.6 + 0.38 * Math.min(1, (await size(folder)) / total)
        }, progress)
      }
      void fs.promises.rm(work, { recursive: true, force: true }).catch(() => {})
      if (code === 1223) throw new Error(thai() ? 'ยกเลิกแล้ว' : 'Cancelled')
      if (code !== 0 || !fs.existsSync(path.join(folder, `${NAME}.exe`))) throw new Error(thai() ? `ตัวติดตั้งหยุดทำงาน (รหัส ${code})` : `The setup program stopped (code ${code})`)
      info.folder = folder
    },
    async launch() { spawn(path.join(info.folder, `${NAME}.exe`), [], { cwd: info.folder, detached: true, stdio: 'ignore' }).unref() },
  }
}

// --- Mac ----------------------------------------------------------------------------
/** Copies the app it runs from, on the disk image, to Applications. */
function mac(): Installer {
  const from = path.resolve(process.execPath, '../../..')
  // People without administrator rights get their own Applications folder.
  let folder = '/Applications'
  try { fs.accessSync(folder, fs.constants.W_OK) } catch { folder = path.join(home, 'Applications') }
  const to = path.join(folder, `${NAME}.app`)
  return {
    info: { os: 'mac', updating: fs.existsSync(to), folder, choices: false, shortcut: false, everyone: false, portable: false },
    async run(_o, progress) {
      fs.mkdirSync(folder, { recursive: true })
      const work = fs.mkdtempSync(path.join(folder, '.ingun-'))
      const fresh = path.join(work, `${NAME}.app`), old = path.join(work, 'old.app')
      try {
        const total = await size(from)
        // The person already let macOS open this copy, so the installed one does not ask again.
        const r = await watching(run('/usr/bin/ditto', ['--noqtn', from, fresh]), async () => (await size(fresh)) / total, progress)
        if (r.code) throw new Error(r.err)
        await quitRunning((p) => run('/usr/bin/pkill', [p ? '-0' : '-TERM', '-f', `^${to}/Contents/MacOS/`]))
        const had = fs.existsSync(to)
        try {
          if (had) fs.renameSync(to, old)
          fs.renameSync(fresh, to)
        } catch (e) {
          if (!fs.existsSync(to) && fs.existsSync(old)) fs.renameSync(old, to)
          if (!had) throw e
          // Another person's copy takes a password to replace.
          const q = (s: string) => `'${s.replace(/'/g, "'\\''")}'`
          const r = await run('/usr/bin/osascript', ['-e', 'on run argv', '-e', 'do shell script (item 1 of argv) with administrator privileges', '-e', 'end run', `/bin/rm -rf ${q(to)} && /bin/mv ${q(fresh)} ${q(to)}`])
          if (r.code) throw new Error(r.err.includes('-128') ? (thai() ? 'ยกเลิกแล้ว' : 'Cancelled') : thai() ? 'macOS ไม่ให้อัปเดต กรุณาอนุญาต IngUn Text Editor ใน System Settings > Privacy & Security > App Management แล้วลองอีกครั้ง' : 'macOS stopped the update. Allow IngUn Text Editor in System Settings > Privacy & Security > App Management, then try again.')
        }
      } finally { fs.rmSync(work, { recursive: true, force: true }) }
    },
    // -n: this installer is the same app, and is still open.
    async launch() { const r = await run('/usr/bin/open', ['-n', to]); if (r.code) throw new Error(r.err) },
  }
}
/** Closes a running copy the gentle way, which keeps unsaved work. `call(true)` only looks for it. */
async function quitRunning(call: (look: boolean) => Promise<{ code: number }>) {
  if ((await call(true)).code) return
  await call(false)
  for (let i = 0; i < 40 && !(await call(true)).code; i++) await sleep(250)
}

// --- Linux --------------------------------------------------------------------------
const data = process.env.XDG_DATA_HOME || path.join(home, '.local/share')
const linuxFiles = {
  app: path.join(home, 'Applications/IngUn-Text-Editor.AppImage'),
  entry: path.join(data, 'applications/ingun-text-editor.desktop'),
  icon: path.join(data, 'icons/hicolor/256x256/apps/ingun-text-editor.png'),
}
const MIME = 'text/plain;text/markdown;text/html;text/css;text/csv;text/xml;text/x-python;text/x-csrc;text/x-c++src;text/x-java;application/json;application/javascript;application/xml;application/x-yaml;application/x-shellscript;inode/directory;'
const desktopLink = async () => {
  const dir = await new Promise<string>((r) => execFile('xdg-user-dir', ['DESKTOP'], (_e, out) => r(String(out).trim())))
  return dir && dir !== home && fs.existsSync(dir) ? path.join(dir, 'ingun-text-editor.desktop') : null
}
/** What a program started from an AppImage must not hand on to another one. */
const cleanEnv = () => { const e = { ...process.env }; for (const k of ['APPIMAGE', 'APPDIR', 'ARGV0', 'OWD']) delete e[k]; return e }
const refreshMenus = async () => { await run('update-desktop-database', [path.dirname(linuxFiles.entry)]); await run('gtk-update-icon-cache', ['-q', '-t', path.join(data, 'icons/hicolor')]) }

/** Puts the AppImage in ~/Applications and in the applications menu. */
function linux(lock: string): Installer {
  const from = process.env.APPIMAGE ?? ''
  const { app: to, entry, icon } = linuxFiles
  const updating = fs.existsSync(to)
  return {
    info: { os: 'linux', updating, folder: path.dirname(to), choices: false, shortcut: false, everyone: false, portable: !updating },
    async run(_o, progress) {
      for (const f of [to, entry, icon]) fs.mkdirSync(path.dirname(f), { recursive: true })
      const total = fs.statSync(from).size, fresh = `${to}.new`
      try {
        let copied = 0, told = 0
        await pipeline(fs.createReadStream(from, { highWaterMark: 1 << 20 }), async function* (parts: AsyncIterable<Buffer>) {
          for await (const part of parts) {
            yield part
            copied += part.length
            if (copied / total - told > 0.02) progress(Math.min(0.98, told = copied / total))
          }
        }, fs.createWriteStream(fresh))
        fs.chmodSync(fresh, 0o755)
        await quitRunning(async (look) => {
          try {
            // Chromium's lock on the settings folder: a link to "<computer>-<process id>".
            const pid = Number(fs.readlinkSync(lock).split('-').at(-1))
            if (path.basename(fs.readlinkSync(`/proc/${pid}/exe`)) !== path.basename(process.execPath)) return { code: 1 }
            if (!look) process.kill(pid, 'SIGTERM')
            return { code: 0 }
          } catch { return { code: 1 } }
        })
        fs.renameSync(fresh, to)
      } finally { fs.rmSync(fresh, { force: true }) }
      fs.writeFileSync(icon, await fs.promises.readFile(path.join(process.resourcesPath, 'icon.png')))
      const exec = `"${to.replace(/(["\\$`])/g, '\\$1')}"`
      fs.writeFileSync(entry, `[Desktop Entry]
Type=Application
Name=${NAME}
GenericName=Text Editor
GenericName[th]=โปรแกรมแก้ไขข้อความ
Comment=Text and code editor with plugins and Claude
Comment[th]=โปรแกรมแก้ไขข้อความและโค้ด พร้อมปลั๊กอินและ Claude
Exec=${exec} %U
Icon=${icon}
Terminal=false
StartupWMClass=ingun-text-editor
Categories=Development;Utility;TextEditor;
Keywords=text;editor;code;claude;
MimeType=${MIME}
Actions=uninstall;

[Desktop Action uninstall]
Name=Uninstall
Name[th]=ถอนการติดตั้ง
Exec=${exec} --uninstall
`)
      await refreshMenus()
    },
    async launch() { spawn(to, [], { cwd: home, detached: true, stdio: 'ignore', env: cleanEnv() }).unref() },
  }
}
/** From the menu entry's "Uninstall". Settings stay, as on the other systems. */
async function uninstallLinux() {
  const t = thai()
  const r = await dialog.showMessageBox({ type: 'question', title: NAME, message: t ? `ถอนการติดตั้ง ${NAME} ไหม` : `Uninstall ${NAME}?`, detail: t ? 'ไฟล์งานและการตั้งค่าของคุณจะยังอยู่' : 'Your files and settings stay.', buttons: t ? ['ถอนการติดตั้ง', 'ยกเลิก'] : ['Uninstall', 'Cancel'], defaultId: 1, cancelId: 1 })
  if (r.response === 0) { for (const f of Object.values(linuxFiles)) fs.rmSync(f, { force: true }); await refreshMenus() }
  app.exit(0)
}

// --- the screens --------------------------------------------------------------------
const portableMark = () => path.join(app.getPath('userData'), 'portable')
/** Whether this start is for installing the app and not for using it. */
export function isSetup(): boolean {
  if (process.argv.includes('--setup')) return true
  if (!app.isPackaged) return false
  // macOS runs a downloaded app from a hidden copy, not from the disk image it is on.
  if (process.platform === 'darwin') return process.execPath.startsWith('/Volumes/') || process.execPath.includes('/AppTranslocation/')
  const image = process.env.APPIMAGE
  if (process.platform !== 'linux' || !image) return false
  if (process.argv.includes('--uninstall')) return true
  // Opened with a file, already in its place, or chosen to be used as it is.
  if (process.argv.slice(1).some((a) => !a.startsWith('-')) || path.dirname(image) === path.dirname(linuxFiles.app)) return false
  if (fs.existsSync(linuxFiles.app)) return true
  // Someone who has used it without installing keeps doing so.
  return !fs.existsSync(portableMark()) && !fs.existsSync(path.join(app.getPath('userData'), 'window.json'))
}

export async function runSetup() {
  const mark = portableMark(), lock = path.join(app.getPath('userData'), 'SingletonLock')
  // Nothing is saved here: settings belong to the installed copy.
  const profile = fs.mkdtempSync(path.join(process.platform === 'win32' ? path.resolve(process.execPath, '../..') : os.tmpdir(), 'ingun-profile-'))
  app.setPath('userData', profile)
  app.on('window-all-closed', () => app.exit(0))
  process.on('exit', () => { try { fs.rmSync(profile, { recursive: true, force: true }) } catch { /* the system clears it */ } })
  await app.whenReady()
  if (process.argv.includes('--uninstall')) return uninstallLinux()
  serveWeb()
  const it = process.platform === 'win32' ? windows() : process.platform === 'darwin' ? mac() : linux(lock)
  const onMac = process.platform === 'darwin'
  const win = new BrowserWindow({
    width: 920, height: 580, useContentSize: true, resizable: false, maximizable: false, fullscreenable: false, center: true, show: false, title: NAME,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0b1030' : '#ffffff', icon: process.platform === 'linux' ? path.join(WEB, 'mark.png') : undefined,
    ...(onMac ? { titleBarStyle: 'hiddenInset' as const } : { frame: false }),
    webPreferences: { preload: path.join(__dirname, 'setup-preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  })
  // Windows opens it behind the app that is being updated; a moment on top brings it forward.
  win.once('ready-to-show', () => { win.setAlwaysOnTop(true); win.show(); win.focus(); setTimeout(() => { if (!win.isDestroyed()) win.setAlwaysOnTop(false) }, 500) })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  let busy = false
  win.on('close', (e) => { if (busy) e.preventDefault() })
  // Leaving at once would let some other window come to the front.
  const leave = async () => { await sleep(1200); app.exit(0) }
  const calls: Record<string, (a: any) => unknown> = {
    info: (): SetupInfo => ({ ...it.info, version: app.getVersion(), thai: thai() }),
    pickFolder: async (now: string) => { const r = await dialog.showOpenDialog(win, { defaultPath: now, properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : path.basename(r.filePaths[0]).toLowerCase() === NAME.toLowerCase() ? r.filePaths[0] : path.join(r.filePaths[0], NAME) },
    install: async (o: SetupOptions) => { if (busy) return; busy = true; try { await it.run(o, (v) => { if (!win.isDestroyed()) win.webContents.send('progress', v) }) } finally { busy = false } },
    launch: async () => { await it.launch(); await leave() },
    openWithoutInstalling: async () => { fs.mkdirSync(path.dirname(mark), { recursive: true }); fs.writeFileSync(mark, ''); spawn(process.env.APPIMAGE!, [], { cwd: home, detached: true, stdio: 'ignore', env: cleanEnv() }).unref(); await leave() },
    close: () => { if (!busy) app.exit(0) },
    minimize: () => win.minimize(),
  }
  ipcMain.handle('setup', (_e, name: string, arg: unknown) => { if (!Object.hasOwn(calls, name)) throw new Error('Unknown call'); return calls[name](arg) })
  await win.loadURL('app://ingun/setup.html')
}
