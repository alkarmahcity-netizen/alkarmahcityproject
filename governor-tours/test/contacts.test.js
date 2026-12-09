'use strict';
// استرداد جهات اتصال واتساب إلى دليل الجهات
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const { Store } = require('../lib/store');
const { createApi } = require('../lib/api');
const { WhatsAppManager } = require('../lib/whatsapp');

test('جهات واتساب: المحفوظة فقط، بلا مجموعات ولا تكرار، ومع أرقام معرّفات LID', async () => {
  const m = new WhatsAppManager(os.tmpdir(), () => ({}));
  m.state = 'ready';
  const C = (ser, o) => Object.assign({ id: { _serialized: ser }, isMyContact: true, isGroup: false, number: ser.split('@')[0] }, o);
  m.client = {
    getContacts: async () => [
      C('9647800000012@c.us', { name: 'مدير بلدية الرمادي' }),
      C('9647800000012@c.us', { name: 'مكرر' }),
      C('9647811111111@c.us', { name: 'غريب', isMyContact: false }),
      C('120363@g.us', { name: 'مجموعة', isGroup: true }),
      C('5555@lid', { name: 'مدير الماء', number: '' }),
    ],
    getContactLidAndPhone: async (ids) => ids.map((lid) => ({ lid, pn: '9647822222222@c.us' })),
  };
  assert.deepStrictEqual(await m.contacts(), [{ phone: '9647800000012', name: 'مدير بلدية الرمادي' }, { phone: '9647822222222', name: 'مدير الماء' }]);
});

test('مسار /api/wa/contacts يعيد الأرقام بالصيغة المحلية مرتبة', async () => {
  const store = new Store(null);
  const wa = { contacts: async () => [{ phone: '9647822222222', name: 'ياسر' }, { phone: '9647800000012', name: 'أحمد' }] };
  const api = createApi(store, { wa });
  const r = await api.handle({ method: 'GET', path: '/api/wa/contacts', query: {}, body: {}, user: { username: 'admin', role: 'admin' } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  assert.deepStrictEqual(r.json.contacts, [{ name: 'أحمد', phone: '07800000012' }, { name: 'ياسر', phone: '07822222222' }]);
});
