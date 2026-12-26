/** Prints a version's notes from CHANGELOG.md and writes what the Android app reads to find updates. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const [dir, version] = process.argv.slice(2)
const log = fs.readFileSync(path.resolve(import.meta.dirname, '../CHANGELOG.md'), 'utf8')
const notes = log.split(/^## /m).find((s) => s.startsWith(version))?.split('\n').slice(1).join('\n').trim()
if (!notes) throw new Error(`CHANGELOG.md has no section for ${version}`)
const name = 'IngUn-Text-Editor-android.apk', apk = path.join(dir, name)
if (fs.existsSync(apk)) {
  const b = fs.readFileSync(apk)
  fs.writeFileSync(path.join(dir, 'latest-android.json'), JSON.stringify({ version, url: `https://github.com/erkawit/ingun-text-editor/releases/download/v${version}/${name}`, sha256: createHash('sha256').update(b).digest('hex'), size: b.length, notes }, null, 2))
}
console.log(notes)
