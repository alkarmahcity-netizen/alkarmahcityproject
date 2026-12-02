'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const inv = (c) => (...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld('ibs', {
  list: inv('projects:list'), get: inv('projects:get'), save: inv('projects:save'), remove: inv('projects:delete'),
  create: inv('projects:create'), duplicate: inv('projects:duplicate'), exportJson: inv('projects:export'), importJson: inv('projects:import'),
  templates: inv('templates:list'), settings: inv('settings:get'), setSettings: inv('settings:set'), info: inv('app:info'), openData: inv('app:openData'),
  fontFaces: inv('fonts:faces'), systemFonts: inv('fonts:system'), addFont: inv('fonts:add'), installFont: inv('fonts:install'),
  exportPdf: inv('export:pdf'), exportDocx: inv('export:docx'), openFile: inv('export:open'), showFile: inv('export:show'),
  translate: inv('translate'), trConfig: inv('tr:config'), trSet: inv('tr:set'), trTest: inv('tr:test'), pickImage: inv('images:pick'), qrSvg: inv('qr:svg'), qrMany: inv('qr:many'), saveQr: inv('qr:save'), openUrl: inv('open:url'), exportBrochure: inv('export:brochure')
});
