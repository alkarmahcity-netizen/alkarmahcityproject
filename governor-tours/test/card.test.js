'use strict';
// «بطاقة التوجيه»: تُمرَّر بيانات البطاقة لمدير واتساب، وتُصوَّر صورة JPEG بالشعار
const test = require('node:test');
const assert = require('node:assert');
const { Store } = require('../lib/store');
const { createApi } = require('../lib/api');
const { WhatsAppManager } = require('../lib/whatsapp');
const { cardHTML } = require('../lib/card');

const CARD = { source: 'جولة البغدادي', entity: 'مدير بلدية الرمادي', date: '2026-12-09', replyHint: true,
  items: [{ ref: 'V47', name: 'مواطن', phone: '07800000101', requestType: 'تبليط', directive: 'إدراج الشارع <b>', deadline: '2026-12-20' }] };

test('الإرسال يمرّر البطاقة والتعليق، ويحترم إعداد «نص فقط»', async () => {
  const store = new Store(null);
  const ent = store.insert('entities', { title: 'مدير بلدية الرمادي', phone: '07800000012' });
  const d = store.insert('directives', { text: 'أ', entityId: ent.id, entityName: ent.title, status: 'none' });
  const calls = [];
  const wa = { send: async (to, text, opts) => { calls.push(opts); return { to, asCard: !!(opts && opts.card) }; } };
  const api = createApi(store, { wa });
  const user = { username: 'admin', role: 'admin' };
  const send = () => api.handle({ method: 'POST', path: '/api/wa/send', query: {}, body: { col: 'directives', id: d.id, text: 'نص', card: CARD, caption: 'رمز #V47' }, user });
  const r = await send();
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  assert.strictEqual(r.json.asCard, true);
  assert.strictEqual(calls[0].caption, 'رمز #V47');
  assert.strictEqual(calls[0].card.items[0].ref, 'V47');
  assert.strictEqual(calls[0].card.org, store.db.settings.orgName, 'اسم الجهة من الإعدادات لا من الطلب');
  store.db.settings.sendAsCard = false;
  await send();
  assert.deepStrictEqual(calls[1], {});
});

test('البطاقة تُهرّب النصوص وتحوي الشعار والرمز', () => {
  const h = cardHTML(Object.assign({ org: 'محافظة الأنبار' }, CARD));
  assert.ok(h.includes('&lt;b&gt;') && !h.includes('الشارع <b>'));
  assert.ok(h.includes('data:image/png;base64,') && h.includes('#V47'));
});

test('مدير واتساب يرسل صورة مع تعليق، ويعود للنص إن تعذّر التصوير', async () => {
  const sent = [];
  const mk = (pupBrowser) => {
    const m = new WhatsAppManager(require('os').tmpdir(), () => ({}));
    m.state = 'ready';
    m.client = { pupBrowser, getNumberId: async (n) => ({ _serialized: n + '@c.us' }), sendMessage: async (id, content, o) => { sent.push({ content, o }); return { id: { _serialized: 'x' } }; } };
    return m;
  };
  const fakePage = { setViewport: async () => {}, setContent: async () => {}, evaluate: async () => {}, close: async () => {}, $: async () => ({ screenshot: async () => '/9j/AAAA' }) };
  const r1 = await mk({ newPage: async () => fakePage }).send('07800000012', 'نص كامل', { card: CARD, caption: 'تعليق' });
  assert.strictEqual(r1.asCard, true);
  assert.strictEqual(sent[0].content.mimetype, 'image/jpeg');
  assert.strictEqual(sent[0].o.caption, 'تعليق');
  const r2 = await mk({ newPage: async () => { throw new Error('boom'); } }).send('07800000012', 'نص كامل', { card: CARD });
  assert.strictEqual(r2.asCard, false);
  assert.strictEqual(sent[1].content, 'نص كامل');
});
