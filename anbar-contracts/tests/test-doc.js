'use strict';
// نموذج عقد تنفيذ عمل: التفقيط، والبنود من بيانات العقد، والنقص، وملف Word سليم
const assert = require('assert');
const D = require('../app/contractdoc.js');

// التفقيط
const W = { 1000: 'ألف', 2000: 'ألفان', 10000: 'عشرة آلاف', 250000: 'مائتان وخمسون ألف', 365: 'ثلاثمائة وخمسة وستون', 11: 'أحد عشر', 3000000: 'ثلاثة ملايين',
  10000000: 'عشرة ملايين', 4250000000: 'أربعة مليارات ومائتان وخمسون مليون', 1500000: 'مليون وخمسمائة ألف', 21: 'واحد وعشرون', 120: 'مائة وعشرون' };
for (const [n, w] of Object.entries(W)) assert.strictEqual(D.words(+n), w, n);
assert.strictEqual(D.numAr(4250000000), '٤,٢٥٠,٠٠٠,٠٠٠');

const c = { contractNo: '41/2026', title: 'تبليط شارع الملعب', amount: '4250000000', duration: '365', method: 'direct', funding: 'تنمية الأقاليم 2026', award: { letterNo: '1234', date: '2026-03-01' }, afforest: true, startBasis: 'site', signDate: '2026-03-10' };
const p = { id: 'p1', name: 'شركة النور للمقاولات', manager: 'أحمد علي ، سعد محمد', reg: { unifiedId: '123', classId: '9', address: 'الرمادي', account: '555', bank: 'مصرف الرشيد' } };
const txt = B => B.map(b => [b.s, b.top, b.mul, (b.items || []).join(' '), b.right && b.right.lines.join(' '), b.left && b.left.lines.join(' ')].filter(Boolean).join(' ')).join('\n');
let B = D.blocks(c, { party: p }), T = txt(B);
assert.ok(T.includes('عقد تنفيذ عمل رقم ( ٤١ ) لسنة ٢٠٢٦'));
assert.strictEqual(B[0].side, 'تعاقد مباشر');
assert.ok(T.includes('شركة النور للمقاولات / يمثلها السيد أحمد علي المدير المفوض'), 'أول مدير مفوض، بلا تكرار «شركة»');
assert.ok(T.includes('(٣٦٥ يوم) ثلاثمائة وخمسة وستون يوم تقويمي'));
assert.ok(T.includes('أيام من تاريخ تسليم الموقع'), 'حدث المباشرة من أساس المباشرة');
assert.ok(T.includes('(٤,٢٥٠,٠٠٠,٠٠٠) أربعة مليارات ومائتان وخمسون مليون دينار'));
assert.ok(T.includes('(١٠,٠٠٠,٠٠٠) عشرة ملايين دينار من مبلغ العقد'), 'التشجير');
assert.ok(T.includes('الفارشات التخصصية'), 'طريق: الفارشات الليزرية');
assert.ok(T.includes('تعليمات تنفيذ العقود الحكومية المرقمة (٢) لسنة ٢٠١٤'));
assert.ok(T.includes('تم توقيع العقد في ديوان محافظة الانبار بتاريخ ٢٠٢٦/٣/١٠'));
assert.ok(T.includes('رقم حساب الطرف الثاني (٥٥٥ مصرف الرشيد)'));
assert.ok(T.includes('رقم البطاقة الموحدة / ١٢٣'));
assert.deepStrictEqual(D.missing(c, p, null), []);
// بلا تشجير ولا طريق، وإطار 2025، وشريك
const c2 = Object.assign({}, c, { afforest: false, title: 'بناء مدرسة', framework: '2025', doc: { partnerId: 'p2', partnership: { general: '77' } } });
const pt = { id: 'p2', name: 'شركة الرافدين' };
B = D.blocks(c2, { party: p, partner: pt }); T = txt(B);
assert.ok(!T.includes('وزارة الزراعة') && !T.includes('الفارشات'));
assert.ok(B.some(b => b.t === 'li' && b.n === '١' && b.s.startsWith('(٣,٣ %) من قيمة العقد')), 'الترقيم يبدأ من ١ دون التشجير');
assert.ok(T.includes('المرقمة (١) لسنة ٢٠٢٥'));
assert.ok(T.includes('وشريكه شركة الرافدين / يمثلها السيد ..............'));
assert.ok(T.includes('العدد العمومي /٧٧'));
assert.deepStrictEqual(D.missing(c2, p, pt), []);
assert.ok(D.missing({}, null, null).includes('مبلغ العقد'));
// قيم النموذج العامة
B = D.blocks(c, { party: p, doc: { firstParty: { name: 'س ص' }, signOfficer: 'ع ل' } }); T = txt(B);
assert.ok(T.includes('يمثلها المهندس س ص / محافظ الانبار') && T.includes('مسؤول شعبة التعاقدات'));

// Word: zip سليم (CRC وفهرس مركزي) ونص عربي
const z = Buffer.from(D.docx(D.blocks(c, { party: p })));
const eocd = z.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
const n = z.readUInt16LE(eocd + 10), cdOff = z.readUInt32LE(eocd + 16); let off = cdOff; const names = {};
for (let i = 0; i < n; i++) {
  const nl = z.readUInt16LE(off + 28), lo = z.readUInt32LE(off + 42), name = z.slice(off + 46, off + 46 + nl).toString();
  const size = z.readUInt32LE(lo + 18), ln = z.readUInt16LE(lo + 26), data = z.slice(lo + 30 + ln, lo + 30 + ln + size);
  assert.strictEqual(D.crc32(data), z.readUInt32LE(off + 16), 'CRC ' + name); names[name] = data.toString('utf8'); off += 46 + nl;
}
assert.ok(names['word/document.xml'].includes('البند الحادي عشر') && names['word/document.xml'].includes('<w:bidi/>'));
assert.ok(names['word/footer1.xml'].includes('NUMPAGES'));

// كتاب الإحالة
const L = D.referralLetter(c2, { party: p, partner: pt });
assert.strictEqual(L.to, 'إلى/شركة ( النور للمقاولات ) وشريكه شركة ( الرافدين )');
assert.ok(L.body.includes('بأسلوب تعاقد مباشر') && L.body.includes('٣- مدة الصيانة / ٣٦٠ يوم'));
assert.strictEqual(L.sign.name, 'ياسر رشيد مهنه');
console.log('✓ نموذج العقد: التفقيط، البنود، النقص، Word، كتاب الإحالة');
