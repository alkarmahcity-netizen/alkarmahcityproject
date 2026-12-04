'use strict';
// واجهة window.ct للصفحة: كل الوصول إلى القرص يمر من هنا
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ct', {
  load: () => ipcRenderer.sendSync('ct:load'),
  save: (data, audit) => ipcRenderer.invoke('ct:save', data, audit),
  saveSettings: s => ipcRenderer.invoke('ct:saveSettings', s),
  audit: limit => ipcRenderer.invoke('ct:audit', limit),
  openFolder: () => ipcRenderer.invoke('ct:openFolder'),
  exportFile: (name, text) => ipcRenderer.invoke('ct:export', name, text),
  pdf: name => ipcRenderer.invoke('ct:pdf', name),
  print: () => ipcRenderer.invoke('ct:print'),
  pickXlsx: () => ipcRenderer.invoke('ct:pickXlsx')
});
