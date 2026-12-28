/** Drives the debug build on a connected device or emulator, through its web view. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { _android } from 'playwright-core'

const APK = process.argv[2], PKG = 'com.ingunsofttech.texteditor', SHOTS = process.env.SHOTS
setTimeout(async () => { console.log('Stopped: took longer than 6 minutes'); console.log(adb('logcat', '-d', '-t', '150')); process.exit(1) }, 360000).unref()
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8' })
const [device] = await _android.devices()
assert.ok(device, 'no device')
adb('install', '-r', APK)
console.log('installed')
const text = 'สวัสดีจาก Android\n'
fs.writeFileSync('/tmp/hello.txt', text)
adb('push', '/tmp/hello.txt', '/sdcard/Download/hello.txt')
adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.MainActivity`)
const errors = []
let page, gone
async function connect() {
  const view = await device.webView({ pkg: PKG }, { timeout: 60000 })
  gone = new Promise((r) => view.once('close', r))
  page = await view.page()
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => errors.push(e.stack))
}
await connect()
console.log('page ready')
const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await device.screenshot({ path: path.join(SHOTS, `${n}.png`) }) } }
try {
  await page.locator('.rail').waitFor()
  await shot('android-start')

  // Right after starting, the emulator's network answers with addresses that lead nowhere.
  for (let i = 0; ; i++) {
    const problem = await page.evaluate(() => window.Capacitor.Plugins.IngUn.fetch({ url: 'https://api.github.com/zen' }).then(() => null, (e) => e.message))
    if (!problem) break
    if (i === 20) throw new Error(`No network: ${problem}`)
    await page.waitForTimeout(3000)
  }
  // The native side: secrets, plugin storage, web requests and refusals.
  const r = await page.evaluate(async () => {
    const n = window.Capacitor.Plugins.IngUn, fails = (p) => p.then(() => false, () => true)
    await n.secretSet({ key: 't', value: 'ลับ' })
    const secret = (await n.secretGet({ key: 't' })).value
    await n.secretSet({ key: 't', value: null })
    await n.extWrite({ id: 'a.b', rel: 'x/y.txt', data: btoa('hi') })
    const out = { secret, gone: (await n.secretGet({ key: 't' })).value ?? null, ext: atob((await n.extRead({ id: 'a.b', rel: 'x/y.txt' })).data), ids: (await n.extList()).ids, escape: await fails(n.extWrite({ id: 'a.b', rel: '../../../x', data: '' })), file: await fails(n.read({ path: 'file:///proc/self/maps' })), http: await fails(n.fetch({ url: 'http://example.com' })), fetch: (await n.fetch({ url: 'https://api.github.com/zen' })).status, foreign: await fails(n.update({ url: 'https://example.com/a.apk', sha256: '', size: 1 })) }
    await n.extRemove({ id: 'a.b' })
    return out
  })
  assert.deepEqual({ ...r, fetch: r.fetch > 0 }, { secret: 'ลับ', gone: null, ext: 'hi', ids: ['a.b'], escape: true, file: true, http: true, fetch: true, foreign: true })
  const told = await page.evaluate(async () => {
    const n = window.Capacitor.Plugins.IngUn, seen = []
    await n.addListener('fetchProgress', (e) => seen.push(e))
    const { data } = await n.fetch({ url: 'https://raw.githubusercontent.com/erkawit/ingun-text-editor/main/package-lock.json', id: 7001 })
    return { last: seen.filter((e) => e.id === 7001).at(-1), size: atob(data).length }
  })
  assert.ok(told.last && told.last.got > 0 && told.last.got <= told.size, JSON.stringify(told))
  console.log('ok    native calls and download progress', JSON.stringify(told))

  // Writing and highlighting.
  await page.locator('.start button').first().click()
  await page.locator('.cm-content').click()
  await page.keyboard.type('print("สวัสดี")')
  await page.locator('.symbols').waitFor()
  await shot('android-editor')
  assert.match(await page.locator('.cm-content').innerText(), /สวัสดี/)
  console.log('ok    editor and symbol bar')

  // Android may close an app at any moment. What was not saved yet comes back.
  await page.waitForTimeout(3000)
  adb('shell', 'am', 'force-stop', PKG)
  await gone
  adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.MainActivity`)
  await connect()
  await page.locator('.cm-content', { hasText: 'สวัสดี' }).waitFor()
  console.log('ok    unsaved work survives the app being closed')

  // A file opened from another app, edited and saved back.
  const row = adb('shell', 'content', 'query', '--uri', 'content://media/external/file', '--projection', '_id:_display_name', '--where', `"_display_name='hello.txt'"`)
  const id = /_id=(\d+)/.exec(row)?.[1]
  if (id) {
    adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', `content://media/external/file/${id}`, '-t', 'text/plain', '--grant-read-uri-permission', '--grant-write-uri-permission', '-n', `${PKG}/.MainActivity`)
    await page.locator('.where', { hasText: 'hello.txt' }).waitFor()
    assert.equal((await page.locator('.cm-content').innerText()).trim(), text.trim())
    await shot('android-file')
    console.log('ok    file from another app')
  } else console.log('skip  file from another app: not indexed by the emulator')

  // An update goes to Android's installer, and no app that opens files gets in between.
  const apk = await page.evaluate(async () => {
    const n = window.Capacitor.Plugins.IngUn, r = await n.fetch({ url: 'https://github.com/erkawit/ingun-text-editor/releases/latest/download/latest-android.json' })
    const latest = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0))))
    await n.update(latest)
    return latest.version
  })
  await page.waitForTimeout(4000)
  await shot('android-update')
  const front = /(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*/.exec(adb('shell', 'dumpsys', 'activity', 'activities'))?.[0] ?? ''
  assert.match(front, /packageinstaller|com\.android\.settings/, front)
  assert.doesNotMatch(adb('shell', 'cmd', 'package', 'query-activities', '--brief', '-a', 'android.intent.action.VIEW', '-d', 'content://x/a.apk', '-t', 'application/vnd.android.package-archive'), /ingunsofttech/)
  console.log(`ok    update to ${apk} opens the installer: ${front.trim()}`)
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
  await page.waitForTimeout(1000)

  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
  await page.waitForTimeout(1000)
  assert.deepEqual(errors, [])
  console.log('ok    no errors on the page')
} catch (e) { await shot('android-failed').catch(() => {}); console.log(e.stack, errors); console.log(adb('logcat', '-d', '-b', 'crash')); console.log(adb('logcat', '-d', '-t', '3000').split('\n').filter((l) => /ingun|chromium|webview|died|lowmemory|lmkd|Killing|DEBUG|capacitor/i.test(l)).slice(-150).join('\n')); process.exitCode = 1 }
await device.close()
process.exit()
