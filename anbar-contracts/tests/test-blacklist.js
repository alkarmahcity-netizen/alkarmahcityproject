'use strict';
/* قوائم منصة وزارة التخطيط (app/blacklist.js): قراءة الأعمدة والوضع، والمطابقة بشركات البرنامج، والتطبيق */
const assert = require('assert');
const BL = require('../app/blacklist.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const HL = ['ت', 'أسم الشركة', 'اسم المدير المفوض', 'تاريخ الادراج', 'تاريخ الرفع الفعلي', 'وضع الشركة الحالي', 'الملاحظات'];
const HC = ['ت', 'اسم الشركة', 'الجنسية', 'المدير المفوض', 'الجهة طالبة الادراج', 'قرار التعليق', 'قرار الادراج', 'مدة الادراج', 'تاريخ الرفع', 'وضع الشركة', 'الملاحظات', 'سبب الادراج'];
const HG = ['ت', 'اسم الشركة', 'المدير المفوض', 'الجنسية', 'الجهة طالبة الادراج', 'قرار الادراج', 'تاريخ الرفع', 'وضع الشركة', 'الملاحظات', 'سبب الادراج'];
ok(BL.guessList(HL) === 'legal' && BL.guessList(HC) === 'contracts' && BL.guessList(HG) === 'lagging', 'تمييز القوائم الثلاث من رؤوسها');
const L = BL.parse('legal', HL, [['1', 'الصقر الذهبي للمقاولات العامة (مثال)', 'علي حسن (مثال)', '05/09/2015', '', 'مدرجة', ''], ['2', 'نهر الخير (مثال)', '', '01/01/2012', '', 'مشطوبة', 'شُطب تسجيلها'], ['3', '', '', '', '', '', '']]);
const C = BL.parse('contracts', HC, [['1', 'شركة دجلة الخضراء للمقاولات (مثال)', 'العراقية', 'سعد كريم (مثال)', 'وزارة (مثال)', '', '4/7/100 في 1/2/2020', '', '01/03/2022', 'مرفوعة', '', 'تحريف (مثال)'],
  ['2', 'البناء الحديث (مثال)', 'العراقية', 'محمود (مثال)', 'محافظة (مثال)', '', '4/7/200 في 1/2/2024', '', '', 'ممنوعة', '', 'سحب عمل (مثال)'], ['3', 'الواحة للمقاولات (مثال)', 'العراقية', '/', '', '', '9 في 2025', '', '', 'مدرج', '', '']]);
const G = BL.parse('lagging', HG, [['1', 'شركة الفرات الأوسط للمقاولات العامة المحدودة (مثال)', 'كاظم (مثال)', 'العراقية', 'محافظة (مثال)', '10 في 20/3/2024', '', 'مدرجة', '', '']]);
ok(L.entries.length === 2 && L.entries[0].status === 'listed' && L.entries[1].status === 'struck' && L.entries[0].listDate === '05/09/2015', 'القانونية: الصف الفارغ يُترك، والمشطوبة');
ok(C.entries[0].status === 'lifted' && C.entries[0].liftDate === '01/03/2022' && C.entries[1].status === 'listed' && C.entries[2].status === 'listed' && C.entries[2].manager === '', 'العقود: مرفوعة، ممنوعة = مدرجة، «مدرج»، والمدير «/» فارغ');
ok(BL.active(L.entries[1]) && !BL.active(C.entries[0]), 'المشطوبة لا يُتعاقد معها، والمرفوعة لا تُعد مدرجة');
const E = L.entries.concat(C.entries, G.entries);
const parties = [
  { id: 'a', role: 'supplier', name: 'شركة الصقر الذهبي للمقاولات العامة (مثال)' },                        // الاسم الكامل نفسه → مؤكدة
  { id: 'b', role: 'supplier', name: 'شركه البناء الحديث للتجاره العامه (مثال)', manager: 'محمود (مثال)' },   // الاسم الصريح + المدير → مؤكدة
  { id: 'c', role: 'supplier', name: 'الواحه للاستثمارات (مثال)' },                                         // الاسم الصريح فقط → محتملة
  { id: 'd', role: 'supplier', name: 'شركة دجلة الخضراء (مثال)', blacklisted: true, mop: { black: true } },   // مرفوعة في المنصة → يُرفع التأشير
  { id: 'e', role: 'supplier', name: 'الفرات الاوسط (مثال)', aliases: ['شركة الفرات الأوسط للمقاولات العامة المحدودة (مثال)'] },
  { id: 'f', role: 'supplier', name: 'شركة لا علاقة لها (مثال)', blacklisted: true, mop: { black: true } },   // اختفت من القوائم
  { id: 'g', role: 'supplier', name: 'نهر الخير (مثال)', blacklisted: true },                                // مشطوبة ومؤشرة يدوياً → تبقى
  { id: 'h', role: 'bank', name: 'الصقر الذهبي (مثال)' }
];
const M = BL.match(parties, E), ids = a => a.map(x => x.party.id).sort().join();
ok(ids(M.add) === 'a,b', 'تُؤشَّر مؤكدة: ' + ids(M.add));
ok(ids(M.maybe) === 'c' && !M.maybe[0].sure, 'تشابه الاسم الصريح فقط يُترك للموظف');
ok(ids(M.lift) === 'd,f' && M.lift.every(x => x.sure), 'يُرفع التأشير: مرفوعة في المنصة، أو لم تعد فيها وكانت من المنصة');
ok(ids(M.lagAdd) === 'e', 'قائمة المتلكئة عبر الاسم البديل');
ok(ids(M.keep) === 'g', 'المؤشرة والمدرجة ما زالت كما هي');
ok(!JSON.stringify(M).includes('"h"'), 'المصارف لا تُطابق');
{ const manual = [{ id: 'm', role: 'supplier', name: 'شركة دجلة الخضراء (مثال)', blacklisted: true }];
  const M2 = BL.match(manual, E); ok(M2.lift.length === 1 && !M2.lift[0].sure, 'التأشير اليدوي لا يُرفع تلقائياً: يُعرض دون تحديد'); }
const found = { a: M.add.find(x => x.party.id === 'a').entries, d: M.lift.find(x => x.party.id === 'd').entries, e: M.lagAdd[0].entries };
const cnt = BL.apply(parties, [{ id: 'a', black: true }, { id: 'd', black: false }, { id: 'e', lag: true }], found, '2026-12-07T08:00:00Z');
const P = id => parties.find(p => p.id === id);
ok(cnt === 3 && P('a').blacklisted && P('a').mop.black && P('a').mop.entries[0].decision === '05/09/2015', 'التطبيق: مدرجة مع تاريخ الإدراج');
ok(!P('d').blacklisted && P('d').mop.black === false && P('d').mop.entries[0].liftDate === '01/03/2022', 'رُفع التأشير مع تاريخ الرفع');
ok(P('e').mopLag && !P('e').blacklisted && P('e').mop.at === '2026-12-07T08:00:00Z', 'متلكئة في الوزارة دون القائمة السوداء');
ok(BL.findHeader([['منصة'], [], HC, ['1']]) === 2, 'إيجاد صف الرأس في ملف Excel منسوخ');
ok(/مدرجة \(ممنوعة\) · قرار 4\/7\/200 في 1\/2\/2024 · بطلب محافظة/.test(BL.summary(C.entries[1])), 'ملخص الإدراج: ' + BL.summary(C.entries[1]));
ok(BL.urlOf('legal') === 'https://blacklist.mop.gov.iq/%D8%A7%D9%84%D9%82%D8%A7%D8%A6%D9%85%D8%A9-%D8%A7%D9%84%D8%B3%D9%88%D8%AF%D8%A7%D8%A1-%D8%A7%D9%84%D9%82%D8%A7%D9%86%D9%88%D9%86%D9%8A%D8%A9/', 'رابط القائمة');
console.log('test-blacklist: ' + n + ' اختباراً ناجحاً');
