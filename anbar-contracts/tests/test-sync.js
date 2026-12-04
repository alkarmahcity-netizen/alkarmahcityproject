'use strict';
/* المزامنة بين حاسبات القسم (خادم وعميل على الحاسبة نفسها، ومجلد مشترك) والتبادل مع القسم الهندسي، وحماية الحفظ */
process.env.CT_DISC_PORT = String(48000 + Math.floor(Math.random() * 900));
process.env.CT_SYNC_MS = '600000';   // لا دورات تلقائية أثناء الاختبار: تُستدعى now() يدوياً
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const S = require('../ctsync');
let n = 0; const tests = []; const t = (name, f) => tests.push([name, f]);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ctsync-'));
/* حاسبة وهمية: مجموعات في الذاكرة */
function pc(name, mode, extra) {
  const D = { ct: [], lt: [], eng: [] }, applied = [], dir = tmp();
  const sets = {}; for (const k of Object.keys(D)) sets[k] = { get: () => D[k], put: a => { D[k] = a; } };
  const s = S.createSync(Object.assign({ dir: () => dir, version: 'test', sets, applied: l => applied.push(...l), log: () => {} }, extra || {}));
  s.init(); return { D, s, applied, dir, name };
}
const wait = ms => new Promise(r => setTimeout(r, ms));

t('الدمج: الأحدث يغلب، وشاهد الحذف يمنع عودة المحذوف', () => {
  const T = {}; let r = S.merge([{ id: 'a', updated: 5, x: 1 }], [{ id: 'a', u: 9, v: { id: 'a', updated: 9, x: 2 } }, { id: 'b', u: 1, v: { id: 'b', updated: 1 } }], {}, T);
  assert.strictEqual(r.n, 2); assert.strictEqual(r.arr.find(x => x.id === 'a').x, 2);
  r = S.merge(r.arr, [{ id: 'a', u: 7, v: { id: 'a', updated: 7, x: 3 } }], {}, T); assert.strictEqual(r.n, 0, 'الأقدم لا يغلب');
  r = S.merge(r.arr, [], { b: 4 }, T); assert.ok(!r.arr.some(x => x.id === 'b'));
  r = S.merge(r.arr, [{ id: 'b', u: 1, v: { id: 'b', updated: 1 } }], {}, T); assert.ok(!r.arr.some(x => x.id === 'b'), 'لا يعود بعد حذفه');
  const d = S.diff(S.digest([{ id: 'a', updated: 2 }, { id: 'c', updated: 1 }], {}), S.digest([{ id: 'a', updated: 1 }, { id: 'e', updated: 1 }], { c: 5 }));
  assert.deepStrictEqual(d, { give: ['a'], want: ['e'] });
});
t('حماية الحفظ: ما وصل بعد تحميل الواجهة يبقى، والأحدث على القرص لا يُستبدل، والمحذوف يُسجَّل', () => {
  const disk = [{ id: 'a', updated: 5 }, { id: 'b', updated: 9 }, { id: 'new', updated: 3 }], known = new Set(['a', 'b', 'gone']);
  const G = S.guard(disk.concat([{ id: 'gone', updated: 1 }]), [{ id: 'a', updated: 6, x: 1 }, { id: 'b', updated: 4 }], known);
  assert.deepStrictEqual(G.arr.map(r => r.id).sort(), ['a', 'b', 'new']);
  assert.strictEqual(G.arr.find(r => r.id === 'a').x, 1); assert.strictEqual(G.arr.find(r => r.id === 'b').updated, 9);
  assert.deepStrictEqual(G.gone, ['gone']); assert.strictEqual(G.kept, 2);
});
t('التشفير برمز القسم: لا يُقرأ برمز آخر', () => {
  const b = S.seal({ x: 'عقد' }, 'رمز'); assert.strictEqual(S.open(b, 'رمز').x, 'عقد');
  assert.throws(() => S.open(b, 'غيره')); assert.ok(!JSON.stringify(b).includes('عقد'));
});
t('الخادم والعميل على الشبكة: الإضافة والتعديل والحذف في الاتجاهين', async () => {
  const port = 47950 + Math.floor(Math.random() * 40);
  const A = pc('خادم'); A.s.set({ mode: 'server', key: 'قسم-العقود', name: 'الخادم', port }); await wait(300);
  const B = pc('عميل'); B.s.set({ mode: 'client', key: 'قسم-العقود', name: 'حاسبة 2', server: '127.0.0.1:' + port, port });
  B.D.ct.push({ id: 'c1', updated: 10, title: 'طريق (مثال)' }); B.D.lt.push({ id: 'l1', updated: 3, subject: 'كتاب' });
  A.D.ct.push({ id: 'c2', updated: 11, title: 'مدرسة (مثال)' });
  await B.s.now(); assert.ok(B.s.state().ok, B.s.state().error);
  assert.deepStrictEqual(A.D.ct.map(r => r.id).sort(), ['c1', 'c2']); assert.strictEqual(A.D.lt.length, 1);
  assert.deepStrictEqual(B.D.ct.map(r => r.id).sort(), ['c1', 'c2']); assert.ok(B.applied.includes('ct'));
  A.D.ct = A.D.ct.map(r => r.id === 'c1' ? Object.assign({}, r, { updated: 20, title: 'طريق معدّل (مثال)' }) : r);
  await B.s.now(); assert.strictEqual(B.D.ct.find(r => r.id === 'c1').title, 'طريق معدّل (مثال)');
  B.D.ct = B.D.ct.filter(r => r.id !== 'c2'); B.s.tomb('ct', ['c2'], 30);
  await B.s.now(); assert.deepStrictEqual(A.D.ct.map(r => r.id), ['c1'], 'الحذف ينتقل');
  assert.ok(A.s.state().peers.some(p => p.name === 'حاسبة 2'));
  const X = pc('دخيل'); X.s.set({ mode: 'client', key: 'رمز-خطأ', server: '127.0.0.1:' + port, port });
  await X.s.now(); assert.strictEqual(X.s.state().ok, false); assert.ok(/رمز القسم/.test(X.s.state().error), X.s.state().error);
  // عنوان الخادم المشترك بين القسمين كما يكتبه المستخدم من النظام الموحد (المنفذ 47900): يُقصد به منفذ قسم العقود على الحاسبة نفسها
  const W = pc('بمنفذ الموحد'); W.s.set({ mode: 'client', key: 'قسم-العقود', name: 'حاسبة 3', server: '127.0.0.1:47900', port });
  await W.s.now(); assert.ok(W.s.state().ok, W.s.state().error); assert.ok(W.D.ct.some(r => r.id === 'c1'), 'اتصل بمنفذ قسم العقود'); W.s.stop();
  const found = await B.s.discover('قسم-العقود'); assert.ok(found.some(f => f.port === port && f.name === 'الخادم'), 'اكتشاف حاسبة الخادم برمز القسم');
  assert.strictEqual((await B.s.discover('رمز-آخر')).length, 0);
  [A, B, X].forEach(p => p.s.stop());
});
t('المجلد المشترك (Google Drive أو مجلد شبكة): كل حاسبة تكتب نسختها مشفرة وتقرأ نسخ غيرها', async () => {
  const F = tmp(), A = pc('أ'), B = pc('ب');
  A.s.set({ mode: 'folder', key: 'ك', name: 'أ', folder: F }); B.s.set({ mode: 'folder', key: 'ك', name: 'ب', folder: F });
  A.D.ct.push({ id: 'x', updated: 5, title: 'أ (مثال)' }); B.D.ct.push({ id: 'y', updated: 6, title: 'ب (مثال)' });
  await A.s.now(); await B.s.now(); await A.s.now();
  assert.deepStrictEqual(A.D.ct.map(r => r.id).sort(), ['x', 'y']); assert.deepStrictEqual(B.D.ct.map(r => r.id).sort(), ['x', 'y']);
  const files = fs.readdirSync(path.join(F, 'قسم-العقود-مزامنة')); assert.strictEqual(files.length, 2);
  assert.ok(!fs.readFileSync(path.join(F, 'قسم-العقود-مزامنة', files[0]), 'utf8').includes('(مثال)'), 'مشفرة');
  assert.ok(B.s.state().folderPeers.some(p => p.name === 'أ'));
  [A, B].forEach(p => p.s.stop());
});
t('التبادل مع القسم الهندسي: ملخص العقود يُكتب، وسجل المشاريع يُقرأ مرة لكل تحديث', async () => {
  const X = tmp(); let got = 0;
  const A = pc('خادم', null, { exportText: () => JSON.stringify({ contracts: [{ fileNo: '125' }] }), importRegistry: () => { got++; return true; } });
  A.s.set({ mode: 'off', xdir: X });
  fs.writeFileSync(path.join(X, 'registry.json'), JSON.stringify({ projects: [{ fileNo: '125', name: 'طريق (مثال)' }] }));
  await A.s.now(); await A.s.now();
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(X, 'Contracts-Export.json'), 'utf8')).contracts[0].fileNo, '125');
  assert.strictEqual(got, 1); assert.ok(A.applied.includes('eng'));
  assert.ok(A.s.state().xLast && !A.s.state().xError);
  A.s.set({ mode: 'off', xdir: path.join(X, 'غير-موجود') }); await A.s.now(); assert.ok(/غير موجود/.test(A.s.state().xError));
  A.s.stop();
});

(async () => {
  for (const [name, f] of tests) { await f(); n++; console.log('✓ ' + name); }
  console.log('\nsync: ' + n + ' passed'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
