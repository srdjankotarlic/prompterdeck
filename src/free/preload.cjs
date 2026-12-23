'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('prompterFree', {
  status: () => ipcRenderer.invoke('trial:status'),
  openLicense: () => ipcRenderer.invoke('free:license'),
  openCheckout: () => ipcRenderer.invoke('free:checkout')
});
