import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  base: './',
  plugins: [preact()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // Android 7 phones may still run an older WebView.
  build: { outDir: 'dist/web', target: ['chrome87', 'safari15'], chunkSizeWarningLimit: 4000, assetsInlineLimit: 0, rolldownOptions: { input: ['index.html', 'setup.html'] } },
  worker: { format: 'es' },
  server: { port: 5199 },
})
