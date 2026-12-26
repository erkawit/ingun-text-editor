/** Takes an update through the app: an AppImage from start to finish, on Windows through the installer.
 *  usage: APP_BIN=<the app> node test/update.mjs <folder with latest*.yml and the new files> */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { launch, project, tmp, until } from './app.mjs'

const dir = path.resolve(process.argv[2])
const srv = http.createServer((q, r) => { const f = path.join(dir, path.basename(new URL(q.url, 'http://x').pathname)); if (!fs.existsSync(f)) { r.statusCode = 404; r.end(); return } r.setHeader('content-length', fs.statSync(f).size); fs.createReadStream(f).pipe(r) })
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const image = path.join(tmp(), 'IngUn.AppImage')
fs.writeFileSync(image, 'old', { mode: 0o755 })
const cache = tmp()
const t = await launch(project({ 'a.txt': '' }), { env: { INGUN_UPDATE_URL: `http://127.0.0.1:${srv.address().port}`, APPIMAGE: image, XDG_CACHE_HOME: cache, APPIMAGE_EXTRACT_AND_RUN: '1' } })
await t.page.locator('.status .new').click()
const button = t.page.locator('.upd button.primary')
await button.click()
await t.page.locator('.upd button', { hasText: /เปิดใหม่|รีสตาร์ท|Restart/ }).waitFor({ timeout: 60000 })
if (process.env.SHOTS) await t.shot('update')
if (process.platform === 'linux') {
  // Closing the app installs what was downloaded.
  await t.close()
  await until('the new file is in place', () => fs.statSync(image).size > 1e6)
  const sent = fs.readdirSync(dir).find((f) => f.endsWith('.AppImage'))
  assert.equal(fs.statSync(image).size, fs.statSync(path.join(dir, sent)).size)
  console.log('ok    update downloaded, checked and installed')
} else {
  // Restarting hands over to the installer, which puts a fresh copy where the old one was.
  const bin = process.env.APP_BIN, marker = path.join(path.dirname(bin), 'old-version.txt')
  fs.writeFileSync(marker, '')
  // Not Playwright's own close event: that also waits for programs the app has started.
  const child = t.app.process()
  await button.click()
  await until('the app has quit', () => child.exitCode !== null || child.signalCode !== null, 60000)
    .catch(async (e) => { console.log(await t.page.locator('.upd').innerText().catch((x) => x.message)); throw e })
  await until('the new copy is in place', () => !fs.existsSync(marker) && fs.existsSync(bin), 120000)
  console.log('ok    update downloaded, checked and installed')
}
process.exit(0)
