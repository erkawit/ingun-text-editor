import { build } from 'esbuild'
await build({
  entryPoints: { main: 'electron/main.ts', preload: 'electron/preload.ts', 'setup-preload': 'electron/setup-preload.ts', search: 'electron/search.ts', exthost: 'electron/exthost.ts' },
  outdir: 'dist/electron', outExtension: { '.js': '.cjs' }, bundle: true, platform: 'node', target: 'node22', format: 'cjs',
  external: ['electron', 'original-fs', 'node-pty', 'electron-updater'], logLevel: 'warning',
})
