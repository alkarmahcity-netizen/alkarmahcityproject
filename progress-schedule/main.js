'use strict';
// برنامج جداول تقدم العمل — نافذة واحدة، ملفات المشاريع .psj (JSON) على الحاسبة، تصدير PDF و Excel
const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');

app.commandLine.appendSwitch('lang', 'en-GB');   // حقول التاريخ يوم/شهر/سنة
if (process.env.PS_USERDATA) app.setPath('userData', process.env.PS_USERDATA);
const EXT = 'psj';
/* لغة الواجهة (تضبطها النافذة) لعناوين نوافذ النظام */
let LANG = 'ar';
const TXT = {
  'جدول تقدم عمل': 'Progress schedule', 'فتح جدول تقدم عمل': 'Open progress schedule', 'حفظ جدول تقدم العمل': 'Save progress schedule',
  'جدول تقدم العمل': 'Progress schedule', 'تصدير PDF': 'Export PDF', 'استيراد الفقرات من Excel': 'Import from Excel', 'تصدير Excel': 'Export Excel',
  'تعذّر فتح الملف: ': 'Could not open the file: ', 'تعذّر الحفظ: ': 'Could not save: ', 'تعذّر إنشاء PDF: ': 'Could not create the PDF: ',
  'تعذّر قراءة ملف Excel: ': 'Could not read the Excel file: ', 'تعذّر تصدير Excel: ': 'Could not export Excel: ', 'جداول تقدم العمل': 'Progress Schedules'
};
const T = s => (LANG === 'en' && TXT[s]) || s;
const FILTERS = () => [{ name: T('جدول تقدم عمل'), extensions: [EXT] }, { name: 'JSON', extensions: ['json'] }];
let win = null, allowClose = false;
const errors = (global.__psErrors = []);

const userFile = n => path.join(app.getPath('userData'), n);
function readJson(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return d; } }
function recentList() { return readJson(userFile('recent.json'), []).filter(f => fs.existsSync(f)).slice(0, 10); }
function addRecent(f) {
  const l = [f, ...recentList().filter(x => x !== f)].slice(0, 10);
  try { fs.writeFileSync(userFile('recent.json'), JSON.stringify(l)); } catch (_) {}
}
function atomicWrite(f, text) {
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  if (fs.existsSync(f)) { try { fs.copyFileSync(f, f + '.bak'); } catch (_) {} }
  fs.renameSync(tmp, f);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 880, minWidth: 1000, minHeight: 640,
    title: 'جداول تقدم العمل', icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: false }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => { if (!process.env.PS_TEST) win.maximize(); win.show(); });
  win.webContents.on('console-message', (_e, level, msg, line, src) => { if (level >= 3) errors.push(`${msg} @${src}:${line}`); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.on('close', e => {
    if (allowClose) return;
    e.preventDefault();
    win.webContents.send('app:closing');
  });
}

ipcMain.handle('app:lang', (_e, l) => { LANG = l === 'en' ? 'en' : 'ar'; });
ipcMain.handle('app:info', () => ({ version: app.getVersion(), recent: recentList(), argFile: fileFromArgs(process.argv) }));
ipcMain.handle('app:confirmClose', () => { allowClose = true; win.close(); });
ipcMain.handle('ask', async (_e, { message, buttons, detail, type }) => {
  if (process.env.PS_TEST) { errors.push('ASK: ' + message); return +(process.env.PS_ASK || 0); }
  const r = await dialog.showMessageBox(win, { type: type || 'question', buttons, defaultId: 0, cancelId: buttons.length - 1, message, detail: detail || '', noLink: true });
  return r.response;
});

ipcMain.handle('file:open', async (_e, f) => {
  if (!f) {
    const r = await dialog.showOpenDialog(win, { title: T('فتح جدول تقدم عمل'), filters: FILTERS(), properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    f = r.filePaths[0];
  }
  try {
    const data = JSON.parse(fs.readFileSync(f, 'utf8'));
    addRecent(f);
    return { path: f, data };
  } catch (e) { return { error: T('تعذّر فتح الملف: ') + e.message }; }
});
ipcMain.handle('file:save', async (_e, { path: f, data, as, suggest }) => {
  if (!f || as) {
    const r = await dialog.showSaveDialog(win, { title: T('حفظ جدول تقدم العمل'), filters: FILTERS(), defaultPath: (suggest || T('جدول تقدم العمل')).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80) + '.' + EXT });
    if (r.canceled || !r.filePath) return null;
    f = r.filePath;
  }
  try { atomicWrite(f, JSON.stringify(data, null, 1)); addRecent(f); return { path: f }; }
  catch (e) { return { error: T('تعذّر الحفظ: ') + e.message }; }
});
/* نسخة استرجاع تلقائية لكل تعديل (تُعرض عند التشغيل إن أُغلق البرنامج دون حفظ) */
ipcMain.handle('recovery:put', (_e, data) => { try { if (data) fs.writeFileSync(userFile('recovery.json'), JSON.stringify(data)); else fs.rmSync(userFile('recovery.json'), { force: true }); } catch (_) {} });
ipcMain.handle('recovery:get', () => readJson(userFile('recovery.json'), null));

/* PDF: الصفحة الحالية بوضع الطباعة */
ipcMain.handle('pdf:export', async (_e, { suggest, size, landscape }) => {
  const r = await dialog.showSaveDialog(win, { title: T('تصدير PDF'), filters: [{ name: 'PDF', extensions: ['pdf'] }], defaultPath: (suggest || T('جدول تقدم العمل')).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80) + '.pdf' });
  if (r.canceled || !r.filePath) return null;
  return pdfTo(r.filePath, size, landscape, true);
});
async function pdfTo(file, size, landscape, open) {
  try {
    const buf = await win.webContents.printToPDF({ pageSize: size || 'A3', landscape: landscape !== false, printBackground: true, margins: { marginType: 'custom', top: 0.3, bottom: 0.3, left: 0.3, right: 0.3 } });
    fs.writeFileSync(file, buf);
    if (open && !process.env.PS_TEST) shell.openPath(file);
    return { path: file };
  } catch (e) { return { error: T('تعذّر إنشاء PDF: ') + e.message }; }
}
ipcMain.handle('pdf:test', (_e, { file, size, landscape }) => process.env.PS_TEST ? pdfTo(file, size, landscape, false) : null);
ipcMain.handle('print', () => new Promise(res => win.webContents.print({ printBackground: true, landscape: true }, ok => res(ok))));

/* Excel */
ipcMain.handle('xlsx:import', async (_e, f) => {
  if (!f) {
    const r = await dialog.showOpenDialog(win, { title: T('استيراد الفقرات من Excel'), filters: [{ name: 'Excel', extensions: ['xlsx', 'xls', 'csv'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    f = r.filePaths[0];
  }
  try {
    const XLSX = require('xlsx');
    const wb = XLSX.readFile(f, { cellDates: true });
    return { sheets: wb.SheetNames.map(n => ({ name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }).map(r => r.map(v => v instanceof Date ? { date: v.toISOString() } : v)) })) };
  } catch (e) { return { error: T('تعذّر قراءة ملف Excel: ') + e.message }; }
});
ipcMain.handle('xlsx:export', async (_e, { sheets, suggest, file }) => {
  if (!file) {
    const r = await dialog.showSaveDialog(win, { title: T('تصدير Excel'), filters: [{ name: 'Excel', extensions: ['xlsx'] }], defaultPath: (suggest || T('جدول تقدم العمل')).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80) + '.xlsx' });
    if (r.canceled || !r.filePath) return null;
    file = r.filePath;
  }
  try {
    const XLSX = require('xlsx');
    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: LANG !== 'en' }] };
    for (const s of sheets) {
      const ws = XLSX.utils.aoa_to_sheet(s.rows);
      if (s.cols) ws['!cols'] = s.cols.map(w => ({ wch: w }));
      if (s.merges) ws['!merges'] = s.merges;
      XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
    }
    XLSX.writeFile(wb, file);
    if (!process.env.PS_TEST) shell.openPath(file);
    return { path: file };
  } catch (e) { return { error: T('تعذّر تصدير Excel: ') + e.message }; }
});

function fileFromArgs(argv) {
  return (argv || []).slice(1).find(a => /\.(psj|json)$/i.test(a) && fs.existsSync(a)) || null;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
    const f = fileFromArgs(argv);
    if (f) win.webContents.send('app:openFile', f);
  });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
