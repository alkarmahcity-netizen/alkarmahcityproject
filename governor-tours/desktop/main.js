'use strict';
// برنامج ويندوز: يشغّل الخادم داخلياً ويعرض الواجهة في نافذة مستقلة.
const path = require('path');
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const { startServer } = require('../server');

const APP_TITLE = 'جولات ومفكرة السيد محافظ الأنبار';
let srv = null;
let win = null;
let quitting = false;

// فحص تقني يُستخدم في البناء الآلي: هل يظهر رمز واتساب من داخل البرنامج المثبت؟
if (process.env.WA_SMOKE_OUT) {
  app.whenReady().then(async () => {
    const fs = require('fs');
    const os = require('os');
    const { WhatsAppManager } = require('../lib/whatsapp');
    const log = (m) => fs.appendFileSync(process.env.WA_SMOKE_OUT, m + '\n');
    const wa = new WhatsAppManager(fs.mkdtempSync(path.join(os.tmpdir(), 'wa-smoke-')), () => ({ waIdleMinutes: 15 }));
    let code = 1;
    try {
      await wa.start('smoke');
      for (let i = 0; i < 300; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        if (wa.state === 'qr' && wa.qrDataUrl) { code = 0; break; }
        if (wa.state === 'error') break;
      }
      log(`state=${wa.state} via=${wa.launchInfo} error=${wa.error || ''}`);
      // بطاقة التوجيه: تُصوَّر بمتصفح واتساب نفسه داخل البرنامج المحزوم (الخطوط والشعار من asar)
      if (code === 0) {
        try {
          const { cardHTML, renderCard } = require('../lib/card');
          const html = cardHTML({ org: 'smoke', source: 'جولة', entity: 'جهة', date: '2026-01-01', replyHint: true, items: [{ ref: 'K7M', directive: 'فحص' }] });
          const jpg = await renderCard(wa.client.pupBrowser, html);
          const n = Buffer.from(jpg, 'base64').length;
          log(`card=${n} fonts=${(html.match(/font\/woff2/g) || []).length} logo=${html.includes('image/png;base64,iVBOR')}`);
          if (n < 20000 || !html.includes('image/png;base64,iVBOR')) code = 2;
        } catch (e) { log('card exception ' + (e && e.message)); code = 2; }
      }
    } catch (e) { log('exception ' + (e && e.stack)); }
    try { await wa.stop(); } catch {}
    log('exit ' + code);
    app.exit(code);
  });
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(start).catch((e) => {
    dialog.showErrorBox(APP_TITLE, 'تعذر تشغيل البرنامج:\n' + (e && e.message));
    app.exit(1);
  });
}

async function start() {
  // البيانات في مجلد المستخدم (يبقى بعد تحديث البرنامج أو إعادة تثبيته)
  const dataDir = path.join(app.getPath('userData'), 'data');
  srv = await startServer({ dataDir, port: 3000 });
  const base = srv.url();

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: 'البرنامج',
      submenu: [
        { label: 'فتح مجلد البيانات والنسخ الاحتياطية', click: () => shell.openPath(dataDir) },
        { label: 'فتح في المتصفح', click: () => shell.openExternal(base) },
        { type: 'separator' },
        { label: 'إعادة تحميل', role: 'reload' },
        { label: 'تكبير', role: 'zoomIn' },
        { label: 'تصغير', role: 'zoomOut' },
        { label: 'الحجم الطبيعي', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'حول البرنامج', click: () => dialog.showMessageBox(win, { type: 'info', title: 'حول البرنامج', message: APP_TITLE, detail: `الإصدار ${app.getVersion()}\nإعداد: سيف خالد` }) },
        { label: 'خروج', role: 'quit' },
      ],
    },
  ]));

  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: APP_TITLE,
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#12304d',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.maximize();

  // روابط واتساب وغيرها تفتح في المتصفح الافتراضي أو تطبيق واتساب للحاسبة
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url) && !url.startsWith(base)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(base)) { e.preventDefault(); shell.openExternal(url); }
  });
  win.on('page-title-updated', (e) => e.preventDefault());
  await win.loadURL(base);
}

// عند الإغلاق: فصل واتساب وحذف جلسته وحفظ البيانات قبل الخروج
app.on('before-quit', (e) => {
  if (quitting || !srv) return;
  e.preventDefault();
  quitting = true;
  Promise.race([srv.stop(), new Promise((r) => setTimeout(r, 6000))]).finally(() => app.exit(0));
});
app.on('window-all-closed', () => app.quit());
// احتياط: إذا خرج البرنامج بأي طريقة لا يبقى متصفح واتساب يعمل
process.on('exit', () => { try { srv && srv.wa && srv.wa.killNow(); } catch {} });
