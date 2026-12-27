/** Installs the app through its own screens, the way a person does, and replaces a running copy.
 *  It changes the computer it runs on (menus, Applications), so it is meant for CI.
 *  usage: APP_BIN=<the packaged app> node test/setup.mjs <release folder> */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { _electron } from 'playwright-core'
import { sleep, tmp, until } from './app.mjs'

const release = path.resolve(process.argv[2]), arch = process.arch, NAME = 'IngUn Text Editor'
const shots = process.env.SHOTS
const sh = (f, ...a) => execFileSync(f, a, { encoding: 'utf8' })
const quiet = (f, ...a) => { try { return sh(f, ...a) } catch { return '' } }
setTimeout(() => { console.log('Stopped: took longer than 6 minutes'); process.exit(1) }, 360000).unref()

/** Presses through the screens of an installer and checks what each one says. */
async function press(executablePath, { args = [], env = {}, updating = false, options, open = true }) {
  const app = await _electron.launch({ executablePath, args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...args], env: { ...process.env, ...env } })
  const child = app.process(), page = await app.firstWindow(), errors = [], seen = []
  page.on('pageerror', (e) => errors.push(e.stack))
  await page.locator('.main').waitFor()
  assert.equal((await page.evaluate(() => window.setup.info())).updating, updating)
  await page.exposeFunction('note', (v) => seen.push(v))
  await page.evaluate(() => window.setup.onProgress((v) => window.note(v)))
  if (shots) { await sleep(2500); await page.screenshot({ path: path.join(shots, `setup-${process.platform}${updating ? '-update' : ''}.png`) }) }
  if (options) await options(page)
  await page.locator('.main').click()
  await page.locator('.ready, .failed').waitFor({ timeout: 120000 })
  assert.equal(await page.locator('.failed').count(), 0, await page.locator('.left footer').innerText())
  assert.ok(seen.some((v) => v > 0.02 && v < 0.98), `no progress in between: ${seen}`)
  if (shots) { await sleep(700); await page.screenshot({ path: path.join(shots, `setup-${process.platform}-done.png`) }) }
  assert.deepEqual(errors, [])
  const gone = until('the installer has closed', () => child.exitCode !== null, 20000)
  await page.locator(open ? '.main' : '.left footer .quiet').click()
  await gone
}
const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }

if (process.platform === 'linux') {
  const home = tmp(), image = path.join(release, `IngUn-Text-Editor-linux-${arch}.AppImage`), to = path.join(home, 'Applications/IngUn-Text-Editor.AppImage')
  const env = { HOME: home, XDG_DATA_HOME: '', XDG_CONFIG_HOME: path.join(home, '.config'), APPIMAGE: image, APPIMAGE_EXTRACT_AND_RUN: '1', ...(process.getuid() ? {} : { ELECTRON_DISABLE_SANDBOX: '1' }) }
  const running = () => { try { const pid = fs.readlinkSync(path.join(home, '.config/IngUn Text Editor/SingletonLock')).split('-').at(-1); return alive(Number(pid)) && pid } catch { return false } }
  await press(process.env.APP_BIN, { env })
  assert.equal(fs.statSync(to).size, fs.statSync(image).size)
  const entry = path.join(home, '.local/share/applications/ingun-text-editor.desktop')
  assert.ok(fs.existsSync(/^Icon=(.+)$/m.exec(fs.readFileSync(entry, 'utf8'))[1]))
  if (quiet('which', 'desktop-file-validate')) assert.equal(sh('desktop-file-validate', entry), '')
  console.log('ok    installed in the applications menu')
  const old = Number(await until('the installed copy runs', running, 40000))
  console.log('ok    opened from the installer')
  await sleep(3000)
  await press(process.env.APP_BIN, { env, updating: true, open: false })
  assert.ok(!alive(old))
  assert.equal(fs.statSync(to).size, fs.statSync(image).size)
  console.log('ok    replaced a running copy')
}

if (process.platform === 'darwin') {
  const mount = `/Volumes/${NAME}`, to = `/Applications/${NAME}.app`
  sh('hdiutil', 'attach', '-nobrowse', '-quiet', path.join(release, `IngUn-Text-Editor-mac-${arch}.dmg`))
  try {
    const bin = `${mount}/${NAME}.app/Contents/MacOS/${NAME}`, running = () => quiet('pgrep', '-f', `^${to}/Contents/MacOS/`).trim().split('\n')[0]
    await press(bin, {})
    sh('codesign', '--verify', '--deep', to)
    assert.equal(quiet('xattr', '-p', 'com.apple.quarantine', to), '')
    console.log('ok    installed in Applications')
    const old = Number(await until('the installed copy runs', running, 40000))
    console.log('ok    opened from the installer')
    await sleep(3000)
    await press(bin, { updating: true, open: false })
    assert.ok(!alive(old))
    sh('codesign', '--verify', '--deep', to)
    assert.deepEqual(fs.readdirSync('/Applications').filter((f) => f.startsWith('.ingun')), [])
    console.log('ok    replaced a running copy')
    if (shots) { sh('open', mount); await sleep(4000); quiet('screencapture', '-x', path.join(shots, 'dmg.png')) }
  } finally { await sleep(1500); quiet('hdiutil', 'detach', '-force', mount) }
}

if (process.platform === 'win32') {
  const exe = path.join(release, `IngUn-Text-Editor-windows-${arch}.exe`), usual = path.join(process.env.LOCALAPPDATA, 'Programs', NAME), desk = path.join(os.homedir(), 'Desktop', `${NAME}.lnk`)
  const ps = (c) => sh('powershell.exe', '-NoProfile', '-Command', c)
  const running = (dir) => ps(`(Get-CimInstance Win32_Process | Where-Object { $_.Path -like '${dir}\\*' -and $_.CommandLine -notlike '*--type=*' } | Select-Object -First 1).ProcessId`).trim()
  // Another folder and no shortcut, chosen on the options screen.
  const base = tmp(), other = path.join(base, 'with space', NAME)
  await press(process.env.APP_BIN, {
    args: ['--setup', `--exe=${exe}`, `--dir=${usual}`, '--old=0', '--all=0'], open: false,
    options: async (page) => {
      await page.locator('.left footer .quiet').click()
      assert.equal(await page.locator('#folder').inputValue(), usual)
      await page.locator('#folder').fill(path.dirname(other))
      await page.locator('.check input').first().uncheck()
      if (shots) await page.screenshot({ path: path.join(shots, 'setup-win32-options.png') })
    },
  })
  assert.ok(fs.existsSync(path.join(other, `${NAME}.exe`)))
  assert.ok(!fs.existsSync(desk), 'a shortcut nobody asked for')
  console.log('ok    installed in a chosen folder without a shortcut')
  spawn(path.join(other, `Uninstall ${NAME}.exe`), ['/S', '/currentuser'], { stdio: 'ignore' })
  await until('it is removed', () => !fs.existsSync(path.join(other, `${NAME}.exe`)), 60000)
  assert.ok(fs.existsSync(base))
  await sleep(3000)

  // The setup program itself, used with the mouse.
  const picture = (n) => { if (shots) ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $i.Save('${path.join(shots, n)}')`) }
  // The main button is in the same place on every screen. A click only reaches it when the window is in front.
  const click = () => ps(`Add-Type -Name U -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, [Out] int[] r); [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(int f, int x, int y, int d, IntPtr e);'; $p = Get-Process | Where-Object { $_.MainWindowTitle -eq '${NAME}' -and $_.Path -like '*IngUn Setup.exe' } | Select-Object -First 1; $r = New-Object int[] 4; if (-not [W.U]::GetWindowRect($p.MainWindowHandle, $r)) { exit 1 }; [void][W.U]::SetCursorPos($r[0] + 110, $r[1] + 522); Start-Sleep -Milliseconds 200; [W.U]::mouse_event(2, 0, 0, 0, 0); [W.U]::mouse_event(4, 0, 0, 0, 0)`)
  const screens = () => ps(`(Get-Process | Where-Object { $_.MainWindowTitle -eq '${NAME}' -and $_.Path -like '*IngUn Setup.exe' }).Count`).trim() !== '0'
  const setup = async (name) => {
    const from = Date.now(), p = spawn(exe, [], { stdio: 'ignore' })
    await sleep(1200); picture(`${name}-splash.png`)
    await until('its screens', screens, 60000)
    console.log(`      screens after ${((Date.now() - from) / 1000).toFixed(1)} s`)
    await sleep(2500); picture(`${name}.png`)
    click()
    return p
  }
  const first = await setup('windows')
  await until('it is installed', () => fs.existsSync(desk) && quiet('reg', 'query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall', '/s', '/f', NAME).includes(NAME), 150000)
  await sleep(3000); picture('windows-done.png'); click()
  const old = await until('the installed copy runs', () => running(usual), 40000)
  await until('the setup program has ended', () => first.exitCode !== null, 30000)
  assert.equal(first.exitCode, 0)
  console.log('ok    installed and opened with the mouse')

  const marker = path.join(usual, 'old-version.txt')
  fs.writeFileSync(marker, '')
  await setup('windows-update')
  await until('the new copy is in place', () => !fs.existsSync(marker) && fs.existsSync(path.join(usual, `${NAME}.exe`)) && !alive(Number(old)), 150000)
  await sleep(2000)
  // Early clicks land on the progress bar and do nothing.
  await until('the new copy runs', async () => { const pid = running(usual); if (!pid) { click(); await sleep(2500) } return pid }, 60000)
  ps(`Get-Process | Where-Object { $_.Path -like '${usual}\\*' } | Stop-Process -Force`)
  console.log('ok    replaced a running copy')
}
process.exit(0)
