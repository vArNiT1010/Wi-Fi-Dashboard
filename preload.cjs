const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dashboard', {
  metrics: () => ipcRenderer.invoke('metrics:read'),
  startTest: () => ipcRenderer.invoke('test:start'),
  cancelTest: () => ipcRenderer.send('test:cancel'),
  onProgress: (callback) => {
    const handler = (_event, update) => callback(update);
    ipcRenderer.on('test:progress', handler);
    return () => ipcRenderer.removeListener('test:progress', handler);
  }
});
