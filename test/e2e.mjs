/** Tests on the built desktop app. Run `npm run build` first; on a server use `xvfb-run -a npm run e2e`.
 *  Pass part of a test's name to run only that one. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { strToU8, zipSync } from 'fflate'
import http from 'node:http'
import path from 'node:path'
import { fakeClaude, installPlugin, launch, open, project, reply, SHOTS, sleep, until } from './app.mjs'

const only = process.argv.slice(2)

const tests = {
  async 'files keep their encoding and line endings'() {
    // "สวัสดี" in Windows-874, as old Thai programs wrote it.
    const thai = Buffer.from([0xca, 0xc7, 0xd1, 0xca, 0xb4, 0xd5])
    const t = await launch(project({ 'old.txt': Buffer.concat([thai, Buffer.from('\r\n'), thai, Buffer.from('\r\n')]), 'bom.txt': Buffer.from([0xff, 0xfe, 0x41, 0, 0x0a, 0]), 'x.bin': Buffer.from([0, 1, 2, 3, 255]) }))
    await t.open('old.txt')
    assert.equal(await t.text(), 'สวัสดี\nสวัสดี\n')
    assert.match(await t.status(), /874[\s\S]*CRLF/)
    await t.end(); await t.page.keyboard.type('สวัสดี'); await t.page.keyboard.press(`${t.mod}+s`)
    await until('saved', () => fs.readFileSync(t.file('old.txt')).equals(Buffer.concat([thai, Buffer.from('\r\n'), thai, Buffer.from('\r\n'), thai])))
    await t.open('bom.txt'); await t.end(); await t.page.keyboard.type('B'); await t.page.keyboard.press(`${t.mod}+s`)
    await until('utf-16 saved', () => fs.readFileSync(t.file('bom.txt')).equals(Buffer.from([0xff, 0xfe, 0x41, 0, 0x0a, 0, 0x42, 0])))
    await t.open('x.bin'); await t.page.locator('.hr b').nth(1).click(); await t.page.keyboard.type('ab'); await t.page.keyboard.press(`${t.mod}+s`)
    await until('hex saved', () => fs.readFileSync(t.file('x.bin')).equals(Buffer.from([0, 0xab, 2, 3, 255])))
    return t
  },
  async 'unsaved work survives closing the app'() {
    const dir = project({ 'a.txt': 'one\n' })
    let t = await launch(dir)
    await t.open('a.txt'); await t.end(); await t.page.keyboard.type('ยังไม่บันทึก')
    await t.page.keyboard.press(`${t.mod}+n`); await t.page.keyboard.type('new file'); await sleep(1200)
    await t.close()
    assert.equal(fs.readFileSync(path.join(dir, 'a.txt'), 'utf8'), 'one\n')
    t = await launch(dir, { data: t.data, args: [] })
    await until('both tabs', async () => (await t.page.locator('.tab').count()) === 2)
    await t.page.locator('.tab', { hasText: 'a.txt' }).locator('button').first().click()
    await until('text', async () => (await t.text()) === 'one\nยังไม่บันทึก')
    return t
  },
  async 'changes made by other programs'() {
    const t = await launch(project({ 'a.txt': 'one\n' }))
    await t.open('a.txt')
    fs.writeFileSync(t.file('a.txt'), 'two\n')
    await until('reload', async () => (await t.text()) === 'two\n')
    await t.end(); await t.page.keyboard.type('mine')
    fs.writeFileSync(t.file('a.txt'), 'three\n')
    await t.page.locator('.bar').waitFor()
    assert.equal(await t.text(), 'two\nmine')
    fs.writeFileSync(t.file('b.txt'), 'x')
    await t.page.locator('.tree .row', { hasText: 'b.txt' }).waitFor()
    return t
  },
  async 'search and replace in every file'() {
    const t = await launch(project({ 'a.js': 'let foo = 1\n', 'src/b.js': 'foo(foo)\n', 'node_modules/c.js': 'foo\n' }))
    await t.page.keyboard.press(`${t.mod}+Shift+f`)
    const f = t.page.locator('.side .fields input')
    await f.nth(0).fill('foo'); await until('3 hits', async () => (await t.page.locator('.hit').count()) >= 2)
    await f.nth(1).fill('bar'); await t.page.locator('.side .fields button', { hasText: /แทนที่ทั้งหมด|Replace all/ }).click()
    await t.page.locator('.dialog button.primary').click()
    await until('replaced', () => t.read('src/b.js') === 'bar(bar)\n' && t.read('a.js') === 'let bar = 1\n')
    assert.equal(t.read('node_modules/c.js'), 'foo\n')
    return t
  },
  async 'TypeScript help: errors, completion, definition, rename'() {
    const t = await launch(project({ 'a.ts': "import { twice } from './b'\nconst n: number = 'x'\nconst list = [1, 2]\n", 'b.ts': 'export function twice(n: number) { return n * 2 }\n' }))
    await t.open('a.ts')
    await t.page.locator('.cm-lintRange-error').first().waitFor({ timeout: 25000 })
    await t.end(); await t.page.keyboard.type('list.')
    await t.page.locator('.cm-tooltip-autocomplete li', { hasText: 'push' }).waitFor()
    if (SHOTS) await t.shot('completion')
    await t.page.keyboard.type('len'); await t.page.locator('.cm-tooltip-autocomplete li', { hasText: 'length' }).waitFor(); await sleep(150); await t.page.keyboard.press('Enter')
    assert.match(await t.text(), /list\.length$/)
    await t.page.keyboard.press(`${t.mod}+Home`); for (let i = 0; i < 10; i++) await t.page.keyboard.press('ArrowRight')
    await t.page.keyboard.press('F12')
    await t.page.locator('.tab.on', { hasText: 'b.ts' }).waitFor()
    return t
  },
  async 'formatting and Python help'() {
    const t = await launch(project({ 'a.json': '{"a":[1,2],"b":{"c":true}}', 'm.py': 'def f(x: int) -> int:\n    return x\n\nf("a")\n' }))
    await t.open('a.json'); await t.page.keyboard.press('Alt+Shift+f')
    await until('formatted', async () => /"a": \[1, 2\]/.test(await t.text()))
    await t.open('m.py'); await t.page.locator('.cm-lintRange-error').first().waitFor({ timeout: 30000 })
    return t
  },
  async 'terminal runs a file'() {
    const t = await launch(project({ 'hi.py': 'print("สวัสดี", 6 * 7)\n' }))
    await t.open('hi.py'); await t.page.keyboard.press('F5')
    await until('output', async () => /สวัสดี 42/.test(await t.page.locator('.xterm-rows').innerText()))
    return t
  },
  async 'plugins: theme, snippets, language and code'() {
    const t = await launch(project({ 'a.foo': 'KEY hello\n', 'b.txt': 'shout\n' }))
    await installPlugin(t, {
      name: 'demo', publisher: 'ingun', version: '1.0.0', displayName: 'Demo Plugin', main: './main.js', activationEvents: ['onStartupFinished'], engines: { vscode: '^1.90.0' },
      contributes: {
        themes: [{ label: 'Demo Red', uiTheme: 'vs-dark', path: './t.json' }],
        languages: [{ id: 'foo', extensions: ['.foo'], aliases: ['Foo Lang'] }], grammars: [{ language: 'foo', scopeName: 'source.foo', path: './foo.json' }],
        snippets: [{ language: 'foo', path: './s.json' }],
        commands: [{ command: 'demo.shout', title: 'Shout It' }], configuration: { properties: { 'demo.mark': { type: 'string', default: '!!' } } },
      },
    }, {
      't.json': JSON.stringify({ colors: { 'editor.background': '#300000', 'editor.foreground': '#ffffff' }, tokenColors: [{ scope: 'keyword', settings: { foreground: '#00ff00' } }] }),
      'foo.json': JSON.stringify({ scopeName: 'source.foo', patterns: [{ match: '\\bKEY\\b', name: 'keyword.control.foo' }] }),
      's.json': JSON.stringify({ greet: { prefix: 'greet', body: 'KEY ${1:name}' } }),
      'main.js': `const vscode = require('vscode'); const path = require('path')
exports.activate = (ctx) => {
  const bar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right); bar.text = 'demo ' + path.basename('/x/on'); bar.show()
  ctx.subscriptions.push(bar,
    vscode.commands.registerCommand('demo.shout', async () => { const e = vscode.window.activeTextEditor; const mark = vscode.workspace.getConfiguration('demo').get('mark'); await e.edit((b) => b.replace(new vscode.Range(0, 0, 0, 5), 'SHOUT' + mark)); vscode.window.showInformationMessage('done ' + vscode.workspace.workspaceFolders.length) }),
    vscode.languages.registerCompletionItemProvider('foo', { provideCompletionItems: () => [new vscode.CompletionItem('fromPlugin', vscode.CompletionItemKind.Function)] }),
    vscode.languages.registerHoverProvider('foo', { provideHover: () => new vscode.Hover('**hover text**') }))
  const d = vscode.languages.createDiagnosticCollection('demo'); const check = (doc) => { if (doc.languageId === 'foo') d.set(doc.uri, [new vscode.Diagnostic(new vscode.Range(0, 4, 0, 9), 'demo problem', vscode.DiagnosticSeverity.Warning)]) }
  vscode.workspace.textDocuments.forEach(check); vscode.workspace.onDidOpenTextDocument(check)
}`,
    })
    await t.page.locator('.status', { hasText: 'demo on' }).waitFor()
    await t.open('a.foo')
    assert.match(await t.status(), /Foo Lang/)
    await t.page.locator('.cm-lintRange-warning').waitFor()
    await t.end(); await t.page.keyboard.type('fromP'); await t.page.locator('.cm-tooltip-autocomplete li', { hasText: 'fromPlugin' }).waitFor(); await sleep(150); await t.page.keyboard.press('Enter')
    await t.page.keyboard.press('Enter'); await t.page.keyboard.type('gree'); await t.page.locator('.cm-tooltip-autocomplete li', { hasText: 'greet' }).waitFor(); await sleep(150); await t.page.keyboard.press('Enter')
    assert.equal(await t.text(), 'KEY hello\nfromPlugin\nKEY name')
    await t.command('เปลี่ยนธีมสี'); await t.page.locator('.picker input').fill('Demo Red'); await t.page.locator('.picks .on', { hasText: 'Demo Red' }).waitFor(); await t.page.keyboard.press('Enter')
    await until('theme', () => t.page.locator('.cm-editor').evaluate((e) => getComputedStyle(e).backgroundColor === 'rgb(48, 0, 0)'))
    await until('token colour', () => t.page.locator('.cm-line span', { hasText: /^KEY$/ }).first().evaluate((e) => getComputedStyle(e).color === 'rgb(0, 255, 0)'), 4000)
    await t.open('b.txt'); await t.command('Shout It')
    await until('command ran', async () => (await t.text()) === 'SHOUT!!\n')
    await t.page.locator('.toast', { hasText: 'done 1' }).waitFor()
    return t
  },
  async 'Claude reads, edits after approval and runs commands'() {
    const t = await launch(project({ 'app.js': 'const a = 1\nconsole.log(a)\n' }))
    const calls = []
    const script = [
      reply([{ type: 'thinking', thinking: 'look first' }, { type: 'tool_use', id: 't1', name: 'read_file', input: { path: 'app.js' } }], 'tool_use'),
      reply([{ type: 'text', text: 'จะเปลี่ยนค่า a' }, { type: 'tool_use', id: 't2', name: 'edit_file', input: { path: 'app.js', old_text: 'const a = 1', new_text: 'const a = 42' } }], 'tool_use'),
      reply([{ type: 'tool_use', id: 't3', name: 'run_command', input: { command: 'node app.js' } }, { type: 'tool_use', id: 't4', name: 'read_file', input: { path: '../secret' } }], 'tool_use'),
      reply([{ type: 'text', text: 'เสร็จแล้ว ผลคือ `42`' }], 'end_turn'),
    ]
    await fakeClaude(t, script, calls)
    await t.open('app.js'); await t.page.keyboard.press(`${t.mod}+Shift+i`)
    await t.page.locator('#api-key').fill('sk-ant-test'); await t.page.locator('.keyform .primary').click()
    await t.page.locator('.ask textarea').fill('เปลี่ยน a เป็น 42'); await t.page.keyboard.press('Enter')
    await t.page.locator('.tool.waiting', { hasText: 'app.js' }).waitFor()
    assert.equal(t.read('app.js'), 'const a = 1\nconsole.log(a)\n')
    if (SHOTS) await t.shot('claude')
    await t.page.locator('.approve .primary').click()
    await t.page.locator('.tool.waiting', { hasText: 'node app.js' }).waitFor()
    assert.equal(t.read('app.js'), 'const a = 42\nconsole.log(a)\n')
    await t.page.locator('.approve .primary').last().click()
    await t.page.locator('.answer', { hasText: 'เสร็จแล้ว' }).waitFor()
    const results = calls[3].messages.at(-1).content
    assert.match(results[0].content, /42[\s\S]*Exit code 0/); assert.equal(results[1].is_error, true)
    // History is append-only and thinking goes back untouched.
    assert.deepEqual(calls[3].messages.slice(0, calls[1].messages.length), calls[1].messages)
    assert.deepEqual(calls[1].messages[1].content[0], { type: 'thinking', thinking: 'look first', signature: 'sig' })
    const undo = t.page.locator('.tool', { hasText: 'app.js' }).filter({ hasNotText: 'node' }).last()
    await undo.locator('.tool-head').click(); await undo.locator('button', { hasText: 'ย้อนกลับ' }).click()
    await until('undone', () => t.read('app.js').startsWith('const a = 1\n'))
    // The key is never stored in the clear.
    assert.ok(!fs.readdirSync(t.data).some((f) => { const p = path.join(t.data, f); return fs.lstatSync(p).isFile() && fs.readFileSync(p).includes('sk-ant-test') }))
    return t
  },
  async 'plugin page and download progress'() {
    const t = await launch(project({ 'a.txt': 'x\n' }))
    const pkg = { name: 'slow-theme', publisher: 'ingun', version: '2.0.0', displayName: 'Slow Theme', engines: { vscode: '^1.90.0' }, contributes: { themes: [{ label: 'Slow Dark', uiTheme: 'vs-dark', path: './t.json' }] } }
    const vsix = zipSync({ 'extension/package.json': strToU8(JSON.stringify(pkg)), 'extension/t.json': strToU8('{"colors":{}}'), 'extension/README.md': strToU8('# From the package') })
    // A made-up registry that hands the plugin over in quarters, each when the test says so.
    await t.app.evaluate(({ net }, { pkg, b64 }) => {
      const at = 'https://open-vsx.org/f', vsix = Buffer.from(b64, 'base64')
      const e = { namespace: 'ingun', name: pkg.name, displayName: pkg.displayName, description: 'A theme that takes its time', version: pkg.version, downloadCount: 12345, averageRating: 4.5, reviewCount: 7, license: 'MIT', verified: true, timestamp: '2026-11-02T10:00:00Z', categories: ['Themes'], repository: 'https://github.com/ingun/slow', files: { download: `${at}/x.vsix`, manifest: `${at}/package.json`, readme: `${at}/README.md` } }
      const json = (x) => new Response(JSON.stringify(x))
      globalThis.quarters = []
      net.fetch = async (u) => {
        if (u.includes('/-/search')) return json({ extensions: [e] })
        if (u.endsWith('/package.json')) return json(pkg)
        if (u.endsWith('/README.md')) return new Response('# About slow\n\n[rel](docs/x.md) ![p](p.png) **bold**')
        if (!u.endsWith('.vsix')) return json(e)
        const n = Math.ceil(vsix.length / 4)
        let i = 0
        return new Response(new ReadableStream({ async pull(c) { if (i === 4) return c.close(); await new Promise((ok) => globalThis.quarters.push(ok)); c.enqueue(new Uint8Array(vsix.subarray(i * n, ++i * n))) } }, { highWaterMark: 0 }), { headers: { 'content-length': String(vsix.length) } })
      }
    }, { pkg, b64: Buffer.from(vsix).toString('base64') })
    const quarter = () => until('the download asks for more', () => t.app.evaluate(() => { const f = globalThis.quarters.shift(); f?.(); return !!f }))
    await t.page.keyboard.press(`${t.mod}+Shift+x`)
    const row = t.page.locator('.side .plug', { hasText: 'Slow Theme' }), page = t.page.locator('.plugin-page')
    await row.locator('h3 button').click()
    await page.locator('.md strong', { hasText: 'bold' }).waitFor()
    const about = await page.innerText()
    for (const s of ['Slow Theme', 'A theme that takes its time', '12K', '4.5', '2.0.0', 'MIT', 'ingun.slow-theme', 'Slow Dark', 'About slow']) assert.ok(about.includes(s), `${s} is missing from:\n${about}`)
    assert.equal(await page.locator('.md a, .md img').count(), 0)
    await page.locator('.acts .primary').click()
    const seen = []
    for (const at of [25, 50, 75]) { await quarter(); await until(`${at}%`, async () => { const v = Number(await row.locator('[role=progressbar]').getAttribute('aria-valuenow')); if (Math.abs(v - at) <= 2) seen.push(v); return Math.abs(v - at) <= 2 }); assert.match(await page.locator('.dl').innerText(), /%/) }
    if (SHOTS) await t.shot('plugin-page')
    await quarter()
    await page.locator('button.danger').waitFor()
    await page.locator('.md', { hasText: 'From the package' }).waitFor()
    assert.equal(await t.page.locator('.dl').count(), 0)
    // Installing leaves the list where it was.
    await row.locator('.have').waitFor()
    await page.locator('button.danger').click(); await t.page.locator('.dialog button.danger').click()
    await page.locator('.acts .primary').waitFor()
    return t
  },
  // Uses the real plugin directory, so it runs only where that is asked for.
  ...(process.env.OPEN_VSX && {
    async 'plugins from Open VSX'() {
      const t = await launch(project({ 'a.js': 'const a = {b:1}\n' }))
      await t.page.keyboard.press(`${t.mod}+Shift+x`)
      const install = async (query, name) => {
        await t.page.locator('.side input[type=search]').fill(query)
        const row = t.page.locator('.side .plug', { has: t.page.locator('h3', { hasText: name }) }).first()
        await row.locator('button.primary').click().catch(async (e) => { throw new Error(`${e.message}\n${(await t.page.locator('.side').innerText()).slice(0, 1500)}`) })
        const dialog = t.page.locator('.dialog button.primary')
        await Promise.race([dialog.waitFor().then(() => dialog.click()), t.page.locator('.toast', { hasText: name }).waitFor()])
        await t.page.locator('.toast', { hasText: name }).waitFor({ timeout: 60000 })
      }
      await install('dracula theme', /Dracula/)
      await install('esbenp.prettier-vscode', /Prettier/)
      if (SHOTS) await t.shot('plugins')
      await t.command('เปลี่ยนธีมสี'); await t.page.locator('.picker input').fill('Dracula'); await t.page.locator('.picks .on', { hasText: 'Dracula' }).waitFor(); await t.page.keyboard.press('Enter')
      await until('theme', () => t.page.locator('body').evaluate((e) => getComputedStyle(e).backgroundColor === 'rgb(40, 42, 54)'))
      await t.open('a.js'); await t.page.keyboard.press('Alt+Shift+f')
      await until('formatted', async () => /\{ b: 1 \}/.test(await t.text()))
      return t
    },
  }),
  async 'a new version is announced'() {
    const srv = http.createServer((q, r) => { if (/latest.*\.yml/.test(q.url)) r.end('version: 9.9.9\nfiles:\n  - url: x.AppImage\n    sha512: AAAA\n    size: 4\npath: x.AppImage\nsha512: AAAA\nreleaseDate: "2026-12-26T00:00:00.000Z"\n'); else { r.statusCode = 404; r.end() } })
    await new Promise((r) => srv.listen(0, '127.0.0.1', r))
    const t = await launch(project({ 'a.txt': '' }), { env: { INGUN_UPDATE_URL: `http://127.0.0.1:${srv.address().port}` } })
    await t.page.locator('.status .new', { hasText: '9.9.9' }).waitFor()
    srv.closeAllConnections(); srv.close()
    return t
  },
}

let failed = 0
const list = Object.entries(tests).filter(([n]) => !only.length || only.some((o) => n.includes(o)))
// Two at a time: each one starts a whole app.
await Promise.all([0, 1].map(async () => {
  for (let next; (next = list.shift());) {
    const [name, f] = next, at = Date.now()
    try {
      const t = await f()
      await t.close()
      assert.deepEqual(t.errors, [])
      console.log(`ok    ${name} (${((Date.now() - at) / 1000).toFixed(1)} s)`)
    } catch (e) { failed++; if (process.env.SHOTS) for (const w of open) await w.shot('failed').catch(() => {}); console.log(`FAIL  ${name}\n${e.stack}`) }
  }
}))
process.exit(failed ? 1 : 0)
