'use strict';
/* استيراد «سجل العقود» السنوي (Excel) إلى نظام قسم العقود.
   المدخل: أوراق الملف صفوفاً من الخلايا { t: 's'|'n'|'d', v } (من xlsx-read.js)، واسم الملف.
   المخرج: عقود مستوردة (legacy: لا تُتابع مهلها حتى يراجعها الموظف ويحدد حالتها الفعلية) وشركات، مع ملاحظات كل صف.
   قواعد التصحيح:
   - الخلايا التي حوّلها Excel إلى تاريخ كُتبت يوم/شهر فقرأها شهر/يوم: يُجرَّب التبديل أولاً ثم القراءة كما هي،
     ويُختار ما يجعل الإحالة قبل التوقيع والتوقيع في سنة السجل (±1)؛ وإلا يُعلَّم الصف للمراجعة.
   - النصوص يوم/شهر/سنة. كل حقل فيه خلل يُترك فارغاً ولا يُخمَّن، وتبقى قيمته الأصلية في «ملاحظات الاستيراد»:
     تاريخ غير مقروء (32/1/2025)، تواريخ غير متسقة، مبلغ بفواصل غير منتظمة، مدة مكتوبة نصاً، رقم عقد مكرر،
     أسلوب تعاقد غير معروف، رقم هاتف غير صحيح.
   - الصفوف المرقّمة الفارغة تُترك، والأوراق الأخرى (نسخ جزئية من الورقة الرئيسية) تُذكر ولا تُستورد. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.Importer = factory(root.Core);
})(typeof self !== 'undefined' ? self : this, function (C) {
  const toEn = s => String(s == null ? '' : s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
  const T = s => toEn(s).replace(/\s+/g, ' ').trim();
  /* تطبيع للمطابقة: الهمزات والتاء المربوطة والياء، وتأريخ = تاريخ */
  const RN = s => T(s).replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/تاْريخ|تاريخ/g, 'تاريخ');
  const COLS = [['no', /^رقم العقد/], ['title', /^اسم المشروع/], ['company', /^اسم الشركه|^الشركه/], ['amount', /^مبلغ الاحاله|^مبلغ العقد/], ['duration', /^مده العقد/],
    ['phone', /^رقم الهاتف|^الهاتف/], ['manager', /المدير المفوض/], ['awardDate', /^تاريخ الاحاله/], ['awardNo', /^رقم كتاب الاحاله/], ['signDate', /^تاريخ توقيع/],
    ['funding', /^التخصيص|^جهه التمويل/], ['beneficiary', /^الجهه المستفيده/], ['method', /^اسلوب التعاقد/], ['status', /^حاله العقد/], ['afforest', /^تشجير/]];
  const colOf = h => { const t = RN(h); for (const [k, re] of COLS) if (re.test(t)) return k; return null; };
  const cellV = c => c == null ? '' : c.v;
  const isEmpty = c => c == null || T(c.v) === '';

  /* الورقة الرئيسية: صف عناوين فيه «رقم العقد» و«اسم المشروع» في أول 10 صفوف، وأكثر الصفوف بيانات */
  function findTable(sheets) {
    const found = [];
    sheets.forEach((s, si) => {
      for (let r = 0; r < Math.min(10, s.rows.length); r++) {
        const map = {}; (s.rows[r] || []).forEach((c, i) => { const k = c && c.t === 's' ? colOf(c.v) : null; if (k && map[k] == null) map[k] = i; });
        if (map.no != null && map.title != null) {
          const data = s.rows.slice(r + 1).filter(row => row && (!isEmpty(row[map.title]) || !isEmpty(row[map.company])));
          found.push({ si, name: s.name, header: r, map, count: data.length }); break;
        }
      }
    });
    found.sort((a, b) => b.count - a.count);
    return { main: found[0] || null, others: found.slice(1) };
  }

  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => { const s = y + '-' + pad(m) + '-' + pad(d); const p = C.parseD(s); return p && C.fmtISO(p) === s ? s : null; };
  /* مرشحات التاريخ بالترتيب المفضل */
  function dateCands(c) {
    if (isEmpty(c)) return { cands: [] };
    if (c.t === 'd' || (c.t === 'n' && c.v > 30000 && c.v < 60000)) {
      const s = c.t === 'd' ? c.v : C.addDays('1899-12-30', Math.round(c.v)); const [y, m, d] = s.split('-').map(Number);
      const sw = d <= 12 ? iso(y, d, m) : null;
      return { cands: sw && sw !== s ? [{ v: sw, swapped: true }, { v: s }] : [{ v: s }], raw: s };
    }
    const t = T(c.v), m = /^(\d{1,2})\s*[\/\\.\-]\s*(\d{1,2})\s*[\/\\.\-]\s*(\d{4})$/.exec(t);
    if (m) { const v = iso(+m[3], +m[2], +m[1]); if (v) return { cands: [{ v }], raw: t }; }
    const m2 = /^(\d{4})\s*[\/\-]\s*(\d{1,2})\s*[\/\-]\s*(\d{1,2})$/.exec(t);
    if (m2) { const v = iso(+m2[1], +m2[2], +m2[3]); if (v) return { cands: [{ v }], raw: t }; }
    return { cands: [], bad: t };
  }
  function resolveDates(a, s, year) {
    const A = a.cands.length ? a.cands : [null], S = s.cands.length ? s.cands : [null];
    const ok = (x, y) => (!y || Math.abs(+y.v.slice(0, 4) - year) <= 1) && (!x || Math.abs(+x.v.slice(0, 4) - year) <= 2) && (!x || !y || (x.v <= y.v && C.diffDays(x.v, y.v) <= 540));
    for (const x of A) for (const y of S) if (ok(x, y)) return { award: x, sign: y, ok: true };
    return { award: A[0], sign: S[0], ok: false };
  }
  function parseAmount(c) {
    if (isEmpty(c)) return { v: '' };
    if (c.t === 'n') return { v: c.v };
    const t = T(c.v).replace(/[٬]/g, ','), digits = t.replace(/[,\s]/g, '');
    if (!/^\d+(\.\d+)?$/.test(digits)) return { v: '', bad: t };
    const regular = /^\d{1,3}(,\d{3})*(\.\d+)?$/.test(t) || /^\d+(\.\d+)?$/.test(t);
    return regular ? { v: +digits } : { v: '', bad: t, why: 'بفواصل غير منتظمة' };
  }
  function parseDuration(c) {
    if (isEmpty(c)) return { v: '' };
    if (c.t === 'n') return { v: c.v };
    const t = T(c.v);
    if (/^\d+(\.\d+)?$/.test(t)) return { v: +t };
    return { v: '', bad: t };   // «12 شهر» و«سنة واحدة»: المدة بالأيام في العقد، فلا تُحوَّل تخميناً
  }
  function phoneOf(c) {
    if (isEmpty(c)) return '';
    let s = c.t === 'n' ? String(Math.round(c.v)) : T(c.v).replace(/[\s\-]/g, '');
    if (/^7\d{9}$/.test(s)) s = '0' + s;
    return /^07\d{9}$/.test(s) ? s : '';   // رقم غير صحيح الطول أو الصيغة يُترك
  }
  function methodOf(v) {
    const t = RN(v); if (!t) return { method: '' };
    if (/مناقصه|مناقضه/.test(t)) return { method: 'open', tenderNo: T(v) };
    if (/دعوه/.test(t)) return { method: 'direct_inv' };
    if (/محدوده/.test(t)) return { method: 'limited' };
    if (/^عقد (اشراف|استشار|خدمات)/.test(t)) return { method: '' };   // صيغة عقد لا أسلوب تعاقد
    if (/تعاقد/.test(t)) return { method: 'direct' };
    return { method: '', note: 'أسلوب التعاقد في السجل «' + T(v) + '» غير معروف — تُرك فارغاً' };
  }
  /* صيغة العقد من عمود الأسلوب («عقد اشراف»، «عقد خدمات») أو من اسم المشروع. ما لا يُعرف يبقى عقد مقاولة */
  function typeOf(title, methodCell) {
    const m = RN(methodCell), t = RN(title);
    if (/عقد اشراف/.test(m)) return { type: 'supervision', from: 'أسلوب التعاقد' };
    if (/عقد استشار/.test(m)) return { type: 'consult', from: 'أسلوب التعاقد' };
    if (/عقد خدمات/.test(m)) return { type: 'services', from: 'أسلوب التعاقد' };
    if (/(^|\s)(ب?الاشراف|اشراف)(\s|$)/.test(t)) return { type: 'supervision', from: 'اسم المشروع' };
    if (/^(اعداد|اعاده|تدقيق|اجراء|اعمال مسح|تقديم)/.test(t) && /خدمات (ال)?استشاري|دراس|تصاميم|تحريات|مسح|مسوحات/.test(t)) return { type: 'consult', from: 'اسم المشروع' };
    if (/^(تنظيف|تنضيف)|خدمات (التنظيف|الحراسه)/.test(t)) return { type: 'services', from: 'اسم المشروع' };
    if (/^تجهيز/.test(t) && !/نصب|انشاء|تنفيذ/.test(t)) return { type: 'supply', from: 'اسم المشروع' };
    return { type: 'works' };
  }
  /* مفتاح الشركة: دون «شركة» والمسافات والهمزات */
  const companyKey = s => RN(s).replace(/^شركه\s+/, '').replace(/\s*\+\s*/g, '+').replace(/[\s.،,\-–_()]/g, '');
  const yearOf = (fileName, rows) => { const m = String(fileName || '').match(/20\d\d/g); return m ? +m[m.length - 1] : null; };

  function parseBook(sheets, fileName, opts) {
    const o = opts || {}, R = o.rules || C.RULES_DEFAULT, tbl = findTable(sheets);
    if (!tbl.main) return { error: 'لم يُعثر على جدول فيه «رقم العقد» و«اسم المشروع»', fileName };
    const sh = sheets[tbl.main.si], M = tbl.main.map, get = (row, k) => M[k] == null ? null : row[M[k]];
    let year = o.year || yearOf(fileName);
    const out = { fileName, sheet: sh.name, year: null, contracts: [], companies: {}, skipped: 0, swapped: 0, issues: 0, others: tbl.others.map(x => x.name + ' (' + x.count + ' صفاً)'), columns: Object.keys(M) };
    const rows = sh.rows.slice(tbl.main.header + 1);
    if (!year) { const ys = {}; rows.forEach(r => { const d = dateCands(get(r || [], 'signDate')).cands[0]; if (d) ys[d.v.slice(0, 4)] = (ys[d.v.slice(0, 4)] || 0) + 1; }); year = +(Object.entries(ys).sort((a, b) => b[1] - a[1])[0] || [0])[0] || new Date().getFullYear(); }
    out.year = year;
    const seen = {};
    rows.forEach((row, i) => {
      row = row || []; const rowNo = tbl.main.header + 2 + i;
      const title = T(cellV(get(row, 'title'))), company = T(cellV(get(row, 'company')));
      if (!title && !company) { if (!isEmpty(get(row, 'no'))) out.skipped++; return; }
      const notes = [], fix = [];
      let no = T(cellV(get(row, 'no'))); if (/^\d+(\.0+)?$/.test(no)) no = String(parseInt(no, 10));
      let noOk = true;
      if (!no) { no = 'ص' + rowNo; noOk = false; notes.push('لا رقم عقد في السجل'); }
      let key = year + '#' + no; if (seen[key]) { notes.push('رقم العقد ' + no + ' مكرر في السجل (الصف ' + seen[key] + ') — تُرك فارغاً'); key += '#' + rowNo; noOk = false; } else seen[key] = rowNo;
      const a = dateCands(get(row, 'awardDate')), s = dateCands(get(row, 'signDate'));
      if (a.bad) notes.push('تاريخ الإحالة غير مقروء في السجل: «' + a.bad + '»');
      if (s.bad) notes.push('تاريخ التوقيع غير مقروء في السجل: «' + s.bad + '»');
      const rd = resolveDates(a, s, year);
      if (rd.award && rd.award.swapped) { fix.push('تاريخ الإحالة: صُحّح تبديل اليوم والشهر (' + a.raw + ' ← ' + rd.award.v + ')'); out.swapped++; }
      if (rd.sign && rd.sign.swapped) { fix.push('تاريخ التوقيع: صُحّح تبديل اليوم والشهر (' + s.raw + ' ← ' + rd.sign.v + ')'); out.swapped++; }
      if (!rd.ok) { notes.push('التواريخ غير متسقة في السجل (الإحالة «' + (a.raw || '—') + '»، التوقيع «' + (s.raw || '—') + '») — تُركا فارغين'); rd.award = rd.sign = null; }
      const am = parseAmount(get(row, 'amount')), du = parseDuration(get(row, 'duration'));
      if (am.bad) notes.push('مبلغ ' + (am.why || 'غير مقروء') + ' في السجل: «' + am.bad + '» — تُرك فارغاً');
      else if (am.v === '') notes.push('لا مبلغ في السجل');
      if (du.bad) notes.push('المدة في السجل «' + du.bad + '» ليست عدد أيام — تُركت فارغة');
      const mt = methodOf(cellV(get(row, 'method'))); if (mt.note) notes.push(mt.note);
      const ty = typeOf(title, cellV(get(row, 'method'))); if (ty.from) fix.push('صيغة العقد: ' + C.CONTRACT_TYPES[ty.type] + ' (من ' + ty.from + ') — تُؤكَّد عند المراجعة');
      const st = T(cellV(get(row, 'status'))); if (st) notes.push('حالة العقد في السجل: ' + st);
      const ck = company ? companyKey(company) : '';
      if (ck) {
        const p = out.companies[ck] = out.companies[ck] || { key: ck, names: {}, phones: [], managers: [], jv: /\+/.test(company) };
        p.names[company] = (p.names[company] || 0) + 1;
        const ph = phoneOf(get(row, 'phone')), mg = T(cellV(get(row, 'manager')));
        if (ph && !p.phones.includes(ph)) p.phones.push(ph); if (mg && !p.managers.some(m => RN(m) === RN(mg))) p.managers.push(mg);
      } else notes.push('لا اسم شركة في السجل');
      const c = {
        id: 'imp-' + key.replace(/#/g, '-'), legacy: true, status: 'pending', fileNo: '', title: title || '(بلا اسم مشروع)', contractNo: noOk ? no + '/' + year : '',
        supplierKey: ck, supplierName: company, buyer: 'ديوان محافظة الأنبار', type: ty.type, method: mt.method, startBasis: '', conditions: '',
        amount: am.v, duration: du.v, award: { date: rd.award ? rd.award.v : '', letterNo: T(cellV(get(row, 'awardNo'))), tenderNo: mt.tenderNo || '' }, signDate: rd.sign ? rd.sign.v : '',
        funding: T(cellV(get(row, 'funding'))), beneficiary: T(cellV(get(row, 'beneficiary'))), afforest: !!T(cellV(get(row, 'afforest'))),
        source: { key, year, no, file: fileName, sheet: sh.name, row: rowNo }, importNotes: notes, importFixes: fix,
        penaltyPct: '', overheadPct: '', maintenanceMonths: '', special: {}, guarantees: [], amendments: [], history: [], deadlines: [], notes: ''
      };
      c.framework = C.suggestFramework(c, R) || '';
      if (notes.length) out.issues++;
      out.contracts.push(c);
    });
    return out;
  }

  /* الدمج في البيانات: العقد يُطابق بمفتاح المصدر (السنة + رقم العقد). المستورد غير المراجَع يُحدَّث، والمراجَع لا يُمس.
     الشركة تُطابق بمفتاح الاسم المطبَّع؛ الموجودة تُضاف إليها الهواتف والمدراء الجدد فقط. */
  function mergeInto(DB, parsed, now) {
    const t = now || Date.now(), res = { added: 0, updated: 0, kept: 0, partiesAdded: 0, partiesUpdated: 0 };
    const pByKey = {}; DB.parties.forEach(p => { if (p.role === 'supplier') { pByKey[p.key || companyKey(p.name)] = p; (p.mergedKeys || []).forEach(k => { pByKey[k] = p; }); } });   // الأسماء المدموجة تبقى للشركة الباقية
    for (const book of [].concat(parsed)) {
      for (const [k, cp] of Object.entries(book.companies)) {
        const name = Object.entries(cp.names).sort((a, b) => b[1] - a[1])[0][0];
        let p = pByKey[k];
        if (!p) { p = pByKey[k] = { id: 'co-' + C.uid(), updated: t, key: k, name, role: 'supplier', phone: cp.phones.join(' ، '), phones: cp.phones.slice(), manager: cp.managers.join(' ، '), managers: cp.managers.slice(), jv: cp.jv, aliases: Object.keys(cp.names).filter(n => n !== name), imported: true }; DB.parties.push(p); res.partiesAdded++; }
        else {
          let ch = false; p.key = p.key || k;
          for (const ph of cp.phones) if (!(p.phones = p.phones || []).includes(ph)) { p.phones.push(ph); ch = true; }
          for (const mg of cp.managers) if (!(p.managers = p.managers || []).some(m => RN(m) === RN(mg))) { p.managers.push(mg); ch = true; }
          for (const n of Object.keys(cp.names)) if (n !== p.name && !(p.aliases = p.aliases || []).includes(n)) { p.aliases.push(n); ch = true; }
          if (ch) { p.phone = p.phones.join(' ، '); p.manager = p.managers.join(' ، '); p.updated = t; res.partiesUpdated++; }
        }
      }
      const byKey = {}; DB.records.forEach(r => { if (r.source && r.source.key) byKey[r.source.key] = r; });
      for (const c0 of book.contracts) {
        const c = JSON.parse(JSON.stringify(c0)); c.supplierId = c.supplierKey ? (pByKey[c.supplierKey] || {}).id || '' : ''; delete c.supplierKey; c.updated = t;
        const ex = byKey[c.source.key];
        if (!ex) { DB.records.push(c); byKey[c.source.key] = c; res.added++; }
        else if (ex.legacy) { const keep = { id: ex.id, notes: ex.notes, deadlines: ex.deadlines, guarantees: ex.guarantees, amendments: ex.amendments, fileNo: ex.fileNo }; Object.assign(ex, c, keep); res.updated++; }
        else res.kept++;
      }
    }
    return res;
  }
  return { parseBook, mergeInto, typeOf, companyKey, dateCands, resolveDates, parseAmount, parseDuration, findTable, RN };
});
