import { createHost } from './api'

const host = createHost((m) => postMessage(m), async (ext, api) => {
  const entry = ext.manifest.browser
  if (!entry) throw new Error('This plugin needs a computer: it has no version that runs without Node')
  const rel = String(entry).replace(/^\.\//, '')
  const file = (await host.rpc.call('extFile', ext.id, rel)) ?? (await host.rpc.call('extFile', ext.id, `${rel}.js`))
  if (!file) throw new Error(`Missing file ${rel}`)
  const module = { exports: {} as any }
  const require = (id: string) => {
    if (id === 'vscode') return api
    if (id === 'path') return path
    throw new Error(`"${id}" is not available on this device`)
  }
  new Function('module', 'exports', 'require', 'globalThis', new TextDecoder().decode(file) + `\n//# sourceURL=${ext.id}/${rel}`)(module, module.exports, require, globalThis)
  return module.exports
})
const path = {
  sep: '/', join: (...p: string[]) => p.filter(Boolean).join('/').replace(/\/+/g, '/'), basename: (p: string, e = '') => { const b = p.split('/').pop() ?? ''; return e && b.endsWith(e) ? b.slice(0, -e.length) : b },
  extname: (p: string) => /\.[^./]*$/.exec(p)?.[0] ?? '', dirname: (p: string) => p.replace(/\/[^/]*$/, '') || '/', resolve: (...p: string[]) => p.join('/'), relative: (a: string, b: string) => (b.startsWith(a) ? b.slice(a.length + 1) : b), isAbsolute: (p: string) => p.startsWith('/'), normalize: (p: string) => p,
}
onmessage = (e) => void host.receive(e.data)
