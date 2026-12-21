'use strict';
const { app, BrowserWindow, ipcMain, dialog, screen, Menu, shell, clipboard, globalShortcut, session, systemPreferences, net } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { Hub } = require('./hub.cjs');
const { createServer, lanAddresses } = require('./server.cjs');
const { importFile } = require('./importers.cjs');
const { SAMPLE_SCRIPT } = require('./sample.cjs');
const { isPresentationFile } = require('./pptx.cjs');
const { Presentations } = require('./presentation.cjs');
const { SlideShowWatcher } = require('./slideshow.cjs');
const { ModelStore } = require('./models.cjs');

const smokeDir = process.env.PROMPTLINE_USER_DATA;
if (smokeDir) app.setPath('userData', smokeDir);
// Tests feed a recording to the speech page instead of the microphone.
if (process.env.PROMPTLINE_FAKE_MIC) {
  app.commandLine.appendSwitch('use-fake-device-for-media-stream');
  app.commandLine.appendSwitch('use-file-for-fake-audio-capture', process.env.PROMPTLINE_FAKE_MIC);
  app.commandLine.appendSwitch('no-sandbox');  // the audio service may then read the file
}
// PrompterDeck was called PromptLine: bring its scripts, settings and
// remembered PowerPoint edits over on the first start under the new name.
else {
  const oldDir = path.join(app.getPath('appData'), 'PromptLine');
  const newDir = app.getPath('userData');
  if (oldDir !== newDir && fs.existsSync(oldDir) && !fs.existsSync(newDir)) {
    try { fs.cpSync(oldDir, newDir, { recursive: true }); } catch (err) { console.error('Could not move the PromptLine data', err.message); }
  }
}
if (!app.requestSingleInstanceLock()) app.quit();

const dataDir = () => app.getPath('userData');
const scriptsDir = () => path.join(dataDir(), 'Scripts');
const settingsFile = () => path.join(dataDir(), 'settings.json');
const currentFile = () => path.join(dataDir(), 'current-script.json');

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
function safeName(title) {
  return (String(title || 'Untitled script').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 80) || 'Untitled script');
}

let hub;
let server;
let port;
let token;
let controlWin = null;
let outputWin = null;
let overlayWin = null;
let presentations = null;
const overlayFile = () => path.join(dataDir(), 'overlay.json');
let saveTimer = null;

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      writeJson(settingsFile(), hub.settings);
      writeJson(currentFile(), hub.script);
    } catch (err) { console.error('Could not save PrompterDeck state', err); }
  }, 400);
}

function displays() {
  const primary = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: `${d.label || `Display ${i + 1}`} · ${d.size.width}×${d.size.height}${d.id === primary ? ' · main' : ''}`,
    primary: d.id === primary
  }));
}

function remoteUrls() {
  const ips = lanAddresses();
  return {
    local: `http://127.0.0.1:${port}`,
    remote: ips.map((ip) => `http://${ip}:${port}/remote?t=${token}`),
    obs: `http://127.0.0.1:${port}/prompter?role=obs`,
    obsOverlay: `http://127.0.0.1:${port}/prompter?role=obs&transparent=1`,
    api: `http://127.0.0.1:${port}/api/toggle`
  };
}

async function info() {
  const urls = remoteUrls();
  const qr = urls.remote[0] ? await QRCode.toDataURL(urls.remote[0], { margin: 1, width: 220 }) : null;
  return {
    version: app.getVersion(),
    port,
    urls,
    qr,
    displays: displays(),
    outputOpen: Boolean(outputWin && !outputWin.isDestroyed()),
    overlayOpen: Boolean(overlayWin && !overlayWin.isDestroyed()),
    shortcuts: SHORTCUTS.map(([accel, cmd, label]) => ({ accel: accel.replace('Control', 'Ctrl').replace('Alt', process.platform === 'darwin' ? 'Option' : 'Alt'), cmd, label })),
    dataDir: dataDir()
  };
}

function notifyControl(channel, payload) {
  if (controlWin && !controlWin.isDestroyed()) controlWin.webContents.send(channel, payload);
}

// inactive: opened by a starting slide show. The window must not take focus
// (the presenter's clicker keeps driving PowerPoint), and it opens only on the
// screen chosen for it: never on another screen, where it could cover the
// slides the audience sees.
let outputPlace = null;
let speechWin = null;
let speechMode = '';        // what the speech page is open for: follow or prepare
let modelStore = null;
let wantedSet = '';

// The speech page picks the models for this computer; they download here, so
// closing or changing that page does not interrupt them.
function needModels(set) {
  wantedSet = set;
  if (hub.settings.wordFollow || hub.settings.speechDownload || modelStore.has(set)) modelStore.ensure(set);
  else modelStore.pause(set);
}
// Until the models are here and passed their check, the app prepares them by
// itself, so following is ready before the first event.
function speechPrepared() {
  const set = hub.settings.speechSet;
  return Boolean(process.env.PROMPTLINE_NO_AUTO_DOWNLOAD) || (Boolean(set) && modelStore.has(set));
}

// Following the speaker word by word: a hidden page runs Whisper on the
// microphone while the setting is on (see ui/speech.html).
async function applySpeech() {
  const open = () => Boolean(speechWin && !speechWin.isDestroyed());
  if (!hub.settings.wordFollow) {
    if (open() && speechMode === 'follow') speechWin.close();
    if (!open() && !speechPrepared()) openSpeech('prepare');
    return;
  }
  if (open() && speechMode === 'follow') return;
  if (process.platform === 'darwin' && process.env.PROMPTLINE_TEST_MIC !== '1' &&
      systemPreferences.getMediaAccessStatus('microphone') !== 'granted' &&
      !(await systemPreferences.askForMediaAccess('microphone'))) {
    hub.command('speech', { state: 'error', message: 'PrompterDeck cannot use the microphone. Allow it in System Settings → Privacy & Security → Microphone, then turn Follow my words off and on.' });
    return;
  }
  if (!hub.settings.wordFollow || (open() && speechMode === 'follow')) return;
  openSpeech('follow');
}

function openSpeech(mode) {
  speechMode = mode;
  const url = `http://127.0.0.1:${port}/speech${mode === 'prepare' ? '?prepare' : ''}`;
  if (speechWin && !speechWin.isDestroyed()) { speechWin.loadURL(url); return; }
  speechWin = new BrowserWindow({
    show: false,
    width: 200,
    height: 100,
    skipTaskbar: true,
    title: 'PrompterDeck Speech',
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  const win = speechWin;
  win.loadURL(url);
  win.on('closed', () => {
    if (speechWin !== win) return;
    speechWin = null;
    speechMode = '';
    hub.command('speech', { state: 'off' });
  });
}

// A new area for an open prompter: it opens again in the new place, keeping
// how it was opened (by a show it stays without focus).
function applyOutputArea() {
  if (!outputWin || outputWin.isDestroyed() || !outputPlace) return;
  if (outputPlace.area === hub.settings.outputArea) return;
  openOutput(outputPlace.displayId, { inactive: outputPlace.inactive });
}

// The part of a screen the prompter covers (see the outputArea setting).
function areaBounds(b, area) {
  const half = (n) => Math.round(n / 2);
  switch (area) {
    case 'right': return { x: b.x + half(b.width), y: b.y, width: b.width - half(b.width), height: b.height };
    case 'left': return { x: b.x, y: b.y, width: half(b.width), height: b.height };
    case 'top': return { x: b.x, y: b.y, width: b.width, height: half(b.height) };
    case 'bottom': return { x: b.x, y: b.y + half(b.height), width: b.width, height: b.height - half(b.height) };
    default: return { ...b };
  }
}

function openOutput(displayId, { inactive = false } = {}) {
  const all = screen.getAllDisplays();
  const chosen = all.find((d) => d.id === Number(displayId));
  if (inactive && (!chosen || all.length < 2)) return false;
  const display = chosen ||
    all.find((d) => d.id !== screen.getPrimaryDisplay().id) || screen.getPrimaryDisplay();
  if (outputWin && !outputWin.isDestroyed()) outputWin.close();
  const area = hub.settings.outputArea;
  const b = areaBounds(display.bounds, area);
  // Part of a screen, or the screen with the menu bar: the prompter floats
  // above PowerPoint (its Presenter View is a fullscreen window) and leaves
  // PowerPoint the keyboard focus, so the clicker keeps changing slides.
  const floating = inactive || area !== 'full' || (all.length > 1 && display.id === screen.getPrimaryDisplay().id);
  outputWin = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    frame: false,
    backgroundColor: '#000000',
    show: false,
    focusable: !inactive,
    skipTaskbar: inactive,
    fullscreenable: !floating,
    enableLargerThanScreen: floating,
    title: 'PrompterDeck Prompter',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  outputWin.loadURL(`http://127.0.0.1:${port}/prompter?role=output`);
  const win = outputWin;
  win.once('ready-to-show', () => {
    if (floating) {
      // Above the menu bar, the taskbar and a fullscreen Presenter View,
      // without a fullscreen space change. The level is set first: macOS
      // keeps ordinary windows below the menu bar.
      win.setAlwaysOnTop(true, 'screen-saver');
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      win.setBounds(b);
      win.showInactive();
      win.setBounds(b);
      return;
    }
    win.setBounds(b);
    // A separate display gets true fullscreen; on the only display a plain
    // borderless window keeps Control reachable with Cmd/Alt+Tab.
    if (all.length > 1 && display.id !== screen.getPrimaryDisplay().id) win.setFullScreen(true);
    win.show();
  });
  outputWin.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape') {
      event.preventDefault();
      outputWin.close();
    }
  });
  win.on('closed', () => {
    if (outputWin !== win) return;  // replaced by a newer prompter window
    outputWin = null;
    if (presentations) presentations.windowClosed('output');
    notifyControl('output', { open: false });
  });
  outputPlace = { displayId: display.id, area, inactive };
  notifyControl('output', { open: true, displayId: display.id });
  return true;
}

// Works while another app (Zoom, OBS, a browser) has focus.
const SHORTCUTS = [
  ['Control+Alt+Shift+Space', 'toggle', 'Play / pause'],
  ['Control+Alt+Shift+Up', 'faster', 'Faster'],
  ['Control+Alt+Shift+Down', 'slower', 'Slower'],
  ['Control+Alt+Shift+Right', 'nextSection', 'Next section'],
  ['Control+Alt+Shift+Left', 'prevSection', 'Previous section'],
  ['Control+Alt+Shift+Home', 'top', 'Back to top'],
  ['Control+Alt+Shift+L', 'lockOverlay', 'Lock / unlock the floating prompter'],
  ['Control+Alt+Shift+M', 'overlayNextScreen', 'Move the floating prompter to the next screen']
];

let shortcutsOn = false;
function registerShortcuts() {
  const want = hub.settings.globalShortcuts;
  if (want === shortcutsOn) return;
  shortcutsOn = want;
  if (!want) { for (const [accel] of SHORTCUTS) globalShortcut.unregister(accel); return; }
  for (const [accel, cmd] of SHORTCUTS) {
    try {
      globalShortcut.register(accel, () => {
        if (cmd === 'lockOverlay') hub.command('settings', { clickThrough: !hub.settings.clickThrough });
        else if (cmd === 'overlayNextScreen') overlayNextScreen();
        else hub.command(cmd);
      });
    } catch (err) { console.error('Shortcut not available', accel, err.message); }
  }
}

function applyOverlaySettings() {
  if (!overlayWin || overlayWin.isDestroyed()) return;
  overlayWin.setIgnoreMouseEvents(hub.settings.clickThrough, { forward: true });
  overlayWin.setContentProtection(hub.settings.hideFromCapture);
}

// The screen for the floating prompter: the one picked in its card, else the
// screen Control is on (where the webcam usually is).
function overlayDisplay(displayId) {
  const all = screen.getAllDisplays();
  return all.find((d) => d.id === Number(hub.settings.overlayDisplay)) ||
    (controlWin && !controlWin.isDestroyed() && screen.getDisplayMatching(controlWin.getBounds())) ||
    all.find((d) => d.id === Number(displayId)) ||
    screen.getPrimaryDisplay();
}

const inside = (b, d) => b && b.x >= d.bounds.x && b.x < d.bounds.x + d.bounds.width && b.y >= d.bounds.y && b.y < d.bounds.y + d.bounds.height;

// Just below the webcam: top centre of the work area, or the size it had.
function overlayBounds(display, size) {
  const wa = display.workArea;
  const width = Math.min(size ? size.width : 900, wa.width, size ? wa.width : Math.round(wa.width * 0.6));
  const height = Math.min(size ? size.height : 260, wa.height, size ? wa.height : Math.round(wa.height * 0.3));
  return { x: Math.round(wa.x + (wa.width - width) / 2), y: wa.y + 8, width, height };
}

// Moves an open floating prompter when the screen picked in its card changes.
let overlayScreenSetting = null;
function moveOverlay() {
  if (overlayScreenSetting === hub.settings.overlayDisplay) return;
  overlayScreenSetting = hub.settings.overlayDisplay;
  if (!overlayWin || overlayWin.isDestroyed()) return;
  const display = overlayDisplay(0);
  const now = overlayWin.getBounds();
  if (screen.getDisplayMatching(now).id === display.id) return;
  const saved = readJson(overlayFile(), null);
  overlayWin.setBounds(inside(saved, display) ? saved : overlayBounds(display, now));
}

// The next screen in order, for the shortcut and the remote.
function overlayNextScreen() {
  const all = screen.getAllDisplays();
  if (all.length < 2) return;
  const now = overlayWin && !overlayWin.isDestroyed() ? screen.getDisplayMatching(overlayWin.getBounds()) : overlayDisplay(0);
  const i = all.findIndex((d) => d.id === now.id);
  hub.command('settings', { overlayDisplay: all[(i + 1) % all.length].id });
  if (!overlayWin || overlayWin.isDestroyed()) openOverlay(0, { inactive: true });
}

function openOverlay(displayId, { inactive = false } = {}) {
  if (overlayWin && !overlayWin.isDestroyed()) { if (!inactive) overlayWin.focus(); return; }
  overlayScreenSetting = hub.settings.overlayDisplay;
  const display = overlayDisplay(displayId);
  const saved = readJson(overlayFile(), null);
  const bounds = inside(saved, display) ? saved : overlayBounds(display, null);
  overlayWin = new BrowserWindow({
    ...bounds,
    minWidth: 240,
    minHeight: 90,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    fullscreenable: false,
    show: false,
    title: 'PrompterDeck Floating Prompter',
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWin.loadURL(`http://127.0.0.1:${port}/prompter?role=overlay`);
  overlayWin.once('ready-to-show', () => { applyOverlaySettings(); overlayWin.showInactive(); });
  const remember = () => {
    if (!overlayWin || overlayWin.isDestroyed()) return;
    const b = overlayWin.getBounds();
    writeJson(overlayFile(), b);
    // Dragged to another screen by hand: the card shows that screen.
    const there = screen.getDisplayMatching(b).id;
    if (there !== overlayDisplay(0).id) { overlayScreenSetting = there; hub.command('settings', { overlayDisplay: there }); }
  };
  overlayWin.on('moved', remember);
  overlayWin.on('resized', remember);
  overlayWin.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape') { event.preventDefault(); overlayWin.close(); }
  });
  overlayWin.on('closed', () => { overlayWin = null; if (presentations) presentations.windowClosed('overlay'); notifyControl('overlay', { open: false }); });
  notifyControl('overlay', { open: true });
}

function createControl() {
  controlWin = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1020,
    minHeight: 640,
    title: 'PrompterDeck',
    backgroundColor: '#0b0f17',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  controlWin.loadFile(path.join(__dirname, '..', 'ui', 'control.html'), { query: { port: String(port) } });
  controlWin.once('ready-to-show', () => controlWin.show());
  controlWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  controlWin.on('closed', () => {
    controlWin = null;
    if (outputWin && !outputWin.isDestroyed()) outputWin.close();
    if (overlayWin && !overlayWin.isDestroyed()) overlayWin.close();
    if (speechWin && !speechWin.isDestroyed()) speechWin.close();
  });
}

function listScripts() {
  fs.mkdirSync(scriptsDir(), { recursive: true });
  return fs.readdirSync(scriptsDir())
    .filter((f) => f.endsWith('.txt'))
    .map((f) => ({ name: f.slice(0, -4), modified: fs.statSync(path.join(scriptsDir(), f)).mtimeMs }))
    .sort((a, b) => b.modified - a.modified);
}

function registerIpc() {
  ipcMain.handle('models:pause', () => {
    hub.command('settings', { speechDownload: false, wordFollow: false });
    if (wantedSet) modelStore.pause(wantedSet);
  });
  ipcMain.handle('models:resume', () => {
    hub.command('settings', { speechDownload: true });
    if (wantedSet) modelStore.ensure(wantedSet);
  });
  ipcMain.handle('info', () => info());
  ipcMain.handle('state', () => hub.snapshot());
  ipcMain.handle('command', (_e, cmd, value) => hub.command(String(cmd), value));
  ipcMain.handle('output:open', (_e, displayId) => {
    if (Number(displayId)) hub.command('settings', { outputDisplay: Number(displayId) });
    openOutput(displayId);
    return true;
  });
  ipcMain.handle('output:close', () => { if (outputWin && !outputWin.isDestroyed()) outputWin.close(); return true; });
  ipcMain.handle('overlay:open', (_e, displayId) => { openOverlay(displayId); return true; });
  ipcMain.handle('overlay:close', () => { if (overlayWin && !overlayWin.isDestroyed()) overlayWin.close(); return true; });
  ipcMain.handle('mic:access', async () => {
    if (process.platform !== 'darwin' || process.env.PROMPTLINE_TEST_MIC === '1') return true;
    if (systemPreferences.getMediaAccessStatus('microphone') === 'granted') return true;
    return systemPreferences.askForMediaAccess('microphone');
  });
  ipcMain.handle('scripts:list', () => listScripts());
  ipcMain.handle('scripts:save', () => {
    const name = safeName(hub.script.title);
    fs.mkdirSync(scriptsDir(), { recursive: true });
    fs.writeFileSync(path.join(scriptsDir(), `${name}.txt`), hub.script.text);
    return { name, list: listScripts() };
  });
  ipcMain.handle('scripts:load', (_e, name) => {
    const file = path.join(scriptsDir(), `${safeName(name)}.txt`);
    if (!file.startsWith(scriptsDir()) || !fs.existsSync(file)) return false;
    presentations.unlink();
    hub.command('top');
    hub.command('script', { title: safeName(name), text: fs.readFileSync(file, 'utf8') });
    return true;
  });
  ipcMain.handle('scripts:delete', (_e, name) => {
    const file = path.join(scriptsDir(), `${safeName(name)}.txt`);
    if (file.startsWith(scriptsDir()) && fs.existsSync(file)) shell.trashItem(file).catch(() => fs.unlinkSync(file));
    return listScripts();
  });
  // A presentation links its speaker notes; other files become a plain script.
  const openPath = (file) => {
    // Older PowerPoint and Keynote files get a message on how to save them as .pptx.
    if (isPresentationFile(file) || /\.(ppt|pps|key)$/i.test(file)) return { ...presentations.open(file), presentation: true };
    try {
      const text = importFile(file);
      presentations.unlink();
      hub.command('top');
      hub.command('script', { title: path.basename(file, path.extname(file)), text });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };
  ipcMain.handle('scripts:import', async () => {
    const result = await dialog.showOpenDialog(controlWin, {
      title: 'Open a presentation or a script',
      properties: ['openFile'],
      filters: [{ name: 'Presentations and scripts', extensions: ['pptx', 'ppsx', 'pptm', 'ppsm', 'txt', 'md', 'docx'] }]
    });
    if (result.canceled || !result.filePaths[0]) return { ok: false };
    return openPath(result.filePaths[0]);
  });
  ipcMain.handle('scripts:open-path', (_e, file) => (typeof file === 'string' && file ? openPath(file) : { ok: false }));
  ipcMain.handle('presentation:choose', async () => {
    const result = await dialog.showOpenDialog(controlWin, {
      title: 'Open a PowerPoint presentation',
      properties: ['openFile'],
      filters: [{ name: 'PowerPoint', extensions: ['pptx', 'ppsx', 'pptm', 'ppsm'] }]
    });
    if (result.canceled || !result.filePaths[0]) return { ok: false };
    return presentations.open(result.filePaths[0]);
  });
  ipcMain.handle('presentation:refresh', () => presentations.refresh());
  ipcMain.handle('presentation:undo', () => presentations.undo());
  ipcMain.handle('presentation:unlink', () => { presentations.unlink(); return true; });
  ipcMain.handle('scripts:export', async () => {
    const result = await dialog.showSaveDialog(controlWin, {
      title: 'Save script as text',
      defaultPath: `${safeName(hub.script.title)}.txt`,
      filters: [{ name: 'Text', extensions: ['txt'] }]
    });
    if (result.canceled || !result.filePath) return false;
    fs.writeFileSync(result.filePath, hub.script.text);
    return true;
  });
  ipcMain.handle('clipboard', (_e, text) => { clipboard.writeText(String(text)); return true; });
  ipcMain.handle('open-external', (_e, url) => {
    if (/^https:\/\/(srdjankotarlic\.github\.io|github\.com|srdjankotarlic\.itch\.io)\//.test(url)) shell.openExternal(url);
    return true;
  });
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { label: 'File', submenu: [isMac ? { role: 'close' } : { role: 'quit' }] },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
    { role: 'help', submenu: [
      { label: 'PrompterDeck guide', click: () => shell.openExternal('https://srdjankotarlic.github.io/prompterdeck/') },
      { label: isMac ? 'License & uninstall' : 'License && uninstall',
        click: () => shell.openExternal('https://srdjankotarlic.github.io/prompterdeck/license.html') }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(async () => {
  // Started from the DMG or the Downloads folder: offer to move to
  // Applications, so it starts from there and updates replace it in place.
  if (process.platform === 'darwin' && app.isPackaged && !smokeDir && !app.isInApplicationsFolder()) {
    const { response } = await dialog.showMessageBox({
      type: 'question',
      buttons: ['Move to Applications', 'Not now'],
      defaultId: 0,
      cancelId: 1,
      message: 'Move PrompterDeck to your Applications folder?',
      detail: 'Then you can start it from Launchpad and the Applications folder like any other app.'
    });
    if (response === 0) {
      try { if (app.moveToApplicationsFolder()) return; } catch (err) { dialog.showErrorBox('PrompterDeck could not be moved', err.message); }
    }
  }
  token = crypto.randomBytes(4).toString('hex');
  const saved = readJson(currentFile(), null);
  hub = new Hub({
    settings: readJson(settingsFile(), null),
    script: saved || { title: 'Welcome to PrompterDeck', text: SAMPLE_SCRIPT },
    onChange: (what, value) => {
      if (what === 'needModels') return needModels(value);
      if (what === 'prepared') { if (speechMode === 'prepare' && speechWin && !speechWin.isDestroyed()) speechWin.close(); return; }
      if (what !== 'transport' && what !== 'master') persist();
      if (what === 'settings') { applyOverlaySettings(); moveOverlay(); registerShortcuts(); applyOutputArea(); applySpeech(); }
      if (!presentations) return;
      if (what === 'script') presentations.scriptChanged();
      else if (what === 'settings') presentations.settingsChanged();
      else if (what === 'master') presentations.masterChanged();
    }
  });
  hub.join({ role: 'control', send: (msg) => notifyControl(msg.type === 'state' ? 'state' : 'hub', msg) });
  const modelsDir = process.env.PROMPTLINE_MODELS_DIR || path.join(dataDir(), 'Speech');
  // net.fetch uses the system's proxy settings. Tests name another host.
  modelStore = new ModelStore({
    dir: modelsDir,
    fetch: (url, options) => net.fetch(url, options),
    host: process.env.PROMPTLINE_MODELS_HOST || undefined,
    onChange: (status) => hub.setModels(status)
  });
  server = createServer(hub, { token, modelsDir });
  port = await server.listen(Number(process.env.PROMPTLINE_PORT) || 7788);
  // The microphone is used only for voice-activated scrolling (Control) and
  // for following the speaker's words (the hidden speech page).
  const mayListen = (wc) => Boolean((controlWin && wc === controlWin.webContents) || (speechWin && !speechWin.isDestroyed() && wc === speechWin.webContents));
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    callback(mayListen(wc) && (permission === 'media') && (!details.mediaTypes || details.mediaTypes.every((t) => t === 'audio')));
  });
  session.defaultSession.setPermissionCheckHandler((wc, permission) => mayListen(wc) && permission === 'media');
  presentations = new Presentations({
    hub,
    dataDir: dataDir(),
    watcher: new SlideShowWatcher(),
    windows: {
      openOutput: (displayId) => openOutput(displayId, { inactive: true }),
      closeOutput: () => { if (outputWin && !outputWin.isDestroyed()) outputWin.close(); },
      openOverlay: () => openOverlay(undefined, { inactive: true }),
      closeOverlay: () => { if (overlayWin && !overlayWin.isDestroyed()) overlayWin.close(); },
      outputOpen: () => Boolean(outputWin && !outputWin.isDestroyed()),
      overlayOpen: () => Boolean(overlayWin && !overlayWin.isDestroyed())
    }
  });
  presentations.restore();
  registerIpc();
  registerShortcuts();
  buildMenu();
  createControl();
  applySpeech();
  const refreshDisplays = () => notifyControl('displays', displays());
  screen.on('display-added', refreshDisplays);
  screen.on('display-removed', () => {
    refreshDisplays();
    if (outputWin && !outputWin.isDestroyed()) {
      const b = outputWin.getBounds();
      const stillThere = screen.getAllDisplays().some((d) => b.x >= d.bounds.x && b.x < d.bounds.x + d.bounds.width);
      if (!stillThere) outputWin.close();
    }
  });
});

app.on('second-instance', () => {
  if (controlWin) { if (controlWin.isMinimized()) controlWin.restore(); controlWin.focus(); }
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('before-quit', () => {
  if (presentations) presentations.dispose();
  if (modelStore) modelStore.stop();
  clearTimeout(saveTimer);
  try { writeJson(settingsFile(), hub.settings); writeJson(currentFile(), hub.script); } catch { /* best effort */ }
  if (server) server.close();
});
