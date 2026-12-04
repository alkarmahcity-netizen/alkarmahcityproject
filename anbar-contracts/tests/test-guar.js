'use strict';
/* سجل الضمانات بملف Excel: القالب يُقرأ بقارئ البرنامج، والملف المكمَّل (حفظه برنامج جداول آخر) يُستورد ويُطابق ويُدقَّق */
const assert = require('assert'), fs = require('fs'), path = require('path');
const G = require('../app/guarxlsx.js'), { readXlsx } = require('../xlsx-read');
const mkDB = () => ({ records: [
  { id: 'c1', contractNo: '130/2025', title: 'تأهيل طريق (مثال)', fileNo: '55', amount: 2500000000, supplierId: 'p1', status: 'active', guarantees: [{ id: 'g1', type: 'performance', form: 'lg', bankId: 'b1', letterNo: '4471', amount: 125000000, issueDate: '2026-01-01', expiryDate: '2026-12-16', status: 'valid' }] },
  { id: 'c2', contractNo: '31/2024', title: 'مدرسة (مثال)', amount: 400000000, status: 'active', guarantees: [] },
  { id: 'c3', contractNo: '7/2023', title: 'ملغى (مثال)', amount: 1, status: 'cancelled', guarantees: [] }],
  parties: [{ id: 'p1', name: 'شركة النور (مثال)', role: 'supplier' }, { id: 'b1', name: 'مصرف الرافدين — فرع الرمادي', role: 'bank' }] });

// القالب
const DB = mkDB(), bin = Buffer.from(G.template(DB, { date: '2026-12-04' })), book = readXlsx(bin);
assert.deepStrictEqual(book.sheets.map(s => s.name), ['سجل الضمانات', 'القوائم', 'تعليمات']);
const rows = book.sheets[0].rows, key = r => (r[0] || {}).v;
assert.ok(rows[0].map(c => c.v).includes('رقم الخطاب / الصك *'));
assert.deepStrictEqual(rows.slice(1, 3).map(key), ['c2|', 'c1|g1'], 'صف للعقد بلا حسن تنفيذ، وصف لكل ضمان؛ والملغى لا يُدرج');
assert.strictEqual(rows[2][14].v, '2026-12-16'); assert.strictEqual(rows[2][14].t, 'd');
assert.strictEqual(rows.length, 1 + 2 + 40);
const xml = require('zlib') && bin.toString('latin1');
assert.ok(xml.includes('rightToLeft="1"') && xml.includes('<dataValidations count="5">'));
// إعادة استيراد القالب كما هو: لا تغيير
let P = G.parse(book.sheets, DB);
assert.deepStrictEqual([P.added, P.updated, P.same, P.errors], [0, 0, 1, 0]);

// الملف المكمَّل
P = G.parse(readXlsx(fs.readFileSync(path.join(__dirname, 'fixtures', 'guarantees-filled.xlsx'))).sheets, DB);
const at = n => P.rows.find(r => r.row === n);
assert.deepStrictEqual([P.added, P.updated, P.errors], [2, 1, 2]);
assert.deepStrictEqual(P.newBanks, ['مصرف الرشيد — فرع الفلوجة']);
assert.strictEqual(at(2).action, 'add'); assert.strictEqual(at(2).cid, 'c2');
assert.deepStrictEqual([at(2).f.issueDate, at(2).f.expiryDate, at(2).f.confirmDate], ['2026-03-01', '2027-03-01', '2026-03-15'], 'تاريخ Excel ونص سنة/شهر/يوم ونص يوم/شهر/سنة');
assert.deepStrictEqual(at(3).changes.sort(), ['expiryDate', 'status']); assert.strictEqual(at(3).f.status, 'extended');
assert.strictEqual(at(5).cid, 'c1', 'صف فارغ يُطابق برقم العقد والسنة'); assert.strictEqual(at(5).f.type, 'advance'); assert.strictEqual(at(5).f.amount, 300000000);
assert.ok(at(5).notes.some(n => n.includes('2026/13/40')), 'التاريخ غير المقروء يُترك ويُذكر');
assert.ok(at(6).errors[0].includes('لا يوجد عقد برقم 999'));
assert.ok(at(7).errors.includes('مبلغ الضمان مطلوب'));

// التطبيق
const r = G.apply(DB, P);
assert.deepStrictEqual(r, { contracts: 2, banks: 1 });
const g2 = DB.records[1].guarantees[0], bank = DB.parties.find(p => p.name === 'مصرف الرشيد — فرع الفلوجة');
assert.ok(bank && bank.role === 'bank' && g2.bankId === bank.id && g2.bankName === '' && g2.letterNo === '7781' && g2.confirmNo === '1290');
assert.strictEqual(DB.records[0].guarantees[0].expiryDate, '2027-06-30'); assert.strictEqual(DB.records[0].guarantees[0].issueDate, '2026-01-01', 'الخلية الفارغة لا تمسح');
assert.strictEqual(DB.records[0].guarantees.length, 2);
assert.ok(G.parse([{ name: 'x', rows: [[{ t: 's', v: 'شيء' }]] }], DB).error);
console.log('✓ سجل الضمانات (Excel): القالب، المطابقة، التواريخ، الرفض بسبب، المصارف الجديدة، التطبيق');
