'use strict';
const ExcelJS = require('exceljs');
// ملف بنفس شكل كشف الجولة الورقي: صف عنوان مدمج ثم صف العناوين
async function sampleSheet() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  ws.mergeCells('A1:E1');
  ws.getCell('A1').value = 'جولة يوم الخميس احتفال يوم المعاق العالمي 3/12/2026';
  ws.addRow(['ت', 'الاسم الثلاثي', 'الهاتف', 'نوع الحالة', 'الملاحظات']);
  ws.addRow([1, 'مواطن تجريبي أول', 7800000001, 'عملية شبكية', '']);
  ws.addRow([2, 'مواطن تجريبي ثانٍ', '07800000002', 'مساعدة مالية', 'معاق صم']);
  ws.addRow([]);
  ws.addRow([3, 'مواطن تجريبي ثالث', 7800000003, 'تعيين', '']);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

module.exports = { sampleSheet };
