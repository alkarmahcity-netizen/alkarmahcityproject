'use strict';
/* استيراد ملف المالية بحقول النظام الموحد: «الموقف الشامل» و«تصحيح السلف»، وجمع صفوف المشروع الواحد، والمطابقة، والترحيل إلى مستلم أولياً */
const assert = require('assert');
const F = require('../app/finxlsx.js'), P = require('../app/planxlsx.js'), C = require('../app/core.js'), Link = require('../app/link.js');
const s = v => ({ t: 's', v }), n = v => ({ t: 'n', v });
/* «الموقف الشامل» من برنامج المالية */
const full = { name: 'الموقف الشامل', rows: [[s('برنامج الشؤون المالية (مثال)')],
  ['اسم المشروع', 'اسم الشركة', 'رقم العقد', 'حالة المشروع', 'اسم الخطة', 'مبلغ العقد', 'مبلغ العقد بعد التغيير', 'الكلفة المصادقة', 'نسبة الانجاز المالي', 'مجموع المصروف الكلي', 'رقم السلفة', 'مبلغ السلفة غير المصروفة', 'المبلغ المستلم من المصرف', 'نسبة الإنجاز الفعلي', 'المصدر'].map(s),
  [s('تاهيل السدة القاطعة (مثال)'), s('شركة الراضي (مثال)'), s('51/2020'), s('منجز'), s('تنمية الأقاليم'), n(1000000), n(1200000), n(1300000), n(1), n(1200000), s('النهائية'), null, n(1200000), n(1), s('الموقف المالي العام')],
  [s('تبليط طرق اللهيب (مثال)'), s('مدينة الابتكار (مثال)'), s('٦٢/٢٠٢١'), s('مستمر'), null, n(4000000), null, null, s('45%'), n(1800000), s('3'), n(200000)],
  [s('المجموع'), null, null, null, null, n(5000000), null, null, null, n(3000000)]] };
let R = F.parse([full], 'الموقف الشامل (مثال).xlsx');
assert.ok(!R.error, R.error); assert.strictEqual(R.items.length, 2, 'صف المجموع لا يُقرأ');
let [a, b] = R.items;
assert.deepStrictEqual([a.amount, a.amountAfter, a.appr, a.finPct, a.spent, a.advNo, a.bank, a.actPct, a.status, a.plan, a.src, a.year], [1000000, 1200000, 1300000, 100, 1200000, 'النهائية', 1200000, 100, 'منجز', 'تنمية الأقاليم', 'الموقف المالي العام', '2020']);
assert.deepStrictEqual([b.contractNo, b.finPct, b.pending, b.raised], ['62/2021', 45, 200000, null]);
assert.strictEqual(F.contractAmount(a), 1200000);
/* «تصحيح السلف»: سلفة لكل صف، والمرفوعة = المصروفة + غير المصروفة إن غاب عمودها */
const adv = { name: 'السلف', rows: [['رقم الاضبارة', 'اسم المشروع', 'الشركة', 'رقم العقد', 'السلف المصروفة', 'سلف بانتظار الصرف'].map(s),
  [s('101'), s('صيانة جسر حديثة (مثال)'), s('شركة النخيل (مثال)'), s('5/2026'), n(300000), n(100000)],
  [s('101'), s('صيانة جسر حديثة (مثال)'), s('شركة النخيل (مثال)'), s('5/2026'), n(500000), n(0)]] };
R = F.parse([adv]); assert.strictEqual(R.items.length, 1, 'صفوف المشروع الواحد تُجمع');
assert.deepStrictEqual([R.items[0].paidAdv, R.items[0].raised, R.items[0].rows, R.items[0].finFileNo], [500000, 500000, 2, '101']);
assert.ok(F.parse([{ name: 'x', rows: [[s('اسم المشروع'), s('ملاحظات')]] }]).error.includes('النظام الموحد'));
assert.ok(F.parse([{ name: 'مخفية', hidden: true, rows: full.rows }, adv]).items.every(it => it.sheet === 'السلف'), 'الأوراق المخفية لا تُقرأ');

/* المطابقة والترحيل: منجز (من ملف التخطيط أو حالة المالية) والمصروف = المرفوع = مبلغ العقد */
R = F.parse([full]);
const c1 = { id: 'c1', status: 'active', contractNo: '51/2020', signDate: '2020-11-22', title: 'تأهيل السدة القاطعة (مثال)', supplierName: 'الراضي (مثال)', history: [], amount: 1000000 };
const M = Link.match([c1], R.items, {}); assert.strictEqual(M.get('c1').status, 'linked');
const it = M.get('c1').project, p = { kind: P.kindOf(it.status), status: it.status, amount: F.contractAmount(it), spent: it.spent, raised: it.raised, hasRaised: it.raised != null, sheet: it.sheet, row: it.row, srcName: 'ملف المالية' };
let pr = P.proposal(c1, p, '2026-12-06'); assert.ok(pr.auto && pr.to === 'prelim' && /ملف المالية/.test(pr.data.docNo), 'منجز ومصروفه = مبلغ العقد بعد التغيير');
pr = P.proposal(c1, Object.assign({}, p, { raised: 900000, hasRaised: true }), '2026-12-06'); assert.ok(!pr.auto, 'المرفوع أقل من مبلغ العقد: لا ترحيل تلقائي');
const snap = F.snapshot(it); assert.strictEqual(snap.spent, 1200000); assert.ok(F.same(Object.assign({ at: 'x', file: 'y' }, snap), snap));
console.log('✓ ملف المالية: الموقف الشامل وتصحيح السلف بحقول النظام الموحد، وجمع الصفوف، والمطابقة والترحيل');
