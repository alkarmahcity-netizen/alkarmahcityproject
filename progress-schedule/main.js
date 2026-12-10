'use strict';
// برنامج جداول تقدم العمل — نافذة واحدة، ملفات المشاريع .psj (JSON) على الحاسبة، تصدير PDF و Excel
const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');

app.commandLine.appendSwitch('lang', 'en-GB');   // حقول التاريخ يوم/شهر/سنة
const APP_NAME = 'Engineering Hand Tools Tracking & Progress Schedule';
app.setName(APP_NAME);
// مجلد الإعدادات يبقى كما في الإصدارات السابقة (الملفات الأخيرة، الإعدادات الافتراضية)
app.setPath('userData', process.env.PS_USERDATA || path.join(app.getPath('appData'), 'جداول تقدم العمل'));
const EXT = 'psj';
/* لغة الواجهة (تضبطها النافذة) لعناوين نوافذ النظام */
let LANG = 'ar';
const TXT = {
  'دليل المستخدم': 'User guide',
  'حسابك للمشاهدة فقط: لا يمكنه حفظ الملفات': 'Your account is view-only: it cannot save files',
  'الحسابات منشأة مسبقاً': 'Accounts already exist', 'اسم المستخدم من 2 الى 32 حرفاً أو رقماً بلا مسافات': 'User name: 2 to 32 letters or digits, no spaces',
  'كلمة السر لا تقل عن 4 أحرف': 'The password must be at least 4 characters', 'محاولات خاطئة كثيرة: انتظر 30 ثانية ثم أعد المحاولة': 'Too many wrong attempts: wait 30 seconds and try again',
  'اسم المستخدم أو كلمة السر غير صحيحة': 'Wrong user name or password', 'هذا الحساب موقوف: راجع مدير النظام': 'This account is disabled: contact the administrator',
  'هذه العملية لمدير النظام فقط': 'Only the administrator can do this', 'صلاحية غير معروفة': 'Unknown role', 'المستخدم غير موجود': 'User not found',
  'اسم المستخدم مستعمل لحساب آخر': 'This user name is already used', 'لا بد من بقاء مدير نظام فعّال واحد على الأقل': 'At least one active administrator must remain',
  'لا يمكن حذف حسابك وأنت داخل به': 'You cannot delete the account you are signed in with', 'سجّل الدخول أولاً': 'Sign in first',
  'كلمة السر الحالية غير صحيحة': 'The current password is wrong', 'رمز الاسترجاع غير صحيح': 'Wrong recovery code', 'اكتب اسم مستخدم لحساب مدير النظام': 'Enter the user name of an administrator account',
  'استيراد الفقرات والكميات (Excel أو Word)': 'Import activities and quantities (Excel or Word)', 'لا توجد جداول في ملف Word.': 'There are no tables in the Word file.',
  'ملفات Word القديمة (.doc) غير مدعومة: افتح الملف في Word واحفظه بصيغة .docx ثم استورده.': 'Old Word files (.doc) are not supported: open the file in Word, save it as .docx, then import it.', 'تعذّر قراءة ملف Word: ': 'Could not read the Word file: ',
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
let auth = null;   // حسابات المستخدمين (تُفتح بعد جاهزية البرنامج)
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
    title: APP_NAME, icon: path.join(__dirname, 'build', 'icon.png'),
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

/* دليل المستخدم في نافذة مستقلة */
let helpWin = null;
ipcMain.handle('help:open', () => {
  const page = path.join(__dirname, 'app', 'guide', LANG === 'en' ? 'en.html' : 'index.html');
  if (helpWin && !helpWin.isDestroyed()) {
    if (helpWin.__page !== page) { helpWin.loadFile(page); helpWin.__page = page; helpWin.setTitle(T('دليل المستخدم')); }
    helpWin.focus(); return;
  }
  helpWin = new BrowserWindow({ width: 1100, height: 860, title: T('دليل المستخدم'), icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  helpWin.setMenu(null);
  helpWin.loadFile(page); helpWin.__page = page;
  helpWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
});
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
/* المستخدمون وكلمات السر */
const A = (fn) => (_e, arg) => { const r = fn(arg); if (r && r.error) r.error = T(r.error); return r; };
ipcMain.handle('auth:state', () => auth.state());
ipcMain.handle('auth:setup', A(o => auth.setup(o || {})));
ipcMain.handle('auth:login', A(o => auth.login(o || {})));
ipcMain.handle('auth:logout', () => auth.logout());
ipcMain.handle('auth:list', A(() => auth.list()));
ipcMain.handle('auth:save', A(o => auth.save(o || {})));
ipcMain.handle('auth:remove', A(u => auth.remove(u)));
ipcMain.handle('auth:password', A(o => auth.password(o || {})));
ipcMain.handle('auth:recover', A(o => auth.recover(o || {})));
ipcMain.handle('auth:newRecovery', A(() => auth.newRecovery()));

ipcMain.handle('file:save', async (_e, { path: f, data, as, suggest }) => {
  if (!auth.can('edit')) return { error: T('حسابك للمشاهدة فقط: لا يمكنه حفظ الملفات') };
  if (!f || as) {
    const r = await dialog.showSaveDialog(win, { title: T('حفظ جدول تقدم العمل'), filters: FILTERS(), defaultPath: (suggest || T('جدول تقدم العمل')).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80) + '.' + EXT });
    if (r.canceled || !r.filePath) return null;
    f = r.filePath;
  }
  const me = auth.current();
  const savedBy = { u: me.u, name: me.name, at: new Date().toISOString() };
  data = Object.assign({}, data, { savedBy });
  try { atomicWrite(f, JSON.stringify(data, null, 1)); addRecent(f); return { path: f, savedBy }; }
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
    const r = await dialog.showOpenDialog(win, { title: T('استيراد الفقرات والكميات (Excel أو Word)'), filters: [{ name: 'Excel / Word', extensions: ['xlsx', 'xls', 'csv', 'docx', 'doc'] }, { name: 'Excel', extensions: ['xlsx', 'xls', 'csv'] }, { name: 'Word', extensions: ['docx', 'doc'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    f = r.filePaths[0];
  }
  if (/\.doc$/i.test(f)) return { error: T('ملفات Word القديمة (.doc) غير مدعومة: افتح الملف في Word واحفظه بصيغة .docx ثم استورده.') };
  if (/\.docx$/i.test(f)) {
    try {
      const sheets = await require('./docx.js').readDocxTables(fs.readFileSync(f));
      if (!sheets.length) return { error: T('لا توجد جداول في ملف Word.') };
      return { sheets };
    } catch (e) { return { error: T('تعذّر قراءة ملف Word: ') + e.message }; }
  }
  try {
    const XLSX = require('xlsx');
    const wb = XLSX.readFile(f, { cellDates: true });
    return { sheets: wb.SheetNames.map(n => ({ name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }).map(r => r.map(v => v instanceof Date ? { date: v.toISOString() } : v)) })) };
  } catch (e) { return { error: T('تعذّر قراءة ملف Excel: ') + e.message }; }
});
/* كتابة ملف Excel منسّق (ExcelJS): ألوان المخطط الزمني، دمج الخلايا، الصور، اتجاه الورقة، إعداد الطباعة */
async function writeBook(file, sheets) {
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Engineering Hand Tools Tracking & Progress Schedule';
  const rtl = LANG !== 'en';
  const argb = h => 'FF' + String(h).replace('#', '').toUpperCase();
  const thin = { style: 'thin', color: { argb: 'FFB7C4D3' } };
  for (const s of sheets) {
    const head = s.head;
    const ws = wb.addWorksheet(String(s.name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), {
      views: [Object.assign({ rightToLeft: rtl, showGridLines: !s.report }, s.freeze ? { state: 'frozen', xSplit: s.freeze.c, ySplit: s.freeze.r } : head != null ? { state: 'frozen', ySplit: head + 1 } : {})],
      pageSetup: s.print ? { orientation: 'landscape', paperSize: 8, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } } : undefined
    });
    (s.cols || []).forEach((w, j) => { ws.getColumn(j + 1).width = w; });
    (s.rows || []).forEach((row, i) => {
      if (!row) return;
      const R = ws.getRow(i + 1);
      for (let j = 0; j < row.length; j++) { const v = row[j]; if (v !== '' && v != null) R.getCell(j + 1).value = v; }
    });
    Object.entries(s.rowH || {}).forEach(([r, h]) => { ws.getRow(+r + 1).height = h; });
    // التنسيق: تجميع خصائص كل خلية ثم تطبيقها مرة واحدة
    const acc = new Map();
    const add = (r, c, st) => { const k = r + ',' + c; acc.set(k, Object.assign(acc.get(k) || {}, st)); };
    if (head != null && !s.report) {
      const w = (s.rows[head] || []).length;
      for (let c = 0; c < w; c++) add(head, c, { fill: '#1f4e79', color: '#ffffff', bold: 1, h: 'center', wrap: 1, border: 1 });
    }
    for (const [r1, c1, r2, c2, st] of s.fmt || []) for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) add(r, c, st);
    for (const [k, st] of acc) {
      const [r, c] = k.split(',').map(Number);
      const cell = ws.getCell(r + 1, c + 1);
      if (st.fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(st.fill) } };
      if (st.bold || st.color || st.size) cell.font = { name: 'Arial', bold: !!st.bold, size: st.size || 10, color: st.color ? { argb: argb(st.color) } : undefined };
      cell.alignment = { vertical: 'middle', horizontal: st.h, wrapText: !!st.wrap, textRotation: st.rot || undefined, indent: st.indent || undefined, readingOrder: rtl ? 'rtl' : 'ltr' };
      if (st.border) cell.border = { top: thin, left: thin, bottom: thin, right: thin };
      if (st.nf) cell.numFmt = st.nf;
    }
    for (const [r1, c1, r2, c2] of s.merges || []) { try { ws.mergeCells(r1 + 1, c1 + 1, r2 + 1, c2 + 1); } catch (_) {} }
    for (const im of s.images || []) {
      const id = wb.addImage({ base64: im.png, extension: 'png' });
      ws.addImage(id, { tl: { col: im.c, row: im.r }, ext: { width: im.w, height: im.h } });
    }
  }
  await wb.xlsx.writeFile(file);
}
ipcMain.handle('xlsx:export', async (_e, { sheets, suggest, file }) => {
  if (!file) {
    const r = await dialog.showSaveDialog(win, { title: T('تصدير Excel'), filters: [{ name: 'Excel', extensions: ['xlsx'] }], defaultPath: (suggest || T('جدول تقدم العمل')).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80) + '.xlsx' });
    if (r.canceled || !r.filePath) return null;
    file = r.filePath;
  }
  try {
    await writeBook(file, sheets);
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
  app.whenReady().then(() => { auth = require('./auth.js').Auth(userFile('users.json')); createWindow(); });
  app.on('window-all-closed', () => app.quit());
}
