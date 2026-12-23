const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('wallet', {
  load: () => ipcRenderer.invoke('load'),
  save: (data) => ipcRenderer.invoke('save', data),
  backup: () => ipcRenderer.invoke('backup'),
  copy: (value) => ipcRenderer.invoke('copy', value),
  clear: () => ipcRenderer.invoke('clear'),
  onLock: (cb) => {
    const fn = () => cb()
    ipcRenderer.on('lock', fn)
    return () => ipcRenderer.removeListener('lock', fn)
  },
})
