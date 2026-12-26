/** Starts the built desktop app and acts like a person using it. Playwright is taken from the machine. */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { zipSync, strToU8 } from 'fflate'
import electron from 'electron'

const { _electron } = createRequire(import.meta.url)('playwright')
const ROOT = path.resolve(import.meta.dirname, '..')
export const SHOTS = process.env.SHOTS
export const open = new Set()
export const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ingun-'))
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export async function until(what, f, ms = 15000) {
  const end = Date.now() + ms
  let last
  for (;;) {
    try { const v = await f(); if (v) return v } catch (e) { last = e }
    if (Date.now() > end) throw new Error(`Timed out: ${what}${last ? ` (${last.message})` : ''}`)
    await sleep(100)
  }
}
export function project(files) {
  const dir = fs.realpathSync(tmp())
  for (const [k, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, k)), { recursive: true }); fs.writeFileSync(path.join(dir, k), v) }
  return dir
}
export async function launch(dir, { data = tmp(), env = {}, args = [dir] } = {}) {
  const app = await _electron.launch({ executablePath: process.env.APP_BIN ?? electron, args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...(process.env.APP_BIN ? [] : [ROOT]), ...args], env: { ...process.env, INGUN_USER_DATA: data, ...env } })
  const page = await app.firstWindow()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack))
  await page.locator('.rail').waitFor()
  await page.locator('.tree .row').first().waitFor()
  const mod = 'ControlOrMeta'
  const t = {
    app, page, dir, data, errors, mod,
    file: (n) => path.join(dir, n), read: (n) => fs.readFileSync(path.join(dir, n), 'utf8'),
    async open(rel) { await page.keyboard.press(`${mod}+p`); await page.locator('.picker input').fill(rel); await until(`${rel} in the list`, async () => (await page.locator('.picks .on').innerText()).includes(rel.split('/').pop())); await page.keyboard.press('Enter'); await page.locator('.tab.on', { hasText: rel.split('/').pop() }).waitFor(); await page.locator('.picker').waitFor({ state: 'detached' }) },
    async command(title) { await page.keyboard.press('F1'); await page.locator('.picker input').fill(`>${title}`); await page.locator('.picks button', { hasText: title }).first().click() },
    async end() { await page.locator('.cm-content').click(); await page.keyboard.press(`${mod}+End`) },
    text: () => page.locator('.cm-content').first().evaluate((e) => [...e.querySelectorAll('.cm-line')].map((l) => l.textContent).join('\n')),
    status: () => page.locator('.status').innerText(),
    shot: (n) => page.screenshot({ path: path.join(SHOTS ?? os.tmpdir(), `${n}.png`) }),
    async close() { open.delete(t); await app.close() },
  }
  open.add(t)
  return t
}
/** Installs a plugin the way a person does, with the file dialog answered for them. */
export async function installPlugin(t, pkg, files = {}) {
  const vsix = path.join(tmp(), `${pkg.name}.vsix`)
  fs.writeFileSync(vsix, zipSync(Object.fromEntries(Object.entries({ 'package.json': JSON.stringify(pkg), ...files }).map(([k, v]) => [`extension/${k}`, strToU8(v)]))))
  await t.app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }) }, vsix)
  await t.command('.vsix')
  if (pkg.main) await t.page.locator('.dialog button.primary').click()
  await t.page.locator('.toast', { hasText: pkg.displayName }).waitFor()
}

/** One streamed answer as the Claude API sends it. */
export const reply = (blocks, stop) => {
  const ev = [['message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } }]]
  blocks.forEach((b, index) => {
    if (b.type === 'text') ev.push(['content_block_start', { index, content_block: { type: 'text', text: '' } }], ['content_block_delta', { index, delta: { type: 'text_delta', text: b.text } }])
    else if (b.type === 'thinking') ev.push(['content_block_start', { index, content_block: { type: 'thinking', thinking: '', signature: '' } }], ['content_block_delta', { index, delta: { type: 'thinking_delta', thinking: b.thinking } }], ['content_block_delta', { index, delta: { type: 'signature_delta', signature: 'sig' } }])
    else { ev.push(['content_block_start', { index, content_block: { type: 'tool_use', id: b.id, name: b.name, input: {} } }]); for (const part of JSON.stringify(b.input).match(/.{1,9}/gs)) ev.push(['content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: part } }]) }
    ev.push(['content_block_stop', { index }])
  })
  ev.push(['message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 20 } }], ['message_stop', {}])
  return ev.map(([type, d]) => `event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`).join('')
}
/** Answers the app's calls to the Claude API from a script, so tests need no key and cost nothing. */
export async function fakeClaude(t, script, calls = []) {
  await t.page.route('https://api.anthropic.com/**', async (r) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (r.request().url().includes('/models')) return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"data":[],"has_more":false,"first_id":null,"last_id":null}' })
    calls.push(r.request().postDataJSON())
    return r.fulfill({ status: 200, headers: cors, contentType: 'text/event-stream', body: script[calls.length - 1] })
  })
}
