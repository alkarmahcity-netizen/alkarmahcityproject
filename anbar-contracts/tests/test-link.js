'use strict';
/* الربط مع مشاريع النظام الموحد: اسم الشركة الصريح، رقم العقد وسنته، تطابق اسم المشروع ٩٠٪، واثنان من ثلاثة */
const assert = require('assert');
const L = require('../app/link');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

ok(L.companyCore('شركة روعة البارق للمقاولات العامة لصاحبها فلان الفلاني') === 'روعه البارق', 'روعة البارق: ' + L.companyCore('شركة روعة البارق للمقاولات العامة لصاحبها فلان الفلاني'));
ok(L.sameCompany('شركة روعة البارق للمقاولات العامة لصاحبها فلان', 'روعة البارق'), 'الاسم الصريح = الاسم الكامل');
ok(L.sameCompany('مكتب (روعة البارق) للمقاولات', 'شركة روعه البارق'), 'الاسم بين قوسين');
ok(!L.sameCompany('شركة الصقر للمقاولات', 'شركة الصقر الذهبي للمقاولات'), 'الصقر ≠ الصقر الذهبي');
ok(!L.sameCompany('شركة النور', 'شركة الفرات'), 'شركتان مختلفتان');
ok(L.contractKey('١٢/٢٠٢٤').no === '12' && L.contractKey('١٢/٢٠٢٤').year === '2024', 'رقم وسنة بالأرقام العربية');
ok(L.sameContract(L.contractKey('12'), L.contractKey('12', '2024')), 'سنة مجهولة في طرف');
ok(!L.sameContract(L.contractKey('12', '2023'), L.contractKey('12', '2024')), 'سنة مختلفة');
ok(L.similarity('مشروع تأهيل شارع الجامعة في الرمادي', 'تاهيل شارع الجامعه في الرمادي') === 1, 'توحيد الكتابة');
ok(L.similarity('تأهيل شارع الجامعة', 'إنشاء مدرسة ابتدائية') < 0.9, 'اسمان مختلفان');

const P = [
  { fileNo: 101, name: 'تأهيل شارع الجامعة في الرمادي', contractor: 'شركة روعة البارق للمقاولات العامة', contractNo: '12', year: '2024' },
  { fileNo: 102, name: 'إنشاء مدرسة ابتدائية في هيت', contractor: 'شركة النور للمقاولات', contractNo: '30', year: '2024' },
  { fileNo: 103, name: 'صيانة مجسر الفلوجة', contractor: 'شركة الفرات', contractNo: '12', year: '2023' },
  { fileNo: 104, name: 'تبليط شوارع حي الأندلس', contractor: 'شركة دجلة', contractNo: '40', year: '2024' },
  { fileNo: 105, name: 'تبليط شوارع حي الأندلس', contractor: 'شركة دجلة', contractNo: '41', year: '2024' }
];
const C = [
  { id: 'a', contractNo: '12', signDate: '2024-03-01', title: 'عقد آخر بعنوان مختلف تماما', supplierName: 'روعة البارق لصاحبها فلان' },   // رقم + شركة
  { id: 'b', contractNo: '99', signDate: '2024-01-01', title: 'انشاء مدرسة ابتدائيه في هيت', supplierName: 'شركة النور العامة' },       // شركة + اسم
  { id: 'c', contractNo: '30', signDate: '2024-01-01', title: 'إنشاء مدرسة ابتدائية في هيت', supplierName: 'شركة أخرى' },              // رقم + اسم
  { id: 'd', contractNo: '30', signDate: '2024-01-01', title: 'مشروع لا علاقة له', supplierName: 'شركة أخرى' },                       // رقم فقط
  { id: 'e', contractNo: '12', signDate: '2024-05-01', title: 'صيانة مجسر الفلوجة', supplierName: 'شركة الفرات' },                    // سنة مختلفة: شركة + اسم
  { id: 'f', contractNo: '', signDate: '2024-05-01', title: 'تبليط شوارع حي الاندلس', supplierName: 'دجلة' },                          // مشروعان متطابقان
  { id: 'g', contractNo: '55', signDate: '2024-05-01', title: 'تأهيل شارع الجامعة في الرمادي والمنطقة المحيطة به كاملة', supplierName: 'شركة سومر' } // اسم أقل من ٩٠٪ فقط
];
const M = L.match(C, P, { companyOf: c => c.supplierName });
const st = id => M.get(id);
ok(st('a').status === 'linked' && st('a').project.fileNo === 101 && /رقم العقد/.test(st('a').how) && /الشركة/.test(st('a').how), 'a: رقم + شركة');
ok(st('b').status === 'linked' && st('b').project.fileNo === 102, 'b: شركة + اسم');
ok(st('c').status === 'linked' && st('c').project.fileNo === 102, 'c: رقم + اسم');
ok(st('d').status === 'none', 'd: الرقم وحده لا يكفي');
ok(st('e').status === 'linked' && st('e').project.fileNo === 103 && !/رقم العقد/.test(st('e').how), 'e: الرقم لسنة أخرى لا يُحسب');
ok(st('f').status === 'ambiguous' && st('f').cands.length === 2, 'f: مشروعان بالدرجة نفسها');
ok(st('g').status === 'none', 'g: اسم مشابه دون ٩٠٪ وحده لا يكفي');
/* البحث المتقارب عن الشركات */
{ const N = ['شركة البارق للمقاولات العامة', 'شركة الصقر الذهبي للمقاولات', 'مكتب الأنبار للاستشارات الهندسية', 'شركة الفرات الأوسط للتجارة العامة'];
  const top = q => (L.suggest(q, N, 3)[0] || {}).name;
  ok(top('البارك') === N[0], 'بحث متقارب: خطأ إملائي «البارك» ← البارق');
  ok(top('انبار') === N[2] && top('شركه الفرات') === N[3] && top('صقر ذهبي') === N[1], 'بحث متقارب: الهمزة والتاء المربوطة و«ال» و«شركة»');
  ok(!L.suggest('زز', N).length && !L.suggest('', N).length, 'بحث متقارب: لا اقتراح لنص لا يشبه شيئاً');
  ok(L.nearName('شركة البارق للمقاولات', N).name === N[0] && L.nearName(N[1], N) === null, 'هل تقصد: الاسم المشابه غير المطابق فقط'); }
const s = L.snapshot(Object.assign({ junk: 1 }, P[0]));
ok(s.fileNo === '101' && !('junk' in s), 'snapshot');
{ const c = L.toContract({ fileNo: 314, name: 'تأهيل مدرسة (مثال)', contractor: 'شركة الصقر (مثال)', contractNo: '17', year: 2023, district: 'هيت', orig: 500000000, total: 540000000, dur: 180, totalDays: 240, start: '2023-05-02T00:00:00', status: 'متلكئ' }, { uid: 'x', today: '2026-12-05' });
  ok(c.legacy === true && c.status === 'pending' && c.fileNo === '314' && c.contractNo === '17/2023' && c.amount === 500000000 && c.duration === 180 && c.startDate === '2023-05-02', 'مشروع قديم من الموحد ← ملف عقد مستورد');
  ok(c.listing.district === 'هيت' && c.link.fileNo === '314' && c.source.kind === 'registry', 'القضاء والربط والمصدر');
  ok(c.importNotes.length === 2 && /40,000,000/.test(c.importNotes[0]) && /60/.test(c.importNotes[1]), 'فرق الكلفة والمدة يُنبَّه عليه ليُسجَّل ملاحق');
  ok(L.toContract({ fileNo: 9, name: 'س' }).importNotes.length === 2, 'بلا رقم عقد ولا مبلغ'); }
console.log('link: ' + n + ' passed');
