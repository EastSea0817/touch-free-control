// Bridge for the small "neck rest" card (overlay.html). It can only receive
// what to show and report which of its two buttons was pressed.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlay', {
  onUpdate: (fn) => ipcRenderer.on('overlay:update', (_e, view) => fn(view)),
  press: (action) => ipcRenderer.send('overlay:action', action === 'rest' ? 'rest' : 'later'),
});
