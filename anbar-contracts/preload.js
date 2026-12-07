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
  pickXlsx: (title, opt) => ipcRenderer.invoke('ct:pickXlsx', title, opt),
  /* قوائم منصة وزارة التخطيط (القائمة السوداء والمتلكئة) */
  /* دائرة تسجيل الشركات */
  regSearch: (jobs, opts) => ipcRenderer.invoke('ct:regSearch', jobs, opts || null), regStop: () => ipcRenderer.invoke('ct:regStop'), onRegProg: cb => ipcRenderer.on('ct:regProg', (_e, id, k, st, n, err) => cb(id, k, st, n, err)),
  mopFetch: keys => ipcRenderer.invoke('ct:mopFetch', keys || null), onMopProg: cb => ipcRenderer.on('ct:mopProg', (_e, k, st, n, err) => cb(k, st, n, err)),
  /* مرفقات PDF للعقد: الرفع يعيد { id, name, size, date } */
  attachPick: t => ipcRenderer.invoke('ct:attachPick', t), attachOpen: id => ipcRenderer.invoke('ct:attachOpen', id), attachSave: (id, name) => ipcRenderer.invoke('ct:attachSave', id, name),
  fontAdd: () => ipcRenderer.invoke('ct:fontAdd'), fontList: () => ipcRenderer.invoke('ct:fontList'), fontDel: f => ipcRenderer.invoke('ct:fontDel', f), fontsUni: pick => ipcRenderer.invoke('ct:fontsUni', !!pick),
  attachHas: id => ipcRenderer.invoke('ct:attachHas', id), attachDel: id => ipcRenderer.invoke('ct:attachDel', id),
  letters: o => ipcRenderer.invoke('ct:letters', o),          // فتح المخاطبات، أو كتاب جديد لعقد { newFor }، أو كتاب محفوظ { open }
  lettersOf: id => ipcRenderer.invoke('ct:lettersOf', id),   // كتب العقد
  onLetters: cb => ipcRenderer.on('lt:changed', () => cb()),
  system: (id, top, bot) => ipcRenderer.invoke('ct:system', id, top, bot),   // الانتقال بين نظام العقود ونظام المخاطبات في النافذة نفسها
  onSystem: cb => ipcRenderer.on('ct:sys', (_e, id) => cb(id)),
  /* المظهر وفيديو البداية (إعدادات هذه الحاسبة)، والنسخة الاحتياطية بملف واحد */
  prefs: o => ipcRenderer.invoke('ct:prefs', o || null),
  bkInfo: () => ipcRenderer.invoke('ct:bkInfo'), bkSave: full => ipcRenderer.invoke('ct:bkSave', full), bkPick: () => ipcRenderer.invoke('ct:bkPick'),
  bkInspect: src => ipcRenderer.invoke('ct:bkInspect', src), bkRestore: (src, parts) => ipcRenderer.invoke('ct:bkRestore', src, parts),
  bkDir: act => ipcRenderer.invoke('ct:bkDir', act), bkNow: () => ipcRenderer.invoke('ct:bkNow'), bkOpen: () => ipcRenderer.invoke('ct:bkOpen'),
  registry: pick => ipcRenderer.invoke('ct:registry', pick),
  /* المزامنة بين حاسبات القسم، والتبادل مع القسم الهندسي */
  syncGet: () => ipcRenderer.invoke('ct:syncGet'), syncSet: c => ipcRenderer.invoke('ct:syncSet', c), syncNow: () => ipcRenderer.invoke('ct:syncNow'),
  cmCall: (code, op, payload) => ipcRenderer.invoke('ct:cmCall', code, op, payload),   // حاسبة لجنة الفتح أو التحليل ← حاسبة الخادم
  syncDiscover: k => ipcRenderer.invoke('ct:syncDiscover', k), pickFolder: t => ipcRenderer.invoke('ct:pickFolder', t),
  onSyncState: cb => ipcRenderer.on('ct:syncState', (_e, s) => cb(s)), onSynced: cb => ipcRenderer.on('ct:synced', (_e, d) => cb(d)),        // مشاريع النظام الموحد (سجل المشاريع المشترك registry.json)
  /* Google Drive لبريد القسم (كالنظام الموحد) */
  gdStatus: () => ipcRenderer.invoke('gd:status'), gdSetApp: (id, sec) => ipcRenderer.invoke('gd:setApp', id, sec), gdConnect: hint => ipcRenderer.invoke('gd:connect', hint),
  gdDisconnect: () => ipcRenderer.invoke('gd:disconnect'), gdExport: () => ipcRenderer.invoke('gd:exportSetup'), gdImport: code => ipcRenderer.invoke('gd:importSetup', code),
  gdReserve: name => ipcRenderer.invoke('gd:reserve', name), gdOwns: id => ipcRenderer.invoke('gd:owns', id), gdUpload: (id, name) => ipcRenderer.invoke('gd:upload', id, name),
});
