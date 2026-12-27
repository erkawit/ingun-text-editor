/** Draws the pictures around the installers: the Mac disk image and the Windows splash. Run after changing
 *  build/dmg/background.html or build/splash.html. The results are committed. */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const build = path.resolve(import.meta.dirname, '../build')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
async function shoot(html, width, height, scale) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
  await page.goto(pathToFileURL(path.join(build, html)).href)
  await page.evaluate(() => document.fonts.ready)
  return { page, png: await page.screenshot() }
}
for (const [scale, name] of [[1, 'background.png'], [2, 'background@2x.png']]) fs.writeFileSync(path.join(build, 'dmg', name), (await shoot('dmg/background.html', 600, 480, scale)).png)

// NSIS reads only plain 24-bit bitmaps.
const w = 420, h = 150, { page, png } = await shoot('splash.html', w, h, 1)
const rgba = await page.evaluate(async (b64) => {
  const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()), c = new OffscreenCanvas(im.width, im.height).getContext('2d')
  c.drawImage(im, 0, 0)
  return [...c.getImageData(0, 0, im.width, im.height).data]
}, png.toString('base64'))
const row = (w * 3 + 3) & ~3, bmp = Buffer.alloc(54 + row * h)
bmp.write('BM'); bmp.writeUInt32LE(bmp.length, 2); bmp.writeUInt32LE(54, 10); bmp.writeUInt32LE(40, 14); bmp.writeInt32LE(w, 18); bmp.writeInt32LE(h, 22); bmp.writeUInt16LE(1, 26); bmp.writeUInt16LE(24, 28)
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const from = ((h - 1 - y) * w + x) * 4, to = 54 + y * row + x * 3; bmp[to] = rgba[from + 2]; bmp[to + 1] = rgba[from + 1]; bmp[to + 2] = rgba[from] }
fs.writeFileSync(path.join(build, 'splash.bmp'), bmp)
await browser.close()
