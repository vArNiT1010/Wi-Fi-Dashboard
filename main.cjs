const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const { readMetrics } = require('./metrics.cjs');
const { runTest } = require('./test-engine.cjs');
let activeTest;
function createWindow() {
  const win = new BrowserWindow({
    width: 1050, height: 780, minWidth: 760, minHeight: 570,
    title: 'Wi-Fi Dashboard', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile('index.html');
  win.on('closed', () => { if (activeTest) activeTest.abort(); });
}
ipcMain.handle('metrics:read', () => readMetrics());
ipcMain.handle('test:start', async (event) => {
  if (activeTest) throw new Error('A test is already running.');
  const controller = new AbortController();
  activeTest = controller;
  try {
    return await runTest((update) => {
      if (!event.sender.isDestroyed()) event.sender.send('test:progress', update);
    }, controller.signal);
  } finally { if (activeTest === controller) activeTest = null; }
});
ipcMain.on('test:cancel', () => { if (activeTest) activeTest.abort(); });
app.whenReady().then(createWindow);
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
