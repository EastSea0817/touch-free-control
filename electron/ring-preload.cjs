// Bridge for the look-and-hold ring (ring.html): it can only receive progress.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ring', {
  onUpdate: (fn) => ipcRenderer.on('ring:update', (_e, p) => fn(Number(p) || 0)),
});
