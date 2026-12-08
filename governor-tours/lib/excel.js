// استيراد وتصدير ملفات Excel بتنسيق مشابه لكشوف الجولات الورقية.
// ملف مشترك بين الخادم وتطبيق الهاتف.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('exceljs'), require('./phone'));
  else root.GT_excel = factory(root.ExcelJS, root.GT_phone);
})(typeof self !== 'undefined' ? self : this, function (ExcelJS, phone) {
'use strict';
const { displayPhone } = phone;

const STATUS = {
  done: { label: 'منجز', fill: 'FFC6EFCE', font: 'FF006100' },
  progress: { label: 'مستمر', fill: 'FFFFEB9C', font: 'FF9C5700' },
  none: { label: 'بدون إجراء', fill: 'FFFFC7CE', font: 'FF9C0006' },
};

// ترتيب الفحص مهم: «نوع الحالة» قبل «الحالة»
const HEADER_RULES = [
  ['seq', /^(ت|التسلسل|تسلسل|م|#)$/],
  ['requestType', /(نوع\s*(ال)?(حالة|طلب)|^الطلب$|^الموضوع$|نوع\s*الموضوع)/],
  ['phone', /(هاتف|موبايل|جوال|رقم\s*ال(تلفون|هاتف)|^الرقم$)/],
  ['name', /(الاسم|اسم\s*المواطن|اسم\s*المراجع|^الاسم\s*الثلاثي$)/],
  ['entity', /(الجهة|المنصب|الدائرة|الجهة\s*المعنية|الجهة\s*المختصة)/],
  ['directive', /(التوجيه|توجيه|الإجراء\s*المطلوب|اجراء)/],
  ['status', /(حالة\s*الإنجاز|حالة\s*الانجاز|^الحالة$|الإنجاز|الانجاز)/],
  ['notes', /(ملاحظات|الملاحظات|ملاحظة)/],
];

const STATUS_WORDS = [
  ['done', /(منجز|تم\s*الإنجاز|تم\s*الانجاز|مكتمل|أنجز|انجز)/],
  ['progress', /(مستمر|قيد|جار|جاري)/],
  ['none', /(بدون|لا\s*يوجد|لم)/],
];

function cellText(cell) {
  if (!cell) return '';
  const v = cell.value;
  if (v == null) return '';
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((t) => t.text).join('').trim();
    if (v.text) return String(v.text).trim();
    if (v.result != null) return String(v.result).trim();
    if (v instanceof Date) return v.toISOString().slice(0, 10);
  }
  if (typeof v === 'number' && Number.isInteger(v)) return String(v);
  return String(v).trim();
}

function norm(s) {
  return String(s).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ة').replace(/\s+/g, ' ').trim();
}

function mapHeader(text) {
  const t = String(text).replace(/\s+/g, ' ').trim();
  const tn = norm(t);
  for (const [key, re] of HEADER_RULES) if (re.test(t) || re.test(tn)) return key;
  return null;
}

function parseStatus(s) {
  const t = String(s || '');
  for (const [k, re] of STATUS_WORDS) if (re.test(t)) return k;
  return '';
}

/**
 * يقرأ ملف Excel ويعيد { title, rows: [{name, phone, requestType, directive, entityName, status, notes}] }
 * يبحث عن صف العناوين في أول 15 صفاً، وما فوقه يُعتبر عنواناً للجولة.
 */
async function importRows(buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets.find((w) => w.actualRowCount > 0) || wb.worksheets[0];
  if (!ws) throw new Error('الملف لا يحتوي على أوراق');

  let headerRow = -1;
  let map = {};
  let title = '';
  const lastScan = Math.min(ws.rowCount, 15);
  for (let r = 1; r <= lastScan; r++) {
    const row = ws.getRow(r);
    const m = {};
    let hits = 0;
    row.eachCell({ includeEmpty: false }, (cell, col) => {
      const key = mapHeader(cellText(cell));
      if (key && !(key in m)) { m[key] = col; hits++; }
    });
    if (hits >= 2 && ('name' in m || 'phone' in m)) { headerRow = r; map = m; break; }
    // أول نص طويل فوق العناوين = عنوان الجولة
    if (!title) {
      row.eachCell({ includeEmpty: false }, (cell) => {
        const t = cellText(cell);
        if (!title && t.length > 4) title = t;
      });
    }
  }
  if (headerRow < 0) throw new Error('لم يُعثر على صف العناوين (يجب أن يحتوي على «الاسم» أو «الهاتف»)');

  const rows = [];
  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const get = (k) => (map[k] ? cellText(row.getCell(map[k])) : '');
    const rec = {
      name: get('name'),
      phone: displayPhone(get('phone')),
      requestType: get('requestType'),
      directive: get('directive'),
      entityName: get('entity'),
      status: parseStatus(get('status')),
      notes: get('notes'),
    };
    if (!rec.name && !rec.phone && !rec.requestType) continue;
    rows.push(rec);
  }
  return { title, rows, mapped: Object.keys(map) };
}

/**
 * تصدير جدول منسّق.
 * columns: [{header, key, width, kind?: 'status'|'sent'|'phone'}]
 */
async function exportSheet({ title, sheetName, columns, rows }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'نظام جولات السيد المحافظ';
  const ws = wb.addWorksheet((sheetName || 'ورقة1').slice(0, 31).replace(/[\\/?*[\]:]/g, '-'), {
    views: [{ rightToLeft: true, state: 'frozen', ySplit: 2 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  const allCols = [{ header: 'ت', key: '__seq', width: 5 }, ...columns];
  ws.columns = allCols.map((c) => ({ key: c.key, width: c.width || 18 }));

  const border = { style: 'thin', color: { argb: 'FF555555' } };
  const borders = { top: border, left: border, bottom: border, right: border };

  ws.mergeCells(1, 1, 1, allCols.length);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { name: 'Arial', bold: true, size: 15 };
  t.alignment = { horizontal: 'center', vertical: 'middle', readingOrder: 'rtl' };
  t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4D03F' } };
  ws.getRow(1).height = 30;

  const hr = ws.getRow(2);
  allCols.forEach((c, i) => {
    const cell = hr.getCell(i + 1);
    cell.value = c.header;
    cell.font = { name: 'Arial', bold: true, size: 12 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF92D050' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true, readingOrder: 'rtl' };
    cell.border = borders;
  });
  hr.height = 24;

  rows.forEach((r, idx) => {
    const values = { __seq: idx + 1 };
    for (const c of columns) {
      let v = r[c.key];
      if (c.kind === 'status') v = STATUS[v]?.label || 'بدون إجراء';
      else if (c.kind === 'sent') v = v ? 'تم الإرسال' : 'لم يُرسل';
      else if (c.kind === 'phone') v = displayPhone(v);
      values[c.key] = v ?? '';
    }
    const row = ws.addRow(values);
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      const def = allCols[col - 1];
      cell.border = borders;
      cell.font = { name: 'Arial', size: 11 };
      cell.alignment = {
        horizontal: def.key === '__seq' || def.kind === 'phone' ? 'center' : 'right',
        vertical: 'middle', wrapText: true, readingOrder: 'rtl',
      };
      if (def.kind === 'status') {
        const s = STATUS[r[def.key]] || STATUS.none;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: s.fill } };
        cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: s.font } };
      }
      if (def.kind === 'sent') {
        cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: r[def.key] ? 'FF006100' : 'FF9C0006' } };
      }
    });
  });
  return wb.xlsx.writeBuffer();
}

return { importRows, exportSheet, mapHeader, parseStatus, STATUS };
});
