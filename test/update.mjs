/** Downloads and installs an update from start to finish, as an AppImage would.
 *  usage: APP_BIN=release/linux-unpacked/ingun-text-editor node test/update.mjs <folder with latest-linux.yml and the AppImage> */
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
// Closing the app installs what was downloaded.
await t.close()
await until('the new file is in place', () => fs.statSync(image).size > 1e6)
const [now, sent] = [image, fs.readdirSync(dir).filter((f) => f.endsWith('.AppImage')).map((f) => path.join(dir, f))[0]].map((f) => fs.statSync(f).size)
assert.equal(now, sent)
console.log('ok    update downloaded, checked and installed')
process.exit(0)
