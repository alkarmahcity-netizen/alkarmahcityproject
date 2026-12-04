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
  pdf: (name, o) => ipcRenderer.invoke('ct:pdf', name, o),     // o.portrait: العقد بصفحات A4 عمودية
  saveBin: (name, bin) => ipcRenderer.invoke('ct:saveBin', name, bin),   // ملف Word
  print: () => ipcRenderer.invoke('ct:print'),
  pickXlsx: title => ipcRenderer.invoke('ct:pickXlsx', title),
  letters: o => ipcRenderer.invoke('ct:letters', o),          // فتح المخاطبات، أو كتاب جديد لعقد { newFor }، أو كتاب محفوظ { open }
  lettersOf: id => ipcRenderer.invoke('ct:lettersOf', id),   // كتب العقد
  onLetters: cb => ipcRenderer.on('lt:changed', () => cb())
});
