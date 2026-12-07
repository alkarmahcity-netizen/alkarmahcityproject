'use strict';
/* نظام قسم العقود — ديوان محافظة الأنبار (Electron 22: آخر إصدار يعمل على Windows 7 و8، كالنظام الموحد).
   مجلد البيانات «بيانات-قسم-العقود» بجانب الملف التنفيذي (النسخة المحمولة)، وإلا في مجلد المستخدم. */
const { app, BrowserWindow, BrowserView, ipcMain, dialog, shell, Menu, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const createStore = require('./store');
const { readXlsx } = require('./xlsx-read');
const CtSync = require('./ctsync');
const CMod = require('./app/committee');
const createBackup = require('./ctbackup');
const MopFetch = require('./mopfetch');
const BList = require('./app/blacklist');
const RegFetch = require('./regfetch');
const Reg = require('./app/registrar');

const DATA_NAME = 'بيانات-قسم-العقود';
let win = null, store = null, lview = null, fstore = null, sys = 'ct', topPx = 64, botPx = 0, closing = false, bk = null;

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
/* إعدادات هذه الحاسبة (لا تُزامن ولا تدخل النسخة الاحتياطية): المظهر، وفيديو البداية، ومجلد النسخة الخارجية، ووقت آخر نسخة */
const prefsFile = () => path.join(store.dir, 'prefs.json');
function prefs() { try { const p = JSON.parse(fs.readFileSync(prefsFile(), 'utf8')); return p && typeof p === 'object' ? p : {}; } catch (_) { return {}; } }
function setPrefs(o) { const p = Object.assign(prefs(), o); try { const t = prefsFile() + '.tmp'; fs.writeFileSync(t, JSON.stringify(p, null, 1)); fs.renameSync(t, prefsFile()); } catch (e) { logError('prefs: ' + e.message); } return p; }
const THEMES = ['navy', 'glass', 'olive', 'maroon', 'teal'];
/* فيديو البداية (كالنظام الموحد): يُعرض قبل الواجهة ما لم يُلغَ من خياره في الفيديو أو من الإعدادات */
const INTRO = path.join(__dirname, 'app', 'intro', 'intro.mp4');
const showIntro = () => { if (process.env.CT_FORCE_INTRO) return true; if (process.env.CT_NO_INTRO || process.env.CT_DATA_DIR) return false; try { return !prefs().introOff && fs.existsSync(INTRO); } catch (_) { return false; } };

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
  /* الواجهة تُحمَّل خلف فيديو البداية، وتظهر عند انتهائه أو تخطيه */
  let ready = false, introOver = !showIntro();
  const reveal = () => { if (ready && introOver && win && !win.isDestroyed() && !win.isVisible()) { win.maximize(); win.show(); } };
  win.once('ready-to-show', () => { ready = true; reveal(); });
  if (!introOver) {
    let B = { x: undefined, y: undefined, width: 1120, height: 630 }; try { const { screen } = require('electron'); B = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds; } catch (_) {}
    const iw = new BrowserWindow({ x: B.x, y: B.y, width: B.width, height: B.height, fullscreen: true, frame: false, resizable: false, show: false, backgroundColor: '#000000', title: 'نظام قسم العقود — محافظة الأنبار',
      icon: path.join(__dirname, 'build', 'icon.png'), webPreferences: { preload: path.join(__dirname, 'intro-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, autoplayPolicy: 'no-user-gesture-required' } });
    global.__introWin = iw;
    const finish = off => { if (introOver) return; introOver = true; if (off) setPrefs({ introOff: true });
      try { if (!iw.isDestroyed()) iw.close(); } catch (_) {} reveal(); };
    ipcMain.once('intro:done', (_e, off) => finish(off));
    iw.on('closed', () => finish(false));
    setTimeout(() => finish(false), 15000);   // احتياط: لا يتأخر البرنامج أكثر من 15 ثانية
    iw.once('ready-to-show', () => iw.show());
    iw.loadFile(path.join(__dirname, 'app', 'intro', 'intro.html')).catch(() => finish(false));
  }
  ['resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'].forEach(ev => win.on(ev, () => setTimeout(layout, 0)));
  /* الإغلاق: حفظ ما لم يُحفظ في المخاطبات (حفظها مؤجَّل لحظات بعد كل تعديل) قبل إغلاق النافذة */
  win.on('close', e => {
    if (closing || !lview || lview.webContents.isDestroyed()) return;
    e.preventDefault(); closing = true;
    Promise.race([lview.webContents.executeJavaScript("window.dispatchEvent(new Event('beforeunload'));1").catch(() => 0), new Promise(r => setTimeout(r, 2000))])
      .then(() => { try { win.setBrowserView(null); lview.webContents.destroy(); } catch (_) {} lview = null; win.close(); });
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
}

/* ---------------- واجهة الصفحة ---------------- */
/* ما تعرفه الواجهة من معرّفات (لتمييز ما حذفه المستخدم مما وصل بالمزامنة بعد آخر تحميل) */
const known = { ct: new Set(), pt: new Set(), lt: new Set() };
const ids = arr => new Set((arr || []).filter(r => r && r.id != null).map(r => String(r.id)));
ipcMain.on('ct:load', e => {
  try {
    const sc = readJ(path.join(store.dir, 'sync-config.json')) || {}, cmRemote = sc.mode === 'committee';
    const L = cmRemote ? { data: { records: [], parties: [] }, settings: null } : store.load();   // حاسبة اللجنة: لا بيانات محلية، كل شيء من حاسبة الخادم
    known.ct = ids(L.data.records); known.pt = ids(L.data.parties);
    e.returnValue = Object.assign(L, { dataDir: store.dir, user: user(), device: device(), version: app.getVersion(), sync: sync ? sync.get().mode : sc.mode || 'off', prefs: uiPrefs(), cmRemote, cmServer: cmRemote ? sc.server || '' : '' });
  }
  catch (err) { logError('load: ' + err.message); e.returnValue = { error: err.message }; }
});
/* الحفظ: الواجهة ترسل البيانات كاملة؛ لا يُمسح ما وصل من حاسبة أخرى ولا يُستبدل الأحدث بأقدم، والمحذوف يُسجَّل شاهدَ حذف للمزامنة */
ipcMain.handle('ct:save', (_e, data, auditEntry) => {
  try {
    const disk = store.load().data, R = CtSync.guard(disk.records, data && data.records, known.ct), P = CtSync.guard(disk.parties, data && data.parties, known.pt);
    store.saveData({ records: R.arr, parties: P.arr }); known.ct = ids(R.arr); known.pt = ids(P.arr);
    if (sync) { sync.tomb('ct', R.gone); sync.tomb('pt', P.gone); sync.changed(); }
    if (auditEntry) store.audit(Object.assign({ user: user(), device: device() }, auditEntry));
    if (R.kept || P.kept) setTimeout(() => pushData(['ct']), 50);   // في الواجهة نسخة أقدم: تُحدَّث
    return { ok: true };
  }
  catch (err) { logError('save: ' + err.message); return { ok: false, error: err.message }; }
});
ipcMain.handle('ct:saveSettings', (_e, s) => {
  try { store.saveSettings(Object.assign({}, s, { _at: Date.now() })); store.audit({ user: user(), device: device(), action: 'تعديل الإعدادات والقواعد' }); if (sync) sync.changed(); return { ok: true }; }
  catch (err) { return { ok: false, error: err.message }; }
});
ipcMain.handle('ct:audit', (_e, limit) => store.readAudit(limit));
ipcMain.handle('ct:openFolder', () => shell.openPath(store.dir));
/* ---------------- المظهر وفيديو البداية ---------------- */
/* المظهر الافتراضي «الزيتوني والذهبي» (0.35.1): يُطبَّق مرة واحدة على كل حاسبة، ثم يبقى ما يختاره المستخدم */
function uiPrefs() { let p = prefs(); if (p.themeV !== 2) p = setPrefs({ theme: 'olive', themeV: 2 }); return { theme: THEMES.includes(p.theme) ? p.theme : 'olive', introOff: !!p.introOff, introHas: fs.existsSync(INTRO), bkDir: p.bkDir || '', bkLast: p.bkLast || 0, bkLastFile: p.bkLastFile || '' }; }
ipcMain.handle('ct:prefs', (_e, o) => {
  if (o && typeof o === 'object') { const v = {}; if (THEMES.includes(o.theme)) v.theme = o.theme; if (typeof o.introOff === 'boolean') v.introOff = o.introOff; if (Object.keys(v).length) setPrefs(v); }
  return uiPrefs();
});
/* ---------------- النسخة الاحتياطية بملف واحد (ctbackup.js) ---------------- */
const bkName = full => { const d = new Date(), z = n => String(n).padStart(2, '0'); return bk.PREFIX + '_' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + (full ? '' : '_بلا-مرفقات'); };
const bkExtra = () => { const d = prefs().bkDir; return d ? [path.join(d, bk.LATEST)] : []; };
const bkMark = file => setPrefs({ bkLast: Date.now(), bkLastFile: file });
async function bkLatest() {
  const d = prefs().bkDir; if (!d) return null;
  try { const r = await bk.writeLatest(d); bkMark(r.file); return r; } catch (e) { logError('ext-backup: ' + e.message); return { error: e.message }; }
}
ipcMain.handle('ct:bkInfo', () => { try { return { list: bk.list(bkExtra()), parts: Object.fromEntries(Object.entries(bk.PARTS).map(([k, p]) => [k, p.label])), prefs: uiPrefs(), dir: store.dir }; } catch (e) { return { error: e.message }; } });
ipcMain.handle('ct:bkSave', async (_e, full) => {
  const f = await savePath(bkName(full !== false), 'zip', 'نسخة احتياطية'); if (!f) return null;
  const r = await bk.writeTo(f, { full: full !== false }); bkMark(f);
  store.audit({ user: user(), device: device(), action: 'نسخة احتياطية', detail: path.basename(f) + ' (' + Math.round(r.size / 1024) + ' ك.ب)' });
  return { file: f, size: r.size };
});
ipcMain.handle('ct:bkPick', async () => {
  const r = process.env.CT_TEST_OPEN_BK ? { canceled: false, filePaths: [process.env.CT_TEST_OPEN_BK] } : await dialog.showOpenDialog(win, { title: 'اختر ملف النسخة الاحتياطية', properties: ['openFile'], filters: [{ name: 'نسخة احتياطية', extensions: ['zip', 'json'] }] });
  return r.canceled || !r.filePaths.length ? null : 'file:' + r.filePaths[0];
});
ipcMain.handle('ct:bkInspect', (_e, src) => { try { return bk.inspect(src); } catch (e) { return { error: e.message }; } });
ipcMain.handle('ct:bkRestore', async (_e, src, parts) => {
  try {
    const r = await bk.restore(src, Array.isArray(parts) ? parts.map(String) : null);
    store.audit({ user: user(), device: device(), action: 'استرجاع نسخة احتياطية', detail: String(src).replace(/^(zip|file|day):/, '').split(/[\\/]/).pop() + ' ← ' + r.parts.map(k => bk.PARTS[k].label).join('، ') + ' (حُفظت قبله: ' + r.before + ')' });
    if (r.parts.some(k => ['data', 'settings'].includes(k))) pushData(['ct', 'pt', 'st']);
    if (r.parts.includes('letters')) reloadLetters();
    return r;
  } catch (e) { logError('restore: ' + e.message); return { error: e.message }; }
});
ipcMain.handle('ct:bkDir', async (_e, act) => {
  if (act === 'clear') { setPrefs({ bkDir: '' }); return uiPrefs(); }
  const d = process.env.CT_TEST_PICK_DIR || (await (async () => { const r = await dialog.showOpenDialog(win, { title: 'مجلد النسخة الاحتياطية الخارجية (قرص آخر، أو مجلد Google Drive)', properties: ['openDirectory', 'createDirectory'] }); return r.canceled || !r.filePaths.length ? null : r.filePaths[0]; })());
  if (!d) return null;
  setPrefs({ bkDir: d }); const r = await bkLatest(); return Object.assign(uiPrefs(), { wrote: r });
});
ipcMain.handle('ct:bkNow', async () => bkLatest());
ipcMain.handle('ct:bkOpen', () => shell.openPath(path.join(store.dir, 'backups')));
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
  const f = await savePath(name, ext, ext === 'docx' ? 'Word' : ext === 'xlsx' ? 'Excel' : ext); if (!f) return null;
  fs.writeFileSync(f, Buffer.from(bin)); return f;
});
/* اختيار ملفات Excel (سجل العقود السنوي) وقراءتها إلى صفوف؛ التحليل والتصحيح في الصفحة (importer.js) */
ipcMain.handle('ct:pickXlsx', async (_e, title, opt) => {
  /* الاختبارات: CT_TEST_OPEN_FILE يحدد الملف بدل نافذة الاختيار (مثل CT_TEST_SAVE_DIR للحفظ) */
  const r = process.env.CT_TEST_OPEN_FILE ? { canceled: false, filePaths: [process.env.CT_TEST_OPEN_FILE] } : await dialog.showOpenDialog(win, { title: typeof title === 'string' && title ? title.slice(0, 80) : 'اختر ملفات سجل العقود', properties: opt && opt.single ? ['openFile'] : ['openFile', 'multiSelections'], filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }] });
  if (r.canceled || !r.filePaths.length) return [];
  return r.filePaths.map(f => { try { return { fileName: path.basename(f), sheets: readXlsx(fs.readFileSync(f), { visibleOnly: !!(opt && opt.visibleOnly) }).sheets }; } catch (e) { return { fileName: path.basename(f), error: e.message }; } });
});
/* ---------------- مرفقات العقد (PDF): قرارات لجان الفتح والتحليل والمركزية ----------------
   تُنسخ إلى مجلد البيانات files/<المعرّف>.pdf، والسجل يحفظ اسمها وحجمها وتاريخ رفعها فقط */
const filesDir = () => { const d = path.join(store.dir, 'files'); fs.mkdirSync(d, { recursive: true }); return d; };
const fileOf = id => { if (!/^[a-z0-9-]{8,64}$/i.test(String(id || ''))) throw new Error('معرّف مرفق غير صحيح'); return path.join(filesDir(), id + '.pdf'); };
const MAX_PDF = 40 * 1024 * 1024;
/* خطوط مضافة من ملف (TTF/OTF) لنموذج العقد: تُنسخ إلى مجلد البيانات وتُحمَّل في البرنامج، فتظهر في المعاينة وPDF ولو لم تُثبَّت في Windows */
/* مجلد «خطوط» هو خزانة المخاطبات نفسها (fontstore.js)، فالخط المضاف يظهر في النافذتين. «fonts» مجلد الإصدارات 0.26 يُقرأ أيضاً */
const fontsDir = () => { const d = path.join(store.dir, 'خطوط'); fs.mkdirSync(d, { recursive: true }); return d; };
const oldFontsDir = () => path.join(store.dir, 'fonts');
const FONT_RE = /^[^\\/:*?"<>|]{1,120}\.(ttf|otf|ttc)$/i;
const FONT_MAGIC = b => ['\x00\x01\x00\x00', 'OTTO', 'true', 'ttcf'].includes(b.slice(0, 4).toString('latin1'));
const fontFiles = () => { const out = new Map(); for (const d of [oldFontsDir(), fontsDir()]) { try { fs.readdirSync(d).filter(f => FONT_RE.test(f)).forEach(f => out.set(f, path.join(d, f))); } catch (_) {} } return out; };
/* خطوط النظام الموحد: خزانة خطوطه (بيانات-النظام-الموحد\خطوط بجانب برنامجه)، والخطوط المضمَّنة في ملف برنامجه (build/fonts داخل app.asar)
   حين يكون مفتوحاً (يُفك البرنامج المحمول في مجلد المؤقت). تُنسخ كلها إلى خزانة هذا البرنامج، ويُختار مجلد النظام الموحد يدوياً إن لم يُعثر عليه */
const UNI_DATA = 'بيانات-النظام-الموحد';
function uniFontDirs(extra) {
  const c = [path.join(__dirname, 'fonts')];   // خطوط النظام الموحد المضمَّنة في ملف البرنامج نفسه
  if (process.env.CT_UNI_FONTS) c.push(process.env.CT_UNI_FONTS);
  const bases = [process.env.PORTABLE_EXECUTABLE_DIR, app.isPackaged ? path.dirname(app.getPath('exe')) : ''].filter(Boolean);
  bases.forEach(b => { c.push(path.join(b, UNI_DATA, 'خطوط')); try { fs.readdirSync(b).forEach(n => { if (/موحد|unified/i.test(n)) c.push(path.join(b, n, UNI_DATA, 'خطوط'), path.join(b, n, 'خطوط')); }); } catch (_) {} });
  if (!process.env.CT_UNI_FONTS) { try { const t = os.tmpdir(); fs.readdirSync(t).slice(0, 400).forEach(n => c.push(path.join(t, n, 'resources', 'app.asar', 'build', 'fonts'))); } catch (_) {} }
  if (extra) c.push(extra, path.join(extra, 'خطوط'), path.join(extra, UNI_DATA, 'خطوط'), path.join(extra, 'build', 'fonts'), path.join(extra, 'resources', 'app.asar', 'build', 'fonts'));
  return [...new Set(c)].filter(d => { try { return fs.statSync(d).isDirectory() && fs.readdirSync(d).some(f => FONT_RE.test(f)); } catch (_) { return false; } });
}
function copyUniFonts(extra) {
  const have = fontFiles(), dirs = uniFontDirs(extra), copied = [];
  for (const d of dirs) for (const f of fs.readdirSync(d).filter(x => FONT_RE.test(x))) {
    try { const src = path.join(d, f), st = fs.statSync(src); if (st.size > 30 * 1024 * 1024) continue;
      if (have.has(f) && fs.statSync(have.get(f)).size === st.size) continue;
      const b = fs.readFileSync(src); if (!FONT_MAGIC(b)) continue;
      fs.writeFileSync(path.join(fontsDir(), f), b); have.set(f, path.join(fontsDir(), f)); copied.push(f); } catch (_) {}
  }
  if (copied.length) store.audit({ user: user(), device: device(), action: 'نسخ خطوط النظام الموحد', detail: copied.join('، ') });
  return { dirs, copied, total: fontFiles().size };
}
ipcMain.handle('ct:fontsUni', async (_e, pick) => {
  let r = copyUniFonts();
  if (pick && !r.dirs.filter(d => d !== path.join(__dirname, 'fonts')).length && !r.copied.length) {
    const d = await dialog.showOpenDialog(win, { title: 'اختر مجلد النظام الموحد (الذي فيه برنامجه ومجلد «' + UNI_DATA + '»)، أو مجلد الخطوط', properties: ['openDirectory'] });
    if (!d.canceled && d.filePaths.length) r = copyUniFonts(d.filePaths[0]);
  }
  return r;
});
ipcMain.handle('ct:fontAdd', async () => {
  const r = process.env.CT_TEST_OPEN_FONT ? { canceled: false, filePaths: [process.env.CT_TEST_OPEN_FONT] } : await dialog.showOpenDialog(win, { title: 'اختر ملف الخط (TTF أو OTF)', properties: ['openFile'], filters: [{ name: 'خط', extensions: ['ttf', 'otf', 'ttc'] }] });
  if (r.canceled || !r.filePaths.length) return null;
  const src = r.filePaths[0], name = path.basename(src), st = fs.statSync(src);
  if (!FONT_RE.test(name)) return { error: 'الملف ليس خطاً (TTF أو OTF)' };
  if (st.size > 30 * 1024 * 1024) return { error: 'حجم ملف الخط أكبر من 30 ميغابايت' };
  const b = fs.readFileSync(src);
  if (!FONT_MAGIC(b)) return { error: 'الملف ليس خطاً صالحاً' };
  fs.writeFileSync(path.join(fontsDir(), name), b);
  store.audit({ user: user(), device: device(), action: 'إضافة خط', detail: name });
  return { file: name, b64: b.toString('base64') };
});
ipcMain.handle('ct:fontList', () => { try { return [...fontFiles()].map(([f, p]) => ({ file: f, b64: fs.readFileSync(p).toString('base64') })); } catch (_) { return []; } });
ipcMain.handle('ct:fontDel', (_e, f) => { if (typeof f !== 'string' || !FONT_RE.test(f) || f !== path.basename(f)) return false; try { [oldFontsDir(), fontsDir()].forEach(d => { const x = path.join(d, f); if (fs.existsSync(x)) fs.unlinkSync(x); }); store.audit({ user: user(), device: device(), action: 'حذف خط', detail: f }); return true; } catch (_) { return false; } });
ipcMain.handle('ct:attachPick', async (_e, title) => {
  const r = process.env.CT_TEST_OPEN_PDF ? { canceled: false, filePaths: [process.env.CT_TEST_OPEN_PDF] } : await dialog.showOpenDialog(win, { title: typeof title === 'string' && title ? title.slice(0, 80) : 'اختر ملف PDF', properties: ['openFile'], filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePaths.length) return null;
  const src = r.filePaths[0], st = fs.statSync(src);
  if (st.size > MAX_PDF) return { error: 'حجم الملف أكبر من 40 ميغابايت' };
  const fd = fs.openSync(src, 'r'), head = Buffer.alloc(5); fs.readSync(fd, head, 0, 5, 0); fs.closeSync(fd);
  if (head.toString('latin1') !== '%PDF-') return { error: 'الملف ليس PDF' };
  const id = require('crypto').randomUUID();
  fs.copyFileSync(src, fileOf(id));
  store.audit({ user: user(), device: device(), action: 'رفع مرفق PDF', detail: path.basename(src) });
  return { id, name: path.basename(src), size: st.size, date: new Date().toISOString().slice(0, 10) };
});
ipcMain.handle('ct:attachOpen', async (_e, id) => { const f = fileOf(id); if (!fs.existsSync(f)) return 'لم يصل بعد إلى هذه الحاسبة: يصل مع المزامنة من الحاسبة التي رُفع منها'; const e = await shell.openPath(f); return e || ''; });
ipcMain.handle('ct:attachSave', async (_e, id, name) => { const f = fileOf(id); if (!fs.existsSync(f)) return { missing: true }; const out = await savePath(name, 'pdf', 'PDF'); if (!out) return null; fs.copyFileSync(f, out); return out; });
ipcMain.handle('ct:attachHas', (_e, id) => { try { return fs.existsSync(fileOf(id)); } catch (_) { return false; } });
ipcMain.handle('ct:attachDel', (_e, id) => { try { const f = fileOf(id); if (fs.existsSync(f)) fs.unlinkSync(f); return true; } catch (_) { return false; } });
/* ---------------- المخاطبات والمطالعات (app/letters.html: برنامج مخاطبات النظام الموحد بترويسة قسم العقود) ---------------- */
/* المخاطبات نظام ثانٍ داخل نافذة البرنامج نفسها (كالنظام الموحد): صفحة مستقلة في BrowserView تحت شريط الأنظمة،
   تُنشأ عند أول فتح وتبقى حيّة عند الانتقال إلى العقود (لا يضيع كتاب مفتوح) */
function layout() {
  if (!win || win.isDestroyed() || !lview || sys !== 'lt') return;
  const b = win.getContentBounds(); lview.setBounds({ x: 0, y: topPx, width: b.width, height: Math.max(0, b.height - topPx - botPx) });   // يبقى التذييل ظاهراً تحت المخاطبات
}
function ensureLetters() {
  if (lview && !lview.webContents.isDestroyed()) return lview;
  lview = new BrowserView({ webPreferences: { preload: path.join(__dirname, 'letters-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true } });
  const wc = lview.webContents; global.__ctLetters = lview;   // للاختبارات
  try { wc.session.setSpellCheckerLanguages(['ar', 'en-US']); } catch (_) {}
  wc.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  wc.on('will-navigate', e => e.preventDefault());
  wc.on('console-message', (_e, level, message, line, src) => { if (level >= 3) logError('letters: ' + message + ' (' + String(src).split('/').pop() + ':' + line + ')'); });
  wc.on('render-process-gone', (_e, d) => { logError('letters render-process-gone: ' + (d && d.reason)); setTimeout(() => { try { if (!wc.isDestroyed()) wc.reload(); } catch (_) {} }, 1500); });
  wc.on('context-menu', (_e, p) => {
    const items = (p.dictionarySuggestions || []).slice(0, 6).map(w => ({ label: w, click: () => wc.replaceMisspelling(w) }));
    if (p.misspelledWord) items.push({ label: 'إضافة إلى القاموس', click: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: 'separator' });
    if (p.isEditable) items.push({ label: 'قص', role: 'cut' }, { label: 'نسخ', role: 'copy' }, { label: 'لصق', role: 'paste' }, { label: 'تحديد الكل', role: 'selectAll' });
    else if (p.selectionText) items.push({ label: 'نسخ', role: 'copy' });
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
  // window.print() لا تفتح نافذة الطباعة بثبات من داخل BrowserView: تُحوَّل إلى طباعة البرنامج (نسخة في نافذة مخفية)
  wc.on('dom-ready', () => { wc.executeJavaScript('if(window.desktop&&window.desktop.print){window.print=function(){return window.desktop.print();};}').catch(() => {}); });
  /* «☁ إصدار ورفع إلى Drive» (gdissue.js من النظام الموحد): يحجز رابطاً في Google Drive ويضعه في رمز QR ثم يرفع PDF الكتاب عليه */
  wc.on('did-finish-load', () => { try { wc.executeJavaScript(fs.readFileSync(path.join(__dirname, 'gdissue.js'), 'utf8').replace("'__SYS__'", "'lt'")).catch(err => logError('gdissue: ' + err.message)); } catch (err) { logError('gdissue: ' + err.message); } });
  lview.__ready = new Promise(res => wc.once('did-finish-load', () => setTimeout(res, 200)));
  wc.loadFile(path.join(__dirname, 'app', 'letters.html'));
  return lview;
}
function showSystem(id, top, bot) {
  if (!win || win.isDestroyed()) return sys;
  if (top > 0 && top < 400) topPx = Math.round(top);
  if (bot >= 0 && bot < 200) botPx = Math.round(bot);
  sys = id === 'lt' ? 'lt' : 'ct';
  if (sys === 'lt') { const v = ensureLetters(); win.setBrowserView(v); layout(); v.webContents.focus(); }
  else { win.setBrowserView(null); win.webContents.focus(); }
  win.webContents.send('ct:sys', sys);
  return sys;
}
ipcMain.handle('ct:system', (_e, id, top, bot) => showSystem(id, +top, +bot));
const sender = () => win;
ipcMain.handle('ct:letters', async (_e, o) => {
  o = o || {};
  showSystem('lt'); await lview.__ready;
  const run = js => lview.webContents.executeJavaScript(js).catch(err => logError('letters-run: ' + err.message));
  if (o.newFor) await run('window.__ctNewLetter(' + JSON.stringify(o.newFor) + ')');
  else if (o.open) await run('window.__ctOpen(' + JSON.stringify(String(o.open)) + ')');
  return true;
});
ipcMain.handle('ct:lettersOf', (_e, id) => { try { return store.lettersOf(String(id)); } catch (_) { return []; } });
ipcMain.on('lt:load', e => { try { const t = store.loadLetters(); try { known.lt = ids((JSON.parse(t || '{}') || {}).records); } catch (_) {} e.returnValue = t; } catch (err) { logError('lt:load ' + err.message); e.returnValue = null; } });
/* حفظ المخاطبات بالحماية نفسها (ما وصل من حاسبة أخرى يبقى، والمحذوف يُسجَّل للمزامنة) */
function saveLettersGuarded(text) {
  const d = JSON.parse(text); let kept = 0;
  if (d && Array.isArray(d.records)) {
    let disk = []; try { disk = (JSON.parse(store.loadLetters() || '{}') || {}).records || []; } catch (_) {}
    const G = CtSync.guard(disk, d.records, known.lt); d.records = G.arr; kept = G.kept; known.lt = ids(G.arr);
    if (sync) { sync.tomb('lt', G.gone); sync.changed(); }
    text = JSON.stringify(d);
  }
  store.saveLetters(text);
  if (kept) setTimeout(() => reloadLetters(), 50);
  return true;
}
ipcMain.handle('lt:save', (_e, text) => { try { saveLettersGuarded(text); if (win && !win.isDestroyed()) win.webContents.send('lt:changed'); return true; } catch (err) { logError('lt:save ' + err.message); return false; } });
ipcMain.on('lt:saveSync', (e, text) => { try { saveLettersGuarded(text); e.returnValue = true; } catch (err) { logError('lt:saveSync ' + err.message); e.returnValue = false; } });
ipcMain.on('lt:who', e => { e.returnValue = (prefs().who || {})[device()] || ''; });
ipcMain.handle('lt:setWho', (_e, n) => { const p = prefs(); p.who = Object.assign({}, p.who, { [device()]: String(n || '').slice(0, 80) }); fs.writeFileSync(prefsFile(), JSON.stringify(p, null, 1)); return true; });
ipcMain.on('lt:spellLangs', e => { try { e.returnValue = e.sender.session.getSpellCheckerLanguages(); } catch (_) { e.returnValue = []; } });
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
/* الطباعة من المخاطبات: نسخة الصفحة الجاهزة للطباعة (بلا سكربتات، وبالخطوط المحفوظة في البرنامج) في نافذة مخفية تُطبع منها،
   كما في النظام الموحد؛ وإن تعذّر ذلك تُطبع من الصفحة نفسها */
const PRINT_SNAP = `(()=>{const d=document.documentElement.cloneNode(true);d.querySelectorAll('script,noscript').forEach(s=>s.remove());
  const src=document.querySelectorAll('input,textarea,select'),dst=d.querySelectorAll('input,textarea,select');
  src.forEach((el,i)=>{const c=dst[i];if(!c)return;if(el.tagName==='TEXTAREA')c.textContent=el.value;else if(el.tagName==='SELECT'){[...c.options].forEach((o,k)=>{if(k===el.selectedIndex)o.setAttribute('selected','');else o.removeAttribute('selected');});}else if(el.type==='checkbox'||el.type==='radio'){if(el.checked)c.setAttribute('checked','');else c.removeAttribute('checked');}else c.setAttribute('value',el.value);});
  document.querySelectorAll('canvas').forEach((cv,i)=>{const c=d.querySelectorAll('canvas')[i];try{if(c){const im=document.createElement('img');im.src=cv.toDataURL();im.style.cssText=cv.style.cssText;im.className=cv.className;c.replaceWith(im);}}catch(_){}});
  const h=d.querySelector('head');if(h){const b=document.createElement('base');b.href=location.href;h.insertBefore(b,h.firstChild);}
  return '<!doctype html>'+d.outerHTML;})()`;
async function printViaWindow(sender) {
  let html = await sender.executeJavaScript(PRINT_SNAP, true);
  let fonts = []; try { fonts = fstore && fstore.savedFonts ? fstore.savedFonts() : []; } catch (_) {}
  const low = html.toLowerCase(); fonts = fonts.filter(f => f && f.family && f.buf && low.includes(String(f.family).toLowerCase()));
  if (fonts.length) html = html.replace(/<head([^>]*)>/i, m => m + '<style>' + fonts.map(f => `@font-face{font-family:'${String(f.family).replace(/['"\\<>]/g, '')}';src:url(data:${/\.otf$/i.test(f.file || '') ? 'font/otf' : 'font/ttf'};base64,${Buffer.from(f.buf).toString('base64')});font-weight:${+f.weight || 400};font-style:${f.italic ? 'italic' : 'normal'}}`).join('') + '</style>');
  const tmp = path.join(app.getPath('temp'), 'ct-print-' + Date.now() + '.html'); fs.writeFileSync(tmp, html, 'utf8');
  const w = new BrowserWindow({ show: false, width: 900, height: 1200, skipTaskbar: true, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, javascript: true } });
  try {
    await w.loadFile(tmp);
    await w.webContents.executeJavaScript('(async()=>{try{const L=[];document.fonts.forEach(f=>{if(f.status!=="loaded")L.push(f.load().catch(()=>0));});await Promise.race([Promise.all(L),new Promise(r=>setTimeout(r,8000))]);await Promise.all([...document.images].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r;})));}catch(_){}return 1})()', true).catch(() => {});
    return await new Promise(res => w.webContents.print({ silent: false, printBackground: true, margins: { marginType: 'none' } }, (ok, why) => res(ok ? 'ok' : (/cancel/i.test(why || '') ? 'cancel' : 'error:' + (why || '')))));
  } finally { setTimeout(() => { try { w.destroy(); } catch (_) {} try { fs.unlinkSync(tmp); } catch (_) {} }, 120000); }   // تبقى دقيقتين حتى تصل المهمة إلى الطابعة
}
ipcMain.handle('lt:print', async e => {
  try { const r = await printViaWindow(e.sender); if (!String(r).startsWith('error')) return r; logError('print-window: ' + r); } catch (err) { logError('print-window: ' + err.message); }
  return new Promise(res => e.sender.print({ printBackground: true, margins: { marginType: 'none' } }, ok => res(ok ? 'ok' : 'cancel')));
});
ipcMain.handle('lt:openFile', async (_e, p) => { const err = await shell.openPath(String(p || '')); return err ? { ok: false, msg: err } : { ok: true }; });
ipcMain.handle('lt:showFile', (_e, p) => { shell.showItemInFolder(String(p || '')); return true; });

/* ---------------- مشاريع النظام الموحد ----------------
   سجل المشاريع المشترك الذي يكتبه النظام الموحد (الموقف العام): %LOCALAPPDATA%\\AnbarProjects\\registry.json على الحاسبة نفسها،
   أو نسخة منه يختارها المستخدم (تُحفظ في prefs). يُقرأ فقط ولا يُكتب */
const regDefault = () => process.env.CT_REG_FILE || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'AnbarProjects', 'registry.json');
const REG_KEYS = ['fileNo', 'name', 'contractor', 'contractNo', 'year', 'district', 'fund', 'orig', 'total', 'start', 'dur', 'totalDays', 'planEnd', 'actualEnd', 'planPct', 'actualPct', 'status'];
ipcMain.handle('ct:registry', async (_e, pick) => {
  /* المصدر: سجل النظام الموحد على الحاسبة نفسها، وإلا السجل الواصل من القسم الهندسي (مجلد التبادل أو المزامنة)، وإلا الملف المختار */
  let f = regDefault(); const pf = prefs().regFile, ef = engFile();
  if (!process.env.CT_REG_FILE && !fs.existsSync(f)) f = fs.existsSync(ef) ? ef : pf && fs.existsSync(pf) ? pf : f;
  if (pick) {
    const r = await dialog.showOpenDialog(win, { title: 'اختر سجل مشاريع النظام الموحد (registry.json)', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths.length) return null; f = r.filePaths[0];
    try { const p = prefs(); p.regFile = f; fs.writeFileSync(prefsFile(), JSON.stringify(p, null, 1)); } catch (_) {}
  }
  if (!fs.existsSync(f)) return { error: 'missing', file: f };
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8')), P = Array.isArray(j) ? j : Array.isArray(j && j.projects) ? j.projects : null; if (f === ef && j && j.at) f = f + ' (من القسم الهندسي ' + new Date(j.at).toISOString().slice(0, 16).replace('T', ' ') + ')';
    if (!P) return { error: 'الملف ليس سجل مشاريع (لا قائمة projects)', file: f };
    return { file: f, at: (fs.existsSync(f) ? fs.statSync(f) : fs.statSync(ef)).mtime.toISOString().slice(0, 10), projects: P.filter(p => p && (p.name || p.contractNo)).map(p => { const o = {}; REG_KEYS.forEach(k => { if (p[k] != null && p[k] !== '') o[k] = p[k]; }); return o; }) };
  } catch (err) { return { error: err.message, file: f }; }
});

/* ---------------- Google Drive لبريد القسم (gdrive.js من النظام الموحد) ----------------
   الربط مرة واحدة (معرّف تطبيق Google Cloud ثم تسجيل الدخول، أو «رمز إعداد Drive» من حاسبة مربوطة كالموحد).
   الإصدار: رابط ثابت يُحجز ← يوضع في رمز QR ← يُنشأ PDF المستند ويُرفع على الرابط نفسه، فيفتح الرمز المطبوع الملف نفسه عند الجميع */
let gd = null;
const gdEnsure = () => (gd = gd || require('./gdrive')({ file: () => path.join(store.dir, 'gdrive-config.json'), safeStorage, net: process.env.CT_GD_NODE ? null : require('electron').net,
  openExternal: u => { if (process.env.UNI_GD_AUTH && /^http:\/\/127\.0\.0\.1:/.test(u)) require('http').get(u, r => r.resume()).on('error', () => {}); else shell.openExternal(u); }, log: m => logError('gdrive: ' + m) }));
const GD_FOLDERS = { lt: 'المخاطبات والمطالعات — قسم العقود', ct: 'العقود — قسم العقود' };
const gdSys = e => (lview && !lview.webContents.isDestroyed() && e.sender === lview.webContents ? 'lt' : win && e.sender === win.webContents ? 'ct' : '');
const gdWrap = f => async (e, ...a) => { if (!gdSys(e)) return { error: 'غير مسموح' }; try { return await f(e, ...a); } catch (err) { return { error: String(err.message || err) }; } };
ipcMain.handle('gd:status', gdWrap(() => gdEnsure().status()));
ipcMain.handle('gd:setApp', gdWrap((_e, id, sec) => gdEnsure().setApp(id, sec)));
ipcMain.handle('gd:connect', gdWrap(async (_e, hint) => { const r = await gdEnsure().connect(hint); if (r && r.ok) store.audit({ user: user(), device: device(), action: 'ربط Google Drive', detail: r.email || '' }); return r; }));
ipcMain.handle('gd:disconnect', gdWrap(() => gdEnsure().disconnect()));
ipcMain.handle('gd:exportSetup', gdWrap(() => gdEnsure().exportSetup()));
ipcMain.handle('gd:importSetup', gdWrap((_e, code) => gdEnsure().importSetup(code)));
ipcMain.handle('gd:reserve', gdWrap((e, name) => gdEnsure().reserve(name, GD_FOLDERS[gdSys(e)])));
ipcMain.handle('gd:owns', async (e, id) => (gdSys(e) ? gdEnsure().owns(id) : false));
/* الرفع: PDF الصفحة التي طلبت الرفع (الكتاب في المخاطبات، أو نموذج العقد بوضع الطباعة) */
ipcMain.handle('gd:upload', gdWrap(async (e, id, name) => {
  const buf = await e.sender.printToPDF({ printBackground: true, preferCSSPageSize: true, pageSize: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 } });
  const r = await gdEnsure().upload(id, buf, name);
  store.audit({ user: user(), device: device(), action: 'رفع إلى Google Drive', detail: (name || id) + ' (' + Math.round(buf.length / 1024) + ' ك.ب)' });
  return Object.assign({}, r, { kb: Math.round(buf.length / 1024) });
}));


/* ---------------- المزامنة بين حاسبات القسم والتبادل مع القسم الهندسي (ctsync.js) ---------------- */
let sync = null;
const engFile = () => path.join(store.dir, 'Engineering-Registry.json');
const readJ = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return null; } };
function lettersObj() { try { return JSON.parse(store.loadLetters() || 'null'); } catch (_) { return null; } }
const SETS = {
  ct: { get: () => store.load().data.records, put: arr => { const d = store.load().data; store.saveData({ records: arr, parties: d.parties }); } },
  pt: { get: () => store.load().data.parties, put: arr => { const d = store.load().data; store.saveData({ records: d.records, parties: arr }); } },
  lt: { get: () => (lettersObj() || {}).records || [], put: arr => { const o = lettersObj() || { app: 'anbar-letters', version: 1, settings: {} }; o.records = arr; store.saveLetters(JSON.stringify(o)); } },
  st: { get: () => { const s = store.load().settings; return s ? [{ id: 'rules', updated: +s._at || 0, data: s }] : []; }, put: arr => { const r = arr.find(x => x && x.id === 'rules'); if (r && r.data) store.saveSettings(Object.assign({}, r.data, { _at: r.updated })); } },
  eng: { get: () => { const j = readJ(engFile()); return j ? [Object.assign({ id: 'registry', updated: +j.at || 0 }, j)] : []; }, put: arr => { const r = arr.find(x => x && x.id === 'registry'); if (r) fs.writeFileSync(engFile(), JSON.stringify(r)); } }
};
/* ملخص العقود للقسم الهندسي (Contracts-Export.json في مجلد التبادل): ما يحتاجه الموقف من العقد، مربوطاً برقم الاضبارة */
function exportText() {
  const C = require('./app/core'), D = store.load(), T = C.todayISO(), P = new Map(D.data.parties.map(p => [p.id, p.name]));
  const L = D.data.records.filter(c => c && !c.demo).map(c => {
    const s = C.linkSummary(c, null, T), perf = (c.guarantees || []).filter(g => g.type === 'performance' && !['released', 'liquidated'].includes(g.status)).sort((a, b) => (a.expiryDate || '') < (b.expiryDate || '') ? 1 : -1)[0], doc = C.Sbd.docOf(c);
    return Object.assign(s, { id: c.id, title: c.title || '', contractor: P.get(c.supplierId) || c.supplierName || '', type: c.type || '', amount: C.num(c.amount) || '', duration: C.num(c.duration) || '', currentDuration: C.currentDuration(c) || '',
      awardDate: (c.award || {}).date || '', signDate: c.signDate || '', startDate: C.startOf(c) || '', prelimDate: c.prelimDate || '', finalDate: c.finalDate || '', maintenanceMonths: c.maintenanceMonths || '',
      sbd: doc ? C.Sbd.DOCS[doc].short : '', perfExpiry: perf ? perf.expiryDate || '' : '', perfAmount: perf ? C.num(perf.amount) || '' : '', projectFileNo: (c.link || {}).fileNo || '', updated: c.updated || 0 });
  });
  return JSON.stringify({ app: 'anbar-contracts', kind: 'contracts-export', version: 1, from: (sync && (sync.get() || {}).name) || device(), at: Date.now(), contracts: L }, null, 1);
}
function importRegistry(text, mtime) {
  const j = JSON.parse(text), P = Array.isArray(j) ? j : j && j.projects; if (!Array.isArray(P)) return false;
  const old = readJ(engFile()); if (old && +old.at >= mtime) return false;
  fs.writeFileSync(engFile(), JSON.stringify({ at: Math.round(mtime), from: 'مجلد التبادل', projects: P }));
  store.audit({ user: user(), device: device(), action: 'سجل مشاريع القسم الهندسي', detail: P.length + ' مشروعاً من مجلد التبادل' });
  return true;
}
/* ما وصل بالمزامنة يُرسل إلى الواجهة (العقود) ويُعاد تحميل المخاطبات */
function pushData(list) {
  if (!win || win.isDestroyed()) return;
  try { const L = store.load(); known.ct = ids(L.data.records); known.pt = ids(L.data.parties); win.webContents.send('ct:synced', { data: L.data, settings: L.settings, sets: list }); } catch (e) { logError('push: ' + e.message); }
}
function reloadLetters() {
  try { known.lt = ids((lettersObj() || {}).records); } catch (_) {}
  if (lview && !lview.webContents.isDestroyed()) lview.webContents.executeJavaScript('window.__syncReload&&window.__syncReload()').catch(() => {});
  if (win && !win.isDestroyed()) win.webContents.send('lt:changed');
}
function syncApplied(list) {
  if (list.some(x => x !== 'lt')) pushData(list);
  if (list.includes('lt')) reloadLetters();
}
ipcMain.handle('ct:syncGet', () => (sync ? Object.assign(sync.get(), { state: sync.state(), modes: CtSync.MODES }) : null));
ipcMain.handle('ct:syncSet', (_e, c) => { const r = sync.set(c); store.audit({ user: user(), device: device(), action: 'إعداد المزامنة', detail: CtSync.MODES[r.mode] + (r.xdir ? ' · مجلد التبادل' : '') }); return r; });
ipcMain.handle('ct:syncNow', async () => { await sync.now(); return sync.state(); });
/* حاسبة اللجنة ← حاسبة الخادم (pull: مناقصات الرمز، push: حفظ المسودة أو تسليمها) */
ipcMain.handle('ct:cmCall', async (_e, code, op, payload) => { try { return await sync.cmCall(String(code || ''), op === 'push' ? 'push' : 'pull', payload || {}); } catch (err) { return { ok: false, error: err.message }; } });
/* حاسبة الخادم تخدم اللجان بقواعد committee.js نفسها */
const committeeCtx = {
  codes: () => CMod.codes(store.load().data.records),
  pull: code => ({ items: CMod.find(store.load().data.records, code).map(x => Object.assign(CMod.view(x.c, x.k), { _k: x.k })), name: (sync && sync.get().name) || device() }),
  push: (code, p) => {
    const d = store.load().data, hit = CMod.find(d.records, code).find(x => x.c.id === p.cid && x.k === p.k);
    if (!hit) return { ok: false, error: 'المناقصة ليست ضمن هذا الرمز' };
    const r = CMod.apply(hit.c, p.k, p.draft, p.action, p.who, Date.now()); if (!r.ok) return r;
    hit.c.updated = Date.now(); store.saveData(d);
    store.audit({ user: 'لجنة: ' + String(p.who || '').slice(0, 80), device: 'حاسبة لجنة', action: (p.action === 'submit' ? 'تسليم ' : 'حفظ مسودة ') + CMod.MINUTE[p.k], fileNo: hit.c.fileNo, detail: hit.c.title || '' });
    if (sync) sync.changed(); pushData(['ct']);
    return { ok: true, item: Object.assign(CMod.view(hit.c, p.k), { _k: p.k }) };
  }
};
ipcMain.handle('ct:syncDiscover', (_e, k) => sync.discover(String(k || '')));
ipcMain.handle('ct:pickFolder', async (_e, title) => {
  if (process.env.CT_TEST_PICK_DIR) return process.env.CT_TEST_PICK_DIR;
  const r = await dialog.showOpenDialog(win, { title: String(title || 'اختر المجلد').slice(0, 80), properties: ['openDirectory', 'createDirectory'] });
  return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
});

/* القائمة السوداء والمتلكئة من منصة وزارة التخطيط: تُفتح صفحات القوائم في نافذة مخفية وتُقرأ جداولها.
   CT_MOP_URLS (للاختبارات): { مفتاح: رابط } بدل روابط المنصة */
let mopBusy = false;
ipcMain.handle('ct:mopFetch', async (e, keys) => {
  if (mopBusy) return { error: 'الجلب جارٍ بالفعل' };
  mopBusy = true;
  try {
    const all = process.env.CT_MOP_URLS ? JSON.parse(process.env.CT_MOP_URLS) : Object.fromEntries(Object.keys(BList.LISTS).map(k => [k, BList.urlOf(k)]));
    const want = Array.isArray(keys) && keys.length ? keys.filter(k => all[k]) : Object.keys(all);
    const urls = Object.fromEntries(want.map(k => [k, all[k]]));
    const lists = await MopFetch.fetchLists(BrowserWindow, urls, (k, st, r) => { try { e.sender.send('ct:mopProg', k, st, r ? (r.rows || []).length : 0, r ? r.error || '' : ''); } catch (_) {} });
    store.audit({ user: user(), device: device(), action: 'جلب قوائم وزارة التخطيط', detail: Object.entries(lists).map(([k, v]) => k + ': ' + (v.error ? 'خطأ' : (v.rows || []).length)).join('، ') });
    return { lists, at: new Date().toISOString() };
  } catch (err) { return { error: err.message }; } finally { mopBusy = false; }
});
/* دائرة تسجيل الشركات: بحث لشركة أو أكثر. jobs: [{ id, term, kinds }]. CT_REG_URLS (للاختبارات): { نوع: رابط } */
let regBusy = false, regStop = false;
ipcMain.handle('ct:regSearch', async (e, jobs, opts) => {
  if (regBusy) return { error: 'بحث آخر جارٍ' };
  if (!Array.isArray(jobs) || !jobs.length) return { results: [] };
  regBusy = true; regStop = false;
  try {
    const urls = process.env.CT_REG_URLS ? JSON.parse(process.env.CT_REG_URLS) : Object.fromEntries(Object.keys(Reg.KINDS).map(k => [k, Reg.urlOf(k)]));
    const J = jobs.slice(0, 500).map(j => ({ id: String(j.id || ''), term: String(j.term || '').slice(0, 120), kinds: (Array.isArray(j.kinds) ? j.kinds : Reg.QUICK).filter(k => urls[k]) })).filter(j => j.term.trim().length >= 2);
    const results = await RegFetch.search(BrowserWindow, J, urls, (id, k, st, n, err) => { try { e.sender.send('ct:regProg', id, k, st, n, err || ''); } catch (_) {} }, { shouldStop: () => regStop, gap: process.env.CT_REG_URLS ? 0 : (opts && opts.gap) });
    store.audit({ user: user(), device: device(), action: 'استعلام مسجل الشركات', detail: J.length === 1 ? J[0].term : J.length + ' شركة' });
    return { results, at: new Date().toISOString(), stopped: regStop };
  } catch (err) { return { error: err.message }; } finally { regBusy = false; }
});
ipcMain.handle('ct:regStop', () => { regStop = true; return true; });
ipcMain.handle('ct:print', () => new Promise(res => win.webContents.print({ printBackground: true }, ok => res(ok))));

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  store = createStore(resolveDataDir());
  fstore = require('./fontstore')({ ipcMain, dialog, app, dir: () => store.dir, win: () => win });
  bk = createBackup({ dir: () => store.dir, version: app.getVersion(), device });
  /* نسخة يومية: ملفات JSON (كما كانت) ونسخة ZIP واحدة بلا المرفقات، والنسخة الخارجية «الأحدث» إن حُدد مجلدها؛ وتتجدد كل ساعتين */
  const backupAll = () => { try { store.backup(); } catch (e) { logError('backup: ' + e.message); } bk.daily().catch(e => logError('daily-zip: ' + e.message)); bkLatest(); };
  setTimeout(backupAll, 8000);
  setInterval(backupAll, 2 * 3600 * 1000);
  createWindow();
  sync = CtSync.createSync({ dir: () => store.dir, version: app.getVersion(), sets: SETS,
    files: { dir: filesDir, wanted: () => store.load().data.records.flatMap(r => Object.values(r.files || {}).map(f => f && f.id).filter(Boolean)) }, applied: syncApplied, exportText, importRegistry, committee: committeeCtx, log: m => logError('sync: ' + m) });
  sync.onState(st => { if (win && !win.isDestroyed()) win.webContents.send('ct:syncState', st); });
  sync.init();
});
app.on('before-quit', () => { try { sync && sync.stop(); } catch (_) {} try { store && store.backup(); } catch (_) {} });
app.on('window-all-closed', () => app.quit());
