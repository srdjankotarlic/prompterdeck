'use strict';
// Starts the real PrompterDeck main process for scripts/screenshots.cjs, with
// every window kept invisible: the pages still render, so page screenshots
// work, and nothing appears on (or is captured from) this computer's screens.
const path = require('path');
const { app, BrowserWindow, screen } = require('electron');
const appDir = process.env.PROMPTLINE_APP_DIR || path.join(__dirname, '..', '..');
app.commandLine.appendSwitch('force-device-scale-factor', '2');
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
  screen.getAllDisplays = () => all().map((d) => ({ ...d, label: '' }));
});
require(path.join(appDir, 'src', 'main.cjs'));
