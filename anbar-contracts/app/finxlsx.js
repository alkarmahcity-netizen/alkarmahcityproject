'use strict';
/* استيراد ملف المالية (Excel يُصدره برنامج الشؤون المالية) بالحقول نفسها التي يقبلها النظام الموحد لقسم الشؤون الهندسية:
   - «الموقف الشامل» (finlink.js في الموحد): اسم المشروع، الشركة، حالة المشروع، اسم الخطة، مبلغ العقد، مبلغ العقد بعد التغيير، الكلفة المصادقة،
     نسبة الإنجاز المالي، مجموع المصروف الكلي، رقم السلفة، مبلغ السلفة غير المصروفة، المبلغ المستلم من المصرف، نسبة الإنجاز الفعلي، رقم العقد، رقم الاضبارة، المصدر.
   - «تصحيح السلف» (finxl.js في الموحد): رقم الاضبارة، اسم المشروع، الشركة، رقم العقد، السلف المرفوعة، السلف المصروفة،
     مبلغ السلفة / بانتظار الصرف / غير المصروفة. المرفوعة = عمود «السلف المرفوعة»، وإلا المصروفة + غير المصروفة.
   «مجموع المصروف الكلي» كل ما صُرف للمشروع (دفعات مباشرة وغيرها) وليس السلف، فيُحفظ مصروفاً ولا يُعدّ سلفاً.
   الصفوف المتعددة للمشروع نفسه (سلفة لكل صف) تُجمع بالأعلى تراكمياً، كما في الموحد. صفوف المجموع لا تُقرأ. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FinXlsx = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const toEn = s => String(s == null ? '' : s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
  const HN = s => toEn(s).replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ًٌٍَُِّْـ]/g, '').replace(/\s+/g, ' ').trim();
  /* العناوين: أول عمود يطابق كل مفتاح. الترتيب مهم («بعد التغيير» قبل «مبلغ العقد»، و«مبلغ السلفة» بعد «السلف المرفوعة/المصروفة») */
  const COLS = [['fileNo', /^رقم الاضبار|^الاضبار|اضبار/], ['name', /^اسم المشروع|^المشروع$/], ['co', /^اسم الشركه|^الشركه|المقاول/], ['cno', /^رقم العقد/],
    ['st', /^حاله المشروع|^الحاله$/], ['pl', /^اسم الخطه|^الخطه$/],
    ['raised', /^(مجموع )?السلف المرفوعه/], ['paidAdv', /^(مجموع )?السلف المصروفه/],
    ['amountAfter', /بعد التغيير/], ['amount', /^الكلفه الكليه|^مبلغ العقد/], ['appr', /الكلفه المصادقه/], ['finPct', /نسبه الانجا[رز] المالي/],
    ['spent', /^مجموع المصروف الكلي$|^المصروف الكلي$|^المصروف التراكمي/], ['advNo', /^رقم السلفه/], ['pending', /مبلغ السلفه|بانتظار الصرف|غير المصروفه|الغير مصروفه|غير مصروفه/],
    ['bank', /^المبلغ المستلم من المصرف$/], ['actPct', /نسبه الانجاز الفعلي/], ['src', /^المصدر$/]];
  const MONEY = ['raised', 'paidAdv', 'amountAfter', 'amount', 'spent'];
  const colOf = h => { const t = HN(h); if (!t) return null; for (const [k, re] of COLS) if (re.test(t)) return k; return null; };
  const val = c => c == null ? '' : c.v;
  const txt = c => toEn(val(c)).replace(/\s+/g, ' ').trim();
  const num = c => { if (c == null || val(c) === '') return null; if (typeof c.v === 'number') return isFinite(c.v) ? c.v : null; const t = toEn(c.v).replace(/[,٬\s]/g, '').replace(/٫/g, '.'); return /^-?\d+(\.\d+)?$/.test(t) ? +t : null; };
  const pct = c => { const n = num(c); if (n == null) { const m = /^(-?\d+(?:\.\d+)?)\s*%$/.exec(txt(c)); return m ? +m[1] : null; } return Math.round((n > 0 && n <= 1.5 && !/%/.test(txt(c)) ? n * 100 : n) * 10) / 10; };
  const isTotal = s => /^(ال)?مجموع|^الاجمالي|^المجموع الكلي/.test(HN(s));

  /* جداول الملف: ورقة فيها «اسم المشروع» وعمود مبالغ (في أول 20 صفاً) */
  function tables(sheets) {
    const out = [];
    (sheets || []).forEach(s => {
      for (let r = 0; r < Math.min(20, (s.rows || []).length); r++) {
        const map = {}; (s.rows[r] || []).forEach((c, i) => { const k = c && c.t === 's' ? colOf(c.v) : null; if (k && map[k] == null) map[k] = i; });
        if (map.name != null && MONEY.some(k => map[k] != null)) { out.push({ sheet: s.name, header: r, map, rows: s.rows }); break; }
      }
    });
    return out;
  }
  const RN = s => HN(s).replace(/^شركه\s+/, '').toLowerCase();
  function parse(sheets, fileName) {
    const vis = (sheets || []).filter(s => !s.hidden), T0 = tables(vis.length ? vis : sheets);
    if (!T0.length) return { error: 'لم يُعثر في الملف على جدول فيه «اسم المشروع» وعمود مبالغ («مجموع المصروف الكلي» أو «مبلغ العقد» أو «السلف المرفوعة» أو «السلف المصروفة»)، كما يقبله النظام الموحد' };
    const groups = new Map();
    T0.forEach(tb => {
      const M = tb.map, g = (row, k) => M[k] == null ? null : row[M[k]];
      for (let r = tb.header + 1; r < tb.rows.length; r++) {
        const row = tb.rows[r] || [], name = txt(g(row, 'name'));
        if (!name || isTotal(name)) continue;
        const paidAdv = num(g(row, 'paidAdv')), pending = num(g(row, 'pending')); let raised = num(g(row, 'raised'));
        if (raised == null && paidAdv != null && pending != null) raised = paidAdv + pending;   // المرفوعة = المصروفة + غير المصروفة
        const it = { sheet: tb.sheet, row: r + 1, name, contractor: txt(g(row, 'co')), contractNo: txt(g(row, 'cno')), finFileNo: txt(g(row, 'fileNo')), status: txt(g(row, 'st')), plan: txt(g(row, 'pl')),
          amount: num(g(row, 'amount')), amountAfter: num(g(row, 'amountAfter')), appr: num(g(row, 'appr')), finPct: pct(g(row, 'finPct')), actPct: pct(g(row, 'actPct')),
          spent: num(g(row, 'spent')), raised, paidAdv, pending, bank: num(g(row, 'bank')), advNo: txt(g(row, 'advNo')), src: txt(g(row, 'src')) };
        if (MONEY.every(k => it[k] == null) && it.finPct == null) continue;
        /* المشروع نفسه في عدة صفوف: الأعلى تراكمياً لكل مبلغ، وأول قيمة نصية */
        const key = [tb.sheet, it.finFileNo || '', RN(name), RN(it.contractor), toEn(it.contractNo)].join('|'), o = groups.get(key);
        if (!o) { it.rows = 1; groups.set(key, it); continue; }
        o.rows++; ['amount', 'amountAfter', 'appr', 'finPct', 'actPct', 'spent', 'raised', 'paidAdv', 'pending', 'bank'].forEach(k => { if (it[k] != null && (o[k] == null || it[k] > o[k])) o[k] = it[k]; });
        ['status', 'plan', 'advNo', 'src', 'contractNo', 'contractor'].forEach(k => { if (!o[k] && it[k]) o[k] = it[k]; });
      }
    });
    const items = [...groups.values()].map(it => Object.assign(it, { fileNo: it.sheet + '!' + it.row, year: (/(19|20)\d\d/.exec(it.contractNo) || [''])[0] }));
    return { fileName, sheets: T0.map(t => ({ name: t.sheet, header: t.header + 1, cols: Object.keys(t.map) })), items };
  }
  /* ما يُحفظ في العقد */
  const FKEYS = ['amount', 'amountAfter', 'appr', 'finPct', 'actPct', 'spent', 'raised', 'paidAdv', 'pending', 'bank', 'advNo', 'status', 'plan', 'src', 'finFileNo', 'sheet', 'row', 'rows', 'name', 'contractNo', 'contractor'];
  function snapshot(it) { const o = {}; FKEYS.forEach(k => { if (it[k] != null && it[k] !== '') o[k] = it[k]; }); return o; }
  const same = (a, b) => { const x = Object.assign({}, a), y = Object.assign({}, b); ['at', 'file', 'how'].forEach(k => { delete x[k]; delete y[k]; }); return JSON.stringify(x) === JSON.stringify(y); };
  /* مبلغ العقد المعتمد في المقارنة: بعد التغيير إن وُجد */
  const contractAmount = it => it.amountAfter || it.amount || null;
  return { parse, tables, snapshot, same, contractAmount, colOf };
});
