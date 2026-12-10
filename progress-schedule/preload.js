'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  info: () => ipcRenderer.invoke('app:info'),
  help: () => ipcRenderer.invoke('help:open'),
  auth: (op, arg) => ipcRenderer.invoke('auth:' + op, arg),
  setLang: l => ipcRenderer.invoke('app:lang', l),
  confirmClose: () => ipcRenderer.invoke('app:confirmClose'),
  ask: o => ipcRenderer.invoke('ask', o),
  open: f => ipcRenderer.invoke('file:open', f),
  save: o => ipcRenderer.invoke('file:save', o),
  recoveryPut: d => ipcRenderer.invoke('recovery:put', d),
  recoveryGet: () => ipcRenderer.invoke('recovery:get'),
  pdf: o => ipcRenderer.invoke('pdf:export', o),
  pdfTest: o => ipcRenderer.invoke('pdf:test', o),
  print: () => ipcRenderer.invoke('print'),
  xlsxImport: f => ipcRenderer.invoke('xlsx:import', f),
  xlsxExport: o => ipcRenderer.invoke('xlsx:export', o),
  onClosing: fn => ipcRenderer.on('app:closing', fn),
  onOpenFile: fn => ipcRenderer.on('app:openFile', (_e, f) => fn(f))
});
