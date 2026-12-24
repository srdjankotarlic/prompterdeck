'use strict';
// Starts the real PrompterDeck main process for scripts/screenshots.cjs, with
// every window kept invisible: the pages still render, so page screenshots
// work, and nothing appears on (or is captured from) this computer's screens.
const path = require('path');
const { app, BrowserWindow, screen } = require('electron');
const appDir = process.env.PROMPTLINE_APP_DIR || path.join(__dirname, '..', '..');
app.commandLine.appendSwitch('force-device-scale-factor', process.env.PROMPTLINE_SCALE || '2');
BrowserWindow.prototype.show = function show() {
  this.setOpacity(0);
  this.setIgnoreMouseEvents(true);
  this.setFocusable(false);
  return this.showInactive();
};
app.whenReady().then(() => {
  if (app.dock) app.dock.hide();
  // Generic display names, so no real monitor model appears in a screenshot.
  const all = screen.getAllDisplays.bind(screen);
  screen.getAllDisplays = () => {
    const list = all().map((d) => ({ ...d, label: '' }));
    // The prompter screen in the pictures, when only one display is connected.
    if (process.env.PROMPTLINE_TWO_DISPLAYS && list.length === 1) {
      const bounds = { x: list[0].bounds.width, y: 0, width: 1920, height: 1080 };
      list.push({ ...list[0], id: 2, bounds, workArea: bounds, size: { width: 1920, height: 1080 }, workAreaSize: { width: 1920, height: 1080 }, scaleFactor: 1 });
    }
    return list;
  };
});
require(path.join(appDir, 'src', 'main.cjs'));
