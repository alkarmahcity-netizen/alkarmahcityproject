const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

if (!app.requestSingleInstanceLock()) { app.quit(); }
let win;
const docsDir = () => path.join(app.getPath('documents'), 'برنامج السلف');
const backupDir = () => path.join(docsDir(), 'نسخ احتياطية');

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600,
    title: 'برنامج السلف وأوامر التغيير',
    icon: path.join(__dirname, 'app', 'icon.png'),
    backgroundColor: '#eef1f5',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: false }
  });
  Menu.setApplicationMenu(null);
  win.maximize();
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && (i.key === 'F12' || (i.control && i.shift && i.key.toLowerCase() === 'i'))) win.webContents.toggleDevTools();
    if (i.type === 'keyDown' && i.control && (i.key === '=' || i.key === '+')) win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5);
    if (i.type === 'keyDown' && i.control && i.key === '-') win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5);
    if (i.type === 'keyDown' && i.control && i.key === '0') win.webContents.setZoomLevel(0);
  });
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

const filters = name => {
  const ext = path.extname(name).slice(1).toLowerCase();
  const map = { pdf: 'ملف PDF', xlsx: 'ملف Excel', json: 'ملف مشروع / نسخة احتياطية' };
  return [{ name: map[ext] || ext, extensions: [ext] }];
};
async function askPath(name) {
  if (process.env.ANBAR_SAVE_DIR) return path.join(process.env.ANBAR_SAVE_DIR, name);
  fs.mkdirSync(docsDir(), { recursive: true });
  const r = await dialog.showSaveDialog(win, { title: 'حفظ الملف', defaultPath: path.join(docsDir(), name), filters: filters(name) });
  return r.canceled ? null : r.filePath;
}
ipcMain.handle('save-file', async (e, name, bytes) => {
  const p = await askPath(name); if (!p) return null;
  fs.writeFileSync(p, Buffer.from(bytes)); return p;
});
ipcMain.handle('pdf', async (e, name) => {
  const p = await askPath(name); if (!p) return null;
  const data = await win.webContents.printToPDF({ landscape: true, pageSize: 'A4', printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } });
  fs.writeFileSync(p, data); return p;
});
/* الإرسال إلى قسم الشؤون الهندسية: PDF في الذاكرة دون نافذة حفظ، وطلب POST لتطبيق Apps Script للقسم فقط */
ipcMain.handle('pdf-bytes', async () => win.webContents.printToPDF({ landscape: true, pageSize: 'A4', printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } }));
ipcMain.handle('post', (e, url, body) => new Promise((resolve, reject) => {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(url))) return reject(new Error('رابط الإرسال غير صحيح'));
  const req = require('electron').net.request({ method: 'POST', url, redirect: 'follow' });
  req.setHeader('Content-Type', 'text/plain;charset=utf-8');
  const timer = setTimeout(() => { try { req.abort(); } catch (_) {} reject(new Error('انتهت مهلة الاتصال')); }, 120000);
  req.on('response', res => { const c = []; res.on('data', x => c.push(x)); res.on('end', () => { clearTimeout(timer); resolve(Buffer.concat(c).toString('utf8')); }); });
  req.on('error', err => { clearTimeout(timer); reject(new Error('تعذر الاتصال: ' + (err && err.message || err))); });
  req.write(String(body)); req.end();
}));
ipcMain.handle('print', () => new Promise(res => {
  win.webContents.print({ silent: false, printBackground: true, landscape: true, pageSize: 'A4', margins: { marginType: 'none' } }, ok => res(ok));
}));
ipcMain.handle('open-path', (e, p) => shell.openPath(p));
ipcMain.handle('backup', (e, json) => {
  const d = backupDir(); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'آخر نسخة.json'), json);
  const day = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(path.join(d, `نسخة ${day}.json`), json);
  const old = fs.readdirSync(d).filter(f => /^نسخة \d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  old.slice(0, Math.max(0, old.length - 30)).forEach(f => { try { fs.unlinkSync(path.join(d, f)); } catch (x) {} });
  return true;
});
ipcMain.handle('read-backup', () => {
  const f = path.join(backupDir(), 'آخر نسخة.json');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
});
