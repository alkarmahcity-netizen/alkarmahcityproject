'use strict';
/* واجهة window.desktop لنافذة المخاطبات والمطالعات (app/letters.html) بالأسماء نفسها التي يستعملها برنامج المخاطبات في النظام الموحد.
   البيانات: «بيانات-قسم-العقود/Letters-Data.json». ما لا يوجد في برنامج العقود (اللجان، قفل العدد بكلمة سر المدير) لا يُعرض،
   والصفحة تعمل دونه كما في نسختها المستقلة. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  who: () => { try { return ipcRenderer.sendSync('lt:who') || ''; } catch (_) { return ''; } },
  setWho: n => ipcRenderer.invoke('lt:setWho', n),
  fontsList: () => ipcRenderer.invoke('fonts:list'),
  fontsCollect: wanted => ipcRenderer.invoke('fonts:collect', wanted),
  fontsImport: () => ipcRenderer.invoke('fonts:import'),
  load: () => ipcRenderer.sendSync('lt:load'),
  save: text => ipcRenderer.invoke('lt:save', text),
  saveSync: text => ipcRenderer.sendSync('lt:saveSync', text),
  saveFile: (name, data) => ipcRenderer.invoke('lt:saveFile', name, data),
  pdf: name => ipcRenderer.invoke('lt:pdf', name),
  print: () => ipcRenderer.invoke('lt:print'),
  openDataFolder: () => ipcRenderer.invoke('ct:openFolder'),
  openFile: p => ipcRenderer.invoke('lt:openFile', p),
  showFile: p => ipcRenderer.invoke('lt:showFile', p),
  spellLangs: () => ipcRenderer.sendSync('lt:spellLangs'),
  /* «☁ إصدار ورفع إلى Drive» (gdissue.js) */
  gdStatus: () => ipcRenderer.invoke('gd:status'), gdSetApp: (id, sec) => ipcRenderer.invoke('gd:setApp', id, sec), gdConnect: hint => ipcRenderer.invoke('gd:connect', hint),
  gdDisconnect: () => ipcRenderer.invoke('gd:disconnect'), gdExport: () => ipcRenderer.invoke('gd:exportSetup'), gdImport: code => ipcRenderer.invoke('gd:importSetup', code),
  gdReserve: name => ipcRenderer.invoke('gd:reserve', name), gdOwns: id => ipcRenderer.invoke('gd:owns', id), gdUpload: (id, name) => ipcRenderer.invoke('gd:upload', id, name),
});
