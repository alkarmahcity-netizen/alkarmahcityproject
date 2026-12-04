'use strict';
/* سجل الضمانات بملف Excel: قالب يولّده البرنامج من بياناته ليكمله القسم المعني، ثم يُستورد.
   - القالب (template): ورقة «سجل الضمانات» صف لكل ضمان مسجّل، وصف لكل عقد بلا خطاب حسن تنفيذ، وصفوف فارغة لعقود أخرى.
     أعمدة العقد (رقم العقد، السنة، الاضبارة، المشروع، الشركة، المبلغ) معبأة بخلفية رمادية، وأعمدة الضمان بيضاء للإكمال،
     بقوائم منسدلة للنوع والشكل والحالة والمصرف، والتواريخ بصيغة سنة/شهر/يوم. العمود الأول المخفي يربط الصف بالعقد والضمان.
   - الاستيراد (parse): يطابق الصف بالمعرّف، وإلا برقم العقد والسنة؛ والضمان بالمعرّف، وإلا برقم الخطاب والنوع.
     الخلية الفارغة لا تمسح قيمة موجودة. الصف الذي لا يجتاز تدقيق الضمان يُرفض مع سببه، ولا يُخمَّن أي حقل.
   الملف المكتوب: xlsx مخزَّن (بلا ضغط) بنصوص مضمّنة (inlineStr)، دون مكتبات. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'), require('./contractdoc.js'));
  else root.GuarXlsx = factory(root.Core, root.ContractDoc);
})(typeof self !== 'undefined' ? self : this, function (C, CD) {
  const SHEET = 'سجل الضمانات', LISTS = 'القوائم', HELP = 'تعليمات';
  /* [المفتاح، العنوان، العرض، نوع الخلية: t نص | m مبلغ | d تاريخ، معبأ من البرنامج؟، قائمة] */
  const COLS = [
    ['key', 'المعرّف (لا يُعدَّل)', 4, 't', 1], ['n', 'ت', 5, 'm', 1], ['contractNo', 'رقم العقد', 11, 't', 1], ['year', 'السنة', 7, 't', 1], ['fileNo', 'الاضبارة', 10, 't', 1],
    ['title', 'اسم المشروع', 46, 't', 1], ['company', 'الشركة', 26, 't', 1], ['contractAmount', 'مبلغ العقد (د.ع)', 16, 'm', 1],
    ['type', 'نوع الضمان *', 18, 't', 0, 'A'], ['form', 'شكل الضمان', 14, 't', 0, 'B'], ['bank', 'المصرف — الفرع *', 28, 't', 0, 'D'],
    ['letterNo', 'رقم الخطاب / الصك *', 15, 't', 0], ['amount', 'مبلغ الضمان (د.ع) *', 17, 'm', 0], ['issueDate', 'تاريخ الإصدار', 13, 'd', 0],
    ['expiryDate', 'تاريخ الانتهاء *', 13, 'd', 0], ['confirmNo', 'رقم كتاب تأييد الصدور', 15, 't', 0], ['confirmDate', 'تاريخ تأييد الصدور', 13, 'd', 0],
    ['status', 'الحالة', 11, 't', 0, 'C'], ['notes', 'ملاحظات', 30, 't', 0]];
  const BLANK_ROWS = 40;

  const toEn = s => String(s == null ? '' : s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
  const T = s => toEn(s).replace(/\s+/g, ' ').trim();
  const RN = s => T(s).replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[—–-]/g, ' ').replace(/\s+/g, ' ').trim();
  const KEYN = s => T(s).replace(/\s+/g, '');
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const colL = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const pad = n => String(n).padStart(2, '0');
  const isoSerial = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 + 25569 : null; };
  const serialISO = x => { const d = new Date(Math.round((x - 25569) * 864e5)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };

  const partyName = (DB, id) => ((DB.parties || []).find(p => p.id === id) || {}).name || '';
  const supplierOf = (DB, c) => partyName(DB, c.supplierId) || c.supplierName || '';
  const bankOf = (DB, g) => partyName(DB, g.bankId) || g.bankName || '';
  const yearOf = c => CD.noYear(c).year;
  const contractLive = c => !['cancelled', 'withdrawn', 'terminated', 'closed'].includes(c.status);

  /* ---------------- القالب ---------------- */
  function templateRows(DB) {
    const recs = (DB.records || []).slice().sort((a, b) => (yearOf(a) + '').localeCompare(yearOf(b) + '') || (parseInt(CD.noYear(a).no, 10) || 0) - (parseInt(CD.noYear(b).no, 10) || 0));
    const rows = [];
    for (const c of recs) {
      const base = { contractNo: CD.noYear(c).no, year: yearOf(c), fileNo: c.fileNo || '', title: c.title || '', company: supplierOf(DB, c), contractAmount: C.num(c.amount) || '' };
      const gs = c.guarantees || [];
      gs.forEach(g => rows.push(Object.assign({ key: c.id + '|' + g.id }, base, {
        type: C.GUARANTEE_TYPES[g.type] || '', form: C.GUARANTEE_FORMS[g.form] || '', bank: bankOf(DB, g), letterNo: g.letterNo || '', amount: C.num(g.amount) || '',
        issueDate: g.issueDate || '', expiryDate: g.expiryDate || '', confirmNo: g.confirmNo || '', confirmDate: g.confirmDate || '', status: C.GUARANTEE_STATUSES[g.status] || '', notes: g.notes || '' })));
      if (!gs.some(g => g.type === 'performance') && contractLive(c)) rows.push(Object.assign({ key: c.id + '|' }, base, { type: C.GUARANTEE_TYPES.performance, form: C.GUARANTEE_FORMS.lg }));
    }
    for (let i = 0; i < BLANK_ROWS; i++) rows.push({});
    rows.forEach((r, i) => { r.n = i + 1; });
    return rows;
  }
  /* الأنماط: 0 افتراضي، 1 رأس، 2 نص معبأ، 3 مبلغ معبأ، 4 نص للإكمال، 5 مبلغ للإكمال، 6 تاريخ للإكمال، 7 عنوان، 8 نص ملتف، 9 تاريخ معبأ */
  const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy/mm/dd"/></numFmts>' +
    '<fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="13"/><name val="Arial"/></font></fonts>' +
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E3F14"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/></patternFill></fill></fills>' +
    '<borders count="2"><border/><border><left style="thin"><color rgb="FFB0B0B0"/></left><right style="thin"><color rgb="FFB0B0B0"/></right><top style="thin"><color rgb="FFB0B0B0"/></top><bottom style="thin"><color rgb="FFB0B0B0"/></bottom></border></borders>' +
    '<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="10">' +
    '<xf/>' +
    '<xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf fillId="3" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="3" fillId="3" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="3" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf numFmtId="164" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf fontId="2" applyFont="1"/>' +
    '<xf applyAlignment="1"><alignment horizontal="right" vertical="top" wrapText="1"/></xf>' +
    '<xf numFmtId="164" fillId="3" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '</cellXfs></styleSheet>';
  const cellXml = (ref, v, kind, style) => {
    if (v === '' || v == null) return '<c r="' + ref + '" s="' + style + '"/>';
    if (kind === 'm' && typeof v === 'number') return '<c r="' + ref + '" s="' + style + '"><v>' + v + '</v></c>';
    if (kind === 'd') { const s = isoSerial(v); if (s != null) return '<c r="' + ref + '" s="' + style + '"><v>' + s + '</v></c>'; }
    return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
  };
  const sheetXml = (cols, rows, extra) => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' + (extra.freeze ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : '') +
    '<sheetViews><sheetView workbookViewId="0" rightToLeft="1"' + (extra.freeze ? '><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="I2" sqref="I2"/></sheetView>' : '/>') + '</sheetViews>' +
    '<sheetFormatPr defaultRowHeight="18"/><cols>' + cols + '</cols><sheetData>' + rows + '</sheetData>' + (extra.after || '') + '</worksheet>';

  function template(DB, opt) {
    opt = opt || {};
    const rows = templateRows(DB);
    const banks = [...new Set((DB.parties || []).filter(p => p.role === 'bank').map(p => p.name).concat((DB.records || []).flatMap(c => (c.guarantees || []).map(g => bankOf(DB, g)))).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
    const lists = [Object.values(C.GUARANTEE_TYPES), Object.values(C.GUARANTEE_FORMS), Object.values(C.GUARANTEE_STATUSES), banks];
    /* الورقة الرئيسية */
    const cols = COLS.map(([, , w], i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"' + (i === 0 ? ' hidden="1"' : '') + '/>').join('');
    let x = '<row r="1" ht="36" customHeight="1">' + COLS.map(([, h], i) => cellXml(colL(i) + '1', h, 't', 1)).join('') + '</row>';
    rows.forEach((r, ri) => {
      const rn = ri + 2;
      x += '<row r="' + rn + '">' + COLS.map(([k, , , kind, pre], i) => cellXml(colL(i) + rn, r[k], kind, pre && r.key ? (kind === 'm' ? 3 : kind === 'd' ? 9 : 2) : (kind === 'm' ? 5 : kind === 'd' ? 6 : 4))).join('') + '</row>';
    });
    const last = rows.length + 1, ci = k => COLS.findIndex(c => c[0] === k), rng = k => colL(ci(k)) + '2:' + colL(ci(k)) + last;
    const listLen = [lists[0].length, lists[1].length, lists[2].length, Math.max(1, lists[3].length)];
    const dv = (sq, f1, prompt, strict) => '<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"' + (strict ? '' : ' errorStyle="warning"') + ' promptTitle="' + esc('اختيار') + '" prompt="' + esc(prompt) + '" errorTitle="' + esc('قيمة غير موجودة في القائمة') + '" error="' + esc(strict ? 'اختر من القائمة' : 'المصرف غير موجود في القائمة: اضغط «نعم» لإبقائه، ويُضاف إلى الأطراف عند الاستيراد') + '" sqref="' + sq + '"><formula1>' + f1 + '</formula1></dataValidation>';
    const ref = (L, n) => "'" + LISTS + "'!$" + L + '$2:$' + L + '$' + (n + 1);
    const dates = ['issueDate', 'expiryDate', 'confirmDate'].map(rng).join(' ');
    const after = '<autoFilter ref="A1:' + colL(COLS.length - 1) + last + '"/><dataValidations count="5">' +
      dv(rng('type'), ref('A', listLen[0]), 'نوع الضمان', 1) + dv(rng('form'), ref('B', listLen[1]), 'شكل الضمان', 1) + dv(rng('status'), ref('C', listLen[2]), 'حالة الضمان', 1) +
      dv(rng('bank'), ref('D', listLen[3]), 'اختر المصرف أو اكتب اسمه — الفرع', 0) +
      '<dataValidation type="date" operator="greaterThan" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorStyle="warning" promptTitle="' + esc('التاريخ') + '" prompt="' + esc('اكتبه بصيغة سنة/شهر/يوم مثل 2026/12/31') + '" errorTitle="' + esc('تاريخ غير مقروء') + '" error="' + esc('اكتب التاريخ بصيغة سنة/شهر/يوم مثل 2026/12/31') + '" sqref="' + dates + '"><formula1>36526</formula1></dataValidation>' +
      '</dataValidations><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;P / &amp;N</oddFooter></headerFooter>';
    const s1 = sheetXml(cols, x, { freeze: 1, after });
    /* القوائم */
    const LH = ['نوع الضمان', 'شكل الضمان', 'الحالة', 'المصارف'], maxL = Math.max(...lists.map(l => l.length));
    let lx = '<row r="1">' + LH.map((h, i) => cellXml(colL(i) + '1', h, 't', 1)).join('') + '</row>';
    for (let r = 0; r < maxL; r++) lx += '<row r="' + (r + 2) + '">' + lists.map((l, i) => l[r] != null ? cellXml(colL(i) + (r + 2), l[r], 't', 4) : '').join('') + '</row>';
    const s2 = sheetXml('<col min="1" max="3" width="22" customWidth="1"/><col min="4" max="4" width="40" customWidth="1"/>', lx, {});
    /* التعليمات */
    const help = ['سجل الضمانات — قسم العقود' + (opt.date ? ' (' + opt.date + ')' : ''), '',
      '١- الأعمدة الرمادية (رقم العقد، السنة، الاضبارة، المشروع، الشركة، مبلغ العقد) من برنامج قسم العقود، لا تُعدَّل.',
      '٢- يُكمل القسم المعني الأعمدة البيضاء: نوع الضمان، الشكل، المصرف — الفرع، رقم الخطاب، المبلغ، تاريخ الإصدار، تاريخ الانتهاء، تأييد الصدور، الحالة.',
      '٣- الحقول المعلَّمة بـ(*) مطلوبة. المصرف مطلوب لخطاب الضمان.',
      '٤- التواريخ بصيغة سنة/شهر/يوم، مثل 2026/12/31. المبالغ أرقام بلا «د.ع».',
      '٥- لكل عقد صف واحد لكل ضمان. لإضافة ضمان آخر لعقد موجود، أو ضمان لعقد غير موجود في الورقة، استعمل الصفوف الفارغة في الأسفل واكتب رقم العقد والسنة.',
      '٦- لا تحذف العمود المخفي الأول ولا تغيّر ترتيب الصفوف المعبأة: به يُربط الصف بالعقد عند الاستيراد.',
      '٧- الخلية الفارغة لا تمسح قيمة مسجّلة في البرنامج. الصف الناقص يُرفض عند الاستيراد ويظهر سببه.',
      '٨- يُعاد الملف بعد الإكمال إلى قسم العقود ليُستورد من: محفظة الضمانات ← استيراد سجل الضمانات.'];
    const hx = help.map((t, i) => '<row r="' + (i + 1) + '"' + (i > 1 ? ' ht="34" customHeight="1"' : '') + '>' + (t ? cellXml('A' + (i + 1), t, 't', i ? 8 : 7) : '') + '</row>').join('');
    const s3 = sheetXml('<col min="1" max="1" width="110" customWidth="1"/>', hx, {});
    const names = [SHEET, LISTS, HELP];
    return CD.zip([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        names.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
        names.map((n, i) => '<sheet name="' + esc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets>' +
        '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">' + esc("'" + SHEET + "'!$A$1:$" + colL(COLS.length - 1) + '$' + last) + '</definedName></definedNames></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        names.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
        '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', STYLES], ['xl/worksheets/sheet1.xml', s1], ['xl/worksheets/sheet2.xml', s2], ['xl/worksheets/sheet3.xml', s3]]);
  }

  /* ---------------- الاستيراد ---------------- */
  const HEADS = COLS.map(([k, h]) => [k, RN(h.replace(/\s*\*$/, '').replace(/\s*\(.*\)$/, ''))]);
  const colOf = h => { const t = RN(String(h).replace(/\*/g, '').replace(/\(.*\)/g, '')); for (const [k, p] of HEADS) if (p === t) return k; for (const [k, p] of HEADS) if (p.length > 3 && t.startsWith(p)) return k; if (/^المصرف/.test(t)) return 'bank'; if (/^رقم الخطاب|^رقم الصك/.test(t)) return 'letterNo'; return null; };
  const rev = obj => { const m = {}; for (const [k, v] of Object.entries(obj)) m[RN(v)] = k; return m; };
  const TYPE_R = Object.assign(rev(C.GUARANTEE_TYPES), { [RN('حسن التنفيذ')]: 'performance', [RN('ضمان حسن التنفيذ')]: 'performance', [RN('التأمينات الأولية')]: 'bid', [RN('سلفة')]: 'advance', [RN('ضمان ملحق')]: 'amendment' });
  const FORM_R = Object.assign(rev(C.GUARANTEE_FORMS), { [RN('خطاب')]: 'lg', [RN('صك')]: 'cheque' });
  const STATUS_R = Object.assign(rev(C.GUARANTEE_STATUSES), { [RN('ساري')]: 'valid', [RN('نافذ')]: 'valid', [RN('مخفض')]: 'reduced', [RN('مطلق سراحه')]: 'released' });
  function dateOf(cell) {
    if (!cell || T(cell.v) === '') return { v: '' };
    if (cell.t === 'd') return { v: cell.v };
    if (cell.t === 'n') return cell.v > 20000 && cell.v < 80000 ? { v: serialISO(cell.v) } : { v: '', bad: String(cell.v) };
    const s = T(cell.v); let m = /^(\d{4})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})$/.exec(s), y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } else if ((m = /^(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{4})$/.exec(s))) { d = +m[1]; mo = +m[2]; y = +m[3]; } else return { v: '', bad: s };
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (mo < 1 || mo > 12 || dt.getUTCDate() !== d) return { v: '', bad: s };
    return { v: y + '-' + pad(mo) + '-' + pad(d) };
  }
  const amountOf = cell => { if (!cell || T(cell.v) === '') return { v: '' }; if (cell.t === 'n') return { v: cell.v }; const s = T(cell.v).replace(/د\.?\s*ع\.?|دينار/g, '').replace(/[,،٬\s]/g, ''); return /^\d+(\.\d+)?$/.test(s) ? { v: +s } : { v: '', bad: T(cell.v) }; };

  function findSheet(sheets) {
    for (const s of sheets) for (let r = 0; r < Math.min(6, s.rows.length); r++) {
      const map = {}; (s.rows[r] || []).forEach((c, i) => { const k = c && c.t === 's' ? colOf(c.v) : null; if (k && map[k] == null) map[k] = i; });
      if (map.letterNo != null && map.type != null && (map.contractNo != null || map.key != null)) return { s, header: r, map };
    }
    return null;
  }
  /* يقرأ الملف ويقارنه بالبيانات دون أن يغيّرها: صفوف بإجراء add | update | same | error */
  function parse(sheets, DB, rules) {
    const t = findSheet(sheets || []);
    if (!t) return { error: 'لم يُعثر على ورقة سجل الضمانات (أعمدة «رقم العقد» و«نوع الضمان» و«رقم الخطاب»). استعمل القالب الذي يولّده البرنامج.' };
    const recs = DB.records || [], byId = Object.fromEntries(recs.map(c => [c.id, c]));
    const banks = (DB.parties || []).filter(p => p.role === 'bank'), bankBy = Object.fromEntries(banks.map(p => [RN(p.name), p]));
    const out = [], newBanks = new Set(), seen = new Set();
    t.s.rows.slice(t.header + 1).forEach((row, i) => {
      const rowNo = t.header + i + 2, cell = k => t.map[k] == null ? null : (row || [])[t.map[k]], txt = k => T((cell(k) || {}).v);
      const filled = ['bank', 'letterNo', 'amount', 'issueDate', 'expiryDate', 'confirmNo', 'confirmDate'].some(k => txt(k) !== '');
      if (!filled) return;   // صف لم يُكمَل (حتى لو كان نوع الضمان معبأً مسبقاً)
      const notes = [], errs = [];
      /* العقد */
      const [cid, gid] = txt('key').split('|');
      let c = cid && byId[cid];
      if (!c) {
        const no = KEYN(txt('contractNo')).replace(/\/\d{4}$/, ''), yr = KEYN(txt('year')) || (/\/(\d{4})$/.exec(KEYN(txt('contractNo'))) || [])[1] || '';
        const cand = no ? recs.filter(r => KEYN(CD.noYear(r).no) === no && (!yr || String(yearOf(r)) === yr)) : [];
        if (cand.length === 1) c = cand[0];
        else errs.push(!no ? 'رقم العقد فارغ' : cand.length ? 'رقم العقد ' + no + ' يطابق ' + cand.length + ' عقود؛ اكتب السنة' : 'لا يوجد عقد برقم ' + no + (yr ? ' لسنة ' + yr : ''));
      }
      /* حقول الضمان */
      const f = {};
      const tp = txt('type'); if (tp) { f.type = TYPE_R[RN(tp)]; if (!f.type) errs.push('نوع ضمان غير معروف: ' + tp); }
      const fm = txt('form'); if (fm) { f.form = FORM_R[RN(fm)]; if (!f.form) { notes.push('شكل غير معروف «' + fm + '» تُرك'); delete f.form; } }
      const stt = txt('status'); if (stt) { f.status = STATUS_R[RN(stt)]; if (!f.status) { notes.push('حالة غير معروفة «' + stt + '» تُركت'); delete f.status; } }
      const bk = txt('bank'); if (bk) { const p = bankBy[RN(bk)]; if (p) { f.bankId = p.id; f.bankName = ''; } else { f.bankName = bk; f.bankId = ''; newBanks.add(bk); } }
      for (const k of ['letterNo', 'confirmNo', 'notes']) if (txt(k)) f[k] = txt(k);
      const am = amountOf(cell('amount')); if (am.bad) errs.push('مبلغ غير مقروء: ' + am.bad); else if (am.v !== '') f.amount = am.v;
      for (const k of ['issueDate', 'expiryDate', 'confirmDate']) { const d = dateOf(cell(k)); if (d.bad) notes.push('تاريخ غير مقروء «' + d.bad + '» تُرك فارغاً'); else if (d.v) f[k] = d.v; }
      if (!c) { out.push({ row: rowNo, action: 'error', errors: errs, notes, title: txt('title'), contractNo: txt('contractNo'), f }); return; }
      /* الضمان */
      let g = gid && (c.guarantees || []).find(x => x.id === gid);
      if (!g && f.letterNo) g = (c.guarantees || []).find(x => KEYN(x.letterNo) === KEYN(f.letterNo) && (!f.type || x.type === f.type));
      if (g && seen.has(c.id + '|' + g.id)) { errs.push('الضمان نفسه مكرر في الملف'); }
      const next = Object.assign({}, g || { type: 'performance', form: 'lg', status: 'valid' }, f);
      const v = C.validateGuarantee(c, next, rules);
      errs.push(...v.errors); notes.push(...v.warnings);
      if (!next.expiryDate) notes.push('بلا تاريخ انتهاء: لن يُنبَّه قبل انتهائه');
      const base = { row: rowNo, cid: c.id, title: c.title, contractNo: c.contractNo, notes };
      if (errs.length) { out.push(Object.assign(base, { action: 'error', errors: errs, f })); return; }
      if (g) {
        seen.add(c.id + '|' + g.id);
        const changes = Object.keys(f).filter(k => String(f[k] == null ? '' : f[k]) !== String(g[k] == null ? '' : g[k]) && !(k === 'bankName' && !f.bankName) && !(k === 'bankId' && !f.bankId));
        out.push(Object.assign(base, { action: changes.length ? 'update' : 'same', gid: g.id, f, changes }));
      } else out.push(Object.assign(base, { action: 'add', f: next }));
    });
    const sum = a => out.filter(r => r.action === a).length;
    return { sheet: t.s.name, rows: out, newBanks: [...newBanks], added: sum('add'), updated: sum('update'), same: sum('same'), errors: sum('error') };
  }
  /* يطبّق نتيجة parse على البيانات: الإضافة والتحديث، والمصارف الجديدة تُضاف إلى الأطراف */
  function apply(DB, res) {
    const bankIds = {};
    for (const name of res.newBanks || []) { const p = { id: C.uid(), updated: Date.now(), name, role: 'bank' }; DB.parties.push(p); bankIds[name] = p.id; }
    const fix = f => { const o = Object.assign({}, f); if (o.bankName && bankIds[o.bankName]) { o.bankId = bankIds[o.bankName]; o.bankName = ''; } if (o.type && o.type !== 'amendment') o.amendmentId = ''; return o; };
    const touched = new Set();
    for (const r of res.rows) {
      const c = (DB.records || []).find(x => x.id === r.cid); if (!c) continue;
      if (r.action === 'add') { c.guarantees = (c.guarantees || []).concat([Object.assign({ id: C.uid(), moves: [] }, fix(r.f))]); touched.add(c); }
      else if (r.action === 'update') { const g = (c.guarantees || []).find(x => x.id === r.gid); if (g) { Object.assign(g, fix(r.f)); touched.add(c); } }
    }
    touched.forEach(c => { c.updated = Date.now(); });
    return { contracts: touched.size, banks: Object.keys(bankIds).length };
  }
  return { template, templateRows, parse, apply, COLS, SHEET };
});
