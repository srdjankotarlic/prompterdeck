'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('prompterFree', {
  openLicense: () => ipcRenderer.invoke('free:license'),
  openCheckout: () => ipcRenderer.invoke('free:checkout')
});
