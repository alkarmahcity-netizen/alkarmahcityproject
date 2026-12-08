'use strict';
// نظام جولات ومفكرة السيد محافظ الأنبار — الخادم المحلي
// التشغيل: node server.js ثم افتح http://localhost:3000

const path = require('path');
const fs = require('fs');
const express = require('express');
const { Store, COLLECTIONS, defaultSettings } = require('./lib/store');
const { hashPassword, verifyPassword, Sessions, publicUser, validateNewUser, MAX_USERS } = require('./lib/auth');
const { importRows, exportSheet } = require('./lib/excel');
const { WhatsAppManager } = require('./lib/whatsapp');
const { displayPhone, normalizeIraqPhone } = require('./lib/phone');

// الحقول المسموح بتعديلها لكل مجموعة
const FIELDS = {
  tours: ['name', 'area', 'date', 'notes'],
  tourRows: ['tourId', 'name', 'phone', 'requestType', 'directive', 'entityId', 'entityName', 'status', 'notes', 'order'],
  meetings: ['title', 'date', 'place', 'chair', 'attendees', 'notes'],
  meetingItems: ['meetingId', 'text', 'entityId', 'entityName', 'deadline', 'status', 'notes', 'order'],
  directives: ['date', 'subject', 'text', 'entityId', 'entityName', 'deadline', 'priority', 'status', 'notes'],
  entities: ['title', 'person', 'phone', 'category', 'notes', 'order'],
};
const ACTIONABLE = ['tourRows', 'meetingItems', 'directives'];
const PARENT_DELETE = { tours: ['tourRows', 'tourId'], meetings: ['meetingItems', 'meetingId'] };
const STATUSES = ['done', 'progress', 'none', ''];

function createApp({ dataDir = path.join(__dirname, 'data') } = {}) {
  const store = new Store(dataDir);
  const sessions = new Sessions();
  const wa = new WhatsAppManager(dataDir, () => store.db.settings);
  const failed = new Map(); // محاولات الدخول الفاشلة

  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '25mb' }));
  // رقم نسخة البيانات في كل استجابة لتمكين المزامنة بين المستخدمين
  app.use('/api', (req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => { res.setHeader('X-Data-Version', String(store.db.version)); return json(body); };
    next();
  });
  app.use('/fonts', express.static(path.join(path.dirname(require.resolve('@fontsource/cairo/package.json')), 'files'), { maxAge: '30d' }));
  app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }));

  // ── أدوات ─────────────────────────────────────────
  const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=').map(decodeURIComponent)).filter((p) => p[0]));
  const userOf = (req) => {
    const s = sessions.get(cookies(req).sid);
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
  const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj && obj[k] !== undefined).map((k) => [k, clean(obj[k])]));
  const clean = (v) => (typeof v === 'string' ? v.slice(0, 5000) : typeof v === 'number' || typeof v === 'boolean' ? v : v == null ? '' : String(v).slice(0, 5000));
  const setCookie = (res, token, maxAge) =>
    res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`);
  const fail = (res, code, msg) => res.status(code).json({ error: msg });
  const asyncH = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => { console.error(e); fail(res, 500, e.message || 'خطأ في الخادم'); });

  function normalizeRecord(col, rec) {
    if ('status' in rec && !STATUSES.includes(rec.status)) rec.status = 'none';
    if ('phone' in rec) rec.phone = displayPhone(rec.phone);
    if ('entityId' in rec && rec.entityId) {
      const e = store.get('entities', rec.entityId);
      if (e) rec.entityName = e.title;
      else rec.entityId = '';
    }
    return rec;
  }

  function matchEntity(name) {
    if (!name) return null;
    const n = (s) => String(s).replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();
    const target = n(name);
    const ents = store.db.entities.filter((e) => e.title);
    return ents.find((e) => n(e.title) === target) || ents.find((e) => n(e.title).includes(target) || target.includes(n(e.title))) || null;
  }

  // ── الإعداد الأول وتسجيل الدخول ───────────────────
  app.get('/api/setup-needed', (req, res) => res.json({ needed: !store.db.users.some((u) => u.role === 'admin') }));

  app.post('/api/setup', (req, res) => {
    if (store.db.users.some((u) => u.role === 'admin')) return fail(res, 400, 'تم إعداد النظام مسبقاً');
    const { username, password, fullName } = req.body || {};
    const err = validateNewUser({ username, password: password ?? '' }, store.db.users);
    if (err) return fail(res, 400, err);
    const u = { id: Store.id(), username, fullName: fullName || 'مدير النظام', role: 'admin', active: true, pass: hashPassword(password) };
    store.db.users.push(u);
    store.saveNow();
    setCookie(res, sessions.create(u.id), 12 * 3600);
    res.json({ user: publicUser(u) });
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
    setCookie(res, sessions.create(u.id), 12 * 3600);
    store.log(u.username, 'دخول', '');
    res.json({ user: publicUser(u) });
  });

  app.post('/api/logout', (req, res) => {
    sessions.destroy(cookies(req).sid);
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

  // ── المستخدمون (الأدمن) ─────────────────────────────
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

  // ── البيانات ────────────────────────────────────────
  app.get('/api/version', auth, (req, res) => res.json({ version: store.db.version }));

  app.get('/api/data', auth, (req, res) => {
    const out = { version: store.db.version, settings: store.db.settings, user: publicUser(req.user) };
    for (const c of Object.keys(FIELDS)) out[c] = store.db[c];
    out.users = store.db.users.map(publicUser);
    res.json(out);
  });

  app.post('/api/c/:col', auth, (req, res) => {
    const col = req.params.col;
    if (!FIELDS[col]) return fail(res, 404, 'مجموعة غير معروفة');
    const rec = normalizeRecord(col, pick(req.body, FIELDS[col]));
    if (ACTIONABLE.includes(col)) { rec.sent = false; if (!rec.status) rec.status = 'none'; }
    rec.createdBy = req.user.username;
    res.json(store.insert(col, rec));
  });

  app.post('/api/c/:col/bulk', auth, (req, res) => {
    const col = req.params.col;
    if (!FIELDS[col]) return fail(res, 404, 'مجموعة غير معروفة');
    const items = Array.isArray(req.body && req.body.items) ? req.body.items.slice(0, 2000) : [];
    const out = items.map((it) => {
      const rec = normalizeRecord(col, pick(it, FIELDS[col]));
      if (ACTIONABLE.includes(col)) { rec.sent = false; if (!rec.status) rec.status = 'none'; }
      rec.createdBy = req.user.username;
      return store.insert(col, rec);
    });
    res.json({ items: out });
  });

  app.put('/api/c/:col/:id', auth, (req, res) => {
    const col = req.params.col;
    if (!FIELDS[col]) return fail(res, 404, 'مجموعة غير معروفة');
    const patch = normalizeRecord(col, pick(req.body, FIELDS[col]));
    // إلغاء علامة الإرسال يدوياً
    if (ACTIONABLE.includes(col) && req.body && req.body.sent === false) Object.assign(patch, { sent: false, sentAt: '', sentBy: '', sentTo: '', sentVia: '' });
    // تغيير الجهة بعد الإرسال يعني أن التوجيه لم يُرسل للجهة الجديدة
    const before = store.get(col, req.params.id);
    if (before && ACTIONABLE.includes(col) && 'entityId' in patch && patch.entityId !== before.entityId && before.sent) {
      Object.assign(patch, { sent: false, sentAt: '', sentBy: '', sentTo: '', sentVia: '' });
    }
    if (patch.status && before && patch.status !== before.status) { patch.statusAt = new Date().toISOString(); patch.statusBy = req.user.username; }
    const rec = store.update(col, req.params.id, patch);
    if (!rec) return fail(res, 404, 'غير موجود');
    res.json(rec);
  });

  app.delete('/api/c/:col/:id', auth, (req, res) => {
    const col = req.params.col;
    if (!FIELDS[col]) return fail(res, 404, 'مجموعة غير معروفة');
    if ((col === 'tours' || col === 'meetings') && req.user.role !== 'admin') return fail(res, 403, 'حذف الجولة أو الاجتماع كاملاً للأدمن فقط');
    const rec = store.get(col, req.params.id);
    if (!rec) return fail(res, 404, 'غير موجود');
    if (PARENT_DELETE[col]) {
      const [child, key] = PARENT_DELETE[col];
      store.db[child] = store.db[child].filter((r) => r[key] !== rec.id);
    }
    store.remove(col, rec.id);
    store.log(req.user.username, 'حذف', `${col}: ${rec.name || rec.title || rec.text || rec.id}`);
    res.json({ ok: true });
  });

  // ── Excel ───────────────────────────────────────────
  const rawXlsx = express.raw({ type: () => true, limit: '20mb' });

  // استيراد إلى جولة موجودة، أو إنشاء جولة جديدة إن كان tourId = new
  app.post('/api/import/tour/:tourId', auth, rawXlsx, asyncH(async (req, res) => {
    let parsed;
    try { parsed = await importRows(req.body); } catch (e) { return fail(res, 400, 'تعذر قراءة الملف: ' + e.message); }
    let tour;
    if (req.params.tourId === 'new') {
      const name = String(req.query.name || parsed.title || 'جولة جديدة').slice(0, 200);
      tour = store.insert('tours', { name, area: String(req.query.area || ''), date: String(req.query.date || new Date().toISOString().slice(0, 10)), notes: '', createdBy: req.user.username });
    } else {
      tour = store.get('tours', req.params.tourId);
      if (!tour) return fail(res, 404, 'الجولة غير موجودة');
    }
    const base = store.db.tourRows.filter((r) => r.tourId === tour.id).length;
    parsed.rows.forEach((r, i) => {
      const ent = matchEntity(r.entityName);
      store.insert('tourRows', {
        tourId: tour.id, name: r.name, phone: r.phone, requestType: r.requestType, directive: r.directive,
        entityId: ent ? ent.id : '', entityName: ent ? ent.title : r.entityName, status: r.status || 'none',
        notes: r.notes, order: base + i, sent: false, createdBy: req.user.username,
      });
    });
    store.log(req.user.username, 'استيراد Excel', `${tour.name}: ${parsed.rows.length} صف`);
    res.json({ tour, count: parsed.rows.length, title: parsed.title, mapped: parsed.mapped });
  }));

  app.post('/api/import/entities', auth, rawXlsx, asyncH(async (req, res) => {
    let parsed;
    try { parsed = await importRows(req.body); } catch (e) { return fail(res, 400, 'تعذر قراءة الملف: ' + e.message); }
    let added = 0, updated = 0;
    for (const r of parsed.rows) {
      const title = r.entityName || r.requestType || r.name;
      if (!title) continue;
      const person = r.entityName ? r.name : '';
      const existing = store.db.entities.find((e) => e.title === title);
      if (existing) { store.update('entities', existing.id, { person: person || existing.person, phone: r.phone || existing.phone }); updated++; }
      else { store.insert('entities', { title, person, phone: r.phone, category: '', notes: r.notes }); added++; }
    }
    res.json({ added, updated });
  }));

  const entityPhone = (r) => { const e = r.entityId && store.get('entities', r.entityId); return e ? e.phone : ''; };
  const sendXlsx = async (res, filename, spec) => {
    const buf = await exportSheet(spec);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="export.xlsx"; filename*=UTF-8''${encodeURIComponent(filename)}.xlsx`);
    res.send(Buffer.from(buf));
  };
  const actionCols = [
    { header: 'الجهة المعنية', key: 'entityName', width: 22 },
    { header: 'رقم الجهة', key: 'entityPhone', width: 15, kind: 'phone' },
    { header: 'الإرسال', key: 'sent', width: 12, kind: 'sent' },
    { header: 'تاريخ الإرسال', key: 'sentDate', width: 13 },
    { header: 'حالة الإنجاز', key: 'status', width: 13, kind: 'status' },
    { header: 'الملاحظات', key: 'notes', width: 28 },
  ];
  const withExtra = (rows) => rows.map((r) => ({ ...r, entityPhone: entityPhone(r), sentDate: r.sentAt ? r.sentAt.slice(0, 10) : '' }));

  app.get('/api/export/tour/:id', auth, asyncH(async (req, res) => {
    const tour = store.get('tours', req.params.id);
    if (!tour) return fail(res, 404, 'غير موجود');
    const rows = store.db.tourRows.filter((r) => r.tourId === tour.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    await sendXlsx(res, tour.name, {
      title: `${tour.name}${tour.date ? '  ' + tour.date : ''}`, sheetName: tour.name,
      columns: [
        { header: 'الاسم الثلاثي', key: 'name', width: 24 },
        { header: 'الهاتف', key: 'phone', width: 15, kind: 'phone' },
        { header: 'نوع الطلب', key: 'requestType', width: 30 },
        { header: 'التوجيه', key: 'directive', width: 30 },
        ...actionCols,
      ],
      rows: withExtra(rows),
    });
  }));

  app.get('/api/export/meeting/:id', auth, asyncH(async (req, res) => {
    const m = store.get('meetings', req.params.id);
    if (!m) return fail(res, 404, 'غير موجود');
    const rows = store.db.meetingItems.filter((r) => r.meetingId === m.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    await sendXlsx(res, m.title, {
      title: `${m.title}${m.date ? '  ' + m.date : ''}`, sheetName: m.title,
      columns: [{ header: 'المخرج / القرار', key: 'text', width: 45 }, { header: 'الموعد النهائي', key: 'deadline', width: 13 }, ...actionCols],
      rows: withExtra(rows),
    });
  }));

  app.get('/api/export/directives', auth, asyncH(async (req, res) => {
    const rows = [...store.db.directives].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    await sendXlsx(res, 'توجيهات السيد المحافظ', {
      title: 'توجيهات السيد المحافظ الخاصة', sheetName: 'التوجيهات',
      columns: [
        { header: 'التاريخ', key: 'date', width: 12 },
        { header: 'الموضوع', key: 'subject', width: 22 },
        { header: 'نص التوجيه', key: 'text', width: 45 },
        { header: 'الموعد النهائي', key: 'deadline', width: 13 },
        ...actionCols,
      ],
      rows: withExtra(rows),
    });
  }));

  app.get('/api/export/entities', auth, asyncH(async (req, res) => {
    await sendXlsx(res, 'دليل أرقام الجهات', {
      title: 'دليل أرقام الجهات والمدراء', sheetName: 'الدليل',
      columns: [
        { header: 'الجهة / المنصب', key: 'title', width: 28 },
        { header: 'الاسم', key: 'person', width: 24 },
        { header: 'الهاتف', key: 'phone', width: 15, kind: 'phone' },
        { header: 'التصنيف', key: 'category', width: 16 },
        { header: 'الملاحظات', key: 'notes', width: 28 },
      ],
      rows: store.db.entities,
    });
  }));

  // ── واتساب ──────────────────────────────────────────
  app.get('/api/wa/status', auth, (req, res) => res.json(wa.status()));
  app.post('/api/wa/start', auth, admin, asyncH(async (req, res) => {
    try { res.json(await wa.start(req.user.username)); store.log(req.user.username, 'فتح واتساب', ''); }
    catch (e) { fail(res, 400, e.message); }
  }));
  app.post('/api/wa/stop', auth, admin, asyncH(async (req, res) => {
    res.json(await wa.stop());
    store.log(req.user.username, 'إغلاق واتساب', '');
  }));

  function markSent(col, rec, user, to, via) {
    return store.update(col, rec.id, { sent: true, sentAt: new Date().toISOString(), sentBy: user.username, sentTo: to, sentVia: via });
  }

  // يقبل id واحداً أو ids لعدة صفوف تُرسل في رسالة مجمّعة واحدة للجهة نفسها
  app.post('/api/wa/send', auth, asyncH(async (req, res) => {
    if (req.user.role !== 'admin' && !store.db.settings.usersMaySend) return fail(res, 403, 'الإرسال للأدمن فقط');
    const { col, phone, text } = req.body || {};
    const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids : [req.body && req.body.id];
    if (!ACTIONABLE.includes(col)) return fail(res, 400, 'نوع غير صالح');
    const recs = ids.map((id) => store.get(col, id)).filter(Boolean);
    if (!recs.length) return fail(res, 404, 'غير موجود');
    if (!text || !String(text).trim()) return fail(res, 400, 'نص الرسالة فارغ');
    const target = phone || entityPhone(recs[0]);
    if (!normalizeIraqPhone(target)) return fail(res, 400, 'لا يوجد رقم صالح للجهة');
    try {
      const r = await wa.send(target, String(text).slice(0, 4000));
      const updated = recs.map((rec) => markSent(col, rec, req.user, displayPhone(target), 'whatsapp'));
      store.log(req.user.username, 'إرسال واتساب', `${recs[0].entityName || ''} ← ${displayPhone(target)} (${recs.length})`);
      res.json({ ok: true, records: updated, record: updated[0], to: r.to });
    } catch (e) { fail(res, 400, e.message); }
  }));

  // تأكيد الإرسال اليدوي (عبر رابط wa.me أو مكالمة/كتاب رسمي)
  app.post('/api/mark-sent', auth, (req, res) => {
    const { col, phone, via } = req.body || {};
    const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids : [req.body && req.body.id];
    if (!ACTIONABLE.includes(col)) return fail(res, 400, 'نوع غير صالح');
    const recs = ids.map((id) => store.get(col, id)).filter(Boolean);
    if (!recs.length) return fail(res, 404, 'غير موجود');
    const updated = recs.map((rec) => markSent(col, rec, req.user, displayPhone(phone || entityPhone(rec)), ['link', 'manual'].includes(via) ? via : 'manual'));
    store.log(req.user.username, 'تأشير إرسال', `${recs[0].entityName || ''} (${recs.length})`);
    res.json({ ok: true, records: updated, record: updated[0] });
  });

  // ── الإعدادات والنسخ الاحتياطي ─────────────────────
  app.put('/api/settings', auth, admin, (req, res) => {
    const b = req.body || {};
    const s = store.db.settings;
    if (typeof b.orgName === 'string') s.orgName = b.orgName.slice(0, 200);
    if (typeof b.messageTemplate === 'string') s.messageTemplate = b.messageTemplate.slice(0, 3000);
    if (b.waIdleMinutes !== undefined) s.waIdleMinutes = Math.min(120, Math.max(2, Number(b.waIdleMinutes) || 15));
    if (b.sendDelaySeconds !== undefined) s.sendDelaySeconds = Math.min(60, Math.max(2, Number(b.sendDelaySeconds) || 4));
    if (b.usersMaySend !== undefined) s.usersMaySend = !!b.usersMaySend;
    if (b.resetTemplate) s.messageTemplate = defaultSettings().messageTemplate;
    store.touch();
    res.json(s);
  });

  app.get('/api/log', auth, admin, (req, res) => res.json({ log: store.db.log.slice(-500).reverse() }));

  app.get('/api/backup', auth, admin, (req, res) => {
    store.saveNow();
    const day = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Disposition', `attachment; filename="governor-backup-${day}.json"`);
    res.json({ ...store.db, users: store.db.users });
  });

  app.post('/api/restore', auth, admin, (req, res) => {
    const b = req.body;
    if (!b || !Array.isArray(b.tours) || !Array.isArray(b.entities)) return fail(res, 400, 'ملف النسخة الاحتياطية غير صالح');
    store.saveNow();
    fs.copyFileSync(store.file, store.file.replace(/\.json$/, `.before-restore-${Date.now()}.json`));
    for (const c of COLLECTIONS) if (Array.isArray(b[c])) store.db[c] = b[c];
    if (b.settings) store.db.settings = { ...defaultSettings(), ...b.settings };
    // نُبقي حسابات المستخدمين الحالية حتى لا يُقفل الأدمن خارج النظام
    store.db.version++;
    store.saveNow();
    store.log(req.user.username, 'استعادة نسخة احتياطية', '');
    res.json({ ok: true });
  });

  app.use('/api', (req, res) => fail(res, 404, 'غير موجود'));

  return { app, store, wa, sessions };
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '127.0.0.1';
  const { app, store, wa } = createApp(process.env.DATA_DIR ? { dataDir: path.resolve(process.env.DATA_DIR) } : undefined);
  const server = app.listen(PORT, HOST, () => {
    console.log('────────────────────────────────────────────');
    console.log(' نظام جولات ومفكرة السيد محافظ الأنبار');
    console.log(` افتح المتصفح على: http://localhost:${PORT}`);
    if (HOST === '0.0.0.0') console.log(' (متاح أيضاً لحاسبات الشبكة المحلية عبر عنوان IP هذه الحاسبة)');
    console.log(' لإيقاف البرنامج اضغط Ctrl+C');
    console.log('────────────────────────────────────────────');
  });
  const shutdown = async () => {
    console.log('\nجارٍ الإغلاق وحذف جلسة واتساب...');
    try { await wa.stop(); } catch {}
    try { store.saveNow(); } catch {}
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createApp };
