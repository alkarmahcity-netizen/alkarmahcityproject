'use strict';
/* استيراد ملف التخطيط (نسب الإنجاز): قراءة الجداول، النسب والتواريخ، نوع الحالة، والمقترحات */
const assert = require('assert');
const P = require('../app/planxlsx.js'), C = require('../app/core.js'), Link = require('../app/link.js');
const s = v => ({ t: 's', v }), n = v => ({ t: 'n', v }), d = v => ({ t: 'd', v });
/* ورقة على نهج «Projects»: صفوف عنوان، ثم صف مشروع دون عقد، ثم عقود */
const H = ['حالة المشروع', 'رقم العقد', 'تاريخ العقد', ' تاريخ المباشرة', 'تاريخ الإنجاز', 'اسم المشروع', 'اسم الشركة', 'مدة التنفيذ', 'المدد الإضافية ', 'الكلفة الكلية (مبلغ العقد)', 'نسبة الانجار الفني ', 'نسبة الإنجاز المخطط(%)', 'نسبة الانحراف', 'نسبة الانجار المالي ', 'القضاء', 'مدة التوقف (يوم)', 'الإجراءات المتخذة والمطلوب اتخاذها', 'نسبة الانجار الفني '];
const projects = { name: 'Projects', rows: [[s('إعداد قسم الشؤون الهندسية')], [], H.map(s),
  [s('مستمر'), null, null, null, null, s('مشروع أم (مثال)')],
  [s('منجز'), n(51), d('2020-11-22'), d('2020-11-24'), s('25/5/2022'), s('تاهيل السدة القاطعة (مثال)'), s('شركة الراضي (مثال)'), n(200), n(73), n(3997130000), n(0.9988), n(1), n(0.0012), n(0.95), s('الرمادي'), null, null, n(0.1)],
  [s('العمل متوقف'), n(62), d('2021-08-01'), d('2021-08-04'), null, s('تبليط طرق اللهيب (مثال)'), s('مدينة الابتكار (مثال)'), n(360), n(360), n(4292911000), s('75%'), n(100), null, null, s('الكرمة'), n(51), s('عدم صرف المستحقات')],
  [s('فسخ عقد'), n(770), d('2012-11-06'), null, s('فسخ بالامر 1600 في 2020/1/26'), s('ربط المجسر (مثال)'), s('الاء العراق (مثال)'), null, null, n(1499620500), n(0.846), n(1)]] };
const hidden = { name: 'كانون اول 2024', hidden: true, rows: [H.map(s), [s('منجز'), n(51), d('2020-11-22'), null, null, s('نسخة قديمة'), s('شركة الراضي (مثال)')]] };
const R = P.parse([projects, hidden], 'نسب الانجاز (مثال).xlsx');
assert.ok(!R.error, R.error);
assert.deepStrictEqual(R.sheets, [{ name: 'Projects', header: 3 }]);   // الأوراق المخفية نسخ قديمة لا تُقرأ
assert.strictEqual(R.projects.length, 3);   // صف المشروع دون عقد لا يُعدّ
const [a, b, x] = R.projects;
assert.deepStrictEqual([a.contractNo, a.year, a.start, a.end, a.kind, a.actualPct, a.planPct, a.devPct, a.finPct, a.extra, a.amount, a.row], ['51', '2020', '2020-11-24', '2022-05-25', 'done', 99.88, 100, 0.12, 95, 73, 3997130000, 5]);
assert.deepStrictEqual([b.kind, b.actualPct, b.planPct, b.devPct, b.stopDays, b.notes], ['stopped', 75, 100, 25, 51, 'عدم صرف المستحقات']);
assert.deepStrictEqual([x.kind, x.end, x.endNote], ['terminated', '', 'فسخ بالامر 1600 في 2020/1/26']);
assert.strictEqual(P.kindOf('فسخ عقد (منجز)'), 'terminatedDone'); assert.strictEqual(P.kindOf('العمل مستمر'), 'running'); assert.strictEqual(P.kindOf('جديد - هـ 2023'), '');
assert.strictEqual(P.parse([{ name: 'x', rows: [[s('أ')]] }]).error.includes('رقم العقد'), true);

// المطابقة والمقترحات
const c1 = { id: 'c1', status: 'active', contractNo: '51', signDate: '2020-11-22', title: 'تأهيل السدة القاطعة (مثال)', supplierName: 'الراضي (مثال)', history: [] };
const c2 = { id: 'c2', status: 'active', contractNo: '62', signDate: '2021-08-01', title: 'تبليط طرق اللهيب (مثال)', supplierName: 'مدينة الابتكار (مثال)', history: [] };
const M = Link.match([c1, c2], R.projects, {});
assert.strictEqual(M.get('c1').status, 'linked'); assert.strictEqual(M.get('c1').project.row, 5);
let pr = P.proposal(c1, a, '2026-12-06'); assert.deepStrictEqual([pr.to, pr.data.docDate], ['prelim', '2022-05-25']);
pr = P.proposal(c2, b, '2026-12-06'); assert.deepStrictEqual([pr.to, pr.data.docDate], ['stopped', '2026-10-16']);   // اليوم - مدة التوقف
assert.strictEqual(P.proposal(Object.assign({}, c1, { status: 'stopped' }), Object.assign({}, a, { kind: 'running' })).to, 'active');
assert.ok(P.proposal(c1, x).note.includes('منهى'));
assert.strictEqual(P.proposal(Object.assign({}, c1, { legacy: true }), a), null);
assert.ok(/دون تاريخ إنجاز/.test(P.proposal(c1, Object.assign({}, a, { end: '' })).note));
// منجز ومسدَّد بالكامل (المصروف = المرفوع = مبلغ العقد): ترحيل تلقائي إلى «مستلم أولياً»، ومنه المستورد غير المراجع، والنهائي والإغلاق للتدقيق
{ const full = Object.assign({}, a, { amount: 1000000, spent: 1000000, raised: 1000000, hasRaised: true });
  assert.ok(P.paidFull(full)); assert.ok(!P.paidFull(Object.assign({}, full, { raised: 900000 }))); assert.ok(!P.paidFull(Object.assign({}, full, { spent: 999000 })));
  assert.ok(P.paidFull(Object.assign({}, full, { raised: null, hasRaised: false })), 'ورقة بلا عمود المرفوع');
  let q = P.proposal(c1, full, '2026-12-06'); assert.ok(q.auto && !q.unchecked && q.to === 'prelim' && /للتدقيق/.test(q.label));
  q = P.proposal(Object.assign({}, c1, { legacy: true, status: 'pending' }), Object.assign({}, full, { end: '' }), '2026-12-06'); assert.deepStrictEqual([q.to, q.legacy, q.data.docDate], ['prelim', true, '2026-12-06']);
  assert.ok(P.proposal(c1, Object.assign({}, full, { spent: 5 }), '2026-12-06').unchecked, 'منجز غير مسدَّد: مقترح غير محدد');
  const c3 = { id: 'c3', status: 'pending', legacy: true, history: [] }; C.reviewLegacy(c3, 'prelim', q.data, 'م'); c3.planPrelim = { at: '2026-12-06' };
  const J = C.journey(c3, '2026-12-06'), st = k => J.steps.find(x => x.k === k);
  assert.strictEqual(c3.prelimDate, '2026-12-06'); assert.strictEqual(st('final').audit, 'يحتاج تدقيق'); assert.strictEqual(st('closed').audit, 'يحتاج تدقيق'); assert.ok(!st('prelim').audit); }
// النسب الأحدث تُستعمل في الانحراف والإنجاز الفعلي
c2.progress = Object.assign(P.snapshot(b), { at: '2026-12-06' }); c2.link = { actualPct: 0.9, planPct: 0.95, at: '2026-01-01' };
assert.strictEqual(C.actualPctOf(c2), 75); assert.strictEqual(C.lastDeviation(c2), 25);
c2.progress.actualPct = 1; assert.strictEqual(C.actualPctOf(c2), 1);   // نسبة مئوية لا تُضرب
console.log('✓ ملف التخطيط: الجداول، النسب، التواريخ، الحالة، المطابقة والمقترحات');
