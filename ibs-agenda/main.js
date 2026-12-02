'use strict';
/* لوحة مشاريع IBS — البرنامج الرئيسي (Electron)
   البيانات تُحفظ بجانب البرنامج في «بيانات-لوحة-المشاريع» (النسخة المحمولة) فتنتقل معه إلى أي حاسبة. */
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, safeStorage, session } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os'), https = require('https');
const { renderHTML, renderBrochure, footerTemplate, qrLink, itemQrLinks } = require('./render');
const QRCode = require('qrcode');
const { buildDocx } = require('./docx-export');
const TR = require('./translate');
const AI = require('./ai-translate');
const Templates = require('./templates');

const DATA_DIR = (() => {
  if (process.env.IBS_DATA_DIR) { fs.mkdirSync(process.env.IBS_DATA_DIR, { recursive: true }); return process.env.IBS_DATA_DIR; }
  const base = process.env.PORTABLE_EXECUTABLE_DIR || (app.isPackaged ? path.dirname(process.execPath) : null);
  const want = base ? path.join(base, 'بيانات-لوحة-المشاريع') : path.join(app.getPath('userData'), 'data');
  try { fs.mkdirSync(want, { recursive: true }); fs.accessSync(want, fs.constants.W_OK); return want; }
  catch (_) { const d = path.join(app.getPath('userData'), 'data'); fs.mkdirSync(d, { recursive: true }); return d; }
})();
const PROJ = path.join(DATA_DIR, 'projects'), UFONTS = path.join(DATA_DIR, 'fonts'), IMAGES = path.join(DATA_DIR, 'images'), SETTINGS = path.join(DATA_DIR, 'settings.json');
fs.mkdirSync(PROJ, { recursive: true }); fs.mkdirSync(UFONTS, { recursive: true }); fs.mkdirSync(IMAGES, { recursive: true });
const BUNDLED = path.join(__dirname, 'fonts');
const FAMILY_OF = { NotoNaskhArabic: 'Noto Naskh Arabic', Cairo: 'Cairo', Tajawal: 'Tajawal', Amiri: 'Amiri' };

let win;
function createWindow() {
  win = new BrowserWindow({ width: 1440, height: 900, minWidth: 1000, minHeight: 640, title: 'لوحة مشاريع IBS', backgroundColor: '#0E2744', show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F12' || (i.control && i.shift && i.key.toLowerCase() === 'i')) win.webContents.toggleDevTools();
  });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

/* ===== المشاريع (الأجندات) ===== */
const safeId = id => String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
const pfile = id => path.join(PROJ, safeId(id) + '.json');
const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function readJSON(f, dflt) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return dflt; } }
function writeJSON(f, v) { const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(v, null, 1)); fs.renameSync(tmp, f); }
function summary(d) {
  let n = 0, spk = 0;
  for (const s of d.sections || []) for (const b of s.blocks || []) if (b.type !== 'sector') { n++; for (const g of b.groups || []) spk += (g.entries || []).length; }
  return { id: d.id, name: d.name, updated: d.updated, created: d.created, lang: d.lang, header: d.header, band: d.band, sessions: n, people: spk, sections: (d.sections || []).length, color: d.cardColor || '' };
}
ipcMain.handle('projects:list', () => fs.readdirSync(PROJ).filter(f => f.endsWith('.json')).map(f => readJSON(path.join(PROJ, f), null)).filter(Boolean).map(summary).sort((a, b) => (b.updated || 0) - (a.updated || 0)));
ipcMain.handle('projects:get', (_e, id) => readJSON(pfile(id), null));
ipcMain.handle('projects:save', (_e, doc) => {
  if (!doc.id) { doc.id = newId(); doc.created = Date.now(); }
  doc.updated = Date.now(); writeJSON(pfile(doc.id), doc); return { id: doc.id, updated: doc.updated };
});
ipcMain.handle('projects:delete', (_e, id) => {
  const f = pfile(id); if (!fs.existsSync(f)) return false;
  // لا يُحذف نهائياً: يُنقل إلى «محذوفات» ليمكن استرجاعه
  const trash = path.join(DATA_DIR, 'محذوفات'); fs.mkdirSync(trash, { recursive: true });
  fs.renameSync(f, path.join(trash, safeId(id) + '-' + Date.now() + '.json')); return true;
});
ipcMain.handle('projects:create', (_e, tplId) => {
  const t = Templates.TEMPLATES.find(x => x.id === tplId) || Templates.TEMPLATES[2];
  const d = t.make(); d.id = newId(); d.created = d.updated = Date.now(); writeJSON(pfile(d.id), d); return d.id;
});
ipcMain.handle('projects:duplicate', (_e, id) => {
  const d = readJSON(pfile(id), null); if (!d) return null;
  d.id = newId(); d.name = (d.name || '') + ' (نسخة)'; d.created = d.updated = Date.now(); writeJSON(pfile(d.id), d); return d.id;
});
ipcMain.handle('projects:export', async (_e, doc) => {
  const r = await dialog.showSaveDialog(win, { title: 'تصدير نسخة من الأجندة', defaultPath: fileBase(doc) + '.ibs.json', filters: [{ name: 'أجندة IBS', extensions: ['json'] }] });
  if (r.canceled) return null;
  const out = JSON.parse(JSON.stringify(doc)); out._images = {};
  const names = ['cover', 'logo'].map(k => out.brochure && out.brochure[k]).concat(((out.brochure || {}).sponsors || []).map(x => x.logo));
  for (const n of names) if (n && fs.existsSync(imgPath(n))) out._images[n] = fs.readFileSync(imgPath(n)).toString('base64');
  writeJSON(r.filePath, out); return r.filePath;
});
ipcMain.handle('projects:import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'استيراد أجندة', properties: ['openFile', 'multiSelections'], filters: [{ name: 'أجندة IBS', extensions: ['json'] }] });
  if (r.canceled) return []; const ids = [];
  for (const f of r.filePaths) { const d = readJSON(f, null); if (!d || !Array.isArray(d.sections)) continue;
    for (const n in d._images || {}) { const safe = path.basename(n); if (/\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(safe)) fs.writeFileSync(imgPath(safe), Buffer.from(d._images[n], 'base64')); }
    delete d._images; d.id = newId(); d.created = d.updated = Date.now(); writeJSON(pfile(d.id), d); ids.push(d.id); }
  return ids;
});
ipcMain.handle('templates:list', () => Templates.TEMPLATES.map(t => ({ id: t.id, name: t.name })));
ipcMain.handle('settings:get', () => { const s = readJSON(SETTINGS, {}); delete s.tr; return s; });
ipcMain.handle('settings:set', (_e, s) => { s = Object.assign({}, s || {}); delete s.tr; writeJSON(SETTINGS, Object.assign(readJSON(SETTINGS, {}), s)); return true; });
ipcMain.handle('app:info', () => ({ version: app.getVersion(), dataDir: DATA_DIR, imagesUrl: fileUrl(IMAGES) + '/' }));
ipcMain.handle('app:openData', () => shell.openPath(DATA_DIR));

/* ===== الخطوط ===== */
function fontInfo(file) {
  // يقرأ اسم العائلة والوزن من جدولي name و OS/2
  try {
    const b = fs.readFileSync(file); const tag = b.toString('latin1', 0, 4);
    if (!['\x00\x01\x00\x00', 'OTTO', 'true'].includes(tag)) return null;
    const n = b.readUInt16BE(4), tables = {};
    for (let i = 0; i < n; i++) { const o = 12 + i * 16; tables[b.toString('latin1', o, o + 4)] = [b.readUInt32BE(o + 8), b.readUInt32BE(o + 12)]; }
    if (!tables.name) return null;
    const nb = b.slice(tables.name[0], tables.name[0] + tables.name[1]);
    const cnt = nb.readUInt16BE(2), so = nb.readUInt16BE(4), names = {};
    for (let i = 0; i < cnt; i++) {
      const r = 6 + i * 12, pid = nb.readUInt16BE(r), lid = nb.readUInt16BE(r + 4), id = nb.readUInt16BE(r + 6), len = nb.readUInt16BE(r + 8), off = nb.readUInt16BE(r + 10);
      if (![1, 2, 16, 17].includes(id)) continue;
      const raw = nb.slice(so + off, so + off + len); let v;
      if (pid === 3 || pid === 0) { const sw = Buffer.alloc(raw.length); for (let j = 0; j + 1 < raw.length; j += 2) { sw[j] = raw[j + 1]; sw[j + 1] = raw[j]; } v = sw.toString('utf16le'); }
      else if (pid === 1) v = raw.toString('latin1'); else continue;
      const score = (pid === 3 ? 4 : 0) + (lid === 0x409 || lid === 0 ? 2 : 0);
      if (!names[id] || names[id].score < score) names[id] = { v: v.replace(/\0/g, '').trim(), score };
    }
    const family = (names[16] || names[1] || {}).v; if (!family) return null;
    const sub = ((names[17] || names[2] || {}).v || '').toLowerCase();
    let weight = /bold|heavy|black/.test(sub) ? 700 : 400;
    if (tables['OS/2']) { const w = b.readUInt16BE(tables['OS/2'][0] + 4); if (w >= 100 && w <= 900) weight = w >= 600 ? 700 : 400; }
    return { family, weight, italic: /italic|oblique/.test(sub) };
  } catch (_) { return null; }
}
const fileUrl = f => 'file:///' + f.replace(/\\/g, '/').replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');
function fontFaces() {
  const out = [];
  for (const f of fs.readdirSync(BUNDLED)) {
    const m = f.match(/^(.*?)_(\d+)/); if (!m || !FAMILY_OF[m[1]]) continue;
    out.push({ family: FAMILY_OF[m[1]], weight: +m[2], url: fileUrl(path.join(BUNDLED, f)), file: path.join(BUNDLED, f), bundled: true });
  }
  for (const f of fs.readdirSync(UFONTS)) {
    if (!/\.(ttf|otf)$/i.test(f)) continue; const p = path.join(UFONTS, f); const i = fontInfo(p);
    if (i && !i.italic) out.push({ family: i.family, weight: i.weight, url: fileUrl(p), file: p, user: true });
  }
  return out;
}
ipcMain.handle('fonts:faces', () => fontFaces());
let sysFontsCache = null;
ipcMain.handle('fonts:system', () => {
  if (sysFontsCache) return sysFontsCache;
  const dirs = process.platform === 'win32'
    ? [path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts'), process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Microsoft', 'Windows', 'Fonts')].filter(Boolean)
    : ['/usr/share/fonts', path.join(os.homedir(), '.fonts')];
  const fams = new Set();
  (function walk(d, depth) {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (_) { return; }
    for (const e of ents) {
      const p = path.join(d, e.name);
      if (e.isDirectory() && depth < 3) walk(p, depth + 1);
      else if (/\.(ttf|otf)$/i.test(e.name)) { try { if (fs.statSync(p).size < 40e6) { const i = fontInfo(p); if (i) fams.add(i.family); } } catch (_) {} }
    }
  })(dirs[0], 0);
  for (const d of dirs.slice(1)) { try { for (const f of fs.readdirSync(d)) if (/\.(ttf|otf)$/i.test(f)) { const i = fontInfo(path.join(d, f)); if (i) fams.add(i.family); } } catch (_) {} }
  sysFontsCache = [...fams].sort((a, b) => a.localeCompare(b)); return sysFontsCache;
});
ipcMain.handle('fonts:add', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'إضافة خط إلى البرنامج', properties: ['openFile', 'multiSelections'], filters: [{ name: 'ملفات الخطوط', extensions: ['ttf', 'otf'] }] });
  if (r.canceled) return []; const added = [];
  for (const src of r.filePaths) { const i = fontInfo(src); if (!i) continue; const dst = path.join(UFONTS, path.basename(src)); fs.copyFileSync(src, dst); added.push(i.family); }
  return [...new Set(added)];
});
// يفتح ملف الخط في مثبّت خطوط ويندوز — لازم ليظهر الخط نفسه في ملفات Word على الحاسبة
ipcMain.handle('fonts:install', (_e, family) => {
  const files = fontFaces().filter(f => f.family === family).map(f => f.file);
  if (!files.length) return 0;
  const tmp = path.join(os.tmpdir(), 'ibs-fonts'); fs.mkdirSync(tmp, { recursive: true });
  for (const f of files) { const d = path.join(tmp, path.basename(f)); fs.copyFileSync(f, d); shell.openPath(d); }
  return files.length;
});

/* ===== التصدير ===== */
const fileBase = d => String((d.name || (d.header && d.header.title && d.header.title.ar) || 'أجندة')).replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 90) + (d.lang === 'en' ? ' - EN' : '');
async function qrMap(docs, navy) {
  const m = {};
  for (const l of itemQrLinks(docs)) m[l] = (await QRCode.toString(l, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: navy || '#0E2744', light: '#ffffff' } })).replace(/<\?xml[^>]*>/, '');
  return m;
}
ipcMain.handle('qr:many', (_e, docs, navy) => qrMap(docs, navy));
async function makePdf(doc) {
  const html = renderHTML(doc, { print: true, fontFaces: fontFaces(), qrSvg: await qrSvg(doc), qrMap: await qrMap([doc], ((doc.style || {}).colors || {}).navy), imgUrl });
  return printHtml(html, { pageSize: 'A4', footerTemplate: footerTemplate(doc), margins: { marginType: 'custom', top: 0.63, bottom: 0.72, left: 0.67, right: 0.67 }, preferCSSPageSize: false });
}
ipcMain.handle('export:pdf', async (_e, doc) => {
  const r = await dialog.showSaveDialog(win, { title: 'تصدير PDF', defaultPath: fileBase(doc) + '.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled) return null;
  fs.writeFileSync(r.filePath, await makePdf(doc)); return r.filePath;
});
ipcMain.handle('export:docx', async (_e, doc) => {
  const r = await dialog.showSaveDialog(win, { title: 'تصدير Word', defaultPath: fileBase(doc) + '.docx', filters: [{ name: 'Word', extensions: ['docx'] }] });
  if (r.canceled) return null;
  const q = doc.qr || {}, l = qrLink(doc);
  const qrPng = l && (q.inAgenda || q.atEnd) ? await QRCode.toBuffer(l, Object.assign({ width: 600 }, qrOpts(doc))) : null;
  const itemQr = {};
  for (const x of itemQrLinks([doc])) itemQr[x] = await QRCode.toBuffer(x, Object.assign({ width: 360 }, qrOpts(doc)));
  fs.writeFileSync(r.filePath, await buildDocx(doc, { qrPng, itemQr })); return r.filePath;
});
ipcMain.handle('export:open', (_e, f) => shell.openPath(f));
ipcMain.handle('export:show', (_e, f) => shell.showItemInFolder(f));


/* ===== الصور ورمز QR ===== */
const imgPath = n => path.join(IMAGES, path.basename(String(n || '')));
const imgUrl = n => n && fs.existsSync(imgPath(n)) ? fileUrl(imgPath(n)) : '';
ipcMain.handle('images:pick', async (_e, kind, multi) => {
  const title = { logo: 'اختيار الشعار', sponsor: 'اختيار شعار الراعي', sponsors: 'اختيار شعارات الرعاة (يمكن تحديد عدة صور)' }[kind] || 'اختيار صورة الغلاف';
  const r = await dialog.showOpenDialog(win, { title, properties: multi ? ['openFile', 'multiSelections'] : ['openFile'], filters: [{ name: 'الصور', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif', 'svg'] }] });
  if (r.canceled || !r.filePaths.length) return null;
  const out = r.filePaths.map((src, i) => {
    const name = kind + '-' + Date.now().toString(36) + i + path.extname(src).toLowerCase();
    fs.copyFileSync(src, imgPath(name)); return { name, base: path.basename(src, path.extname(src)) };
  });
  return multi ? out : out[0].name;
});
const qrOpts = doc => ({ margin: 1, errorCorrectionLevel: 'M', color: { dark: ((doc.style || {}).colors || {}).navy || '#0E2744', light: '#ffffff' } });
async function qrSvg(doc) { const l = qrLink(doc); return l ? (await QRCode.toString(l, Object.assign({ type: 'svg' }, qrOpts(doc)))).replace(/<\?xml[^>]*>/, '') : ''; }
ipcMain.handle('qr:svg', (_e, doc) => qrSvg(doc));
ipcMain.handle('qr:save', async (_e, doc) => {
  const l = qrLink(doc); if (!l) return null;
  const r = await dialog.showSaveDialog(win, { title: 'حفظ رمز QR', defaultPath: 'QR-' + fileBase(doc) + '.png', filters: [{ name: 'PNG', extensions: ['png'] }, { name: 'SVG', extensions: ['svg'] }] });
  if (r.canceled) return null;
  if (/\.svg$/i.test(r.filePath)) fs.writeFileSync(r.filePath, await qrSvg(doc));
  else await QRCode.toFile(r.filePath, l, Object.assign({ width: 1200 }, qrOpts(doc)));
  return r.filePath;
});
ipcMain.handle('open:url', (_e, u) => { if (/^https?:\/\//i.test(String(u))) shell.openExternal(u); });
async function printHtml(html, pdfOpt) {
  const tmp = path.join(os.tmpdir(), 'ibs-print-' + process.pid + '-' + Date.now() + '.html'); fs.writeFileSync(tmp, html);
  const w = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { contextIsolation: true } });
  try {
    await w.loadFile(tmp);
    await w.webContents.executeJavaScript('Promise.all([document.fonts.ready, ...[...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))]).then(() => new Promise(r => setTimeout(r, 250)))');
    return await w.webContents.printToPDF(Object.assign({ printBackground: true, displayHeaderFooter: true, headerTemplate: '<div></div>' }, pdfOpt));
  } finally { w.destroy(); try { fs.unlinkSync(tmp); } catch (_) {} }
}
async function makeBrochure(doc) {
  const { PDFDocument } = require('pdf-lib');
  const B = doc.brochure || {};
  const days = [doc];
  for (const id of B.include || []) { if (id === doc.id) continue; const d = readJSON(pfile(id), null); if (d) days.push(d); }
  const o = { print: true, fontFaces: fontFaces(), qrSvg: await qrSvg(doc), coverUrl: imgUrl(B.cover), logoUrl: imgUrl(B.logo), imgUrl, qrMap: await qrMap(days, ((doc.style || {}).colors || {}).navy) };
  const size = B.size === 'A5' ? 'A5' : 'A4', zero = { marginType: 'custom', top: 0, bottom: 0, left: 0, right: 0 };
  const mm = v => v / 25.4;
  const inner = size === 'A5' ? { marginType: 'custom', top: mm(12), bottom: mm(15), left: mm(12), right: mm(12) } : { marginType: 'custom', top: 0.63, bottom: 0.72, left: 0.67, right: 0.67 };
  // الغلاف والغلاف الخلفي بلا هوامش ولا ترقيم، والصفحات الداخلية بهوامش وترقيم، ثم تُدمج في ملف واحد
  const parts = [await printHtml(renderBrochure(doc, days, Object.assign({ part: 'cover' }, o)), { pageSize: size, displayHeaderFooter: false, margins: zero }),
    await printHtml(renderBrochure(doc, days, Object.assign({ part: 'inner' }, o)), { pageSize: size, footerTemplate: footerTemplate(doc), margins: inner })];
  if (B.back !== false) parts.push(await printHtml(renderBrochure(doc, days, Object.assign({ part: 'back' }, o)), { pageSize: size, displayHeaderFooter: false, margins: zero }));
  const outPdf = await PDFDocument.create();
  for (const buf of parts) { const src = await PDFDocument.load(buf); const pages = await outPdf.copyPages(src, src.getPageIndices()); pages.forEach(p => outPdf.addPage(p)); }
  outPdf.setTitle(((doc.header || {}).title || {})[doc.lang === 'en' ? 'en' : 'ar'] || 'IBS');
  return Buffer.from(await outPdf.save());
}
ipcMain.handle('export:brochure', async (_e, doc) => {
  const r = await dialog.showSaveDialog(win, { title: 'تصدير البروشور', defaultPath: 'بروشور - ' + fileBase(doc) + '.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled) return null;
  fs.writeFileSync(r.filePath, await makeBrochure(doc)); return r.filePath;
});

/* ===== الترجمة ===== */
function memoryPairs() {
  const docs = fs.readdirSync(PROJ).filter(f => f.endsWith('.json')).map(f => readJSON(path.join(PROJ, f), null)).filter(Boolean);
  return docs.concat(Templates.TEMPLATES.map(t => t.make()));
}
/* إعدادات المترجم: المحرك + المفاتيح مشفّرة (لا تُرسل إلى الواجهة) */
function trCfg() { const s = readJSON(SETTINGS, {}); return Object.assign({ engine: 'google', keys: {} }, s.tr || {}); }
function trSave(c) { const s = readJSON(SETTINGS, {}); s.tr = c; writeJSON(SETTINGS, s); }
function getKey(engine) {
  const k = trCfg().keys[engine]; if (!k) return '';
  try { return k.enc ? safeStorage.decryptString(Buffer.from(k.v, 'base64')) : Buffer.from(k.v, 'base64').toString('utf8'); } catch (_) { return ''; }
}
function setKey(engine, key) {
  const c = trCfg(); key = String(key || '').trim();
  if (!key) delete c.keys[engine];
  else { const enc = safeStorage.isEncryptionAvailable(); c.keys[engine] = { enc, v: (enc ? safeStorage.encryptString(key) : Buffer.from(key, 'utf8')).toString('base64'), tail: key.slice(-4) }; }
  trSave(c);
}
async function proxyFor(url) {
  const env = process.env.HTTPS_PROXY || process.env.https_proxy; if (env) return env;
  try { const p = await session.defaultSession.resolveProxy(url); const m = /^(?:PROXY|HTTPS)\s+([^;\s]+)/.exec(p || ''); return m ? 'http://' + m[1] : null; } catch (_) { return null; }
}
ipcMain.handle('tr:config', () => {
  const c = trCfg();
  return { engine: c.engine, encrypted: safeStorage.isEncryptionAvailable(), keys: Object.fromEntries(Object.entries(c.keys).map(([k, v]) => [k, '••••' + (v.tail || '')])), engines: Object.fromEntries(Object.entries(AI.ENGINES).map(([k, v]) => [k, v.label])) };
});
ipcMain.handle('tr:set', (_e, { engine, key, keyFor }) => {
  if (keyFor) setKey(keyFor, key);
  if (engine && AI.ENGINES[engine]) { const c = trCfg(); c.engine = engine; trSave(c); }
  return true;
});
async function runEngine(engine, items, from, to, context, pairs) {
  const key = engine === 'google' ? '' : getKey(engine);
  if (engine !== 'google' && !key) throw Object.assign(new Error('nokey'), { friendly: 'لم يُدخل مفتاح ' + AI.ENGINES[engine].label });
  const proxy = engine === 'claude' ? await proxyFor('https://api.anthropic.com') : null;
  try { return await AI.ENGINES[engine].run(items, from, to, { key, context, pairs, proxy }); }
  catch (e) { throw Object.assign(e, { friendly: e.friendly || AI.ENGINES[engine].err(e) }); }
}
ipcMain.handle('tr:test', async (_e, engine) => {
  try {
    const r = await runEngine(engine, [{ id: 1, kind: 'session title', text: 'الجلسة الافتتاحية: فرص الاستثمار في قطاع الطاقة' }], 'ar', 'en', 'IBS business summit agenda', []);
    return { ok: !!r[0], text: r[0] };
  } catch (e) { return { ok: false, error: e.friendly || e.message }; }
});
ipcMain.handle('translate', async (_e, { texts, kinds, from, to, context, engine }) => {
  const mem = TR.buildMemory(memoryPairs());
  const out = texts.map(() => ({ text: '', src: 'none' }));
  const pending = [];
  texts.forEach((t, i) => {
    const local = TR.local(t, from, to, mem);
    if (local != null) out[i] = { text: local, src: 'local' };
    else pending.push({ id: i, text: String(t).trim(), kind: (kinds && kinds[i]) || 'text' });
  });
  let used = null, error = null, offline = false;
  if (pending.length) {
    const chain = [...new Set([engine || trCfg().engine, 'google'])];
    for (const eng of chain) {
      try {
        const r = await runEngine(eng, pending, from, to, context, mem.pairs);
        pending.forEach((p, k) => { if (r[k]) out[p.id] = { text: TR.post(r[k], from, to), src: eng }; });
        used = eng; break;
      } catch (e) { if (!error) error = e.friendly || e.message; if (eng === 'google') offline = true; }
    }
  }
  const usedOnline = out.filter(x => x.src !== 'local' && x.src !== 'none').length;
  return { results: out, offline, usedOnline, engine: used, engineLabel: used ? AI.ENGINES[used].label : null, error };
});
