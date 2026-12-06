'use strict';
/* دور لجنتي الفتح والتحليل (app/committee.js): الرمز، ما تراه اللجنة، ما يُقبل منها، التسليم والقفل */
const assert = require('assert'), CM = require('../app/committee');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

const c = { id: 'c1', title: 'مشروع (مثال)', fileNo: '7', amount: 999, supplierName: 'سر', guarantees: [{ id: 'g' }], tender: { no: '31/2026', estimate: 1000, closeDate: '2026-12-07', winner: 'x' }, doc: { forms: { committees: { no: '112' }, central: { a: 1 } } }, bids: [] };
const other = { id: 'c2', title: 'آخر (مثال)', tender: {} };
const R = [c, other];

/* الإصدار */
const e = CM.issue(c, 'openMin', { until: '2099-01-01', orderNo: '112', orderDate: '2026-11-20', members: 'أ / رئيس' }, R, 'رئيس القسم', 1);
ok(/^\d{6}$/.test(e.code) && e.status === 'active' && e.log.length === 1, 'إصدار الرمز');
const e2 = CM.issue(other, 'openMin', { until: '2099-01-01' }, R, 'x', 1);
ok(e2.code !== e.code, 'رمز مختلف لكل لجنة');
ok(CM.find(R, e.code).length === 1 && CM.find(R, e.code)[0].c === c, 'الرمز يفتح مناقصته فقط');
ok(CM.find(R, '000000').length === 0 && CM.find(R, '').length === 0, 'رمز خاطئ');
ok(CM.codes(R).length === 2, 'الرموز النافذة');

/* ما تراه اللجنة */
const V = CM.view(c, 'openMin');
ok(V.title === c.title && V.tender.no === '31/2026' && V.tender.estimate === 1000, 'بيانات المناقصة');
ok(V.amount === undefined && V.supplierName === undefined && V.guarantees === undefined && V.tender.winner === undefined && !V.doc.forms.central, 'لا ترى العقد ولا الضمانات ولا كتب القسم');
ok(V.cmte.openMin.code === undefined && V.cmte.analysis === undefined, 'لا ترى الرمز ولا اللجنة الأخرى');

/* الحفظ: الحقول المسموحة فقط */
let r = CM.apply(c, 'openMin', { f: { tenderNo: '31/2026', openDate: 'سيء', hacked: 1 }, bids: [{ company: 'شركة (مثال)', amount: '1,200', bondAmount: '٢٠', winner: 'x', excluded: true }] }, 'save', 'عضو (مثال)', 2);
const d = c.cmte.openMin.draft;
ok(r.ok && d.f.tenderNo === '31/2026' && d.f.openDate === '' && d.f.hacked === undefined, 'فقرات المحضر فقط');
ok(d.bids[0].amount === 1200 && d.bids[0].bondAmount === 20 && d.bids[0].excluded === undefined && d.bids[0].winner === undefined && d.bids[0].id, 'حقول عطاء الفتح فقط');
ok(c.bids.length === 0 && c.amount === 999, 'لا تمس بيانات المناقصة قبل الاعتماد');

/* التسليم يتطلب العطاءات بأسمائها، ثم يُقفل */
r = CM.apply(c, 'openMin', { bids: [{ company: '' }] }, 'submit', 'عضو', 3); ok(!r.ok && /اسم مقدم العطاء/.test(r.error), 'التسليم يتحقق');
r = CM.apply(c, 'openMin', { bids: [{ id: 'b1', company: 'أ (مثال)', amount: 5 }, { id: 'b2', company: 'ب (مثال)', amount: 4 }] }, 'submit', 'عضو', 4);
ok(r.ok && c.cmte.openMin.status === 'submitted' && c.cmte.openMin.submittedAt === 4, 'سُلِّم');
r = CM.apply(c, 'openMin', { bids: [] }, 'save', 'عضو', 5); ok(!r.ok && /سُلِّم/.test(r.error), 'لا تعديل بعد التسليم');
CM.setStatus(c, 'openMin', 'returned', 'رئيس القسم', 'ناقص نفاذ', 6);
ok(CM.canEdit(c.cmte.openMin) && c.cmte.openMin.note === 'ناقص نفاذ', 'الإعادة للتصحيح تفتح التعديل');

/* لجنة التحليل لا تبدأ قبل اعتماد العطاءات */
CM.issue(c, 'analysis', { until: '2099-01-01' }, R, 'x', 7);
r = CM.apply(c, 'analysis', {}, 'save', 'م', 8); ok(!r.ok && /لم تُعتمد العطاءات/.test(r.error), 'التحليل ينتظر الفتح');
c.bids = c.cmte.openMin.draft.bids.map(b => Object.assign({}, b)); CM.setStatus(c, 'openMin', 'approved', 'رئيس القسم', null, 9);
ok(CM.ready(c, 'analysis'), 'بعد الاعتماد');
r = CM.apply(c, 'analysis', { f: { recommendation: 'إحالة' }, bids: [{ id: 'b2', rank: 1, corrAmount: '3.5', company: 'تغيير', amount: 1 }, { id: 'zz', rank: 1 }] }, 'save', 'م', 10);
const A = c.cmte.analysis.draft;
ok(r.ok && A.bids.length === 2 && A.bids[1].rank === 1 && A.bids[1].corrAmount === 3.5 && A.bids[1].company === undefined && A.bids[1].amount === undefined, 'التحليل يُكمل حقوله على العطاءات المعتمدة فقط');
r = CM.apply(c, 'analysis', { bids: [{ id: 'b1', rank: 1 }, { id: 'b2', rank: 1 }] }, 'submit', 'م', 11); ok(!r.ok && /أكثر من عطاء/.test(r.error), 'مرشح أول واحد');
r = CM.apply(c, 'analysis', { bids: [{ id: 'b2', rank: 1 }] }, 'submit', 'م', 12); ok(r.ok && c.cmte.analysis.status === 'submitted', 'سلّمت لجنة التحليل');
ok(CM.view(c, 'analysis').bids.length === 2, 'التحليل يرى العطاءات المعتمدة');

/* انتهاء الصلاحية والإيقاف */
const z = { id: 'z', cmte: {} }; CM.issue(z, 'openMin', { until: '2000-01-01' }, [z], 'x', 1);
ok(CM.find([z], z.cmte.openMin.code).length === 0 && !CM.apply(z, 'openMin', {}, 'save', 'x').ok, 'رمز منتهٍ');
CM.setStatus(other, 'openMin', 'stopped', 'x'); ok(CM.find(R, other.cmte.openMin.code).length === 0, 'رمز موقوف');

console.log('test-committee: ' + n + ' اختباراً ناجحاً');
