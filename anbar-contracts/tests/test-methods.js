'use strict';
// أساليب التعاقد: م6 وم7 من تعليمات تنفيذ العقود العامة 1/2025
const assert = require('assert'), M = require('../app/methods'), C = require('../app/core'), D = require('../app/contractdoc');
let n = 0; const t = (name, f) => { f(); n++; };
const w = c => M.issues(c).warn.join(' | ');
t('الأساليب الثمانية بأسمائها، ومتطابقة مع core', () => {
  assert.deepStrictEqual(M.ORDER, ['open', 'limited', 'two_stage', 'direct_inv', 'single', 'contest', 'framework', 'direct']);
  M.ORDER.forEach(k => assert.strictEqual(C.METHODS[k], M.LABELS[k], k));
  assert.strictEqual(M.M.limited.ref, 'م6/أولاً'); assert.strictEqual(M.M.framework.ref, 'م7');
});
t('المناقصة العامة: لا تنبيه', () => assert.strictEqual(w({ method: 'open' }), ''));
t('المحدودة وبمرحلتين: لا يقل المؤهلون عن 2', () => {
  assert.ok(/لا يقل المؤهلون/.test(w({ method: 'limited', procure: { qualified: 1 } })));
  assert.strictEqual(w({ method: 'limited', procure: { qualified: 2 } }), '');
  assert.ok(/م6\/ثانياً/.test(w({ method: 'two_stage', procure: { qualified: '1' } })));
});
t('الدعوة المباشرة: مبرر من (أ–ز) ولا يقل المدعوون عن 3', () => {
  assert.ok(/مبرر/.test(w({ method: 'direct_inv', procure: { invited: 3 } })));
  assert.ok(/لا يقل عن \(3\)/.test(w({ method: 'direct_inv', procure: { reason: 'd', invited: 2 } })));
  assert.strictEqual(w({ method: 'direct_inv', procure: { reason: 'd', invited: 3 } }), '');
});
t('العطاء الواحد: جهة واحدة، وموافقة رئيس الوزراء في (د) و(هـ) و(ز)', () => {
  assert.ok(/جهة واحدة/.test(w({ method: 'single', procure: { reason: 'a' }, bids: [{}, {}] })));
  assert.ok(/رئيس مجلس الوزراء/.test(w({ method: 'single', procure: { reason: 'e' } })));
  assert.strictEqual(w({ method: 'single', procure: { reason: 'e', approvalRef: 'كتاب 1 في 2026/1/1' }, bids: [{}] }), '');
});
t('المسابقة: لا يزيد الفائزون على 3', () => {
  assert.ok(/لا يزيد على \(3\)/.test(w({ method: 'contest', procure: { winners: 4 } })));
  assert.strictEqual(w({ method: 'contest', procure: { winners: 3 } }), '');
});
t('الاتفاق الإطاري: النوع والمدة (3 مغلقة، 4 مفتوحة) والتجديد مرة', () => {
  const b = { method: 'framework', procure: { reason: 'a', fwKind: 'closed', fwMethod: 'open', fwStart: '2026-01-01', fwEnd: '2029-01-01' } };
  assert.strictEqual(w(b), '');
  assert.ok(/لا تزيد على \(3\)/.test(w(Object.assign({}, b, { procure: Object.assign({}, b.procure, { fwEnd: '2029-06-01' }) }))));
  assert.strictEqual(w(Object.assign({}, b, { procure: Object.assign({}, b.procure, { fwKind: 'open', fwEnd: '2029-06-01' }) })), '');
  assert.ok(/مرة واحدة/.test(w(Object.assign({}, b, { procure: Object.assign({}, b.procure, { fwRenewed: 2 }) }))));
  assert.ok(/مغلقة أو مفتوحة/.test(w({ method: 'framework', procure: { reason: 'a' } })));
});
t('التعاقد المباشر: سجل قديم، وتنبيه في عقد 2025', () => {
  assert.ok(/ليس من أساليب/.test(w({ method: 'direct', framework: '2025' })));
  assert.strictEqual(w({ method: 'direct', framework: '2014' }), '');
});
t('الكتب: اسم الأسلوب في الإعلان وكتاب الإحالة', () => {
  const c = Object.assign(C.newTender ? C.newTender() : {}, { title: 'مشروع (مثال)', method: 'limited', type: 'works', framework: '2025' });
  const L = D.formLetter('tender', c, { doc: {} }, { tenderNo: '5' });
  assert.ok(L.subject.startsWith('إعلان مناقصة محدودة'), L.subject);
  const R = D.referralLetter(Object.assign({}, c, { method: 'two_stage' }), {}, {});
  assert.ok(R.body.includes('بأسلوب المناقصة بمرحلتين'));
});
console.log('test-methods: ' + n + ' اختباراً ناجحاً');
