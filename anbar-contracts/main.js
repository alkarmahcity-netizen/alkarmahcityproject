'use strict';
/* نظام قسم العقود — ديوان محافظة الأنبار (Electron 22: آخر إصدار يعمل على Windows 7 و8، كالنظام الموحد).
   مجلد البيانات «بيانات-قسم-العقود» بجانب الملف التنفيذي (النسخة المحمولة)، وإلا في مجلد المستخدم. */
const { app, BrowserWindow, BrowserView, ipcMain, dialog, shell, Menu, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const createStore = require('./store');
const { readXlsx } = require('./xlsx-read');

const DATA_NAME = 'بيانات-قسم-العقود';
let win = null, store = null, lview = null, fstore = null, sys = 'ct', topPx = 64, closing = false;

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
/* المخاطبات نظام ثانٍ داخل نافذة البرنامج نفسها (كالنظام الموحد): صفحة مستقلة في BrowserView تحت شريط الأنظمة،
   تُنشأ عند أول فتح وتبقى حيّة عند الانتقال إلى العقود (لا يضيع كتاب مفتوح) */
function layout() {
  if (!win || win.isDestroyed() || !lview || sys !== 'lt') return;
  const b = win.getContentBounds(); lview.setBounds({ x: 0, y: topPx, width: b.width, height: Math.max(0, b.height - topPx) });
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
function showSystem(id, top) {
  if (!win || win.isDestroyed()) return sys;
  if (top > 0 && top < 400) topPx = Math.round(top);
  sys = id === 'lt' ? 'lt' : 'ct';
  if (sys === 'lt') { const v = ensureLetters(); win.setBrowserView(v); layout(); v.webContents.focus(); }
  else { win.setBrowserView(null); win.webContents.focus(); }
  win.webContents.send('ct:sys', sys);
  return sys;
}
ipcMain.handle('ct:system', (_e, id, top) => showSystem(id, +top));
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
ipcMain.on('lt:load', e => { try { e.returnValue = store.loadLetters(); } catch (err) { logError('lt:load ' + err.message); e.returnValue = null; } });
ipcMain.handle('lt:save', (_e, text) => { try { store.saveLetters(text); if (win && !win.isDestroyed()) win.webContents.send('lt:changed'); return true; } catch (err) { logError('lt:save ' + err.message); return false; } });
ipcMain.on('lt:saveSync', (e, text) => { try { store.saveLetters(text); e.returnValue = true; } catch (err) { logError('lt:saveSync ' + err.message); e.returnValue = false; } });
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
  let f = regDefault(); const pf = prefs().regFile;
  if (!process.env.CT_REG_FILE && !fs.existsSync(f) && pf && fs.existsSync(pf)) f = pf;
  if (pick) {
    const r = await dialog.showOpenDialog(win, { title: 'اختر سجل مشاريع النظام الموحد (registry.json)', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths.length) return null; f = r.filePaths[0];
    try { const p = prefs(); p.regFile = f; fs.writeFileSync(prefsFile(), JSON.stringify(p, null, 1)); } catch (_) {}
  }
  if (!fs.existsSync(f)) return { error: 'missing', file: f };
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8')), P = Array.isArray(j) ? j : Array.isArray(j && j.projects) ? j.projects : null;
    if (!P) return { error: 'الملف ليس سجل مشاريع (لا قائمة projects)', file: f };
    return { file: f, at: fs.statSync(f).mtime.toISOString().slice(0, 10), projects: P.filter(p => p && (p.name || p.contractNo)).map(p => { const o = {}; REG_KEYS.forEach(k => { if (p[k] != null && p[k] !== '') o[k] = p[k]; }); return o; }) };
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

ipcMain.handle('ct:print', () => new Promise(res => win.webContents.print({ printBackground: true }, ok => res(ok))));

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  store = createStore(resolveDataDir());
  fstore = require('./fontstore')({ ipcMain, dialog, app, dir: () => store.dir, win: () => win });
  try { store.backup(); } catch (e) { logError('backup: ' + e.message); }
  setInterval(() => { try { store.backup(); } catch (e) { logError('backup: ' + e.message); } }, 2 * 3600 * 1000);
  createWindow();
});
app.on('before-quit', () => { try { store && store.backup(); } catch (_) {} });
app.on('window-all-closed', () => app.quit());
