'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { startServer } = require('../server');
const { Store } = require('../lib/store');
const { createApi } = require('../lib/api');
const { sampleSheet } = require('./helpers/sample');

test('تطبيق الهاتف: الدخول برمز Bearer وCORS والتبديل للشبكة', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-net-'));
  const s = await startServer({ dataDir: dir, port: 3900 });
  t.after(async () => { clearInterval(s.wa.idleTimer); await s.stop(); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = s.url();
  const origin = 'http://localhost';

  const pre = await fetch(base + '/api/data', { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' } });
  assert.strictEqual(pre.status, 204);
  assert.strictEqual(pre.headers.get('access-control-allow-origin'), origin);
  const evil = await fetch(base + '/api/setup-needed', { headers: { Origin: 'http://evil.example' } });
  assert.strictEqual(evil.headers.get('access-control-allow-origin'), null);

  const setup = await (await fetch(base + '/api/setup', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify({ username: 'admin', password: 'secret123' }) })).json();
  assert.ok(setup.token && setup.token.length > 20);
  const H = { Authorization: 'Bearer ' + setup.token, Origin: origin };
  const data = await fetch(base + '/api/data', { headers: H });
  assert.strictEqual(data.status, 200);
  assert.deepStrictEqual((await data.json()).features, { whatsapp: true, network: true, multiUser: true });
  assert.strictEqual((await fetch(base + '/api/data', { headers: { Authorization: 'Bearer wrong' } })).status, 401);

  // تفعيل الوصول من الشبكة ثم إيقافه دون إعادة تشغيل
  let n = await (await fetch(base + '/api/network', { method: 'PUT', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ lan: true }) })).json();
  assert.strictEqual(n.lan, true);
  assert.strictEqual(n.port, 3900);
  await new Promise((r) => setTimeout(r, 400));
  const again = await fetch(base + '/api/network', { headers: H });
  assert.strictEqual(again.status, 200);
  assert.strictEqual((await again.json()).lan, true, 'الخادم يستمع الآن على الشبكة');
  n = await (await fetch(base + '/api/network', { method: 'PUT', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ lan: false }) })).json();
  assert.strictEqual(n.lan, false);
  await new Promise((r) => setTimeout(r, 400));
  assert.strictEqual((await (await fetch(base + '/api/network', { headers: H })).json()).lan, false);
  assert.strictEqual(s.store.db.settings.lanAccess, false);
});

test('الوضع المستقل على الهاتف: نفس المنطق بلا خادم، ودمج النسخ الاحتياطية', async () => {
  const user = { username: 'هاتف', role: 'admin' };
  const phone = new Store(null, { save() {} });
  const api = createApi(phone, {});
  const call = async (method, p, body, query) => (await api.handle({ method, path: p, body, query, user }));

  const feats = (await call('GET', '/api/data')).json.features;
  assert.deepStrictEqual(feats, { whatsapp: false, network: false, multiUser: false });
  const imp = await call('POST', '/api/import/tour/new', await sampleSheet(), { name: 'جولة هيت' });
  assert.strictEqual(imp.json.count, 3);
  assert.match((await call('POST', '/api/wa/send', { col: 'tourRows', id: 'x', text: 'a' })).json.error, /الحاسبة فقط/);
  const exp = await call('GET', '/api/export/tour/' + imp.json.tour.id);
  assert.ok(exp.file && exp.file.name === 'جولة هيت.xlsx');

  // الحاسبة لديها بيانات أخرى؛ ندمج نسخة الهاتف فيها
  const pc = new Store(null, { save() {} });
  const pcApi = createApi(pc, {});
  await pcApi.handle({ method: 'POST', path: '/api/c/entities', body: { title: 'مدير التربية' }, user });
  const backup = JSON.parse((await call('GET', '/api/backup')).file.data);
  const merged = await pcApi.handle({ method: 'POST', path: '/api/restore', body: backup, query: { mode: 'merge' }, user });
  assert.strictEqual(merged.status, 200);
  assert.strictEqual(pc.db.tours.length, 1);
  assert.strictEqual(pc.db.tourRows.length, 3);
  assert.strictEqual(pc.db.entities.length, 1, 'الدمج لا يحذف بيانات الحاسبة');
  // دمج مكرر لا يضاعف البيانات
  await pcApi.handle({ method: 'POST', path: '/api/restore', body: backup, query: { mode: 'merge' }, user });
  assert.strictEqual(pc.db.tourRows.length, 3);
  // المستخدم العادي لا يستعيد
  const r = await pcApi.handle({ method: 'POST', path: '/api/restore', body: backup, query: {}, user: { username: 'u', role: 'user' } });
  assert.strictEqual(r.status, 403);
});
