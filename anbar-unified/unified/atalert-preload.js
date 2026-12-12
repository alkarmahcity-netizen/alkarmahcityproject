'use strict';
/* نافذة بطاقات تنبيه الحضور والدوام (shell/atalert.html) */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('atAlert', {
  on: cb => ipcRenderer.on('at:alerts', (_e, l) => cb(l)),
  size: h => ipcRenderer.send('at:alertSize', h),
  seen: keys => ipcRenderer.invoke('at:seen', keys),
  open: () => ipcRenderer.invoke('at:open'),
  slip: (cid, rid) => ipcRenderer.invoke('at:slip', cid, rid)
});
