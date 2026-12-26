import type { Pipe } from './types'

/** Extension host for platforms without Node: a web worker with no access to the page. */
export function workerHost(): Pipe {
  const w = new Worker(new URL('../ext/host-worker.ts', import.meta.url), { type: 'module' })
  const closers: ((why?: string) => void)[] = []
  w.onerror = (e) => closers.forEach((c) => c(e.message))
  return {
    send: (m) => w.postMessage(m),
    onMessage: (cb) => w.addEventListener('message', (e) => cb(e.data)),
    onClose: (cb) => closers.push(cb),
    close: () => w.terminate(),
  }
}
