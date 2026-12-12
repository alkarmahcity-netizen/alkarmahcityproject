'use strict';
// ردود الجهات: قراءة رمز المتابعة ورقم الحالة، واعتمادها عبر «سحب الردود» (واتساب محاكى)
const test = require('node:test');
const assert = require('node:assert');
const { Store } = require('../lib/store');
const { createApi, parseReply } = require('../lib/api');

test('قراءة الرد: الرمز ورقم الحالة والكلمات والأرقام العربية', () => {
  const R = [{ ref: 'K7M', status: 'none' }, { ref: 'H3P', status: 'none' }, { ref: 'X9A', status: 'done' }];
  const one = (text, quoted = '') => parseReply(text, quoted, R).targets.map((t) => `${t.rec.ref}:${t.status}`).join(' ');
  assert.strictEqual(one('K7M 2 بانتظار التخصيص'), 'K7M:progress');
  assert.strictEqual(one('k7m ١ تم'), 'K7M:done');
  assert.strictEqual(one('#H3P منجز'), 'H3P:done');
  assert.strictEqual(one('K7M 1 وH3P 3'), 'K7M:done H3P:none');
  assert.strictEqual(one('2 قيد العمل', 'رمز المتابعة: #H3P'), 'H3P:progress');
  assert.strictEqual(one('تم الانجاز'), '', 'بلا رمز ولجهة أكثر من توجيه مفتوح: لا يُطابق');
  // جهة لها توجيه مفتوح واحد: يكفي رقم الحالة
  assert.deepStrictEqual(parseReply('1', '', [R[0], R[2]]).targets.map((t) => [t.rec.ref, t.status]), [['K7M', 'done']]);
  // رد بلا حالة: يُسجل كملاحظة فقط
  assert.deepStrictEqual(parseReply('وصلنا التوجيه K7M', '', R).targets.map((t) => t.status), ['']);
});

test('سحب الردود يحدّث الحالة ويحفظ نص الرد ولا يكرر القراءة', async () => {
  const store = new Store(null);
  const ent = store.insert('entities', { title: 'مدير بلدية الرمادي', phone: '07800000012' });
  const base = { entityId: ent.id, entityName: ent.title, status: 'none', sent: true, sentTo: '07800000012', sentAt: new Date(Date.now() - 3600e3).toISOString() };
  const a = store.insert('directives', Object.assign({ text: 'أ' }, base));
  const b = store.insert('directives', Object.assign({ text: 'ب' }, base));
  const c = store.insert('directives', Object.assign({ text: 'ج' }, base));
  const now = new Date().toISOString();
  const msgs = [
    { id: 'm1', body: `${a.ref} 1 تم التنفيذ`, at: now, quoted: '' },
    { id: 'm2', body: '2 بانتظار المقاول', at: now, quoted: `رمز المتابعة: #${b.ref}` },
    { id: 'm3', body: 'سنراجع الموضوع', at: now, quoted: '' },
    { id: 'm4', body: 'قديم', at: new Date(Date.now() - 7200e3).toISOString(), quoted: '' },
  ];
  let calls = 0;
  const wa = { fetchReplies: async (targets) => { calls++; assert.strictEqual(targets[0].phone, '9647800000012'); return { chats: [{ phone: '9647800000012', messages: msgs }], errors: [] }; } };
  const api = createApi(store, { wa });
  const user = { username: 'admin', role: 'admin' };
  const r1 = await api.handle({ method: 'POST', path: '/api/wa/pull-replies', query: {}, body: {}, user });
  assert.strictEqual(r1.status, 200, JSON.stringify(r1.json));
  assert.deepStrictEqual(r1.json.applied.map((x) => [x.ref, x.status]).sort(), [[a.ref, 'done'], [b.ref, 'progress']].sort());
  assert.strictEqual(r1.json.unmatched.length, 2, 'رسالة بلا رمز + رسالة أقدم من الإرسال');
  assert.strictEqual(store.get('directives', a.id).status, 'done');
  assert.strictEqual(store.get('directives', a.id).statusBy, 'رد الجهة');
  assert.strictEqual(store.get('directives', b.id).replyText, '2 بانتظار المقاول');
  assert.strictEqual(store.get('directives', c.id).status, 'none');
  // السحب مرة ثانية: لا تُعاد معالجة الرسائل نفسها
  const r2 = await api.handle({ method: 'POST', path: '/api/wa/pull-replies', query: {}, body: {}, user });
  assert.strictEqual(r2.json.checked, 0);
  assert.strictEqual(calls, 2);
});

test('كل صف قابل للإرسال يأخذ رمز متابعة فريداً', () => {
  const store = new Store(null);
  const refs = new Set();
  for (let i = 0; i < 300; i++) refs.add(store.insert('tourRows', { name: 'x' + i }).ref);
  assert.strictEqual(refs.size, 300);
  for (const r of refs) assert.match(r, /^[A-Z0-9]{3,4}$/);
  assert.strictEqual(store.insert('entities', { title: 'ج' }).ref, undefined);
});

test('رد يصل والجلسة مفتوحة يُسجَّل فوراً', async () => {
  const store = new Store(null);
  const ent = store.insert('entities', { title: 'مدير ماء الأنبار', phone: '07800000014' });
  const d = store.insert('directives', { text: 'خط ماء', entityId: ent.id, entityName: ent.title, status: 'none', sent: true, sentTo: '07800000014', sentAt: new Date(Date.now() - 60e3).toISOString() });
  const api = createApi(store, { wa: {} });
  const out = await api.ingestReply('9647800000014', { id: 'live1', body: '2 تم تحريك الآلية', at: new Date().toISOString(), quoted: '' });
  assert.strictEqual(out.applied.length, 1);
  assert.strictEqual(store.get('directives', d.id).status, 'progress');
  assert.strictEqual(await api.ingestReply('9647800000099', { id: 'x', body: '1', at: new Date().toISOString() }), null, 'رقم لم يُرسل له شيء');
  const again = await api.ingestReply('9647800000014', { id: 'live1', body: '2', at: new Date().toISOString() });
  assert.strictEqual(again.checked, 0);
});

test('التذكير: يُرسل للجهة ويُسجَّل، وبعده الرد بـ 2 يعني «لم يتم الالتزام»', async () => {
  const store = new Store(null);
  const ent = store.insert('entities', { title: 'مدير بلدية هيت', phone: '07800000015' });
  const old = new Date(Date.now() - 5 * 864e5).toISOString();
  const d1 = store.insert('directives', { text: 'رفع الأنقاض', entityId: ent.id, entityName: ent.title, status: 'none', sent: true, sentTo: '07800000015', sentAt: old });
  const d2 = store.insert('directives', { text: 'إنارة الشارع', entityId: ent.id, entityName: ent.title, status: 'none', sent: true, sentTo: '07800000015', sentAt: old });
  const sent = [];
  const wa = { send: async (to, text) => { sent.push({ to, text }); return { to: '9647800000015' }; } };
  const api = createApi(store, { wa });
  const admin = { username: 'admin', role: 'admin' };
  assert.match(store.db.settings.reminderTemplate, /\{الجهة\}/);
  assert.strictEqual(store.db.settings.reminderDays, 3);

  const r = await api.handle({ method: 'POST', path: '/api/remind', query: {}, body: { items: [{ col: 'directives', id: d1.id }, { col: 'directives', id: d2.id }], via: 'whatsapp', text: 'تذكير تجريبي' }, user: admin });
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0].to, '07800000015');
  assert.strictEqual(r.json.records.length, 2);
  const after = store.get('directives', d1.id);
  assert.strictEqual(after.reminderCount, 1);
  assert.ok(after.reminderAt);
  // تذكير ثانٍ يدوي يزيد العداد
  await api.handle({ method: 'POST', path: '/api/remind', query: {}, body: { items: [{ col: 'directives', id: d1.id }], via: 'link' }, user: admin });
  assert.strictEqual(store.get('directives', d1.id).reminderCount, 2);
  assert.strictEqual(store.get('directives', d1.id).reminderVia, 'link');
  // نص فارغ عبر واتساب مرفوض
  assert.strictEqual((await api.handle({ method: 'POST', path: '/api/remind', query: {}, body: { items: [{ col: 'directives', id: d1.id }], via: 'whatsapp', text: ' ' }, user: admin })).status, 400);
  // مستخدم عادي لا يرسل عبر واتساب ما لم يُسمح له
  store.db.settings.usersMaySend = false;
  assert.strictEqual((await api.handle({ method: 'POST', path: '/api/remind', query: {}, body: { items: [{ col: 'directives', id: d1.id }], via: 'whatsapp', text: 'x' }, user: { username: 'u', role: 'user' } })).status, 403);

  // بعد التذكير: «2» = لم يتم الالتزام، وقبله «2» = قيد الإنجاز
  const rem = store.get('directives', d1.id);
  const later = new Date(Date.now() + 1000).toISOString();
  assert.strictEqual(parseReply(`${rem.ref} 2 لا توجد آليات`, '', [rem], later).targets[0].status, 'none');
  assert.strictEqual(parseReply(`${rem.ref} 2 بانتظار`, '', [rem], old).targets[0].status, 'progress');
  assert.strictEqual(parseReply(`${rem.ref} لم يلتزم المقاول`, '', [rem], later).targets[0].status, 'none');
  assert.strictEqual(parseReply(`${rem.ref} 1 تم`, '', [rem], later).targets[0].status, 'done');
});
