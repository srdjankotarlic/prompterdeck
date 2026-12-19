'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const listen = (channel) => (callback) => {
  const handler = (_e, payload) => callback(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld('promptline', {
  info: () => ipcRenderer.invoke('info'),
  state: () => ipcRenderer.invoke('state'),
  command: (cmd, value) => ipcRenderer.invoke('command', cmd, value),
  openOutput: (displayId) => ipcRenderer.invoke('output:open', displayId),
  closeOutput: () => ipcRenderer.invoke('output:close'),
  openOverlay: (displayId) => ipcRenderer.invoke('overlay:open', displayId),
  closeOverlay: () => ipcRenderer.invoke('overlay:close'),
  pauseModels: () => ipcRenderer.invoke('models:pause'),
  resumeModels: () => ipcRenderer.invoke('models:resume'),
  micAccess: () => ipcRenderer.invoke('mic:access'),
  listScripts: () => ipcRenderer.invoke('scripts:list'),
  saveScript: () => ipcRenderer.invoke('scripts:save'),
  loadScript: (name) => ipcRenderer.invoke('scripts:load', name),
  deleteScript: (name) => ipcRenderer.invoke('scripts:delete', name),
  importScript: () => ipcRenderer.invoke('scripts:import'),
  exportScript: () => ipcRenderer.invoke('scripts:export'),
  openPath: (file) => ipcRenderer.invoke('scripts:open-path', file),
  pathForFile: (file) => webUtils.getPathForFile(file),
  choosePresentation: () => ipcRenderer.invoke('presentation:choose'),
  refreshPresentation: () => ipcRenderer.invoke('presentation:refresh'),
  undoPresentation: () => ipcRenderer.invoke('presentation:undo'),
  unlinkPresentation: () => ipcRenderer.invoke('presentation:unlink'),
  copy: (text) => ipcRenderer.invoke('clipboard', text),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  onState: listen('state'),
  onOutput: listen('output'),
  onOverlay: listen('overlay'),
  onHub: listen('hub'),
  onDisplays: listen('displays')
});
