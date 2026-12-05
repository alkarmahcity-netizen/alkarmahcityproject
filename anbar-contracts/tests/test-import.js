'use strict';
// اختبار استيراد سجل العقود: قارئ xlsx + التصحيح + الدمج. الملف تجريبي بأسماء وهمية
const assert = require('assert'), fs = require('fs'), path = require('path');
const { readXlsx } = require('../xlsx-read');
const I = require('../app/importer');
const C = require('../app/core');
const FX = path.join(__dirname, 'fixtures', 'سجل-تجريبي-2024.xlsx');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓ ' + name); };

const book = readXlsx(fs.readFileSync(FX));
const P = I.parseBook(book.sheets, path.basename(FX));
const byNo = no => P.contracts.find(c => c.source.no === no);

t('القارئ: الأوراق والتواريخ المنسقة', () => {
  assert.deepStrictEqual(book.sheets.map(s => s.name), ['ورقة1', 'ورقة2']);
  assert.strictEqual(book.sheets[0].rows[1][9].t, 'd');
  assert.strictEqual(book.sheets[0].rows[1][9].v, '2024-08-01');
});
t('الورقة الرئيسية والسنة والصفوف الفارغة', () => {
  assert.strictEqual(P.sheet, 'ورقة1'); assert.strictEqual(P.year, 2024);
  assert.strictEqual(P.contracts.length, 4); assert.strictEqual(P.skipped, 2);
  assert.ok(P.others[0].startsWith('ورقة2'));
});
t('تصحيح تبديل اليوم والشهر', () => {
  assert.strictEqual(byNo('1').signDate, '2024-01-08'); assert.strictEqual(byNo('1').award.date, '2023-12-20');
  assert.strictEqual(byNo('2').award.date, '2024-01-03'); assert.strictEqual(byNo('2').signDate, '2024-01-15');
  assert.ok(byNo('1').importFixes.some(f => f.includes('التوقيع')));
});
t('ما لا يُقرأ يبقى ملاحظة ولا يُخمَّن', () => {
  const c = byNo('3');
  assert.strictEqual(c.award.date, ''); assert.ok(c.importNotes.some(x => x.includes('32/1/2024')));
  assert.strictEqual(c.amount, ''); assert.ok(c.importNotes.some(x => x.includes('غير منتظمة') && x.includes('1,195,51,000') && x.includes('تُرك فارغاً')));
  const dup = P.contracts.find(x => x.importNotes.some(m => m.includes('مكرر')));
  assert.ok(dup); assert.strictEqual(dup.contractNo, '');   // الرقم المكرر يُترك فارغاً
  assert.strictEqual(c.contractNo, '3/2024');                  // الأول يبقى برقمه
});
t('المدة والهاتف والأسلوب والتشجير والإطار', () => {
  assert.strictEqual(byNo('2').duration, ''); assert.ok(byNo('2').importNotes.some(x => x.includes('12 شهر') && x.includes('تُركت فارغة')));
  assert.strictEqual(byNo('2').method, 'open'); assert.strictEqual(byNo('1').duration, 240);
  assert.strictEqual(byNo('3').method, 'direct_inv'); assert.strictEqual(byNo('1').afforest, true);
  assert.strictEqual(byNo('1').framework, '2014'); assert.ok(byNo('1').legacy);
});
t('الشركات: توحيد الصيغ والتضامن والهواتف', () => {
  const keys = Object.keys(P.companies);
  assert.strictEqual(keys.length, 3);   // أفق/افق واحدة، نهر التجربة + جسر التجربة، نهر التجربة
  const ufq = P.companies[I.companyKey('افق التجربة')];
  assert.deepStrictEqual(ufq.phones, ['07801234567']);
  assert.deepStrictEqual(P.companies[I.companyKey('نهر التجربة + جسر التجربة')].phones, ['07700000000']); assert.strictEqual(ufq.managers.length, 2);
  assert.ok(P.companies[I.companyKey('نهر التجربة + جسر التجربة')].jv);
});
t('الدمج: إضافة ثم تحديث غير المراجَع وعدم مس المراجَع', () => {
  const DB = { records: [], parties: [] };
  let r = I.mergeInto(DB, [P]); assert.strictEqual(r.added, 4); assert.strictEqual(r.partiesAdded, 3);
  const c1 = DB.records.find(c => c.source.no === '1'); assert.ok(c1.supplierId);
  assert.strictEqual(C.contractDeadlines(c1, null, '2026-01-01').length, 0);   // المستورد بلا مهل
  C.reviewLegacy(c1, 'active', { startDate: '2024-02-01' }, 'u');
  assert.ok(!c1.legacy); assert.ok(C.contractDeadlines(c1, null, '2026-01-01').length > 0);
  c1.notes = 'ملاحظة الموظف';
  r = I.mergeInto(DB, [P]); assert.strictEqual(r.added, 0); assert.strictEqual(r.kept, 1); assert.strictEqual(r.updated, 3);
  assert.strictEqual(c1.notes, 'ملاحظة الموظف'); assert.strictEqual(c1.status, 'active');
  // دمج شركة يدوياً: الاسم المدموج يبقى للباقية عند إعادة الاستيراد
  const a = DB.parties.find(p => p.name.includes('نهر التجربة +')), b = DB.parties.find(p => p.name === 'شركة نهر التجربة');
  DB.records.forEach(c => { if (c.supplierId === b.id) c.supplierId = a.id; }); a.mergedKeys = [b.key]; DB.parties = DB.parties.filter(p => p !== b);
  r = I.mergeInto(DB, [P]); assert.strictEqual(r.partiesAdded, 0);
});
t('التواريخ غير المتسقة تُترك فارغة', () => {
  const r = I.resolveDates(I.dateCands({ t: 's', v: '20/12/2024' }), I.dateCands({ t: 's', v: '3/1/2024' }), 2024);
  assert.strictEqual(r.ok, false);
});
t('صيغة العقد: إشراف واستشارة وخدمات وتجهيز ومقاولة', () => {
  const ty = (t, m) => I.typeOf(t, m || '').type;
  assert.strictEqual(ty('انشاء دار القضاء', 'عقد اشراف'), 'supervision');
  assert.strictEqual(ty('الاشراف على انشاء مطار تجريبي'), 'supervision');
  assert.strictEqual(ty('يلتزم الطرف الثاني بالاشراف الهندسي على تنفيذ مشروع'), 'supervision');
  assert.strictEqual(ty('اعداد الدراسات والتصاميم لطريق تجريبي'), 'consult');
  assert.strictEqual(ty('تقديم خدمات الاستشارية لصالح الديوان'), 'consult');
  assert.strictEqual(ty('تنضيف بناية الديوان'), 'services');
  assert.strictEqual(ty('مشروع تجريبي', 'عقد خدمات'), 'services');
  assert.strictEqual(ty('تجهيز محولات كهربائية'), 'supply');
  assert.strictEqual(ty('تجهيز ونصب وحدة ماء'), 'works');
  assert.strictEqual(ty('مد شبكة مجاري وفق التصاميم المعدة'), 'works');
  assert.strictEqual(ty('اضافة مقر حراسة لبناية'), 'works');
  assert.strictEqual(byNo('1').type, 'works');
});
t('العقد المستورد بلا اضبارة يُقبل برقم العقد', () => {
  const v = C.validateContract({ title: 'x', contractNo: '1/2024' }); assert.strictEqual(v.errors.length, 0); assert.ok(!v.warnings.some(w => w.includes('الاضبارة')), 'رقم الاضبارة يُكمَل من النظام الموحد');
});
console.log('\nنجحت ' + n + ' اختبارات للاستيراد');
