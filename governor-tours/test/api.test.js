'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../server');
const { sampleSheet } = require('./helpers/sample');

function client(base) {
  let cookie = '';
  return async (method, url, body, raw) => {
    const headers = { cookie };
    let payload;
    if (raw) { payload = raw; headers['Content-Type'] = 'application/octet-stream'; }
    else if (body !== undefined) { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
    const res = await fetch(base + url, { method, headers, body: payload });
    const sc = res.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    const ct = res.headers.get('content-type') || '';
    return { status: res.status, body: ct.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
  };
}

test('سير العمل الكامل عبر الواجهة البرمجية', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-'));
  const { app, wa } = createApp({ dataDir: dir });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => { clearInterval(wa.idleTimer); server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  const admin = client(base);
  assert.strictEqual((await admin('GET', '/api/data')).status, 401);
  assert.strictEqual((await admin('GET', '/api/setup-needed')).body.needed, true);
  assert.strictEqual((await admin('POST', '/api/setup', { username: 'admin', password: 'secret123' })).status, 200);
  assert.strictEqual((await admin('POST', '/api/setup', { username: 'x', password: 'secret123' })).status, 400);

  // حد 3 مستخدمين
  for (const u of ['user1', 'user2', 'user3']) assert.strictEqual((await admin('POST', '/api/users', { username: u, password: 'pass123' })).status, 200);
  const r4 = await admin('POST', '/api/users', { username: 'user4', password: 'pass123' });
  assert.strictEqual(r4.status, 400);
  assert.match(r4.body.error, /الحد الأقصى/);

  // مستخدم عادي لا يدير المستخدمين ولا يفتح واتساب
  const user = client(base);
  assert.strictEqual((await user('POST', '/api/login', { username: 'user1', password: 'wrong' })).status, 401);
  assert.strictEqual((await user('POST', '/api/login', { username: 'user1', password: 'pass123' })).status, 200);
  assert.strictEqual((await user('GET', '/api/users')).status, 403);
  assert.strictEqual((await user('POST', '/api/wa/start')).status, 403);

  // الدليل والجولة
  const ent = (await admin('POST', '/api/c/entities', { title: 'مدير تربية الأنبار', person: 'س', phone: '7800000099' })).body;
  assert.strictEqual(ent.phone, '07800000099');
  const imp = await user('POST', '/api/import/tour/new?name=' + encodeURIComponent('جولة البغدادي'), undefined, await sampleSheet());
  assert.strictEqual(imp.status, 200);
  assert.strictEqual(imp.body.count, 3);
  const tourId = imp.body.tour.id;

  let data = (await user('GET', '/api/data')).body;
  const rows = data.tourRows.filter((r) => r.tourId === tourId);
  assert.strictEqual(rows.length, 3);
  assert.ok(rows.every((r) => r.status === 'none' && r.sent === false));

  // اختيار الجهة ثم تأشير الإرسال وتغيير الحالة
  const row = rows[0];
  const up = (await user('PUT', `/api/c/tourRows/${row.id}`, { entityId: ent.id, status: 'progress' })).body;
  assert.strictEqual(up.entityName, 'مدير تربية الأنبار');
  assert.strictEqual(up.statusBy, 'user1');
  const ms = (await user('POST', '/api/mark-sent', { col: 'tourRows', ids: [row.id, rows[1].id], via: 'link' })).body;
  assert.strictEqual(ms.records.length, 2);
  assert.strictEqual(ms.records[0].sent, true);
  assert.strictEqual(ms.records[0].sentTo, '07800000099');

  // تغيير الجهة بعد الإرسال يلغي علامة الإرسال
  const ent2 = (await admin('POST', '/api/c/entities', { title: 'مدير البلدية', phone: '07800000098' })).body;
  const moved = (await user('PUT', `/api/c/tourRows/${row.id}`, { entityId: ent2.id })).body;
  assert.strictEqual(moved.sent, false);

  // الإرسال عبر واتساب دون اتصال يعطي رسالة واضحة
  const ws = await user('POST', '/api/wa/send', { col: 'tourRows', id: row.id, text: 'اختبار' });
  assert.strictEqual(ws.status, 400);
  assert.match(ws.body.error, /غير متصل/);

  // حقول غير مسموحة تُتجاهل
  const hack = (await user('PUT', `/api/c/tourRows/${row.id}`, { sent: true, sentBy: 'x', role: 'admin' })).body;
  assert.strictEqual(hack.sent, false);

  // التصدير
  const ex = await user('GET', `/api/export/tour/${tourId}`);
  assert.strictEqual(ex.status, 200);
  assert.ok(ex.body.length > 1000);

  // حذف الجولة للأدمن فقط ويحذف صفوفها
  assert.strictEqual((await user('DELETE', `/api/c/tours/${tourId}`)).status, 403);
  assert.strictEqual((await admin('DELETE', `/api/c/tours/${tourId}`)).status, 200);
  data = (await admin('GET', '/api/data')).body;
  assert.strictEqual(data.tourRows.filter((r) => r.tourId === tourId).length, 0);

  // البيانات محفوظة على القرص
  await new Promise((r) => setTimeout(r, 400));
  const disk = JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8'));
  assert.strictEqual(disk.entities.length, 2);
  assert.ok(!JSON.stringify(data.users).includes('pass'), 'لا تُرسل كلمات المرور المشفرة للواجهة');
});
