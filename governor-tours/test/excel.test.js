'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { importRows, exportSheet, mapHeader } = require('../lib/excel');

const { sampleSheet } = require('./helpers/sample');

test('تعرّف أسماء الأعمدة', () => {
  assert.strictEqual(mapHeader('نوع الحالة'), 'requestType');
  assert.strictEqual(mapHeader('الاسم الثلاثي'), 'name');
  assert.strictEqual(mapHeader('الهاتف'), 'phone');
  assert.strictEqual(mapHeader('الملاحظات'), 'notes');
  assert.strictEqual(mapHeader('الجهة المعنية'), 'entity');
  assert.strictEqual(mapHeader('حالة الإنجاز'), 'status');
  assert.strictEqual(mapHeader('ت'), 'seq');
});

test('استيراد كشف جولة مع صف عنوان', async () => {
  const r = await importRows(await sampleSheet());
  assert.match(r.title, /يوم المعاق/);
  assert.strictEqual(r.rows.length, 3);
  assert.deepStrictEqual(r.rows[0], { name: 'مواطن تجريبي أول', phone: '07800000001', requestType: 'عملية شبكية', directive: '', entityName: '', status: '', notes: '' });
  assert.strictEqual(r.rows[1].notes, 'معاق صم');
});

test('التصدير ثم إعادة الاستيراد', async () => {
  const buf = await exportSheet({
    title: 'جولة الرمادي', sheetName: 'جولة الرمادي',
    columns: [
      { header: 'الاسم الثلاثي', key: 'name' }, { header: 'الهاتف', key: 'phone', kind: 'phone' },
      { header: 'نوع الطلب', key: 'requestType' }, { header: 'التوجيه', key: 'directive' },
      { header: 'الجهة المعنية', key: 'entityName' }, { header: 'حالة الإنجاز', key: 'status', kind: 'status' },
    ],
    rows: [{ name: 'أ', phone: '7800000001', requestType: 'تعيين', directive: 'يُنظر', entityName: 'مدير التربية', status: 'done' }],
  });
  const r = await importRows(Buffer.from(buf));
  assert.strictEqual(r.title, 'جولة الرمادي');
  assert.strictEqual(r.rows[0].status, 'done');
  assert.strictEqual(r.rows[0].entityName, 'مدير التربية');
  assert.strictEqual(r.rows[0].directive, 'يُنظر');
});


