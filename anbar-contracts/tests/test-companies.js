'use strict';
/* لوحة الشركات (app/companies.js): التجميع لكل شركة، التصنيف من حالة العقد وموقف التخطيط، والمالية، والتصفية والترتيب */
const assert = require('assert');
const CO = require('../app/companies.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const parties = [{ id: 'p1', role: 'supplier', name: 'شركة الفرات للمقاولات (مثال)', aliases: ['الفرات للمقاولات'] }, { id: 'p2', role: 'supplier', name: 'شركة دجلة (مثال)', blacklisted: true }, { id: 'b1', role: 'bank', name: 'مصرف (مثال)' }];
const R = [
  { id: 'a', status: 'active', supplierId: 'p1', amount: 1000, contractNo: '1/2024', signDate: '2024-02-01', startDate: '2024-03-01', progress: { actualPct: 80, planPct: 85, kind: 'running', at: '2026-12-04' }, finance: { spent: 700, raised: 800, at: '2026-12-01' } },
  { id: 'b', status: 'active', supplierId: 'p1', amount: 3000, contractNo: '2/2025', signDate: '2025-01-10', startDate: '2025-02-01', progress: { actualPct: 40, planPct: 70, kind: 'lagging', at: '2026-11-01' }, amendments: [{ id: 'x', amountDelta: 500, status: 'signed', date: '2025-06-01' }] },
  { id: 'c', status: 'prelim', supplierName: 'الفرات للمقاولات', amount: 2000, contractNo: '3/2023', signDate: '2023-01-01' },
  { id: 'd', status: 'withdrawn', supplierId: 'p2', amount: 500, contractNo: '4/2024' },
  { id: 'e', status: 'pending', supplierName: 'شركة غير مسجلة (مثال)', amount: 100 },
  { id: 'f', status: 'tender', supplierName: 'لا تُحسب', amount: 9 },
  { id: 'g', legacy: true, status: 'legacy', supplierId: 'p2', amount: 300, prelimDate: '2022-05-01', signDate: '2021-01-01' },
  { id: 'h', status: 'active', supplierId: 'p2', amount: 400, startDate: '2026-01-01', progress: { kind: 'done', actualPct: 100 } }
];
const B = CO.board(R, parties), F = B.list.find(g => g.id === 'p1'), D = B.list.find(g => g.id === 'p2'), U = B.list.find(g => !g.id);
ok(B.list.length === 3, 'ثلاث شركات (قبل الإحالة لا تُحسب، والمصرف ليس شركة): ' + B.list.map(g => g.name));
ok(F.n === 3 && F.contracts.some(c => c.id === 'c'), 'الاسم البديل يجمع العقد مع الشركة المسجلة');
ok(F.value === 6500, 'القيمة بالمبلغ الحالي مع الملاحق: ' + F.value);
ok(F.cats.done === 1 && F.cats.run === 1 && F.cats.lag === 1 && F.open === 2, 'منجز/قيد التنفيذ/متلكئ من الحالة وموقف التخطيط');
ok(F.doneValue === 2000 && F.openValue === 4500, 'قيمة المنجز وغير المنجز');
ok(F.act === Math.round((80 * 1000 + 40 * 3500) / 4500), 'متوسط الإنجاز مرجّح بالقيمة: ' + F.act);
ok(F.spent === 700 && F.raised === 800 && F.spentPct === 88, 'المصروف من المرفوع من ملف المالية');
{ /* خلل لوحظ (621٪): مصروف عقود بلا «مرفوع» كان يُقسم على مرفوع عقود أخرى */
  const B2 = CO.board([
    { id: 'm1', status: 'active', supplierName: 'شركة الصرف (مثال)', amount: 1000, finance: { spent: 500, raised: 600 } },
    { id: 'm2', status: 'active', supplierName: 'شركة الصرف (مثال)', amount: 1000, finance: { spent: 900 } },
    { id: 'm3', status: 'active', supplierName: 'شركة الصرف (مثال)', amount: 1000, progress: { spent: 800 } },
    { id: 'm4', status: 'active', supplierName: 'شركة الصرف (مثال)', amount: 1000, finance: { spent: 100 }, progress: { raised: 50 } }
  ], []).list[0];
  ok(B2.spentPct === 83 && B2.pS === 500 && B2.pR === 600, 'نسبة الصرف من العقود التي لها مصروف ومرفوع من المصدر نفسه فقط: ' + B2.spentPct + '%');
  ok(B2.spent === 2300, 'مجموع المصروف الكلي يبقى لكل العقود'); }
ok(F.level === 'warn' && /تلكؤ/.test(F.flag), 'الموقف: تلكؤ');
ok(D.cats.stop === 1 && D.cats.done === 2 && D.level === 'bad' && D.blacklisted, 'المسحوب متوقف، والقديم المستلم والمنجز ميدانياً منجزان');
ok(U && U.cats.pre === 1 && !U.party, 'شركة غير مسجلة في الأطراف تظهر، والعقد غير المباشر «لم يباشر»');
ok(Object.keys(F.years).join() === '2023,2024,2025' && F.firstYear === 2023, 'بحسب السنة');
ok(B.totals.n === 7 && B.totals.done === 3 && B.totals.lagCo === 2, 'المجاميع');
ok(B.sources.planAt === '2026-12-04' && B.sources.finAt === '2026-12-01', 'تواريخ المصادر');
ok(CO.filter(B.list, { f: 'issue' }).length === 2 && CO.filter(B.list, { f: 'black' })[0].id === 'p2', 'التصفية');
ok(CO.filter(B.list, { q: '2/2025' })[0].id === 'p1' && CO.filter(B.list, { q: 'دجله' })[0].id === 'p2', 'البحث برقم العقد وبالاسم (همزة/تاء مربوطة)');
ok(CO.filter(B.list, { sort: 'value' })[0].id === 'p1' && CO.filter(B.list, { sort: 'act' })[0].id === 'p1' && !CO.filter(B.list, { sort: 'act' })[2].id, 'الترتيب');
console.log('test-companies: ' + n + ' اختباراً ناجحاً');
