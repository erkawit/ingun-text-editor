import { contextBridge, ipcRenderer, webUtils } from 'electron'

const channels = new Set(['open', 'command', 'watch', 'term-data', 'term-exit', 'lsp-msg', 'lsp-log', 'lsp-exit', 'ext-msg', 'ext-log', 'ext-exit', 'update', 'fetch-progress'])
contextBridge.exposeInMainWorld('ingun', {
  platform: process.platform,
  pathOf: (f: File) => webUtils.getPathForFile(f),
  call: (name: string, ...args: unknown[]) => ipcRenderer.invoke('call', name, args),
  on: (channel: string, cb: (...a: unknown[]) => void) => { if (channels.has(channel)) ipcRenderer.on(channel, (_e, ...a) => cb(...a)) },
})
