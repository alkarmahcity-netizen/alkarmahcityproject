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

function findBrowser() { return findBrowsers()[0] || null; }

/** كل المتصفحات المتاحة بالترتيب (Edge أولاً ثم Chrome) */
function findBrowsers() {
  const out = [];
  if (process.env.WA_BROWSER && fs.existsSync(process.env.WA_BROWSER)) out.push(process.env.WA_BROWSER);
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
  for (const p of candidates) if (p && fs.existsSync(p) && !out.includes(p)) out.push(p);
  return out;
}

/** بيئة نظيفة للمتصفح: متغيرات Electron (مثل CHROME_CRASHPAD_PIPE_NAME) تجعل Edge/Chrome يُغلق فوراً */
function browserEnv() {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (/^(ELECTRON_|CHROME_CRASHPAD|NODE_OPTIONS$|NODE_CHANNEL|GOOGLE_API_KEY)/i.test(k)) continue;
    env[k] = v;
  }
  return env;
}

/** محاولات التشغيل: كل متصفح بوضع خفي، ثم بنافذة خارج الشاشة */
function launchPlans() {
  const plans = [];
  const browsers = findBrowsers();
  for (const b of browsers) plans.push({ browser: b, headless: true });
  for (const b of browsers) plans.push({ browser: b, headless: false });
  return plans;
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
    const plans = launchPlans();
    if (!plans.length) throw new Error('لم يُعثر على متصفح Edge أو Chrome على الحاسبة. حدد مساره في المتغير WA_BROWSER');

    this.state = 'starting';
    this.error = null;
    this.qrDataUrl = null;
    this.me = null;
    this.openedBy = username;
    this.lastActivity = Date.now();
    // إغلاق أي متصفح يتيم من جلسة سابقة (مثلاً أُغلق البرنامج وواتساب مفتوح)
    await killOrphanBrowsers(this.sessionRoot);
    this._wipeSession();
    this._launch(plans, 0, []);
    return this.status();
  }

  _launch(plans, i, failures, retried) {
    const { Client, LocalAuth } = require('whatsapp-web.js');
    const plan = plans[i];
    // مجلد جديد لكل محاولة حتى لا يتعارض مع متصفح سابق
    this.sessionDir = path.join(this.sessionRoot, 'run-' + Date.now().toString(36) + '-' + i);
    const args = ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-gpu',
      '--disable-features=msEdgeStartupBoost,StartupBoost', '--disable-background-mode'];
    if (!plan.headless) args.push('--window-position=-32000,-32000', '--window-size=1100,800', '--start-minimized');
    if (process.platform === 'linux' && process.getuid && process.getuid() === 0) args.push('--no-sandbox');

    const client = new Client({
      authStrategy: new LocalAuth({ dataPath: this.sessionDir }),
      puppeteer: { headless: plan.headless, executablePath: plan.browser, args, env: browserEnv(), timeout: 60e3, protocolTimeout: 120e3 },
      // لا نكتب ذاكرة مؤقتة في مجلد البرنامج (قد يكون للقراءة فقط بعد التثبيت)
      webVersionCache: { type: 'none' },
      // إنترنت بطيء: ننتظر تحميل واتساب ويب حتى دقيقتين بدل 30 ثانية
      authTimeoutMs: 120e3,
    });
    this.client = client;
    this.launchInfo = `${path.basename(plan.browser)} ${plan.headless ? 'headless' : 'window'}`;
    console.log('واتساب: تشغيل', plan.browser, plan.headless ? '(خفي)' : '(نافذة خارج الشاشة)');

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
    // الردود التي تصل والجلسة مفتوحة تُسجَّل فوراً
    client.on('message', async (m) => {
      if (this.client !== client || !this.onIncoming) return;
      try {
        if (String(m.from || '').endsWith('@g.us')) return;
        const x = await this._toReply(m, 0);
        if (!x) return;
        const phone = await this._senderPhone(m);
        if (phone) await this.onIncoming(phone, x);
      } catch (e) { console.error('واتساب: رد وارد', e.message); }
    });
    client.on('auth_failure', (m) => { if (this.client === client) { this.error = 'فشل التحقق: ' + m; this.stop(); } });
    client.on('disconnected', () => { if (this.client === client && this.state !== 'stopping') this.stop(); });

    client.initialize().catch(async (e) => {
      if (this.client !== client) return;
      const msg = String((e && e.message) || e);
      console.error('واتساب: فشل', this.launchInfo, msg);
      failures.push(this.launchInfo + ': ' + msg.split('\n')[0].slice(0, 160));
      const isLaunch = /Failed to launch|already running|Code: \d|spawn|ENOENT|EACCES|Target closed|Protocol error|timed out after/i.test(msg);
      try { await withTimeout(client.destroy(), 5e3); } catch {}
      killClientBrowser(client);
      if (this.client !== client) return;
      const isSlow = /Waiting failed|exceeded|timed? ?out|Navigation timeout|ERR_TIMED_OUT/i.test(msg);
      if (this.state === 'starting') {
        // تحميل بطيء: إعادة المحاولة مرة بنفس الطريقة
        if (isSlow && !retried) { await killOrphanBrowsers(this.sessionRoot); return this._launch(plans, i, failures, true); }
        if (isLaunch && i + 1 < plans.length) { await killOrphanBrowsers(this.sessionRoot); return this._launch(plans, i + 1, failures); }
      }
      this.error = 'تعذر تشغيل واتساب: ' + friendlyError(e) + (failures.length > 1 ? ' — المحاولات: ' + failures.join(' | ') : '');
      this.state = 'error';
      this.client = null;
      this._teardown(null, false);
    });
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

  /**
   * يقرأ رسائل الجهات الواردة بعد تاريخ الإرسال.
   * targets: [{ phone, since }] → { chats: [{ phone, messages: [{ id, body, at, quoted }] }], errors }
   */
  async fetchReplies(targets) {
    if (this.state !== 'ready' || !this.client) throw new Error('واتساب غير متصل. افتح واتساب بالرمز أولاً ثم اسحب الردود.');
    const client = this.client;
    const chats = [];
    const errors = [];
    // كل المحادثات مرة واحدة: بعض الجهات محفوظة بمعرّف داخلي (LID) بدل الرقم
    let all = [];
    try { all = await withTimeout(client.getChats(), 60e3); } catch (e) { errors.push('قائمة المحادثات: ' + e.message); }
    const minSince = Math.min(...targets.map((t) => Date.parse(t.since) || Date.now()));
    const recent = all.filter((c) => !c.isGroup && (!c.timestamp || c.timestamp * 1000 >= minSince - 864e5));
    const phoneOf = new Map(); // chatId → 964...
    const lids = [];
    for (const c of recent) {
      const id = c.id || {};
      if (id.server === 'c.us') phoneOf.set(id._serialized, id.user);
      else if (id.server === 'lid') lids.push(id._serialized);
    }
    if (lids.length && client.getContactLidAndPhone) {
      try {
        const res = await withTimeout(client.getContactLidAndPhone(lids), 30e3);
        for (const r of res || []) if (r && r.lid && r.pn) phoneOf.set(r.lid, String(r.pn).split('@')[0]);
      } catch (e) { errors.push('معرّفات LID: ' + e.message); }
    }
    for (const t of targets) {
      this.lastActivity = Date.now();
      const num = normalizeIraqPhone(t.phone);
      if (!num) continue;
      const sinceMs = Date.parse(t.since) - 60e3;
      const found = new Map();
      try {
        let matches = recent.filter((c) => phoneOf.get(c.id._serialized) === num);
        if (!matches.length) {
          // محادثة غير محمّلة في القائمة: نجربها بالرقم مباشرة
          const id = await withTimeout(client.getNumberId(num), 20e3);
          const ch = id && await withTimeout(client.getChatById(id._serialized), 20e3).catch(() => null);
          if (ch) matches = [ch];
        }
        for (const chat of matches) {
          let msgs = await withTimeout(chat.fetchMessages({ limit: 100 }), 40e3);
          if (!msgs.some((m) => !m.fromMe && m.timestamp * 1000 >= sinceMs) && chat.syncHistory) {
            try { await withTimeout(chat.syncHistory(), 20e3); msgs = await withTimeout(chat.fetchMessages({ limit: 100 }), 40e3); } catch {}
          }
          for (const m of msgs) {
            const x = await this._toReply(m, sinceMs);
            if (x) found.set(x.id, x);
          }
        }
        chats.push({ phone: num, messages: [...found.values()], chatFound: matches.length > 0 });
      } catch (e) {
        errors.push(`${t.phone}: ${e.message}`);
      }
    }
    this.lastActivity = Date.now();
    return { chats, errors };
  }

  async _toReply(m, sinceMs) {
    if (!m || m.fromMe || m.type === 'revoked' || m.isStatus) return null;
    const body = m.body || m.caption || '';
    if (!body) return null;
    if (m.timestamp * 1000 < sinceMs) return null;
    let quoted = '';
    if (m.hasQuotedMsg) { try { const q = await withTimeout(m.getQuotedMessage(), 10e3); quoted = (q && q.body) || ''; } catch {} }
    return { id: m.id && m.id._serialized, body, at: new Date(m.timestamp * 1000).toISOString(), quoted };
  }

  /** رقم المرسل لرسالة واردة (يدعم معرّفات LID) */
  async _senderPhone(m) {
    const from = String(m.from || '');
    if (from.endsWith('@c.us')) return from.split('@')[0];
    if (from.endsWith('@lid') && this.client && this.client.getContactLidAndPhone) {
      try { const [r] = await withTimeout(this.client.getContactLidAndPhone([from]), 15e3); if (r && r.pn) return String(r.pn).split('@')[0]; } catch {}
    }
    try { const c = await m.getContact(); if (c && c.number) return c.number; } catch {}
    return '';
  }

  /** جهات الاتصال المحفوظة في هاتف واتساب المربوط: [{ name, phone }] بالصيغة الدولية */
  async contacts() {
    if (this.state !== 'ready' || !this.client) throw new Error('واتساب غير متصل. افتح واتساب بالرمز أولاً.');
    this.lastActivity = Date.now();
    const all = await withTimeout(this.client.getContacts(), 60e3);
    const out = new Map();
    const lids = [];
    for (const c of all || []) {
      if (!c || c.isGroup || !c.isMyContact || c.isMe) continue;
      const name = String(c.name || c.pushname || c.shortName || '').trim();
      const ser = c.id && c.id._serialized ? c.id._serialized : '';
      if (ser.endsWith('@c.us')) { const n = normalizeIraqPhone(c.number || ser.split('@')[0]); if (n && !out.has(n)) out.set(n, name); }
      else if (ser.endsWith('@lid')) lids.push({ ser, name, number: c.number });
    }
    // جهات بمعرّف LID: يُطلب رقمها الحقيقي من واتساب على دفعات
    for (let i = 0; i < lids.length && this.client.getContactLidAndPhone; i += 100) {
      const part = lids.slice(i, i + 100);
      let res = [];
      try { res = await withTimeout(this.client.getContactLidAndPhone(part.map((x) => x.ser)), 20e3); } catch {}
      part.forEach((x, k) => {
        const pn = res && res[k] && res[k].pn ? String(res[k].pn).split('@')[0] : x.number;
        const n = normalizeIraqPhone(pn);
        if (n && !out.has(n)) out.set(n, x.name);
      });
    }
    this.lastActivity = Date.now();
    return [...out].map(([phone, name]) => ({ phone, name }));
  }

  /** يرسل نصاً، أو «بطاقة توجيه» مصوّرة مع تعليق إن أُعطيت opts.card (ويعود للنص عند تعذر التصوير) */
  async send(phone, text, opts = {}) {
    if (this.state !== 'ready' || !this.client) throw new Error('واتساب غير متصل. اطلب من الأدمن فتح الجلسة.');
    const num = normalizeIraqPhone(phone);
    if (!num) throw new Error('رقم الهاتف غير صالح: ' + phone);
    this.lastActivity = Date.now();
    const id = await this.client.getNumberId(num);
    if (!id) throw new Error('الرقم غير مسجل في واتساب: ' + phone);
    let msg = null, asCard = false, cardError = '';
    if (opts.card) {
      let media = null;
      try {
        const { cardHTML, renderCard } = require('./card');
        const jpeg = await withTimeout(renderCard(this.client.pupBrowser, cardHTML(opts.card)), 30e3);
        const { MessageMedia } = require('whatsapp-web.js');
        media = new MessageMedia('image/jpeg', jpeg, 'directive.jpg');
      } catch (e) { cardError = e.message || String(e); }
      if (media) {
        msg = await this.client.sendMessage(id._serialized, media, { caption: opts.caption || text });
        asCard = true;
      }
    }
    if (!msg) msg = await this.client.sendMessage(id._serialized, text);
    this.lastActivity = Date.now();
    return { to: num, messageId: msg && msg.id ? msg.id._serialized : null, asCard, cardError };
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

module.exports = { WhatsAppManager, findBrowser, findBrowsers, browserEnv, hostInfo: () => os.hostname() };
