'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('prompterFree', {
  openCheckout: () => ipcRenderer.invoke('free:checkout')
});
