'use strict';
/* تقارير Excel للعقود والشركات: مصنف واحد بأوراق
   ملخص، العقود، الشركات، العطاءات، الضمانات، المهل المفتوحة.
   ملف xlsx مخزَّن (بلا ضغط) بنصوص مضمّنة، دون مكتبات (CD.zip)، من اليمين إلى اليسار، ورأس ثابت وتصفية ومجاميع. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'), require('./contractdoc.js'));
  else root.Reports = factory(root.Core, root.ContractDoc);
})(typeof self !== 'undefined' ? self : this, function (C, CD) {
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const colL = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const isoSerial = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 + 25569 : null; };

  /* الأنماط: 0 افتراضي، 1 رأس، 2 نص، 3 مبلغ، 4 تاريخ، 5 عنوان، 6 مجموع (نص)، 7 مجموع (مبلغ)، 8 أحمر، 9 أصفر، 10 أخضر، 11 نسبة، 12 عنوان فرعي */
  const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy/mm/dd"/><numFmt numFmtId="165" formatCode="0.0&quot;٪&quot;"/></numFmts>' +
    '<fonts count="5"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><color rgb="FF13294B"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF5D6675"/><name val="Arial"/></font></fonts>' +
    '<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FF13294B"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9DCB8"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFBECEB"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDF3E0"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F4EC"/></patternFill></fill></fills>' +
    '<borders count="2"><border/><border><left style="thin"><color rgb="FFB0B0B0"/></left><right style="thin"><color rgb="FFB0B0B0"/></right><top style="thin"><color rgb="FFB0B0B0"/></top><bottom style="thin"><color rgb="FFB0B0B0"/></bottom></border></borders>' +
    '<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="13">' +
    '<xf/>' +
    '<xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="3" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf numFmtId="164" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf fontId="2" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
    '<xf fontId="3" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
    '<xf numFmtId="3" fontId="3" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf fillId="4" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>' +
    '<xf fillId="5" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>' +
    '<xf fillId="6" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="165" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf fontId="4" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const KIND_STYLE = { t: 2, m: 3, d: 4, p: 11 };
  const TONE = { red: 8, amber: 9, green: 10 };
  function cell(ref, v, kind, style) {
    if (v === '' || v == null || (typeof v === 'number' && !isFinite(v))) return '<c r="' + ref + '" s="' + style + '"/>';
    if ((kind === 'm' || kind === 'p') && typeof v === 'number') return '<c r="' + ref + '" s="' + style + '"><v>' + v + '</v></c>';
    if (kind === 'd') { const s = isoSerial(v); if (s != null) return '<c r="' + ref + '" s="' + style + '"><v>' + s + '</v></c>'; }
    return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
  }
  /* ورقة: { name, title, sub, cols: [[العنوان، العرض، النوع t|m|d|p]], rows: [[...]], tone: (row,i) => red|amber|green لعمود الحالة، toneCol, total: [أعمدة تُجمع] } */
  function sheetXml(sh) {
    const n = sh.cols.length, H = 3;   // صف العنوان، والعنوان الفرعي، ثم الرأس
    let x = '<row r="1" ht="24" customHeight="1">' + cell('A1', sh.title, 't', 5) + '</row>' +
      '<row r="2">' + cell('A2', sh.sub || '', 't', 12) + '</row>' +
      '<row r="' + H + '" ht="34" customHeight="1">' + sh.cols.map(([h], i) => cell(colL(i) + H, h, 't', 1)).join('') + '</row>';
    sh.rows.forEach((r, ri) => {
      const rn = H + 1 + ri, tone = sh.tone ? TONE[sh.tone(r, ri)] : null;
      x += '<row r="' + rn + '">' + sh.cols.map(([, , k], i) => cell(colL(i) + rn, r[i], k, tone && i === sh.toneCol ? tone : KIND_STYLE[k || 't'])).join('') + '</row>';
    });
    const last = H + sh.rows.length;
    if (sh.total && sh.rows.length) {
      const rn = last + 1;
      x += '<row r="' + rn + '">' + sh.cols.map(([, , k], i) => {
        const ref = colL(i) + rn;
        if (i === 0) return cell(ref, 'المجموع (' + sh.rows.length + ')', 't', 6);
        if (!sh.total.includes(i)) return '<c r="' + ref + '" s="6"/>';
        const sum = sh.rows.reduce((s, r) => s + (typeof r[i] === 'number' ? r[i] : 0), 0);
        return '<c r="' + ref + '" s="7"><f>SUBTOTAL(9,' + colL(i) + (H + 1) + ':' + colL(i) + last + ')</f><v>' + sum + '</v></c>';
      }).join('') + '</row>';
    }
    const cols = sh.cols.map(([, w], i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="' + H + '" topLeftCell="A' + (H + 1) + '" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A' + (H + 1) + '" sqref="A' + (H + 1) + '"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="18"/><cols>' + cols + '</cols><sheetData>' + x + '</sheetData>' +
      (sh.rows.length ? '<autoFilter ref="A' + H + ':' + colL(n - 1) + last + '"/>' : '') +
      '<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="' + (n > 14 ? 8 : 9) + '" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;P / &amp;N</oddFooter></headerFooter></worksheet>';
  }
  function book(sheets) {
    const names = sheets.map(s => s.name);
    const filters = sheets.map((s, i) => s.rows.length ? '<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">' + esc("'" + s.name + "'!$A$3:$" + colL(s.cols.length - 1) + '$' + (3 + s.rows.length)) + '</definedName>' : '').join('') +
      sheets.map((s, i) => '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">' + esc("'" + s.name + "'!$3:$3") + '</definedName>').join('');
    return CD.zip([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        names.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
        names.map((n, i) => '<sheet name="' + esc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets><definedNames>' + filters + '</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        names.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
        '<Relationship Id="rId99" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', STYLES]].concat(sheets.map((s, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s)])));
  }

  /* ---------------- بيانات التقارير ---------------- */
  const LEVEL_TONE = { red: 'red', amber: 'amber', green: 'green' };
  const STATUS_TONE = { lagging: 'red', withdrawn: 'red', terminated: 'red', stopped: 'amber', cancelled: 'amber', active: 'green', prelim: 'green', final: 'green', closed: 'green' };
  const num = v => { const n = C.num(v); return n ? n : ''; };
  const pct = v => v === '' || v == null || isNaN(+v) ? '' : +(+v <= 1 && +v > 0 && String(v).indexOf('.') > -1 ? +v * 100 : +v);
  const HAS = [['boq', 'جدول الكميات'], ['drawings', 'المخططات والتصاميم'], ['district', 'القضاء'], ['subdistrict', 'الناحية'], ['coords', 'الإحداثيات']];
  const hasList = c => { const L = c.listing || {}, h = L.has || {}; return HAS.filter(([k]) => h[k] || (['district', 'subdistrict', 'coords'].includes(k) && String(L[k] || '').trim())).map(([, l]) => '☑ ' + l).join('، '); };
  const FILES = [['openMin', 'الفتح'], ['analysis', 'التحليل'], ['central', 'المركزية']];
  /* ctx: { records (المعروضة أو الكل)، parties، rules، today، title } */
  function build(ctx) {
    const R = ctx.rules || C.RULES_DEFAULT, T = ctx.today, recs = ctx.records || [], parties = ctx.parties || [];
    const party = id => parties.find(p => p.id === id);
    const coOf = c => (party(c.supplierId) || {}).name || c.supplierName || '';
    const yearOf = c => String((c.source && c.source.year) || (c.signDate || (c.award || {}).date || '').slice(0, 4) || '');
    const statusOf = c => c.legacy ? 'مستورد لم يُراجع' : ((C.STATUSES[c.status] || {}).label || '');
    const sub = 'ديوان محافظة الأنبار — قسم العقود · تاريخ التقرير ' + (T || '').replace(/-/g, '/') + (ctx.filter ? ' · ' + ctx.filter : '');
    const perf = c => (c.guarantees || []).filter(g => g.type === 'performance' && !['released', 'liquidated'].includes(g.status)).sort((a, b) => (b.expiryDate || '') < (a.expiryDate || '') ? -1 : 1)[0];
    const H = recs.map(c => C.health(c, R, T)), DL = recs.map(c => C.contractDeadlines(c, R, T));

    /* العقود */
    const contracts = {
      name: 'العقود', title: 'تقرير العقود' + (ctx.title ? ' — ' + ctx.title : ''), sub, toneCol: 6, tone: (r, i) => LEVEL_TONE[H[i].level],
      cols: [['ت', 5, 'm'], ['السنة', 7], ['رقم العقد', 11], ['رقم الاضبارة', 10], ['اسم المشروع', 44], ['الشركة', 28], ['الحالة', 14], ['نوع العقد', 16], ['أسلوب التعاقد', 13], ['الإطار الحاكم', 11],
        ['التخصيص', 20], ['الجهة المستفيدة', 20], ['المبلغ الأصلي (د.ع)', 17, 'm'], ['المبلغ الحالي (د.ع)', 17, 'm'], ['المدة الأصلية (يوم)', 10, 'm'], ['المدة الحالية (يوم)', 10, 'm'],
        ['رقم المناقصة', 12], ['تاريخ قرار اللجنة المركزية', 13, 'd'], ['تاريخ الإحالة', 12, 'd'], ['تاريخ التوقيع', 12, 'd'], ['تاريخ المباشرة', 12, 'd'], ['تاريخ الإنجاز المقرر', 12, 'd'], ['المتبقي (يوم)', 9, 'm'],
        ['الإنجاز الفعلي ٪', 9, 'p'], ['الإنجاز المخطط ٪', 9, 'p'], ['ضمان حسن التنفيذ (د.ع)', 16, 'm'], ['نافذ لغاية', 12, 'd'], ['الملاحق', 7, 'm'], ['مهل فائتة', 7, 'm'], ['الملاحظات (المؤشر)', 50], ['القضاء', 12], ['الناحية', 12], ['الإحداثيات', 18], ['ما يتوفر في المشروع', 30], ['قرارات اللجان المرفقة (PDF)', 26]],
      total: [12, 13, 25],
      rows: recs.map((c, i) => { const end = C.completionDate(c, T), L = c.link || {}, g = perf(c), left = end && T ? C.diffDays(T, end) : '';
        return [i + 1, yearOf(c), c.contractNo || '', c.fileNo || (L.fileNo != null ? String(L.fileNo) : ''), c.title || '', coOf(c), statusOf(c), C.CONTRACT_TYPES[c.type || 'works'] || '', C.METHODS[c.method] || '', c.framework ? (c.framework === '2025' ? 'تعليمات 1/2025' : 'تعليمات 2/2014') : '',
          c.funding || '', c.beneficiary || '', num(c.amount), C.currentAmount(c) || '', num(c.duration), C.currentDuration(c) || '',
          (c.tender || {}).no || (c.award || {}).tenderNo || '', (c.award || {}).approvalDate || '', (c.award || {}).date || '', c.signDate || '', C.startOf(c) || '', end || '', left === '' ? '' : left,
          pct(L.actualPct), pct(L.planPct), g ? num(g.amount) : '', g ? g.expiryDate || '' : '', (c.amendments || []).length || '', DL[i].filter(d => d.state === 'missed').length || '', H[i].reasons.join(' · '),
          (c.listing || {}).district || '', (c.listing || {}).subdistrict || '', (c.listing || {}).coords || '', hasList(c), FILES.filter(([k]) => (c.files || {})[k]).map(([, l]) => l).join('، ')]; })
    };

    /* الشركات: المسجلة في الأطراف، ثم الأسماء المكتوبة في العقود والعطاءات دون سجل */
    const S = new Map(), keyOf = (id, name) => id || 'n:' + String(name || '').trim();
    const st = (id, name) => { const k = keyOf(id, name); if (!S.has(k)) S.set(k, { id, name, n: 0, live: 0, done: 0, lag: 0, sum: 0, years: new Set(), bids: 0, won: 0, bidSum: 0, last: '' }); return S.get(k); };
    parties.filter(p => p.role === 'supplier').forEach(p => st(p.id, p.name));
    const byName = new Map(parties.filter(p => p.role === 'supplier').map(p => [p.name.trim(), p.id]));
    for (const c of recs) {
      const nm = coOf(c);
      if (nm && !['listed', 'tender', 'evaluation', 'review', 'cancelled'].includes(c.status)) {
        const s = st(c.supplierId || byName.get(nm.trim()), nm); s.n++; s.sum += C.currentAmount(c);
        if (['active', 'stopped', 'lagging', 'pending'].includes(c.status)) s.live++; if (['prelim', 'final', 'closed'].includes(c.status)) s.done++; if (['lagging', 'withdrawn'].includes(c.status)) s.lag++;
        const y = yearOf(c); if (y) s.years.add(y); if ((c.signDate || '') > s.last) s.last = c.signDate;
      }
      for (const b of c.bids || []) { const s = st(byName.get(String(b.company || '').trim()), b.company); s.bids++; if (C.num(b.rank) === 1 && !b.excluded) s.won++; s.bidSum += C.num(b.amount); }
    }
    const coRows = [...S.values()].filter(s => s.name).sort((a, b) => b.n - a.n || b.bids - a.bids || a.name.localeCompare(b.name, 'ar'));
    const companies = {
      name: 'الشركات', title: 'تقرير الشركات ومعلوماتها', sub, toneCol: 1, tone: r => r[11] > 0 ? 'red' : r[2] === 'غير مسجلة في الأطراف' ? 'amber' : null,
      cols: [['ت', 5, 'm'], ['اسم الشركة', 34], ['السجل', 14], ['أسماء أخرى', 22], ['المدير المفوض', 22], ['الهاتف', 14], ['البريد', 20], ['العنوان', 24], ['رقم البطاقة الموحدة', 15], ['رقم هوية التصنيف', 14], ['الحساب / المصرف', 24],
        ['متلكئة أو مسحوبة', 9, 'm'], ['العقود', 7, 'm'], ['قائمة', 7, 'm'], ['منجزة', 7, 'm'], ['مجموع مبالغ العقود (د.ع)', 18, 'm'], ['السنوات', 14], ['آخر توقيع', 12, 'd'], ['العطاءات المقدمة', 9, 'm'], ['المرشح الأول فيها', 9, 'm'], ['ملاحظات', 26]],
      total: [12, 15, 18],
      rows: coRows.map((s, i) => { const p = s.id ? party(s.id) || {} : {}, g = p.reg || {};
        return [i + 1, s.name, s.id ? 'مسجلة في الأطراف' : 'غير مسجلة في الأطراف', (p.aliases || []).join('، '), s.id ? CD.manager(p) || p.manager || '' : '', s.id ? CD.phone(p) || p.phone || '' : '', g.email || '', g.address || p.address || '', g.unifiedId || '', g.classId || '',
          [g.account, g.bank].filter(Boolean).join(' — '), s.lag || '', s.n || '', s.live || '', s.done || '', s.sum || '', [...s.years].sort().join('، '), s.last || '', s.bids || '', s.won || '', p.notes || '']; })
    };

    /* العطاءات */
    const bidRows = [];
    for (const c of recs) for (const b of (c.bids || []).slice().sort((a, b) => (C.num(a.rank) || 99) - (C.num(b.rank) || 99))) {
      const est = C.num((c.tender || {}).estimate), dv = est && C.num(b.amount) ? Math.round((C.num(b.amount) - est) / est * 1000) / 10 : '';
      const iss = C.bidBondIssues(c, b, R);
      bidRows.push([0, (c.tender || {}).no || '', c.title || '', statusOf(c), b.company || '', num(b.amount), est || '', dv, b.excluded ? 'غير مستجيب' : C.num(b.rank) ? (C.num(b.rank) === 1 ? 'المرشح الأول' : 'التسلسل ' + b.rank) : '', num(b.bondAmount), C.GUARANTEE_FORMS[b.bondForm] || '', b.bondBank || '', b.bondExpiry || '', iss.join('؛ ') || (b.bondAmount || b.bondExpiry ? 'مطابقة' : ''), b.returnDate || '', b.note || '']);
    }
    bidRows.forEach((r, i) => { r[0] = i + 1; });
    const bids = {
      name: 'العطاءات', title: 'العطاءات المقدمة والتأمينات الأولية', sub, toneCol: 13, tone: r => r[13] && r[13] !== 'مطابقة' ? 'red' : r[8] === 'المرشح الأول' ? 'green' : null,
      cols: [['ت', 5, 'm'], ['رقم المناقصة', 12], ['المشروع', 40], ['حالة المشروع', 14], ['مقدم العطاء', 28], ['مبلغ العطاء (د.ع)', 17, 'm'], ['الكلفة التخمينية (د.ع)', 17, 'm'], ['الانحراف عن التخمينية ٪', 10, 'p'], ['النتيجة', 13],
        ['التأمينات الأولية (د.ع)', 15, 'm'], ['شكلها', 11], ['المصرف', 20], ['نافذة لغاية', 12, 'd'], ['الفحص', 30], ['تاريخ الإعادة', 12, 'd'], ['ملاحظات', 26]],
      rows: bidRows
    };

    /* الضمانات */
    const gRows = [];
    for (const c of recs) for (const g of c.guarantees || []) {
      const bank = (party(g.bankId) || {}).name || g.bankName || '', left = g.expiryDate && T && !['released', 'liquidated'].includes(g.status) ? C.diffDays(T, g.expiryDate) : '';
      gRows.push([0, c.contractNo || '', c.title || '', coOf(c), C.GUARANTEE_TYPES[g.type] || '', C.GUARANTEE_FORMS[g.form] || '', bank, g.letterNo || '', num(g.amount), g.issueDate || '', g.expiryDate || '', left, C.GUARANTEE_STATUSES[g.status] || '', g.confirmDate ? (g.confirmNo || '') + ' ' + g.confirmDate.replace(/-/g, '/') : 'غير مؤيد', g.notes || '']);
    }
    gRows.forEach((r, i) => { r[0] = i + 1; });
    const before = C.num((R.guaranteeExpiry || {}).before) || 45;
    const guarantees = {
      name: 'الضمانات', title: 'الضمانات', sub, toneCol: 11, tone: r => r[11] === '' ? null : r[11] < 0 ? 'red' : r[11] <= before ? 'amber' : 'green',
      cols: [['ت', 5, 'm'], ['رقم العقد', 11], ['المشروع', 38], ['الشركة', 26], ['النوع', 16], ['الشكل', 12], ['المصرف', 24], ['رقم الخطاب', 14], ['المبلغ (د.ع)', 16, 'm'], ['الإصدار', 12, 'd'], ['الانتهاء', 12, 'd'], ['المتبقي (يوم)', 9, 'm'], ['الحالة', 10], ['تأييد الصدور', 18], ['ملاحظات', 24]],
      total: [8], rows: gRows
    };

    /* المهل غير المتحققة */
    const dRows = [];
    recs.forEach((c, i) => DL[i].filter(d => d.state !== 'met').forEach(d => dRows.push([0, c.contractNo || '', c.title || '', coOf(c), d.title || '', d.due || '', d.due && T ? C.diffDays(T, d.due) : '', (C.DEADLINE_STATES || {})[d.state] || d.state || '', d.ref || ''])));
    dRows.sort((a, b) => (a[5] || '9') < (b[5] || '9') ? -1 : 1).forEach((r, i) => { r[0] = i + 1; });
    const deadlines = {
      name: 'المهل', title: 'المهل غير المتحققة', sub, toneCol: 6, tone: r => r[6] === '' ? null : r[6] < 0 ? 'red' : r[6] <= 7 ? 'amber' : null,
      cols: [['ت', 5, 'm'], ['رقم العقد', 11], ['المشروع', 40], ['الشركة', 26], ['المهلة', 40], ['الموعد', 12, 'd'], ['المتبقي (يوم)', 9, 'm'], ['الحالة', 11], ['السند', 40]], rows: dRows
    };

    /* الملخص */
    const sRows = [], add = (a, b, c) => sRows.push([a, b == null ? '' : b, c == null ? '' : c]);
    add('عدد العقود والمشاريع في التقرير', recs.length, recs.reduce((s, c) => s + C.currentAmount(c), 0));
    const byStatus = {}; recs.forEach(c => { const k = statusOf(c); (byStatus[k] = byStatus[k] || [0, 0]); byStatus[k][0]++; byStatus[k][1] += C.currentAmount(c); });
    Object.entries(byStatus).sort((a, b) => b[1][0] - a[1][0]).forEach(([k, v]) => add('الحالة: ' + k, v[0], v[1]));
    const byType = {}; recs.forEach(c => { const k = C.CONTRACT_TYPES[c.type || 'works'] || ''; (byType[k] = byType[k] || [0, 0]); byType[k][0]++; byType[k][1] += C.currentAmount(c); });
    Object.entries(byType).forEach(([k, v]) => add('النوع: ' + k, v[0], v[1]));
    const byYear = {}; recs.forEach(c => { const k = yearOf(c) || 'غير محددة'; (byYear[k] = byYear[k] || [0, 0]); byYear[k][0]++; byYear[k][1] += C.currentAmount(c); });
    Object.keys(byYear).sort().forEach(k => add('السنة: ' + k, byYear[k][0], byYear[k][1]));
    add('الشركات المسجلة في الأطراف', coRows.filter(s => s.id).length); add('شركات غير مسجلة (من العقود والعطاءات)', coRows.filter(s => !s.id).length);
    add('عقود متلكئة أو مسحوبة', recs.filter(c => ['lagging', 'withdrawn'].includes(c.status)).length);
    add('مهل فائتة', dRows.filter(r => r[6] !== '' && r[6] < 0).length);
    add('ضمانات منتهية أو تنتهي خلال ' + before + ' يوماً', gRows.filter(r => r[11] !== '' && r[11] <= before).length, gRows.filter(r => r[11] !== '' && r[11] <= before).reduce((s, r) => s + (r[8] || 0), 0));
    add('العطاءات المسجلة', bidRows.length);
    const summary = { name: 'ملخص', title: 'ملخص تقرير العقود والشركات', sub, cols: [['البند', 46], ['العدد', 12, 'm'], ['المبلغ (د.ع)', 22, 'm']], rows: sRows };

    const sheets = { summary, contracts, companies, bids, guarantees, deadlines };
    return (ctx.only || ['summary', 'contracts', 'companies', 'bids', 'guarantees', 'deadlines']).map(k => sheets[k]);
  }
  const workbook = ctx => book(build(ctx));
  return { build, book, workbook, sheetXml };
});
