import Module from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHost } from '../src/ext/api'

const port = process.parentPort
let api: any
const load = (Module as any)._load
;(Module as any)._load = function (id: string, ...rest: any[]) { return id === 'vscode' ? api : load.call(this, id, ...rest) }

const host = createHost((m) => port.postMessage(m), async (ext, vscode) => {
  api = vscode
  const entry = ext.manifest.main ?? ext.manifest.browser
  let file = path.join(ext.path, entry)
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = [`${file}.js`, `${file}.cjs`, path.join(file, 'index.js')].find((f) => fs.existsSync(f)) ?? file
  const require = Module.createRequire(file)
  try { return require(file) } catch (e: any) {
    if (e.code === 'ERR_REQUIRE_ESM') return import(pathToFileURL(file).toString())
    throw e
  }
})
port.on('message', (e) => void host.receive(e.data))
process.on('uncaughtException', (e) => host.rpc.tell('output', 'Plugins', `${e.stack ?? e}\n`))
process.on('unhandledRejection', (e: any) => host.rpc.tell('output', 'Plugins', `${e?.stack ?? e}\n`))
