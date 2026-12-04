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
let win = null, store = null, lwin = null;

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
/* حفظ ملف: في الاختبار (CT_TEST_SAVE_DIR) يُكتب مباشرة دون نافذة الحفظ */
async function savePath(name, ext, label) {
  const base = String(name || 'تقرير').replace(/[\\/:*?"<>|]+/g, '-').replace(new RegExp('\\.' + ext + '$'), '') + '.' + ext;
  if (process.env.CT_TEST_SAVE_DIR) return path.join(process.env.CT_TEST_SAVE_DIR, base);
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), base), filters: [{ name: label, extensions: [ext] }] });
  return r.canceled || !r.filePath ? null : r.filePath;
}
ipcMain.handle('ct:pdf', async (_e, name, o) => {
  const f = await savePath(name, 'pdf', 'PDF'); if (!f) return null;
  const portrait = !!(o && o.portrait);   // نموذج العقد: الصفحات مقسّمة في الصفحة نفسها بقياس A4، فلا هوامش
  const buf = await win.webContents.printToPDF(portrait ? { pageSize: 'A4', landscape: false, printBackground: true, preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } }
    : { pageSize: 'A4', landscape: true, printBackground: true, margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 } });
  fs.writeFileSync(f, buf); return f;
});
ipcMain.handle('ct:saveBin', async (_e, name, bin) => {
  const ext = (/\.(\w+)$/.exec(String(name)) || [, 'bin'])[1];
  const f = await savePath(name, ext, ext === 'docx' ? 'Word' : ext); if (!f) return null;
  fs.writeFileSync(f, Buffer.from(bin)); return f;
});
/* اختيار ملفات Excel (سجل العقود السنوي) وقراءتها إلى صفوف؛ التحليل والتصحيح في الصفحة (importer.js) */
ipcMain.handle('ct:pickXlsx', async (_e, title) => {
  /* الاختبارات: CT_TEST_OPEN_FILE يحدد الملف بدل نافذة الاختيار (مثل CT_TEST_SAVE_DIR للحفظ) */
  const r = process.env.CT_TEST_OPEN_FILE ? { canceled: false, filePaths: [process.env.CT_TEST_OPEN_FILE] } : await dialog.showOpenDialog(win, { title: typeof title === 'string' && title ? title.slice(0, 80) : 'اختر ملفات سجل العقود', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }] });
  if (r.canceled || !r.filePaths.length) return [];
  return r.filePaths.map(f => { try { return { fileName: path.basename(f), sheets: readXlsx(fs.readFileSync(f)).sheets }; } catch (e) { return { fileName: path.basename(f), error: e.message }; } });
});
/* ---------------- المخاطبات والمطالعات (app/letters.html: برنامج مخاطبات النظام الموحد بترويسة قسم العقود) ---------------- */
const prefsFile = () => path.join(store.dir, 'prefs.json');
const prefs = () => { try { return JSON.parse(fs.readFileSync(prefsFile(), 'utf8')) || {}; } catch (_) { return {}; } };
function openLetters(then) {
  if (lwin && !lwin.isDestroyed()) { if (lwin.isMinimized()) lwin.restore(); lwin.focus(); if (then) then(lwin); return; }
  lwin = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600, show: false,
    title: 'المخاطبات والمطالعات — قسم العقود', icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'letters-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true }
  });
  lwin.setMenuBarVisibility(false);
  try { lwin.webContents.session.setSpellCheckerLanguages(['ar', 'en-US']); } catch (_) {}
  lwin.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  lwin.webContents.on('will-navigate', e => e.preventDefault());
  lwin.webContents.on('console-message', (_e, level, message, line, src) => { if (level >= 3) logError('letters: ' + message + ' (' + String(src).split('/').pop() + ':' + line + ')'); });
  lwin.webContents.on('context-menu', (_e, p) => {
    const items = (p.dictionarySuggestions || []).slice(0, 6).map(w => ({ label: w, click: () => lwin.webContents.replaceMisspelling(w) }));
    if (p.misspelledWord) items.push({ label: 'إضافة إلى القاموس', click: () => lwin.webContents.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: 'separator' });
    if (p.isEditable) items.push({ label: 'قص', role: 'cut' }, { label: 'نسخ', role: 'copy' }, { label: 'لصق', role: 'paste' }, { label: 'تحديد الكل', role: 'selectAll' });
    else if (p.selectionText) items.push({ label: 'نسخ', role: 'copy' });
    if (items.length) Menu.buildFromTemplate(items).popup({ window: lwin });
  });
  lwin.once('ready-to-show', () => { lwin.maximize(); lwin.show(); if (then) then(lwin); });
  lwin.on('closed', () => { lwin = null; if (win && !win.isDestroyed()) win.webContents.send('lt:changed'); });
  lwin.loadFile(path.join(__dirname, 'app', 'letters.html'));
}
const sender = e => (lwin && e.sender === lwin.webContents ? lwin : win);
ipcMain.handle('ct:letters', (_e, o) => {
  o = o || {};
  const run = js => w => w.webContents.executeJavaScript(js).catch(err => logError('letters-run: ' + err.message));
  if (o.newFor) openLetters(run('window.__ctNewLetter(' + JSON.stringify(o.newFor) + ')'));
  else if (o.open) openLetters(run('window.__ctOpen(' + JSON.stringify(String(o.open)) + ')'));
  else openLetters();
  return true;
});
ipcMain.handle('ct:lettersOf', (_e, id) => { try { return store.lettersOf(String(id)); } catch (_) { return []; } });
ipcMain.on('lt:load', e => { try { e.returnValue = store.loadLetters(); } catch (err) { logError('lt:load ' + err.message); e.returnValue = null; } });
ipcMain.handle('lt:save', (_e, text) => { try { store.saveLetters(text); if (win && !win.isDestroyed()) win.webContents.send('lt:changed'); return true; } catch (err) { logError('lt:save ' + err.message); return false; } });
ipcMain.on('lt:saveSync', (e, text) => { try { store.saveLetters(text); e.returnValue = true; } catch (err) { logError('lt:saveSync ' + err.message); e.returnValue = false; } });
ipcMain.on('lt:who', e => { e.returnValue = (prefs().who || {})[device()] || ''; });
ipcMain.handle('lt:setWho', (_e, n) => { const p = prefs(); p.who = Object.assign({}, p.who, { [device()]: String(n || '').slice(0, 80) }); fs.writeFileSync(prefsFile(), JSON.stringify(p, null, 1)); return true; });
ipcMain.on('lt:spellLangs', e => { try { e.returnValue = lwin ? lwin.webContents.session.getSpellCheckerLanguages() : []; } catch (_) { e.returnValue = []; } });
async function askSave(w, name, filters) {
  if (process.env.CT_TEST_SAVE_DIR) return path.join(process.env.CT_TEST_SAVE_DIR, name);
  const r = await dialog.showSaveDialog(w, { defaultPath: path.join(app.getPath('documents'), String(name || 'ملف').replace(/[\\/:*?"<>|]+/g, '_')), filters });
  return r.canceled || !r.filePath ? null : r.filePath;
}
ipcMain.handle('lt:saveFile', async (e, name, data) => {
  try { const ext = path.extname(String(name)).slice(1); const p = await askSave(sender(e), name, ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : []); if (!p) return 'cancel';
    fs.writeFileSync(p, typeof data === 'string' ? data : Buffer.from(data)); return { ok: true, path: p }; }
  catch (err) { return { ok: false, msg: err.message }; }
});
ipcMain.handle('lt:pdf', async (e, name) => {
  try { const p = await askSave(sender(e), name, [{ name: 'PDF', extensions: ['pdf'] }]); if (!p) return 'cancel';
    const buf = await e.sender.printToPDF({ printBackground: true, preferCSSPageSize: true, pageSize: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 } });
    fs.writeFileSync(p, buf); return { ok: true, path: p }; }
  catch (err) { return { ok: false, msg: err.message }; }
});
ipcMain.handle('lt:print', e => new Promise(res => e.sender.print({ printBackground: true, margins: { marginType: 'none' } }, ok => res(ok ? 'ok' : 'cancel'))));
ipcMain.handle('lt:openFile', async (_e, p) => { const err = await shell.openPath(String(p || '')); return err ? { ok: false, msg: err } : { ok: true }; });
ipcMain.handle('lt:showFile', (_e, p) => { shell.showItemInFolder(String(p || '')); return true; });

ipcMain.handle('ct:print', () => new Promise(res => win.webContents.print({ printBackground: true }, ok => res(ok))));

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  store = createStore(resolveDataDir());
  require('./fontstore')({ ipcMain, dialog, app, dir: () => store.dir, win: () => lwin || win });
  try { store.backup(); } catch (e) { logError('backup: ' + e.message); }
  setInterval(() => { try { store.backup(); } catch (e) { logError('backup: ' + e.message); } }, 2 * 3600 * 1000);
  createWindow();
});
app.on('before-quit', () => { try { store && store.backup(); } catch (_) {} });
app.on('window-all-closed', () => app.quit());
