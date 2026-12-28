/** Makes the pictures in docs/screenshots: `npm run build`, then
 *  `xvfb-run -a -s "-screen 0 2600x1700x24" node test/screenshots.mjs`. Claude's answers are scripted. */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { createServer } from 'vite'
import { fakeClaude, launch, reply, sleep, tmp } from './app.mjs'

const OUT = path.resolve(import.meta.dirname, '../docs/screenshots')
fs.mkdirSync(OUT, { recursive: true })
const files = {
  'src/menu.ts': `export interface Drink {
  name: string
  price: number
  hot: boolean
}

/** เมนูประจำร้าน */
export const menu: Drink[] = [
  { name: 'ลาเต้', price: 65, hot: true },
  { name: 'อเมริกาโน่เย็น', price: 55, hot: false },
  { name: 'ชาไทย', price: 50, hot: false },
]
`,
  'src/order.ts': `import { menu, type Drink } from './menu'

export interface Line {
  drink: Drink
  qty: number
}

/** รวมราคาทั้งออเดอร์ */
export function total(lines: Line[]): number {
  return lines.reduce((sum, l) => sum + l.drink.price * l.qty, 0)
}

export function addLine(lines: Line[], name: string, qty = 1): Line[] {
  const drink = menu.find((d) => d.name === name)
  if (!drink) throw new Error(\`ไม่มีเมนู \${name}\`)
  return [...lines, { drink, qty }]
}

const order = addLine(addLine([], 'ลาเต้', 2), 'ชาไทย')
console.log(\`ยอดรวม \${total(order)} บาท\`)
`,
  'src/report.py': `from collections import Counter

SALES = [("ลาเต้", 65), ("ชาไทย", 50), ("ลาเต้", 65)]


def best_seller(sales: list[tuple[str, int]]) -> str:
    """เมนูที่ขายดีที่สุด"""
    return Counter(name for name, _ in sales).most_common(1)[0][0]


print("ขายดี:", best_seller(SALES))
print("รวม:", sum(price for _, price in SALES), "บาท")
`,
  'public/index.html': '<!doctype html>\n<html lang="th">\n  <body>\n    <h1>ร้านกาแฟ</h1>\n  </body>\n</html>\n',
  'README.md': '# ร้านกาแฟ\n\nระบบรับออเดอร์ขนาดเล็ก\n', 'package.json': '{\n  "name": "coffee-shop",\n  "type": "module"\n}\n',
}
const dir = path.join(tmp(), 'coffee-shop')
for (const [k, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, k)), { recursive: true }); fs.writeFileSync(path.join(dir, k), v) }
const data = tmp()
fs.writeFileSync(path.join(data, 'window.json'), JSON.stringify({ width: 1280, height: 800, x: 0, y: 0 }))

const t = await launch(dir, { data, args: [dir, '--force-device-scale-factor=2'] })
const p = t.page, shot = async (n) => { await sleep(400); await p.mouse.move(700, 790); await p.screenshot({ path: `${OUT}/${n}.png`, scale: 'device' }) }
await t.open('src/menu.ts'); await t.open('src/report.py'); await t.open('src/order.ts')
await p.locator('.tree .row', { hasText: 'src' }).first().click()
await sleep(4000)
await shot('editor')

await t.open('src/report.py'); await p.keyboard.press('F5'); await sleep(2500); await shot('terminal')
await t.command('เทอร์มินัล'); await t.open('src/order.ts')

await p.keyboard.press(`${t.mod}+Shift+f`); await p.locator('.side .fields input').first().fill('ลาเต้'); await sleep(900); await shot('search')
await p.keyboard.press(`${t.mod}+Shift+e`)

await p.keyboard.press('F1'); await sleep(300); await shot('commands'); await p.keyboard.press('Escape')

await fakeClaude(t, [
  reply([{ type: 'tool_use', id: 't1', name: 'read_file', input: { path: 'src/order.ts' } }], 'tool_use'),
  reply([{ type: 'text', text: 'จะเพิ่มส่วนลดใน `total` ถ้าไม่ส่งค่ามาจะคิดราคาเต็มเหมือนเดิม' }, { type: 'tool_use', id: 't2', name: 'edit_file', input: { path: 'src/order.ts', old_text: 'export function total(lines: Line[]): number {\n  return lines.reduce((sum, l) => sum + l.drink.price * l.qty, 0)\n}', new_text: 'export function total(lines: Line[], discount = 0): number {\n  const full = lines.reduce((sum, l) => sum + l.drink.price * l.qty, 0)\n  return Math.round(full * (1 - discount))\n}' } }], 'tool_use'),
])
await p.keyboard.press(`${t.mod}+Shift+i`)
await p.locator('#api-key').fill('sk-ant-example'); await p.locator('.keyform .primary').click()
await p.locator('.ask textarea').fill('ให้ total รับส่วนลดเป็นเปอร์เซ็นต์ได้ด้วย'); await p.keyboard.press('Enter')
await p.locator('.tool.waiting').waitFor(); await shot('claude')
await p.locator('.approve button', { hasText: 'ไม่ใช้' }).click().catch(() => {})
await p.keyboard.press(`${t.mod}+Shift+i`)
await t.command('ตั้งค่า'); await shot('settings')
await p.locator('.tab.on .x').click()
await t.command('เปลี่ยนธีมสี'); await p.locator('.picker input').fill('IngUn Day'); await p.locator('.picks .on', { hasText: 'IngUn Day' }).waitFor(); await p.keyboard.press('Enter'); await sleep(500); await shot('light')
await t.close()

// The phone layout, from the same interface code the Android app contains.
const { chromium, devices } = createRequire(import.meta.url)('playwright')
const srv = await createServer({ root: path.resolve(import.meta.dirname, '..'), server: { port: 4199 }, logLevel: 'error' })
await srv.listen()
const b = await chromium.launch(), c = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 412, height: 860 } }), m = await c.newPage()
await m.addInitScript((f) => { window.__INGUN_FILES__ = f }, files)
await m.goto('http://localhost:4199/'); await sleep(2500); await m.screenshot({ path: `${OUT}/phone-home.png` })
await m.evaluate(() => window.__app.run('file.openFolder')); await sleep(500); await m.locator('.tree .row').first().click(); await sleep(300); await m.screenshot({ path: `${OUT}/phone-files.png` })
await m.evaluate(() => window.__app.open({ name: 'order.ts', path: '/project/src/order.ts', dir: false })); await sleep(300)
await m.locator('.rail button').first().click(); await sleep(800); await m.screenshot({ path: `${OUT}/phone-editor.png` })
await b.close(); await srv.close()
process.exit(0)
