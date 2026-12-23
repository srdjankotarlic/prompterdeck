'use strict';
// Free has its own executable and profile. It does not load the Pro server,
// importers, speech models, PowerPoint bridge or existing users' scripts.
const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const path = require('node:path');
const name = 'PrompterDeck Trial';
const checkout = 'https://srdjankotarlic.itch.io/prompterdeck/purchase';
const license = 'https://srdjankotarlic.github.io/prompterdeck/license.html';

app.setName(name);
if (!app.isPackaged && !app.commandLine.hasSwitch('user-data-dir')) {
  app.setPath('userData', path.join(app.getPath('appData'), name));
}
if (process.platform === 'win32') app.setAppUserModelId('io.github.srdjankotarlic.prompterdeck.trial');

let win;
function showReader() {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
    return;
  }
  win = new BrowserWindow({
    title: name, width: 1180, height: 756, minWidth: 760, minHeight: 510,
    autoHideMenuBar: true, backgroundColor: '#10151d',
    icon: path.join(__dirname, '../../assets/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true, contextIsolation: true, nodeIntegration: false
    }
  });
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.loadFile(path.join(__dirname, '../../ui/free/index.html'));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (app.isReady()) showReader(); });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    const check = require('./trial.cjs').startTrial(app.getPath('userData'));
    ipcMain.handle('trial:status', () => check());
    session.defaultSession.setPermissionRequestHandler((_, permission, reply) => reply(permission === 'fullscreen'));
    const openFromReader = url => async event => {
      if (!win || event.senderFrame !== win.webContents.mainFrame) return false;
      try {
        await shell.openExternal(url);
        return true;
      } catch { return false; }
    };
    ipcMain.handle('free:checkout', openFromReader(checkout));
    ipcMain.handle('free:license', openFromReader(license));
    showReader();
  });
}
