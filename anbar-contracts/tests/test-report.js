'use strict';
// تقارير Excel: الأوراق والأعمدة والمجاميع والشركات غير المسجلة
const assert = require('assert');
const C = require('../app/core'), R = require('../app/reports'), { readXlsx } = require('../xlsx-read');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('✓ ' + m); };
const T = '2026-12-05';
const p1 = { id: 'p1', role: 'supplier', name: 'شركة الفرات للمقاولات (مثال)', aliases: ['الفرات'], reg: { unifiedId: 'U-1', classId: 'K-9', address: 'الرمادي (مثال)' }, manager: 'مدير (مثال)', phone: '0770 000 0000' };
const bank = { id: 'b1', role: 'bank', name: 'مصرف (مثال)' };
const c1 = Object.assign(C.newContract(), { id: 'c1', title: 'طريق (مثال)', contractNo: '12/2026', supplierId: 'p1', status: 'active', framework: '2025', amount: 1000000000, duration: 300, signDate: '2026-03-01', startDate: '2026-03-10',
  guarantees: [{ id: 'g1', type: 'performance', form: 'lg', bankId: 'b1', letterNo: 'LG-1', amount: 50000000, issueDate: '2026-02-20', expiryDate: '2026-12-20', status: 'valid' }] });
const c2 = Object.assign(C.newListing(), { id: 'c2', title: 'مدرسة (مثال)', status: 'evaluation', tender: { no: '7/2026', estimate: 500000000, closeDate: '2026-11-01', validityDays: 90 },
  bids: [{ id: 'x1', company: 'شركة الفرات للمقاولات (مثال)', amount: 480000000, rank: 1 }, { id: 'x2', company: 'شركة النخيل (مثال)', amount: 520000000, rank: 2 }] });
const bytes = R.workbook({ records: [c1, c2], parties: [p1, bank], today: T });
const wb = readXlsx(Buffer.from(bytes));
const names = wb.sheets.map(s => s.name);
ok(JSON.stringify(names) === JSON.stringify(['ملخص', 'العقود', 'الشركات', 'العطاءات', 'الضمانات', 'المهل']), 'الأوراق الست: ' + names.join('، '));
const sh = k => wb.sheets.find(s => s.name === k), val = (s, r, c) => { const x = (s.rows[r] || [])[c]; return x && typeof x === 'object' ? x.v : x; };
const K = sh('العقود');
ok(val(K, 2, 4) === 'اسم المشروع' && val(K, 3, 4) === 'طريق (مثال)' && val(K, 3, 5) === 'شركة الفرات للمقاولات (مثال)', 'العقود: صف لكل عقد مع اسم الشركة من سجلها');
ok(+val(K, 3, 12) === 1000000000 && String(val(K, 5, 0)).startsWith('المجموع'), 'العقود: المبالغ أرقام وصف مجموع');
const S = sh('الشركات'), rowOf = nm => S.rows.findIndex(r => r && r.some(x => (x && typeof x === 'object' ? x.v : x) === nm));
const a = rowOf('شركة الفرات للمقاولات (مثال)'), b = rowOf('شركة النخيل (مثال)');
ok(a > 2 && val(S, a, 8) === 'U-1' && val(S, a, 9) === 'K-9' && +val(S, a, 12) === 1 && +val(S, a, 18) === 1 && +val(S, a, 19) === 1, 'الشركات: البطاقة والتصنيف وعدد العقود والعطاءات والفوز');
ok(b > 2 && val(S, b, 2) === 'غير مسجلة في الأطراف', 'الشركات: مقدم عطاء غير مسجل يظهر وينبَّه عليه');
ok(sh('العطاءات').rows.length >= 5 && sh('الضمانات').rows.some(r => r && r.some(x => (x && x.v || x) === 'LG-1')), 'العطاءات والضمانات');
console.log('report: ' + n + ' passed');
