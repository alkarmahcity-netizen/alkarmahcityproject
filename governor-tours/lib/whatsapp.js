'use strict';
// ربط واتساب مؤقت عبر رمز QR.
// الأدمن يفتح الجلسة، يرسل التوجيهات، ثم يغلقها فتُحذف بيانات الدخول من الحاسبة.
// تُغلق الجلسة تلقائياً بعد مدة خمول يحددها الأدمن.

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const QRCode = require('qrcode');
const { normalizeIraqPhone } = require('./phone');

function findBrowser() {
  if (process.env.WA_BROWSER && fs.existsSync(process.env.WA_BROWSER)) return process.env.WA_BROWSER;
  const candidates = process.platform === 'win32'
    ? [
        path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Microsoft\\Edge\\Application\\msedge.exe'),
        path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Microsoft\\Edge\\Application\\msedge.exe'),
        path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
        path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge', '/opt/pw-browsers/chromium'];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

class WhatsAppManager {
  constructor(dataDir, getSettings) {
    // كل فتح لواتساب يستخدم مجلداً جديداً داخل هذا المجلد، حتى لا يتعارض مع متصفح
    // بقي يعمل من محاولة سابقة (خطأ «The browser is already running»).
    this.sessionRoot = path.join(dataDir, 'wa-session');
    this.sessionDir = null;
    this.getSettings = getSettings;
    this.client = null;
    this.state = 'off'; // off | starting | qr | ready | stopping | error
    this.qrDataUrl = null;
    this.error = null;
    this.me = null;
    this.openedBy = null;
    this.readyAt = null;
    this.lastActivity = 0;
    this.idleTimer = setInterval(() => this._checkIdle(), 30e3);
    this.idleTimer.unref();
    // لا نُبقي جلسة قديمة على القرص عند بدء التشغيل
    this._wipeSession();
  }

  available() {
    try { require.resolve('whatsapp-web.js'); return true; } catch { return false; }
  }

  status() {
    const idleMin = Number(this.getSettings().waIdleMinutes) || 15;
    return {
      installed: this.available(),
      state: this.state,
      qr: this.state === 'qr' ? this.qrDataUrl : null,
      error: this.error,
      me: this.me,
      openedBy: this.openedBy,
      readyAt: this.readyAt,
      closesAt: this.state === 'ready' ? new Date(this.lastActivity + idleMin * 60e3).toISOString() : null,
    };
  }

  async start(username) {
    if (['starting', 'qr', 'ready'].includes(this.state)) return this.status();
    if (!this.available()) throw new Error('مكتبة واتساب غير مثبتة. شغّل: npm install whatsapp-web.js');
    const browser = findBrowser();
    if (!browser) throw new Error('لم يُعثر على متصفح Edge أو Chrome على الحاسبة. حدد مساره في المتغير WA_BROWSER');

    const { Client, LocalAuth } = require('whatsapp-web.js');
    this.state = 'starting';
    // إغلاق أي متصفح يتيم من جلسة سابقة (مثلاً أُغلق البرنامج وواتساب مفتوح) ثم مجلد جديد
    await killOrphanBrowsers(this.sessionRoot);
    this._wipeSession();
    this.sessionDir = path.join(this.sessionRoot, 'run-' + Date.now().toString(36));
    this.error = null;
    this.qrDataUrl = null;
    this.me = null;
    this.openedBy = username;
    this.lastActivity = Date.now();

    const args = ['--disable-gpu', '--no-first-run', '--disable-extensions'];
    if (process.platform === 'linux' && process.getuid && process.getuid() === 0) args.push('--no-sandbox');

    const client = new Client({
      authStrategy: new LocalAuth({ dataPath: this.sessionDir }),
      puppeteer: { headless: true, executablePath: browser, args },
      // لا نكتب ذاكرة مؤقتة في مجلد البرنامج (قد يكون للقراءة فقط بعد التثبيت)
      webVersionCache: { type: 'none' },
    });
    this.client = client;

    client.on('qr', async (qr) => {
      if (this.client !== client) return;
      this.state = 'qr';
      this.lastActivity = Date.now();
      try { this.qrDataUrl = await QRCode.toDataURL(qr, { margin: 1, width: 300 }); } catch (e) { this.error = e.message; }
    });
    client.on('ready', () => {
      if (this.client !== client) return;
      this.state = 'ready';
      this.qrDataUrl = null;
      this.readyAt = new Date().toISOString();
      this.lastActivity = Date.now();
      const w = client.info && client.info.wid;
      this.me = { number: w ? w.user : '', name: (client.info && client.info.pushname) || '' };
    });
    client.on('auth_failure', (m) => { if (this.client === client) { this.error = 'فشل التحقق: ' + m; this.stop(); } });
    client.on('disconnected', () => { if (this.client === client && this.state !== 'stopping') this.stop(); });

    client.initialize().catch((e) => {
      if (this.client !== client) return;
      this.error = 'تعذر تشغيل واتساب: ' + friendlyError(e);
      this.state = 'error';
      this._teardown(client, false);
    });
    return this.status();
  }

  /** إغلاق الجلسة: تسجيل خروج من واتساب وحذف بيانات الدخول من القرص */
  async stop() {
    const client = this.client;
    const wasReady = this.state === 'ready';
    this.state = 'stopping';
    this.client = null;
    await this._teardown(client, wasReady);
    this.state = 'off';
    this.qrDataUrl = null;
    this.me = null;
    this.readyAt = null;
    return this.status();
  }

  async _teardown(client, logout) {
    if (client) {
      if (logout) { try { await withTimeout(client.logout(), 8e3); } catch {} }
      try { await withTimeout(client.destroy(), 6e3); } catch {}
      killClientBrowser(client);
    }
    await killOrphanBrowsers(this.sessionRoot);
    this._wipeSession();
  }

  /** إغلاق فوري عند خروج البرنامج: لا يُترك متصفح يعمل في الخلفية */
  killNow() {
    const client = this.client;
    this.client = null;
    this.state = 'off';
    if (client) killClientBrowser(client);
    this._wipeSession();
  }

  _wipeSession() {
    // المجلد الجذر كاملاً: يحذف أيضاً بقايا الجلسات السابقة
    try { fs.rmSync(this.sessionRoot, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); } catch {}
  }

  _checkIdle() {
    const idleMin = Number(this.getSettings().waIdleMinutes) || 15;
    if (['ready', 'qr', 'starting'].includes(this.state) && Date.now() - this.lastActivity > idleMin * 60e3) {
      console.log('إغلاق جلسة واتساب تلقائياً بسبب الخمول');
      this.stop();
    }
  }

  async send(phone, text) {
    if (this.state !== 'ready' || !this.client) throw new Error('واتساب غير متصل. اطلب من الأدمن فتح الجلسة.');
    const num = normalizeIraqPhone(phone);
    if (!num) throw new Error('رقم الهاتف غير صالح: ' + phone);
    this.lastActivity = Date.now();
    const id = await this.client.getNumberId(num);
    if (!id) throw new Error('الرقم غير مسجل في واتساب: ' + phone);
    const msg = await this.client.sendMessage(id._serialized, text);
    this.lastActivity = Date.now();
    return { to: num, messageId: msg && msg.id ? msg.id._serialized : null };
  }
}

function killClientBrowser(client) {
  try {
    const proc = client.pupBrowser && client.pupBrowser.process && client.pupBrowser.process();
    if (proc && proc.exitCode === null && !proc.killed) proc.kill('SIGKILL');
  } catch {}
}

/** يغلق متصفحات Edge/Chrome التي تعمل على مجلد جلسة البرنامج فقط (لا يمس متصفح المستخدم) */
function killOrphanBrowsers(root) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      execFile('pkill', ['-9', '-f', '--', root], () => resolve());
      return;
    }
    const like = root.replace(/'/g, "''").replace(/([\[\]])/g, '`$1');
    const ps = "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe' or Name='chrome.exe'\" | " +
      "Where-Object { $_.CommandLine -like '*" + like + "*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }";
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps],
      { windowsHide: true, timeout: 15e3 }, () => setTimeout(resolve, 500));
  });
}

function friendlyError(e) {
  const m = String((e && e.message) || e);
  if (/already running for/i.test(m)) return 'متصفح واتساب من محاولة سابقة ما زال يعمل. اضغط «فتح واتساب وعرض الرمز» مرة أخرى، وإن تكرر أعد تشغيل البرنامج.';
  if (/ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|ERR_CONNECTION|net::/i.test(m)) return 'لا يوجد اتصال بالإنترنت أو موقع واتساب ويب محجوب على هذه الحاسبة.';
  if (/timeout/i.test(m)) return 'انتهت المهلة قبل تحميل واتساب ويب. تأكد من الإنترنت وحاول مرة أخرى.';
  return m;
}

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

module.exports = { WhatsAppManager, findBrowser, hostInfo: () => os.hostname() };
