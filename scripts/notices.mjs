/** Collects the licences of everything that ships into THIRD-PARTY-NOTICES.txt. */
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
// Tools that only run while building and leave nothing in the app.
const TOOLS = /^(@types\/|@capacitor\/cli|electron-builder|esbuild|playwright|typescript$|vite$|@preact\/preset-vite|linguist-languages$)/
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const found = new Map()
function add(base, name, from) {
  let dir = from
  for (;;) { const p = path.join(dir, 'node_modules', name); if (fs.existsSync(path.join(p, 'package.json'))) { dir = p; break } if (dir === base) return; dir = path.dirname(dir) }
  if (found.has(dir)) return
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
  const texts = fs.readdirSync(dir).filter((f) => /^(licen[cs]e|copying|notice)/i.test(f) && fs.statSync(path.join(dir, f)).isFile()).map((f) => fs.readFileSync(path.join(dir, f), 'utf8').trim())
  found.set(dir, { id: `${m.name}@${m.version}`, licence: typeof m.license === 'string' ? m.license : (m.license?.type ?? 'see package'), texts })
  for (const d of Object.keys(m.dependencies ?? {})) add(base, d, dir)
}
for (const d of [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)]) if (!TOOLS.test(d)) add(root, d, root)
const servers = path.join(root, 'servers')
for (const d of Object.keys(JSON.parse(fs.readFileSync(path.join(servers, 'package.json'), 'utf8')).dependencies)) add(servers, d, servers)
const list = [...found.values()].sort((a, b) => a.id.localeCompare(b.id))
fs.writeFileSync(path.join(root, 'THIRD-PARTY-NOTICES.txt'), `IngUn Text Editor includes the following software.\n\n${list.map((l) => `${'='.repeat(78)}\n${l.id}  (${l.licence})\n\n${l.texts.join('\n\n') || 'No licence file in the package.'}`).join('\n\n')}\n`)
console.log(`${list.length} notices`)
