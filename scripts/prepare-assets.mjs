// Builds the data files the app ships with: TextMate grammars, colour themes and the
// file-name -> language table. Output is generated, so none of it is committed.
import fs from 'node:fs'
import path from 'node:path'
import { grammars, injections } from 'tm-grammars'
import { themes } from 'tm-themes'
import * as linguist from 'linguist-languages'

const root = path.resolve(import.meta.dirname, '..')
const out = (...p) => path.join(root, ...p)
for (const d of ['public/grammars', 'public/themes', 'src/generated']) {
  fs.rmSync(out(d), { recursive: true, force: true })
  fs.mkdirSync(out(d), { recursive: true })
}

// --- grammars ---------------------------------------------------------------
const scopes = {}
const injectTo = {}
for (const g of [...grammars, ...injections]) {
  const json = JSON.parse(fs.readFileSync(out('node_modules/tm-grammars/grammars', `${g.name}.json`), 'utf8'))
  scopes[g.scopeName] = g.name
  for (const target of json.injectTo ?? []) (injectTo[target] ??= []).push(g.scopeName)
  fs.writeFileSync(out('public/grammars', `${g.name}.json`), JSON.stringify(json))
}

// --- themes -----------------------------------------------------------------
const themeList = themes
  .map((t) => ({ id: t.name, name: t.displayName, type: t.type }))
  .sort((a, b) => a.name.localeCompare(b.name))
for (const t of themes) {
  const json = JSON.parse(fs.readFileSync(out('node_modules/tm-themes/themes', `${t.name}.json`), 'utf8'))
  fs.writeFileSync(out('public/themes', `${t.name}.json`), JSON.stringify(json))
}

// --- languages --------------------------------------------------------------
// VS Code uses its own ids for some languages, and extensions refer to those ids.
const vscodeId = { jsx: 'javascriptreact', tsx: 'typescriptreact', docker: 'dockerfile', make: 'makefile' }
const slash = { line: '//', block: ['/*', '*/'] }
const hash = { line: '#' }
const markup = { block: ['<!--', '-->'] }
const byMode = {
  clike: slash, javascript: slash, go: slash, rust: slash, swift: slash, dart: slash, php: slash, groovy: slash,
  d: slash, sass: slash, stylus: slash, protobuf: slash, webidl: slash, haxe: slash, verilog: slash, pascal: slash,
  css: { block: ['/*', '*/'] },
  python: hash, ruby: hash, shell: hash, perl: hash, r: hash, yaml: hash, toml: hash, coffeescript: hash, crystal: hash,
  julia: hash, cmake: hash, dockerfile: hash, nginx: hash, powershell: { line: '#', block: ['<#', '#>'] }, tcl: hash,
  puppet: hash, properties: hash, elixir: hash, gherkin: hash, 'yaml-frontmatter': hash,
  xml: markup, htmlmixed: markup, gfm: markup, markdown: markup, htmlembedded: markup, vue: markup, rst: { line: '..' },
  sql: { line: '--', block: ['/*', '*/'] }, lua: { line: '--', block: ['--[[', ']]'] }, haskell: { line: '--', block: ['{-', '-}'] },
  elm: { line: '--', block: ['{-', '-}'] }, vhdl: { line: '--' }, eiffel: { line: '--' },
  commonlisp: { line: ';' }, scheme: { line: ';' }, clojure: { line: ';' }, gas: { line: ';' }, z80: { line: ';' },
  erlang: { line: '%' }, stex: { line: '%' }, octave: { line: '%' }, oz: { line: '%' },
  mllike: { block: ['(*', '*)'] }, mathematica: { block: ['(*', '*)'] },
  vb: { line: "'" }, vbscript: { line: "'" }, fortran: { line: '!' }, factor: { line: '!' }, forth: { line: '\\' },
  smalltalk: { block: ['"', '"'] }, django: { block: ['{#', '#}'] }, twig: { block: ['{#', '#}'] }, jinja2: { block: ['{#', '#}'] },
}
const byName = {
  json: null, csv: null, tsv: null, log: null, diff: null, jsonc: slash, json5: slash, ini: { line: ';' }, bat: { line: 'REM' },
  fsharp: { line: '//', block: ['(*', '*)'] }, zig: { line: '//' }, nim: hash, gdscript: hash, terraform: hash, hcl: hash, nix: hash,
  make: hash, fish: hash, awk: hash, graphql: hash, dotenv: hash, just: hash, viml: { line: '"' }, prisma: { line: '//' },
  solidity: slash, wgsl: slash, glsl: slash, hlsl: slash, scss: slash, less: slash, sass: { line: '//' }, typst: slash, odin: slash,
  v: slash, svelte: markup, vue: markup, astro: markup, html: markup, ada: { line: '--' }, applescript: { line: '--' }, latex: { line: '%' },
  tex: { line: '%' }, matlab: { line: '%' }, prolog: { line: '%' }, racket: { line: ';' }, 'emacs-lisp': { line: ';' }, asm: { line: ';' },
  ahk: { line: ';' }, ahk2: { line: ';' }, cobol: { line: '*>' }, bibtex: { line: '%' }, handlebars: { block: ['{{!--', '--}}'] },
  pug: { line: '//' }, haml: { line: '-#' }, erb: markup, mdx: { block: ['{/*', '*/}'] }, gleam: { line: '//' }, kdl: slash,
}
const strip = (c) => (c ? { ...(c.line && { lc: c.line }), ...(c.block && { bc: c.block }) } : {})

const list = []
const used = new Set()
const forced = { 'Visual Basic .NET': 'vb', VBA: 'vb', 'Java Properties': 'properties' }
const findGrammar = (l) => {
  if (forced[l.name] && grammars.some((g) => g.name === forced[l.name])) return forced[l.name]
  const names = [l.name.toLowerCase(), ...(l.aliases ?? [])]
  if (l.tmScope && scopes[l.tmScope]) {
    return grammars.find((g) => g.scopeName === l.tmScope && names.includes(g.name))?.name ?? scopes[l.tmScope]
  }
  return grammars.find((g) => names.includes(g.name) || g.aliases?.some((a) => names.includes(a)))?.name
}
// A grammar's own language goes first, so that e.g. "java" is Java and not a dialect sharing its grammar.
const own = (l) => {
  const g = findGrammar(l)
  if (!g) return 3
  if (l.name.toLowerCase() === g || grammars.find((x) => x.name === g)?.displayName === l.name) return 0
  return l.aliases?.includes(g) ? 1 : 2
}
for (const l of Object.values(linguist).filter((l) => l?.name).sort((a, b) => own(a) - own(b))) {
  const grammar = findGrammar(l)
  const plain = l.name.toLowerCase().replace(/\s+/g, '-')
  let id = grammar && !used.has(grammar) ? grammar : (l.aliases?.[0] ?? plain)
  id = (vscodeId[id] ?? (l.name === 'Visual Basic .NET' ? 'vb' : id)).replace(/\s+/g, '-')
  if (list.some((x) => x.id === id)) id = list.some((x) => x.id === plain) ? `${plain}-alt` : plain
  if (grammar) used.add(grammar)
  const comment = grammar && grammar in byName ? byName[grammar] : (byMode[l.codemirrorMode] ?? (l.type === 'programming' ? slash : null))
  list.push({
    id, name: l.name, ...(grammar && { grammar }), ...(l.color && { color: l.color }), type: l.type,
    ext: [...new Set((l.extensions ?? []).map((e) => e.toLowerCase()))],
    files: l.filenames ?? [], sh: l.interpreters ?? [], ...strip(comment),
  })
}
// Grammars Linguist has no entry for.
const extra = {
  javascriptreact: { ext: ['.jsx'], g: 'jsx', name: 'JavaScript JSX' }, typescriptreact: { ext: ['.tsx'], g: 'tsx', name: 'TypeScript JSX' },
  dotenv: { ext: ['.env'], files: ['.env', '.env.local', '.env.development', '.env.production', '.env.example'], g: 'dotenv', name: 'dotEnv' },
  log: { ext: ['.log'], g: 'log', name: 'Log file' },
}
for (const [id, e] of Object.entries(extra)) {
  const old = list.find((x) => x.id === id || x.grammar === e.g)
  used.add(e.g)
  if (old) {
    old.id = id
    old.ext = [...new Set([...e.ext, ...old.ext])]
    old.files = [...new Set([...(e.files ?? []), ...old.files])]
    continue
  }
  list.push({ id, name: e.name, grammar: e.g, type: 'programming', ext: e.ext, files: e.files ?? [], sh: [], ...strip(e.g in byName ? byName[e.g] : slash) })
}
for (const g of grammars) {
  if (used.has(g.name)) continue
  list.push({ id: vscodeId[g.name] ?? g.name, name: g.displayName, grammar: g.name, type: 'programming', ext: [], files: [], sh: [], ...strip(g.name in byName ? byName[g.name] : slash) })
}
for (let i = list.length - 1; i >= 0; i--) if (list.findIndex((l) => l.id === list[i].id) !== i) list.splice(i, 1)
const text = list.find((l) => l.name === 'Text')
if (text) { text.id = 'plaintext'; delete text.grammar; delete text.lc }

// Extensions several languages claim: choose what people almost always mean.
const prefer = {
  '.h': 'cpp', '.ts': 'typescript', '.tsx': 'typescriptreact', '.jsx': 'javascriptreact', '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript',
  '.md': 'markdown', '.json': 'json', '.sql': 'sql', '.php': 'php', '.pl': 'perl', '.m': 'objective-c', '.r': 'r', '.rs': 'rust', '.cs': 'csharp', '.v': 'verilog',
  '.html': 'html', '.htm': 'html', '.xml': 'xml', '.yml': 'yaml', '.yaml': 'yaml', '.sh': 'shellscript', '.bas': 'vb', '.cls': 'apex', '.f': 'fortran-fixed-form',
  '.lisp': 'common-lisp', '.txt': 'plaintext', '.tex': 'latex', '.s': 'asm', '.asm': 'asm', '.inc': 'php', '.pro': 'prolog', '.d': 'd', '.fs': 'fsharp', '.gd': 'gdscript',
  '.es': 'javascript', '.ex': 'elixir', '.toml': 'toml', '.ini': 'ini', '.cfg': 'ini', '.conf': 'ini', '.svg': 'xml', '.csv': 'csv', '.tsv': 'tsv', '.log': 'log',
  '.vue': 'vue', '.svelte': 'svelte', '.sc': 'scala', '.t': 'perl', '.mm': 'objective-cpp', '.cgi': 'perl', '.frag': 'glsl', '.as': 'actionscript-3', '.mod': 'go',
}
const score = (l, e) => (l.grammar ? 100 : 0) + (l.ext[0] === e ? 50 : 0) + (l.type === 'programming' ? 5 : 0) - l.ext.indexOf(e) * 0.01
const byExt = {}
for (const l of list) for (const e of l.ext) if (!byExt[e] || score(l, e) > score(byExt[e], e)) byExt[e] = l
for (const [e, id] of Object.entries(prefer)) {
  const l = list.find((x) => x.id === id)
  if (l) byExt[e] = l
  else console.warn('no language for override', e, id)
}
const extMap = Object.fromEntries(Object.entries(byExt).map(([e, l]) => [e, l.id]).sort())
list.sort((a, b) => a.name.localeCompare(b.name))
const slim = list.map(({ type, ...l }) => l)
fs.writeFileSync(out('src/generated/languages.json'), JSON.stringify({ languages: slim, extMap }))
fs.writeFileSync(out('src/generated/grammars.json'), JSON.stringify({ scopes, injectTo }))
fs.writeFileSync(out('src/generated/themes.json'), JSON.stringify(themeList))
const stats = { languages: list.length, withGrammar: list.filter((l) => l.grammar).length, grammars: grammars.length, extensions: Object.keys(extMap).length, themes: themeList.length }
fs.writeFileSync(out('src/generated/stats.json'), JSON.stringify(stats))
console.log(stats)
