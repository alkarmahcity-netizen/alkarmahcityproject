// منطق البرنامج المشترك: نفس الكود يخدم الحاسبة (عبر Express) وتطبيق الهاتف في الوضع المستقل.
// handle({ method, path, query, body, user }) => { status, json } أو { status, file: { data, name, type } }
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./store'), require('./excel'), require('./phone'));
  else root.GT_api = factory(root.GT_store, root.GT_excel, root.GT_phone);
})(typeof self !== 'undefined' ? self : this, function (storeLib, excel, phone) {
  'use strict';

  const { COLLECTIONS, defaultSettings } = storeLib;
  const { importRows, exportSheet } = excel;
  const { displayPhone, normalizeIraqPhone } = phone;

  const FIELDS = {
    tours: ['name', 'area', 'date', 'notes'],
    tourRows: ['tourId', 'name', 'phone', 'requestType', 'directive', 'entityId', 'entityName', 'status', 'notes', 'order'],
    meetings: ['title', 'date', 'place', 'chair', 'attendees', 'notes'],
    meetingItems: ['meetingId', 'text', 'entityId', 'entityName', 'deadline', 'status', 'notes', 'order'],
    directives: ['date', 'subject', 'text', 'entityId', 'entityName', 'deadline', 'priority', 'status', 'notes', 'order'],
    entities: ['title', 'person', 'phone', 'category', 'notes', 'order'],
  };
  const ACTIONABLE = ['tourRows', 'meetingItems', 'directives'];
  const PARENT_DELETE = { tours: ['tourRows', 'tourId'], meetings: ['meetingItems', 'meetingId'] };
  const STATUSES = ['done', 'progress', 'none', ''];
  const UNSENT = { sent: false, sentAt: '', sentBy: '', sentTo: '', sentVia: '' };
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
  const fail = (status, msg) => { throw new HttpError(status, msg); };

  /**
   * hooks: {
   *   wa?: WhatsAppManager (الحاسبة فقط),
   *   listUsers(): [], publicUser(u),
   *   network?: { get(), set(lan) } (الحاسبة فقط)
   * }
   */
  function createApi(store, hooks = {}) {
    const wa = hooks.wa || null;
    const routes = [];
    const on = (method, pattern, opts, fn) => {
      if (typeof opts === 'function') { fn = opts; opts = {}; }
      const keys = [];
      const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
      routes.push({ method, re, keys, fn, admin: !!opts.admin });
    };

    const clean = (v) => (typeof v === 'string' ? v.slice(0, 5000) : typeof v === 'number' || typeof v === 'boolean' ? v : v == null ? '' : String(v).slice(0, 5000));
    const pick = (obj, keys) => {
      const out = {};
      for (const k of keys) if (obj && obj[k] !== undefined) out[k] = clean(obj[k]);
      return out;
    };
    const colOf = (c) => { if (!FIELDS[c]) fail(404, 'مجموعة غير معروفة'); return c; };

    function normalizeRecord(rec) {
      if ('status' in rec && !STATUSES.includes(rec.status)) rec.status = 'none';
      if ('phone' in rec) rec.phone = displayPhone(rec.phone);
      if ('entityId' in rec && rec.entityId) {
        const e = store.get('entities', rec.entityId);
        if (e) rec.entityName = e.title; else rec.entityId = '';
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

    const entityPhone = (r) => { const e = r.entityId && store.get('entities', r.entityId); return e ? e.phone : ''; };
    const markSent = (col, rec, user, to, via) => store.update(col, rec.id, { sent: true, sentAt: new Date().toISOString(), sentBy: user.username, sentTo: to, sentVia: via });
    const recsOf = (col, body) => {
      if (!ACTIONABLE.includes(col)) fail(400, 'نوع غير صالح');
      const ids = Array.isArray(body && body.ids) ? body.ids : [body && body.id];
      const recs = ids.map((id) => store.get(col, id)).filter(Boolean);
      if (!recs.length) fail(404, 'غير موجود');
      return recs;
    };

    // ── البيانات ─────────────────────────────
    on('GET', '/api/version', () => ({ version: store.db.version }));

    on('GET', '/api/data', ({ user }) => {
      const out = { version: store.db.version, settings: store.db.settings, user: hooks.publicUser ? hooks.publicUser(user) : user };
      for (const c of Object.keys(FIELDS)) out[c] = store.db[c];
      out.users = hooks.listUsers ? hooks.listUsers() : [];
      out.features = { whatsapp: !!wa, network: !!hooks.network, multiUser: !!hooks.listUsers };
      return out;
    });

    on('POST', '/api/c/:col', ({ params, body, user }) => {
      const col = colOf(params.col);
      const rec = normalizeRecord(pick(body, FIELDS[col]));
      if (ACTIONABLE.includes(col)) { rec.sent = false; if (!rec.status) rec.status = 'none'; }
      rec.createdBy = user.username;
      return store.insert(col, rec);
    });

    on('POST', '/api/c/:col/bulk', ({ params, body, user }) => {
      const col = colOf(params.col);
      const items = Array.isArray(body && body.items) ? body.items.slice(0, 2000) : [];
      return {
        items: items.map((it) => {
          const rec = normalizeRecord(pick(it, FIELDS[col]));
          if (ACTIONABLE.includes(col)) { rec.sent = false; if (!rec.status) rec.status = 'none'; }
          rec.createdBy = user.username;
          return store.insert(col, rec);
        }),
      };
    });

    on('PUT', '/api/c/:col/:id', ({ params, body, user }) => {
      const col = colOf(params.col);
      const patch = normalizeRecord(pick(body, FIELDS[col]));
      if (ACTIONABLE.includes(col) && body && body.sent === false) Object.assign(patch, UNSENT);
      const before = store.get(col, params.id);
      // تغيير الجهة بعد الإرسال يعني أن التوجيه لم يُرسل للجهة الجديدة
      if (before && ACTIONABLE.includes(col) && 'entityId' in patch && patch.entityId !== before.entityId && before.sent) Object.assign(patch, UNSENT);
      if (patch.status && before && patch.status !== before.status) { patch.statusAt = new Date().toISOString(); patch.statusBy = user.username; }
      const rec = store.update(col, params.id, patch);
      if (!rec) fail(404, 'غير موجود');
      return rec;
    });

    on('DELETE', '/api/c/:col/:id', ({ params, user }) => {
      const col = colOf(params.col);
      if ((col === 'tours' || col === 'meetings') && user.role !== 'admin') fail(403, 'حذف الجولة أو الاجتماع كاملاً للأدمن فقط');
      const rec = store.get(col, params.id);
      if (!rec) fail(404, 'غير موجود');
      if (PARENT_DELETE[col]) {
        const [child, key] = PARENT_DELETE[col];
        store.db[child] = store.db[child].filter((r) => r[key] !== rec.id);
      }
      store.remove(col, rec.id);
      store.log(user.username, 'حذف', `${col}: ${rec.name || rec.title || rec.text || rec.id}`);
      return { ok: true };
    });

    // ── Excel ────────────────────────────────
    const parse = async (body) => {
      try { return await importRows(body); } catch (e) { return fail(400, 'تعذر قراءة الملف: ' + e.message); }
    };

    on('POST', '/api/import/tour/:tourId', async ({ params, query, body, user }) => {
      const parsed = await parse(body);
      let tour;
      if (params.tourId === 'new') {
        const name = String(query.name || parsed.title || 'جولة جديدة').slice(0, 200);
        tour = store.insert('tours', { name, area: String(query.area || ''), date: String(query.date || new Date().toISOString().slice(0, 10)), notes: '', createdBy: user.username });
      } else {
        tour = store.get('tours', params.tourId);
        if (!tour) fail(404, 'الجولة غير موجودة');
      }
      const base = store.db.tourRows.filter((r) => r.tourId === tour.id).length;
      parsed.rows.forEach((r, i) => {
        const ent = matchEntity(r.entityName);
        store.insert('tourRows', {
          tourId: tour.id, name: r.name, phone: r.phone, requestType: r.requestType, directive: r.directive,
          entityId: ent ? ent.id : '', entityName: ent ? ent.title : r.entityName, status: r.status || 'none',
          notes: r.notes, order: base + i, sent: false, createdBy: user.username,
        });
      });
      store.log(user.username, 'استيراد Excel', `${tour.name}: ${parsed.rows.length} صف`);
      return { tour, count: parsed.rows.length, title: parsed.title, mapped: parsed.mapped };
    });

    on('POST', '/api/import/entities', async ({ body }) => {
      const parsed = await parse(body);
      let added = 0, updated = 0;
      for (const r of parsed.rows) {
        const title = r.entityName || r.requestType || r.name;
        if (!title) continue;
        const person = r.entityName ? r.name : '';
        const existing = store.db.entities.find((e) => e.title === title);
        if (existing) { store.update('entities', existing.id, { person: person || existing.person, phone: r.phone || existing.phone }); updated++; }
        else { store.insert('entities', { title, person, phone: r.phone, category: '', notes: r.notes, order: store.db.entities.length }); added++; }
      }
      return { added, updated };
    });

    const xlsx = async (name, spec) => ({ file: { data: await exportSheet(spec), name: name + '.xlsx', type: XLSX } });
    const actionCols = [
      { header: 'الجهة المعنية', key: 'entityName', width: 22 },
      { header: 'رقم الجهة', key: 'entityPhone', width: 15, kind: 'phone' },
      { header: 'الإرسال', key: 'sent', width: 12, kind: 'sent' },
      { header: 'تاريخ الإرسال', key: 'sentDate', width: 13 },
      { header: 'حالة الإنجاز', key: 'status', width: 13, kind: 'status' },
      { header: 'الملاحظات', key: 'notes', width: 28 },
    ];
    const withExtra = (rows) => rows.map((r) => Object.assign({}, r, { entityPhone: entityPhone(r), sentDate: r.sentAt ? r.sentAt.slice(0, 10) : '' }));
    const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.createdAt).localeCompare(String(b.createdAt));

    on('GET', '/api/export/tour/:id', ({ params }) => {
      const tour = store.get('tours', params.id);
      if (!tour) fail(404, 'غير موجود');
      const rows = store.db.tourRows.filter((r) => r.tourId === tour.id).sort(byOrder);
      return xlsx(tour.name, {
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
    });

    on('GET', '/api/export/meeting/:id', ({ params }) => {
      const m = store.get('meetings', params.id);
      if (!m) fail(404, 'غير موجود');
      const rows = store.db.meetingItems.filter((r) => r.meetingId === m.id).sort(byOrder);
      return xlsx(m.title, {
        title: `${m.title}${m.date ? '  ' + m.date : ''}`, sheetName: m.title,
        columns: [{ header: 'المخرج / القرار', key: 'text', width: 45 }, { header: 'الموعد النهائي', key: 'deadline', width: 13 }, ...actionCols],
        rows: withExtra(rows),
      });
    });

    on('GET', '/api/export/directives', () => xlsx('توجيهات السيد المحافظ', {
      title: 'توجيهات السيد المحافظ الخاصة', sheetName: 'التوجيهات',
      columns: [
        { header: 'التاريخ', key: 'date', width: 12 },
        { header: 'الموضوع', key: 'subject', width: 22 },
        { header: 'نص التوجيه', key: 'text', width: 45 },
        { header: 'الموعد النهائي', key: 'deadline', width: 13 },
        ...actionCols,
      ],
      rows: withExtra([...store.db.directives].sort(byOrder)),
    }));

    on('GET', '/api/export/entities', () => xlsx('دليل أرقام الجهات', {
      title: 'دليل أرقام الجهات والمدراء', sheetName: 'الدليل',
      columns: [
        { header: 'الجهة / المنصب', key: 'title', width: 28 },
        { header: 'الاسم', key: 'person', width: 24 },
        { header: 'الهاتف', key: 'phone', width: 15, kind: 'phone' },
        { header: 'التصنيف', key: 'category', width: 16 },
        { header: 'الملاحظات', key: 'notes', width: 28 },
      ],
      rows: [...store.db.entities].sort(byOrder),
    }));

    // ── الإرسال ──────────────────────────────
    on('GET', '/api/wa/status', () => (wa ? wa.status() : { installed: false, supported: false, state: 'off' }));
    on('POST', '/api/wa/start', { admin: true }, async ({ user }) => {
      if (!wa) fail(400, 'ربط واتساب متاح في برنامج الحاسبة فقط');
      try { const s = await wa.start(user.username); store.log(user.username, 'فتح واتساب', ''); return s; } catch (e) { return fail(400, e.message); }
    });
    on('POST', '/api/wa/stop', { admin: true }, async ({ user }) => {
      if (!wa) return { state: 'off' };
      const s = await wa.stop();
      store.log(user.username, 'إغلاق واتساب', '');
      return s;
    });

    // جهات اتصال هاتف واتساب المربوط، لإضافتها إلى دليل الجهات
    on('GET', '/api/wa/contacts', async ({ user }) => {
      if (!wa) fail(400, 'جلب جهات واتساب متاح في برنامج الحاسبة فقط');
      if (user.role !== 'admin' && !store.db.settings.usersMaySend) fail(403, 'متاح للأدمن فقط');
      let list;
      try { list = await wa.contacts(); } catch (e) { fail(400, e.message); }
      store.log(user.username, 'جلب جهات واتساب', String(list.length));
      return { contacts: list.map((c) => ({ name: c.name, phone: displayPhone(c.phone) })).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar')) };
    });

    // يقبل id واحداً أو ids لعدة صفوف تُرسل في رسالة مجمّعة واحدة للجهة نفسها
    on('POST', '/api/wa/send', async ({ body, user }) => {
      if (!wa) fail(400, 'ربط واتساب متاح في برنامج الحاسبة فقط');
      if (user.role !== 'admin' && !store.db.settings.usersMaySend) fail(403, 'الإرسال للأدمن فقط');
      const col = body && body.col;
      const recs = recsOf(col, body);
      const text = body.text;
      if (!text || !String(text).trim()) fail(400, 'نص الرسالة فارغ');
      const target = body.phone || entityPhone(recs[0]);
      if (!normalizeIraqPhone(target)) fail(400, 'لا يوجد رقم صالح للجهة');
      let r;
      const card = cleanCard(body.card);
      const caption = body.caption ? String(body.caption).slice(0, 1000) : String(text).slice(0, 1000);
      try { r = await wa.send(target, String(text).slice(0, 4000), card && store.db.settings.sendAsCard !== false ? { card, caption } : {}); } catch (e) { fail(400, e.message); }
      const updated = recs.map((rec) => markSent(col, rec, user, displayPhone(target), 'whatsapp'));
      store.log(user.username, 'إرسال واتساب', `${recs[0].entityName || ''} ← ${displayPhone(target)} (${recs.length})`);
      return { ok: true, records: updated, record: updated[0], to: r.to, asCard: !!r.asCard, cardError: r.cardError || '' };
    });

    /** بيانات «بطاقة التوجيه» القادمة من الواجهة: نصوص مقصوصة فقط */
    function cleanCard(c) {
      if (!c || typeof c !== 'object' || !Array.isArray(c.items) || !c.items.length) return null;
      const t = (v, n = 300) => (v == null ? '' : String(v).slice(0, n));
      return {
        org: t(store.db.settings.orgName, 120), source: t(c.source, 200), entity: t(c.entity, 200),
        date: t(c.date, 10), replyHint: !!c.replyHint,
        items: c.items.slice(0, 20).map((it) => ({
          ref: t(it && it.ref, 6), name: t(it && it.name, 120), phone: t(it && it.phone, 30), requestType: t(it && it.requestType, 150),
          directive: t(it && it.directive, 600), deadline: t(it && it.deadline, 10), notes: t(it && it.notes, 300),
        })),
      };
    }

    // ── التذكير: جهات لم تُجب خلال المدة المحددة ──
    // items: [{ col, id }] لجهة واحدة؛ via: whatsapp (يُرسل من البرنامج) أو link/manual (تأشير فقط)
    on('POST', '/api/remind', async ({ body, user }) => {
      const b = body || {};
      const items = (Array.isArray(b.items) ? b.items : []).slice(0, 200)
        .map((x) => x && ACTIONABLE.includes(x.col) && { col: x.col, rec: store.get(x.col, x.id) }).filter((x) => x && x.rec);
      if (!items.length) fail(404, 'غير موجود');
      const via = ['whatsapp', 'link', 'manual'].includes(b.via) ? b.via : 'manual';
      const target = b.phone || items[0].rec.sentTo || entityPhone(items[0].rec);
      let to = displayPhone(target);
      if (via === 'whatsapp') {
        if (!wa) fail(400, 'واتساب متاح في برنامج الحاسبة فقط');
        if (user.role !== 'admin' && !store.db.settings.usersMaySend) fail(403, 'الإرسال للأدمن فقط');
        if (!b.text || !String(b.text).trim()) fail(400, 'نص التذكير فارغ');
        if (!normalizeIraqPhone(target)) fail(400, 'لا يوجد رقم صالح للجهة');
        try { const r = await wa.send(target, String(b.text).slice(0, 4000)); to = displayPhone(r.to); } catch (e) { fail(400, e.message); }
      }
      const now = new Date().toISOString();
      const records = items.map(({ col, rec }) => Object.assign({ col }, store.update(col, rec.id, { reminderAt: now, reminderCount: (rec.reminderCount || 0) + 1, reminderBy: user.username, reminderVia: via, reminderTo: to })));
      store.log(user.username, 'تذكير جهة', `${items[0].rec.entityName || to} (${items.length})`);
      return { ok: true, records };
    });

    // ── ردود الجهات ─────────────────────────
    // الصفوف المرسلة مجمّعة حسب رقم الجهة الذي أُرسلت إليه
    function sentGroups(days) {
      const from = new Date(Date.now() - days * 864e5).toISOString();
      const groups = new Map();
      for (const col of ACTIONABLE) for (const r of store.db[col]) {
        if (!r.sent || !r.sentAt || r.sentAt < from) continue;
        const num = normalizeIraqPhone(r.sentTo || entityPhone(r));
        if (!num) continue;
        if (!groups.has(num)) groups.set(num, { phone: num, since: r.sentAt, items: [] });
        const g = groups.get(num);
        g.items.push({ col, rec: r });
        if (r.sentAt < g.since) g.since = r.sentAt;
      }
      return groups;
    }

    function applyReplies(g, messages, out) {
      const seen = new Set(store.db.replySeen || []);
      const entity = (g.items[0].rec.entityName) || displayPhone(g.phone);
      const msgs = messages.filter((m) => m.id && !seen.has(m.id)).sort((a, b) => a.at.localeCompare(b.at));
      for (const m of msgs) {
        out.checked++;
        seen.add(m.id);
        const cands = g.items.filter((it) => it.rec.sentAt <= m.at);
        const res = parseReply(m.body, m.quoted, cands.map((it) => it.rec), m.at);
        if (!res.targets.length) { out.unmatched.push({ entity, phone: displayPhone(g.phone), text: m.body, at: m.at, reason: res.reason }); continue; }
        for (const t of res.targets) {
          const it = cands.find((x) => x.rec === t.rec);
          const patch = { replyText: String(m.body).slice(0, 1000), replyAt: m.at, replyFrom: displayPhone(g.phone) };
          if (t.status && t.status !== it.rec.status) Object.assign(patch, { status: t.status, statusAt: m.at, statusBy: 'رد الجهة' });
          store.update(it.col, it.rec.id, patch);
          (t.status ? out.applied : out.noted).push({ col: it.col, id: it.rec.id, ref: it.rec.ref, entity, status: t.status || '', text: m.body, at: m.at });
        }
      }
      store.db.replySeen = [...seen].slice(-5000);
      store.touch();
    }

    /** رد وصل والجلسة مفتوحة (يستدعيه مدير واتساب) */
    async function ingestReply(phoneNum, message) {
      const num = normalizeIraqPhone(phoneNum);
      const g = num && sentGroups(365).get(num);
      if (!g) return null;
      const out = { checked: 0, applied: [], noted: [], unmatched: [] };
      applyReplies(g, [message], out);
      if (out.applied.length || out.noted.length) store.log('واتساب', 'رد جهة', `${g.items[0].rec.entityName || displayPhone(num)}: ${String(message.body).slice(0, 80)}`);
      return out;
    }

    // سحب ردود الجهات من واتساب: تُقرأ رسائل الجهات التي أُرسل لها، وتُعتمد الحالة من رمز المتابعة
    on('POST', '/api/wa/pull-replies', async ({ body, user }) => {
      if (!wa) fail(400, 'سحب الردود متاح في برنامج الحاسبة فقط');
      if (user.role !== 'admin' && !store.db.settings.usersMaySend) fail(403, 'سحب الردود للأدمن فقط');
      const days = Math.min(Math.max(Number(body && body.days) || 60, 1), 365);
      const groups = sentGroups(days);
      const out = { checked: 0, chats: groups.size, applied: [], noted: [], unmatched: [], perEntity: [], errors: [] };
      if (!groups.size) return out;
      let fetched;
      try { fetched = await wa.fetchReplies([...groups.values()].map((g) => ({ phone: g.phone, since: g.since }))); } catch (e) { fail(400, e.message); }
      out.errors = fetched.errors || [];
      for (const chat of fetched.chats) {
        const g = groups.get(chat.phone);
        if (!g) continue;
        out.perEntity.push({ entity: g.items[0].rec.entityName || displayPhone(chat.phone), phone: displayPhone(chat.phone), chatFound: chat.chatFound !== false, incoming: chat.messages.length, since: g.since });
        applyReplies(g, chat.messages, out);
      }
      store.log(user.username, 'سحب الردود', `${out.applied.length} حالة محدّثة، ${out.noted.length} ملاحظة، ${out.unmatched.length} غير مطابق`);
      return out;
    });

    // تأكيد الإرسال اليدوي (رابط واتساب أو مكالمة أو كتاب رسمي)
    on('POST', '/api/mark-sent', ({ body, user }) => {
      const col = body && body.col;
      const recs = recsOf(col, body);
      const via = ['link', 'manual'].includes(body.via) ? body.via : 'manual';
      const updated = recs.map((rec) => markSent(col, rec, user, displayPhone(body.phone || entityPhone(rec)), via));
      store.log(user.username, 'تأشير إرسال', `${recs[0].entityName || ''} (${recs.length})`);
      return { ok: true, records: updated, record: updated[0] };
    });

    // ── الإعدادات والنسخ الاحتياطي ──────────
    on('PUT', '/api/settings', { admin: true }, ({ body }) => {
      const b = body || {};
      const s = store.db.settings;
      if (typeof b.orgName === 'string') s.orgName = b.orgName.slice(0, 200);
      if (typeof b.messageTemplate === 'string') s.messageTemplate = b.messageTemplate.slice(0, 3000);
      if (b.waIdleMinutes !== undefined) s.waIdleMinutes = Math.min(120, Math.max(2, Number(b.waIdleMinutes) || 15));
      if (b.sendDelaySeconds !== undefined) s.sendDelaySeconds = Math.min(60, Math.max(2, Number(b.sendDelaySeconds) || 4));
      if (b.usersMaySend !== undefined) s.usersMaySend = !!b.usersMaySend;
      if (b.resetTemplate) s.messageTemplate = defaultSettings().messageTemplate;
      if (typeof b.replyCodes === 'boolean') s.replyCodes = b.replyCodes;
      if (typeof b.sendAsCard === 'boolean') s.sendAsCard = b.sendAsCard;
      if (b.reminderDays !== undefined) s.reminderDays = Math.min(60, Math.max(1, Math.round(Number(b.reminderDays)) || 3));
      if (['ask', 'auto', 'off'].includes(b.autoRemind)) s.autoRemind = b.autoRemind;
      if (typeof b.reminderTemplate === 'string') s.reminderTemplate = b.reminderTemplate.slice(0, 3000);
      if (b.resetReminderTemplate) s.reminderTemplate = defaultSettings().reminderTemplate;
      store.touch();
      return s;
    });

    on('GET', '/api/log', { admin: true }, () => ({ log: store.db.log.slice(-500).reverse() }));

    on('GET', '/api/backup', { admin: true }, async () => {
      await store.saveNow();
      const day = new Date().toISOString().slice(0, 10);
      const data = Object.assign({}, store.db);
      if (hooks.backupUsers === false) delete data.users;
      return { file: { data: JSON.stringify(data), name: `governor-backup-${day}.json`, type: 'application/json' } };
    });

    // mode: replace (استبدال كامل) أو merge (دمج: إضافة الجديد وتحديث الأحدث فقط)
    on('POST', '/api/restore', { admin: true }, async ({ body, query, user }) => {
      const b = body;
      if (!b || !Array.isArray(b.tours) || !Array.isArray(b.entities)) fail(400, 'ملف النسخة الاحتياطية غير صالح');
      await store.saveNow();
      if (store.adapter.snapshot) await store.adapter.snapshot('before-restore', store.db);
      const stats = { added: 0, updated: 0 };
      if (query.mode === 'merge') {
        for (const c of COLLECTIONS) {
          if (!Array.isArray(b[c])) continue;
          for (const rec of b[c]) {
            if (!rec || !rec.id) continue;
            const cur = store.db[c].find((x) => x.id === rec.id);
            if (!cur) { store.db[c].push(rec); stats.added++; }
            else if (String(rec.updatedAt || '') > String(cur.updatedAt || '')) { Object.assign(cur, rec); stats.updated++; }
          }
        }
      } else {
        for (const c of COLLECTIONS) if (Array.isArray(b[c])) store.db[c] = b[c];
        if (b.settings) store.db.settings = Object.assign(defaultSettings(), b.settings, { lanAccess: store.db.settings.lanAccess });
      }
      // رموز المتابعة: إصلاح المكرر أو المفقود بعد الدمج
      const usedRefs = new Set();
      for (const c of ACTIONABLE) for (const r of store.db[c]) {
        if (!r.ref || usedRefs.has(r.ref)) r.ref = storeLib.newRef(usedRefs); else usedRefs.add(r.ref);
      }
      if (!Array.isArray(store.db.replySeen)) store.db.replySeen = [];
      // حسابات المستخدمين الحالية تبقى كما هي حتى لا يُقفل الأدمن خارج النظام
      store.db.version++;
      await store.saveNow();
      store.log(user.username, query.mode === 'merge' ? 'دمج نسخة احتياطية' : 'استعادة نسخة احتياطية', `${stats.added} جديد، ${stats.updated} محدّث`);
      return Object.assign({ ok: true }, stats);
    });

    // ── الوصول من الهاتف عبر الشبكة (الحاسبة فقط) ──
    on('GET', '/api/network', { admin: true }, () => {
      if (!hooks.network) fail(404, 'غير متاح');
      return hooks.network.get();
    });
    on('PUT', '/api/network', { admin: true }, async ({ body, user }) => {
      if (!hooks.network) fail(404, 'غير متاح');
      store.db.settings.lanAccess = !!(body && body.lan);
      store.touch();
      store.log(user.username, 'الوصول من الشبكة', store.db.settings.lanAccess ? 'تفعيل' : 'إيقاف');
      return hooks.network.set(store.db.settings.lanAccess);
    });

    async function handle(req) {
      const method = req.method.toUpperCase();
      const path = req.path.split('?')[0];
      for (const r of routes) {
        if (r.method !== method) continue;
        const m = path.match(r.re);
        if (!m) continue;
        const params = {};
        r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        try {
          if (r.admin && req.user.role !== 'admin') fail(403, 'هذا الإجراء للأدمن فقط');
          const out = await r.fn({ params, query: req.query || {}, body: req.body, user: req.user });
          if (out && out.file) return { status: 200, file: out.file };
          return { status: 200, json: out };
        } catch (e) {
          if (e instanceof HttpError) return { status: e.status, json: { error: e.message } };
          console.error(e);
          return { status: 500, json: { error: e.message || 'خطأ' } };
        }
      }
      return { status: 404, json: { error: 'غير موجود' } };
    }

    return { handle, FIELDS, ACTIONABLE, ingestReply };
  }

  // ── قراءة رد الجهة ────────────────────────
  const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };
  const normText = (t) => String(t || '').replace(/[٠-٩۰-۹]/g, (d) => AR_DIGITS[d]).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '');
  const NUM_STATUS = { 1: 'done', 2: 'progress', 3: 'none' };
  const WORD_STATUS = [
    [/(^|[^\p{L}])(لم يلتزم|لم نلتزم|غير ملتزم|لم يتم|لم ينجز|بدون اجراء|لا يوجد اجراء)/u, 'none'],
    [/(^|[^\p{L}])(منجز|انجز|انجزت|تم الانجاز|تم التنفيذ|اكتمل|مكتمل)/u, 'done'],
    [/(^|[^\p{L}])(مستمر|قيد العمل|قيد التنفيذ|جاري|جار العمل)/u, 'progress'],
  ];
  /** رقم الحالة في بداية المقطع. بعد رسالة التذكير يعني الرقم 2 «لم يلتزم» (بدون إجراء) */
  function statusIn(seg, rec, at) {
    const m = seg.match(/^\s*[-:.,،)\]]*\s*([123])(?!\d)/);
    if (m) {
      if (m[1] === '2' && rec && rec.reminderAt && (!at || at >= rec.reminderAt)) return 'none';
      return NUM_STATUS[m[1]];
    }
    for (const [re, st] of WORD_STATUS) if (re.test(seg)) return st;
    return '';
  }
  /**
   * text: نص الرد، quoted: نص الرسالة التي رُدّ عليها (إن وُجد)، recs: الصفوف المرسلة لهذه الجهة.
   * يعيد { targets: [{ rec, status }], reason }
   */
  function parseReply(text, quoted, recs, at) {
    const t = normText(text);
    const up = t.toUpperCase();
    const byRef = new Map(recs.filter((r) => r.ref).map((r) => [r.ref.toUpperCase(), r]));
    const codeRe = /(?:^|[^A-Z0-9])#?([A-Z0-9]{3,4})(?![A-Z0-9])/g;
    // ١) رموز مكتوبة في الرد: «K7M 2 ملاحظة» أو عدة رموز في رد واحد
    const hits = [];
    let m;
    while ((m = codeRe.exec(up))) if (byRef.has(m[1])) hits.push({ ref: m[1], end: m.index + m[0].length });
    if (hits.length) {
      return {
        targets: hits.map((h, i) => ({ rec: byRef.get(h.ref), status: statusIn(t.slice(h.end, i + 1 < hits.length ? hits[i + 1].end - hits[i + 1].ref.length : undefined), byRef.get(h.ref), at) })),
        reason: '',
      };
    }
    const status = (rec) => statusIn(t, rec, at);
    // ٢) رد على رسالة التوجيه نفسها: الرموز الموجودة في الرسالة المقتبسة
    const q = normText(quoted).toUpperCase();
    const qRefs = [];
    while ((m = codeRe.exec(q))) if (byRef.has(m[1]) && !qRefs.includes(m[1])) qRefs.push(m[1]);
    if (qRefs.length) return { targets: qRefs.map((r) => ({ rec: byRef.get(r), status: status(byRef.get(r)) })), reason: '' };
    // ٣) جهة لها توجيه واحد مفتوح فقط
    const open = recs.filter((r) => r.status !== 'done');
    if (open.length === 1 && t.trim()) return { targets: [{ rec: open[0], status: status(open[0]) }], reason: '' };
    return { targets: [], reason: recs.length ? 'لم يُذكر رمز المتابعة وللجهة أكثر من توجيه' : 'لا توجد توجيهات مرسلة لهذه الجهة' };
  }

  return { createApi, FIELDS, ACTIONABLE, parseReply };
});
