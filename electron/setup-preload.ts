import { contextBridge, ipcRenderer } from 'electron'
import type { SetupApi } from '../src/setup/api'

const api: SetupApi = {
  info: () => ipcRenderer.invoke('setup', 'info'),
  pickFolder: (now) => ipcRenderer.invoke('setup', 'pickFolder', now),
  install: (o) => ipcRenderer.invoke('setup', 'install', o),
  launch: () => ipcRenderer.invoke('setup', 'launch'),
  openWithoutInstalling: () => ipcRenderer.invoke('setup', 'openWithoutInstalling'),
  close: () => { void ipcRenderer.invoke('setup', 'close') },
  minimize: () => { void ipcRenderer.invoke('setup', 'minimize') },
  onProgress: (cb) => { ipcRenderer.on('progress', (_e, v: number) => cb(v)) },
}
contextBridge.exposeInMainWorld('setup', api)
