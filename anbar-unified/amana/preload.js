'use strict';
/* window.desktop لصفحتي البرنامج (am: المشاريع، aml: المخاطبات) وللشريط العلوي (shell) */
const { contextBridge, ipcRenderer } = require('electron');
const APP = (process.argv.find(a => a.startsWith('--app-id=')) || '').slice(9);
if (APP === 'shell') {
  contextBridge.exposeInMainWorld('amana', {
    go: id => ipcRenderer.invoke('nav:go', id),
    onState: cb => ipcRenderer.on('nav:state', (_e, id) => cb(id)),
    openDataFolder: () => ipcRenderer.invoke('data:openFolder'),
    info: () => ipcRenderer.sendSync('app:info'),
    syncOpen: () => ipcRenderer.invoke('sync:open'),
    syncGet: () => ipcRenderer.sendSync('sync:get'),
    onSync: cb => ipcRenderer.on('sync:state', (_e, st) => cb(st))
  });
} else if (APP === 'sync') {
  contextBridge.exposeInMainWorld('syncApi', {
    get: () => ipcRenderer.sendSync('sync:get'), set: c => ipcRenderer.invoke('sync:set', c), now: () => ipcRenderer.invoke('sync:now'),
    discover: key => ipcRenderer.invoke('sync:discover', key), fromUnified: pick => ipcRenderer.invoke('sync:fromUnified', !!pick),
    onState: cb => ipcRenderer.on('sync:state', (_e, st) => cb(st))
  });
} else {
  contextBridge.exposeInMainWorld('desktop', {
    load: () => ipcRenderer.sendSync('data:load', APP),
    dataPath: () => ipcRenderer.sendSync('data:path', APP),
    save: text => ipcRenderer.invoke('data:save', APP, text),
    saveSync: text => ipcRenderer.sendSync('data:saveSync', APP, text),
    tomb: id => ipcRenderer.send('data:tomb', APP, id),
    saveFile: (name, data) => ipcRenderer.invoke('file:save', name, data),
    pdf: name => ipcRenderer.invoke('pdf:save', name),
    openFile: p => ipcRenderer.invoke('file:open', p),
    openExt: u => ipcRenderer.invoke('ext:open', u),
    showFile: p => ipcRenderer.invoke('file:show', p),
    openDataFolder: () => ipcRenderer.invoke('data:openFolder'),
    go: (id, arg) => ipcRenderer.invoke('nav:go', id, arg),
    who: () => { try { return ipcRenderer.sendSync('who:get') || ''; } catch (_) { return ''; } },
    setWho: n => ipcRenderer.invoke('who:set', n),
    /* المخاطبات تقرأ مشاريع البرنامج لتملأ الأمر الإداري */
    amData: () => ipcRenderer.sendSync('data:load', 'am')
  });
}
