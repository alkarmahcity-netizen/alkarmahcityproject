'use strict';
/* نظام قسم العقود — ديوان محافظة الأنبار (Electron 22: آخر إصدار يعمل على Windows 7 و8، كالنظام الموحد).
   مجلد البيانات «بيانات-قسم-العقود» بجانب الملف التنفيذي (النسخة المحمولة)، وإلا في مجلد المستخدم. */
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const createStore = require('./store');
const { readXlsx } = require('./xlsx-read');

const DATA_NAME = 'بيانات-قسم-العقود';
let win = null, store = null;

function writable(dir) {
  try { fs.mkdirSync(dir, { recursive: true }); const t = path.join(dir, '.w' + process.pid); fs.writeFileSync(t, '1'); fs.unlinkSync(t); return true; } catch (_) { return false; }
}
function resolveDataDir() {
  const c = [];
  if (process.env.CT_DATA_DIR) c.push(process.env.CT_DATA_DIR);
  if (process.env.PORTABLE_EXECUTABLE_DIR) c.push(path.join(process.env.PORTABLE_EXECUTABLE_DIR, DATA_NAME));
  if (app.isPackaged) c.push(path.join(path.dirname(app.getPath('exe')), DATA_NAME));
  c.push(path.join(app.getPath('userData'), DATA_NAME));
  for (const d of c) if (writable(d)) return d;
  return app.getPath('userData');
}
const device = () => os.hostname();
const user = () => { try { return os.userInfo().username; } catch (_) { return ''; } };
function logError(msg) { try { fs.appendFileSync(path.join(store.dir, 'errors.log'), new Date().toISOString() + ' ' + msg + '\n'); } catch (_) {} }

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 1000, minHeight: 650, show: false,
    title: 'نظام قسم العقود — محافظة الأنبار', icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('console-message', (_e, level, message, line, src) => { if (level >= 3) logError(message + ' (' + String(src).split('/').pop() + ':' + line + ')'); });
  win.webContents.on('render-process-gone', (_e, d) => logError('render-process-gone: ' + d.reason));
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
}

/* ---------------- واجهة الصفحة ---------------- */
ipcMain.on('ct:load', e => {
  try { const L = store.load(); e.returnValue = Object.assign(L, { dataDir: store.dir, user: user(), device: device(), version: app.getVersion() }); }
  catch (err) { logError('load: ' + err.message); e.returnValue = { error: err.message }; }
});
ipcMain.handle('ct:save', (_e, data, auditEntry) => {
  try { store.saveData(data); if (auditEntry) store.audit(Object.assign({ user: user(), device: device() }, auditEntry)); return { ok: true }; }
  catch (err) { logError('save: ' + err.message); return { ok: false, error: err.message }; }
});
ipcMain.handle('ct:saveSettings', (_e, s) => {
  try { store.saveSettings(s); store.audit({ user: user(), device: device(), action: 'تعديل الإعدادات والقواعد' }); return { ok: true }; }
  catch (err) { return { ok: false, error: err.message }; }
});
ipcMain.handle('ct:audit', (_e, limit) => store.readAudit(limit));
ipcMain.handle('ct:openFolder', () => shell.openPath(store.dir));
ipcMain.handle('ct:export', async (_e, name, text) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), String(name).replace(/[\\/:*?"<>|]+/g, '-')) });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, text, 'utf8'); return r.filePath;
});
ipcMain.handle('ct:pdf', async (_e, name) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), String(name || 'تقرير').replace(/[\\/:*?"<>|]+/g, '-') + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  const buf = await win.webContents.printToPDF({ pageSize: 'A4', landscape: true, printBackground: true, margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 } });
  fs.writeFileSync(r.filePath, buf); return r.filePath;
});
/* اختيار ملفات Excel (سجل العقود السنوي) وقراءتها إلى صفوف؛ التحليل والتصحيح في الصفحة (importer.js) */
ipcMain.handle('ct:pickXlsx', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'اختر ملفات سجل العقود', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }] });
  if (r.canceled || !r.filePaths.length) return [];
  return r.filePaths.map(f => { try { return { fileName: path.basename(f), sheets: readXlsx(fs.readFileSync(f)).sheets }; } catch (e) { return { fileName: path.basename(f), error: e.message }; } });
});
ipcMain.handle('ct:print', () => new Promise(res => win.webContents.print({ printBackground: true }, ok => res(ok))));

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  store = createStore(resolveDataDir());
  try { store.backup(); } catch (e) { logError('backup: ' + e.message); }
  setInterval(() => { try { store.backup(); } catch (e) { logError('backup: ' + e.message); } }, 2 * 3600 * 1000);
  createWindow();
});
app.on('before-quit', () => { try { store && store.backup(); } catch (_) {} });
app.on('window-all-closed', () => app.quit());
