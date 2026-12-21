const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('anbar', {
  saveFile: (name, bytes) => ipcRenderer.invoke('save-file', name, bytes),
  pdf: name => ipcRenderer.invoke('pdf', name),
  print: () => ipcRenderer.invoke('print'),
  openPath: p => ipcRenderer.invoke('open-path', p),
  backup: json => ipcRenderer.invoke('backup', json),
  readBackup: () => ipcRenderer.invoke('read-backup'),
  pdfBytes: () => ipcRenderer.invoke('pdf-bytes'),
  post: (url, body) => ipcRenderer.invoke('post', url, body)
});
