'use strict';
// نظام جولات ومفكرة السيد محافظ الأنبار — الخادم المحلي على الحاسبة
// يعمل من داخل برنامج ويندوز (desktop/main.js) أو مباشرة: node server.js

const path = require('path');
const os = require('os');
const express = require('express');
const QRCode = require('qrcode');
const { openNodeStore } = require('./lib/store-node');
const { Store } = require('./lib/store');
const { createApi } = require('./lib/api');
const { hashPassword, verifyPassword, Sessions, publicUser, validateNewUser, MAX_USERS } = require('./lib/auth');
const { WhatsAppManager } = require('./lib/whatsapp');

// تطبيق الهاتف يعمل من هذه الأصول فقط ويتصل بالحاسبة عبر الشبكة
const APP_ORIGINS = ['http://localhost', 'https://localhost', 'capacitor://localhost'];

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  // عناوين الشبكات المنزلية/المكتبية أولاً
  return out.sort((a, b) => Number(!/^(192\.168|10\.|172\.)/.test(a)) - Number(!/^(192\.168|10\.|172\.)/.test(b)));
}

function createApp({ dataDir = path.join(__dirname, 'data'), network } = {}) {
  const store = openNodeStore(dataDir);
  const sessions = new Sessions();
  const wa = new WhatsAppManager(dataDir, () => store.db.settings);
  const failed = new Map();

  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // CORS لتطبيق الهاتف فقط (المصادقة عبر رمز Bearer وليس الكوكيز)
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && APP_ORIGINS.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
      res.setHeader('Access-Control-Expose-Headers', 'X-Data-Version, Content-Disposition');
      res.setHeader('Access-Control-Max-Age', '600');
      if (req.method === 'OPTIONS') return res.status(204).end();
    }
    next();
  });

  app.use(express.json({ limit: '25mb' }));
  app.use('/api', (req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => { res.setHeader('X-Data-Version', String(store.db.version)); return json(body); };
    next();
  });
  app.use('/fonts', express.static(path.join(path.dirname(require.resolve('@fontsource/cairo/package.json')), 'files'), { maxAge: '30d' }));
  app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }));

  // ── الجلسات ──────────────────────────────
  const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=').map(decodeURIComponent)).filter((p) => p[0]));
  const tokenOf = (req) => {
    const h = req.headers.authorization || '';
    return h.startsWith('Bearer ') ? h.slice(7) : cookies(req).sid;
  };
  const userOf = (req) => {
    const s = sessions.get(tokenOf(req));
    if (!s) return null;
    const u = store.db.users.find((x) => x.id === s.userId);
    return u && u.active !== false ? u : null;
  };
  const auth = (req, res, next) => {
    const u = userOf(req);
    if (!u) return res.status(401).json({ error: 'يجب تسجيل الدخول' });
    req.user = u;
    next();
  };
  const admin = (req, res, next) => (req.user.role === 'admin' ? next() : res.status(403).json({ error: 'هذا الإجراء للأدمن فقط' }));
  const fail = (res, code, msg) => res.status(code).json({ error: msg });
  const setCookie = (res, token, maxAge) => res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`);
  const startSession = (res, u) => {
    const token = sessions.create(u.id);
    setCookie(res, token, 12 * 3600);
    return token;
  };

  // ── الإعداد الأول وتسجيل الدخول ──────────
  app.get('/api/setup-needed', (req, res) => res.json({ needed: !store.db.users.some((u) => u.role === 'admin'), app: 'governor-tours' }));

  app.post('/api/setup', (req, res) => {
    if (store.db.users.some((u) => u.role === 'admin')) return fail(res, 400, 'تم إعداد النظام مسبقاً');
    const { username, password, fullName } = req.body || {};
    const err = validateNewUser({ username, password: password ?? '' }, store.db.users);
    if (err) return fail(res, 400, err);
    const u = { id: Store.id(), username, fullName: fullName || 'مدير النظام', role: 'admin', active: true, pass: hashPassword(password) };
    store.db.users.push(u);
    store.saveNow();
    res.json({ user: publicUser(u), token: startSession(res, u) });
  });

  app.post('/api/login', (req, res) => {
    const { username, password } = req.body || {};
    const key = String(username || '').toLowerCase();
    const f = failed.get(key);
    if (f && f.count >= 5 && Date.now() - f.at < 5 * 60e3) return fail(res, 429, 'محاولات كثيرة، انتظر 5 دقائق');
    const u = store.db.users.find((x) => x.username.toLowerCase() === key);
    if (!u || u.active === false || !verifyPassword(password, u.pass)) {
      failed.set(key, { count: (f && Date.now() - f.at < 5 * 60e3 ? f.count : 0) + 1, at: Date.now() });
      return fail(res, 401, 'اسم المستخدم أو كلمة المرور غير صحيحة');
    }
    failed.delete(key);
    store.log(u.username, 'دخول', req.headers.origin && APP_ORIGINS.includes(req.headers.origin) ? 'من تطبيق الهاتف' : '');
    res.json({ user: publicUser(u), token: startSession(res, u) });
  });

  app.post('/api/logout', (req, res) => {
    sessions.destroy(tokenOf(req));
    setCookie(res, '', 0);
    res.json({ ok: true });
  });

  app.get('/api/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

  app.put('/api/me/password', auth, (req, res) => {
    const { oldPassword, newPassword } = req.body || {};
    if (!verifyPassword(oldPassword, req.user.pass)) return fail(res, 400, 'كلمة المرور الحالية غير صحيحة');
    if (String(newPassword || '').length < 6) return fail(res, 400, 'كلمة المرور 6 أحرف على الأقل');
    req.user.pass = hashPassword(newPassword);
    store.touch();
    res.json({ ok: true });
  });

  // ── المستخدمون (الأدمن) ──────────────────
  app.get('/api/users', auth, admin, (req, res) => res.json({ users: store.db.users.map(publicUser), max: MAX_USERS }));

  app.post('/api/users', auth, admin, (req, res) => {
    const { username, password, fullName } = req.body || {};
    if (store.db.users.filter((u) => u.role !== 'admin').length >= MAX_USERS) return fail(res, 400, `الحد الأقصى ${MAX_USERS} مستخدمين إضافة إلى الأدمن`);
    const err = validateNewUser({ username, password: password ?? '' }, store.db.users);
    if (err) return fail(res, 400, err);
    const u = { id: Store.id(), username, fullName: fullName || username, role: 'user', active: true, pass: hashPassword(password) };
    store.db.users.push(u);
    store.log(req.user.username, 'إضافة مستخدم', username);
    res.json({ user: publicUser(u) });
  });

  app.put('/api/users/:id', auth, admin, (req, res) => {
    const u = store.db.users.find((x) => x.id === req.params.id);
    if (!u) return fail(res, 404, 'غير موجود');
    const { username, password, fullName, active } = req.body || {};
    const err = validateNewUser({ username: username ?? u.username, password: password || undefined }, store.db.users, u.id);
    if (err) return fail(res, 400, err);
    if (username) u.username = username;
    if (fullName !== undefined) u.fullName = fullName;
    if (password) { u.pass = hashPassword(password); sessions.destroyUser(u.id); }
    if (active !== undefined && u.role !== 'admin') { u.active = !!active; if (!u.active) sessions.destroyUser(u.id); }
    store.touch();
    res.json({ user: publicUser(u) });
  });

  app.delete('/api/users/:id', auth, admin, (req, res) => {
    const i = store.db.users.findIndex((x) => x.id === req.params.id);
    if (i < 0) return fail(res, 404, 'غير موجود');
    if (store.db.users[i].role === 'admin') return fail(res, 400, 'لا يمكن حذف الأدمن');
    sessions.destroyUser(store.db.users[i].id);
    store.log(req.user.username, 'حذف مستخدم', store.db.users[i].username);
    store.db.users.splice(i, 1);
    store.touch();
    res.json({ ok: true });
  });

  // ── باقي الواجهة البرمجية: المنطق المشترك مع تطبيق الهاتف ──
  const api = createApi(store, {
    wa,
    publicUser,
    listUsers: () => store.db.users.map(publicUser),
    network,
    backupUsers: true,
  });
  // رد يصل والجلسة مفتوحة: يُسجَّل في الصف مباشرة
  wa.onIncoming = (phone, message) => api.ingestReply(phone, message);
  const raw = express.raw({ type: () => true, limit: '20mb' });
  app.use('/api', auth, (req, res, next) => {
    const isImport = req.method === 'POST' && req.path.startsWith('/import/');
    if (isImport) return raw(req, res, next);
    next();
  }, async (req, res) => {
    const out = await api.handle({ method: req.method, path: '/api' + req.path, query: req.query, body: req.body, user: req.user });
    if (out.file) {
      res.setHeader('Content-Type', out.file.type);
      res.setHeader('Content-Disposition', `attachment; filename="export${path.extname(out.file.name)}"; filename*=UTF-8''${encodeURIComponent(out.file.name)}`);
      res.setHeader('X-Data-Version', String(store.db.version));
      return res.send(typeof out.file.data === 'string' ? out.file.data : Buffer.from(out.file.data));
    }
    res.status(out.status).json(out.json);
  });

  return { app, store, wa, sessions };
}

/**
 * تشغيل الخادم مع إمكانية التبديل بين «هذه الحاسبة فقط» و«الشبكة المحلية» دون إعادة تشغيل البرنامج.
 */
async function startServer({ dataDir, port = Number(process.env.PORT) || 3000, host } = {}) {
  let server = null;
  let currentHost = null;
  let actualPort = port;
  const net = {
    get(lanState) {
      const lan = lanState !== undefined ? lanState : currentHost === '0.0.0.0';
      const urls = lanAddresses().map((a) => `http://${a}:${actualPort}`);
      return QRCode.toDataURL(urls[0] || `http://127.0.0.1:${actualPort}`, { margin: 1, width: 240 })
        .then((qr) => ({ lan, port: actualPort, urls, qr: lan && urls[0] ? qr : null, fixedByEnv: !!host }));
    },
    set(lan) {
      if (host) return net.get();
      // نرد على الطلب أولاً ثم نعيد ربط المنفذ، حتى لا ينقطع الطلب نفسه
      setTimeout(() => listen(lan ? '0.0.0.0' : '127.0.0.1').catch((e) => console.error('تعذر تغيير وضع الشبكة:', e.message)), 150);
      return net.get(lan);
    },
  };
  const ctx = createApp({ dataDir, network: net });

  function listen(h) {
    return new Promise((resolve, reject) => {
      const go = () => {
        const tryPort = (p, attempts) => {
          const s = ctx.app.listen(p, h);
          s.once('listening', () => { server = s; currentHost = h; actualPort = p; resolve(); });
          s.once('error', (e) => {
            // المنفذ مشغول: جرّب التالي (عند أول تشغيل فقط)
            if (e.code === 'EADDRINUSE' && attempts > 0 && !currentHost) tryPort(p + 1, attempts - 1);
            else reject(e);
          });
        };
        tryPort(actualPort, 10);
      };
      if (server) {
        const old = server;
        server = null;
        old.close(go);
        if (old.closeAllConnections) old.closeAllConnections();
      } else go();
    });
  }

  await listen(host || (ctx.store.db.settings.lanAccess ? '0.0.0.0' : '127.0.0.1'));
  const stop = async () => {
    // تسجيل خروج واتساب بمهلة قصيرة، ثم إغلاق المتصفح قسراً حتى لا يبقى يعمل بعد خروج البرنامج
    try { await Promise.race([ctx.wa.stop(), new Promise((r) => setTimeout(r, 4000))]); } catch {}
    try { ctx.wa.killNow(); } catch {}
    try { await ctx.store.saveNow(); } catch {}
    if (server) await new Promise((r) => { server.close(r); if (server.closeAllConnections) server.closeAllConnections(); });
  };
  return Object.assign(ctx, { url: () => `http://127.0.0.1:${actualPort}`, network: net, stop });
}

if (require.main === module) {
  startServer({
    dataDir: process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data'),
    host: process.env.HOST,
  }).then(async (s) => {
    const n = await s.network.get();
    console.log('────────────────────────────────────────────');
    console.log(' نظام جولات ومفكرة السيد محافظ الأنبار');
    console.log(` افتح المتصفح على: ${s.url().replace('127.0.0.1', 'localhost')}`);
    if (n.lan) console.log(` متاح للهواتف والحاسبات في الشبكة على: ${n.urls.join(' ، ')}`);
    console.log(' لإيقاف البرنامج اضغط Ctrl+C');
    console.log('────────────────────────────────────────────');
    const shutdown = async () => {
      console.log('\nجارٍ الإغلاق وحذف جلسة واتساب...');
      setTimeout(() => process.exit(0), 4000).unref();
      await s.stop();
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }).catch((e) => { console.error('تعذر التشغيل:', e.message); process.exit(1); });
}

module.exports = { createApp, startServer, lanAddresses };
