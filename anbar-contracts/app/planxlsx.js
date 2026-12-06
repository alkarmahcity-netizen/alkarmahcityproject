'use strict';
/* استيراد ملف التخطيط (نسب الإنجاز) الذي يعدّه قسم الشؤون الهندسية: ورقة «Projects» وورقة «منافذ حدودية +اعادة استقرار» وأمثالهما.
   المدخل: أوراق الملف صفوفاً من الخلايا { t, v } (xlsx-read.js). المخرج: صف لكل عقد فيه (رقم العقد أو الشركة)،
   بالإنجاز الفني والمخطط والمالي والانحراف وحالة المشروع ونوعها (منجز / مستمر / متوقف / متلكئ / فسخ / سحب) ومدة التوقف والتواريخ.
   المطابقة مع ملفات العقود في link.js (رقم العقد والشركة واسم المشروع)، والتطبيق في الصفحة بعد المعاينة:
   الخلية الفارغة لا تمسح قيمة مسجّلة، وتغيير الحالة لا يُنفَّذ إلا لما يُحدَّد في المعاينة. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.PlanXlsx = factory(root.Core);
})(typeof self !== 'undefined' ? self : this, function (C) {
  const toEn = s => String(s == null ? '' : s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
  const T = s => toEn(s).replace(/\s+/g, ' ').trim();
  const RN = s => T(s).replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  /* أعمدة الملف: أول عمود يطابق كل مفتاح (ورقة Projects تكرر بعض العناوين في آخرها) */
  const COLS = [['contractNo', /^رقم العقد$/], ['contractDate', /^تاريخ العقد$/], ['start', /^تاريخ المباشره$/], ['end', /^تاريخ الانجاز$/], ['status', /^حاله المشروع$/],
    ['name', /^اسم المشروع$/], ['contractor', /^اسم الشركه$/], ['dur', /^مده (التنفيذ|العقد)$/], ['extra', /^(المدد|المده) الاضافيه$/],
    ['amount', /^(الكلفه الكليه|مبلغ العقد)( \(مبلغ العقد\))?$/], ['amountAfter', /^مبلغ العقد بعد/], ['actualPct', /^نسبه الانجا[زر] ?(الفني|المادي|الفعلي)/], ['planPct', /^نسبه الانجاز المخطط/],
    ['devPct', /^نسبه الانحراف/], ['finPct', /^نسبه الانجا[زر] ?المالي/], ['spent', /^(المصروف التراكمي للعقد|المصروف|مجموع المصروف الكلي)$/], ['raised', /^(السلف المرفوعه|المرفوع|مجموع المرفوع|المرفوع الكلي)$/], ['paidAdv', /^السلف المصروفه$/], ['district', /^القضاء$/], ['committee', /^موقف المادي للجان/],
    ['engineer', /^المهندس المقيم$/], ['stopDays', /^مده التوقف/], ['notes', /^(الاجراءات المتخذه|ملاحظات|الملاحظات)/], ['fund', /^(نوع التمويل|اسم الخطه)$/]];
  const colOf = h => { const t = RN(h).replace(/\(%\)|%/g, '').replace(/\s+/g, ' ').trim(); for (const [k, re] of COLS) if (re.test(t)) return k; return null; };
  const val = c => c == null ? '' : c.v;
  const txt = c => T(val(c));

  /* نسبة: 0.85 أو 85 أو «85%» ← 85 */
  function pct(c) {
    if (c == null || val(c) === '') return null;
    const s = T(val(c)), m = /^(-?\d+(?:\.\d+)?)\s*%?$/.exec(s); if (!m) return null;
    let x = +m[1]; if (!/%/.test(s) && Math.abs(x) <= 1.5 && (c.t === 'n' || /\./.test(m[1]))) x *= 100;   // Excel يخزن النسبة كسراً: 0.85 = 85٪
    return Math.round(x * 100) / 100;
  }
  const pad = n => String(n).padStart(2, '0');
  /* تاريخ: خلية تاريخ، أو نص يوم/شهر/سنة أو سنة/شهر/يوم. غير ذلك يُعاد نصاً في note */
  function date(c) {
    if (c == null || val(c) === '') return { d: '' };
    if (c.t === 'd') return { d: String(c.v).slice(0, 10) };
    const s = T(val(c)); let m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s);
    if (m && +m[2] <= 12 && +m[1] <= 31) return { d: m[3] + '-' + pad(m[2]) + '-' + pad(m[1]) };
    m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/.exec(s); if (m && +m[2] <= 12) return { d: m[1] + '-' + pad(m[2]) + '-' + pad(m[3]) };
    return { d: '', note: s };
  }
  const numV = c => { if (c == null || val(c) === '') return null; const x = +T(val(c)).replace(/,/g, ''); return isFinite(x) ? x : null; };
  /* حالة المشروع في ملف التخطيط ← نوعها */
  function kindOf(s) {
    const t = RN(s); if (!t) return '';
    if (/سحب/.test(t)) return 'withdrawn';
    if (/فسخ|انهاء/.test(t)) return /منجز/.test(t) ? 'terminatedDone' : 'terminated';
    if (/منجز/.test(t)) return 'done';
    if (/متلكي|متلكئ/.test(t)) return 'lagging';
    if (/متوقف/.test(t)) return 'stopped';
    if (/مستمر/.test(t)) return 'running';
    return '';
  }
  const KIND_LABEL = { done: 'منجز', running: 'مستمر', stopped: 'متوقف', lagging: 'متلكئ', terminated: 'فسخ عقد', terminatedDone: 'فسخ عقد (منجز)', withdrawn: 'سحب عمل' };

  /* جداول الملف: كل ورقة فيها صف عناوين (في أول 40 صفاً) يضم «رقم العقد» و«اسم المشروع» ونسبة إنجاز */
  function tables(sheets) {
    const out = [];
    (sheets || []).forEach(s => {
      for (let r = 0; r < Math.min(40, s.rows.length); r++) {
        const map = {}; (s.rows[r] || []).forEach((c, i) => { const k = c && c.t === 's' ? colOf(c.v) : null; if (k && map[k] == null) map[k] = i; });
        if (map.contractNo != null && map.name != null && (map.actualPct != null || map.planPct != null)) { out.push({ sheet: s.name, header: r, map, rows: s.rows }); break; }
      }
    });
    return out;
  }
  function parse(sheets, fileName) {
    const vis = (sheets || []).filter(s => !s.hidden), T0 = tables(vis.length ? vis : sheets);
    if (!T0.length) return { error: 'لم يُعثر في الملف على جدول فيه «رقم العقد» و«اسم المشروع» ونسبة الإنجاز (مثل ورقة Projects في ملف نسب الإنجاز)' };
    const projects = [];
    T0.forEach(tb => {
      const M = tb.map, g = (row, k) => M[k] == null ? null : row[M[k]];
      for (let r = tb.header + 1; r < tb.rows.length; r++) {
        const row = tb.rows[r] || [], no = txt(g(row, 'contractNo')), co = txt(g(row, 'contractor')), name = txt(g(row, 'name'));
        if (!name || (!no && !co)) continue;   // صفوف المشاريع والمكونات دون عقد
        const cd = date(g(row, 'contractDate')), st = date(g(row, 'start')), en = date(g(row, 'end')), status = txt(g(row, 'status'));
        const a = pct(g(row, 'actualPct')), pl = pct(g(row, 'planPct')), dv = pct(g(row, 'devPct'));
        projects.push({
          fileNo: tb.sheet + '!' + (r + 1), sheet: tb.sheet, row: r + 1, name, contractor: co, contractNo: no, year: cd.d ? cd.d.slice(0, 4) : (/^\d{4}$/.test(txt(g(row, 'contractDate'))) ? txt(g(row, 'contractDate')) : ''),
          contractDate: cd.d, start: st.d, end: en.d, endNote: en.note || '', status, kind: kindOf(status), dur: numV(g(row, 'dur')), extra: numV(g(row, 'extra')),
          amount: numV(g(row, 'amountAfter')) || numV(g(row, 'amount')), actualPct: a, planPct: pl, devPct: dv != null ? dv : a != null && pl != null ? Math.round((pl - a) * 100) / 100 : null,
          finPct: pct(g(row, 'finPct')), spent: numV(g(row, 'spent')) != null ? numV(g(row, 'spent')) : numV(g(row, 'paidAdv')),   // «المصروف» فارغ في ورقة المنافذ: «السلف المصروفة»
           raised: numV(g(row, 'raised')), hasRaised: M.raised != null, district: txt(g(row, 'district')), committee: txt(g(row, 'committee')), engineer: txt(g(row, 'engineer')),
          stopDays: numV(g(row, 'stopDays')), notes: txt(g(row, 'notes')), fund: txt(g(row, 'fund'))
        });
      }
    });
    return { fileName, sheets: T0.map(t => ({ name: t.sheet, header: t.header + 1 })), projects };
  }

  /* اقتراح الحالة: من حالة العقد في البرنامج وحالة المشروع في ملف التخطيط.
     النتيجة { to, data, label } لانتقال مسموح، أو { note } لما يحتاج إجراءً يدوياً */
  /* منجز ومسدَّد بالكامل: المصروف الكلي = المرفوع الكلي = مبلغ العقد (بعد أوامر التغيير إن وُجد). فرق دينار واحد مقبول للتقريب.
     الورقة التي لا عمود «مرفوع» فيها (Projects) يكفيها المصروف = مبلغ العقد */
  function paidFull(p) {
    const A = C.num(p.amount), sp = C.num(p.spent), eq = (x, y) => Math.abs(x - y) <= 1;
    if (!(A > 0) || !(sp > 0) || !eq(sp, A)) return false;
    return p.hasRaised ? C.num(p.raised) > 0 && eq(C.num(p.raised), A) : true;
  }
  function proposal(c, p, today) {
    const st = c.status, k = p.kind, T = today || C.todayISO();
    if (!k) return null;
    const live = ['active', 'stopped', 'lagging'].includes(st);
    const SN = p.srcName || 'ملف التخطيط', src = SN + ' (' + p.sheet + '، الصف ' + p.row + ')';
    const full = k === 'done' && paidFull(p);
    /* الترحيل التلقائي إلى «مستلم أولياً»: يبقى القبول النهائي والإغلاق للتدقيق */
    if (full && (live || c.legacy)) {
      const d = p.end || T, money = 'المصروف ' + C.num(p.spent).toLocaleString('en') + (p.hasRaised ? ' = المرفوع ' + C.num(p.raised).toLocaleString('en') : '') + ' = مبلغ العقد ' + C.num(p.amount).toLocaleString('en');
      return { to: 'prelim', auto: true, legacy: !!c.legacy, data: { docNo: 'حسب ' + src, docDate: d, prelimDate: d, note: 'منجز ومسدَّد بالكامل حسب ' + SN + ': ' + money + (p.end ? '' : ' — تاريخ الإنجاز غير مذكور، فسُجّل تاريخ الاستيراد') },
        label: 'مستلم أولياً (منجز ومسدَّد بالكامل' + (p.end ? '، بتاريخ الإنجاز ' + p.end : '، بتاريخ الاستيراد') + ') — النهائي والإغلاق للتدقيق' };
    }
    if (c.legacy) return null;
    if ((k === 'done') && live) return p.end ? { to: 'prelim', unchecked: true, data: { docNo: 'حسب ' + src, docDate: p.end, note: 'الإنجاز في ملف التخطيط: ' + p.status }, label: 'مستلم أولياً بتاريخ الإنجاز ' + p.end + ' (المصروف لا يساوي ' + (p.hasRaised ? 'المرفوع و' : '') + 'مبلغ العقد: تحقق قبل التحديد)' } : { note: 'منجز في ملف التخطيط دون تساوي المصروف ' + (p.hasRaised ? 'والمرفوع ' : '') + 'ومبلغ العقد، ودون تاريخ إنجاز: سجّل الاستلام الأولي يدوياً' };
    if (k === 'stopped' && st === 'active') { const d = p.stopDays > 0 ? C.addDays(T, -Math.round(p.stopDays)) : T; return { to: 'stopped', data: { docNo: 'حسب ' + src, docDate: d, reason: p.notes || 'متوقف في ملف التخطيط' }, label: 'متوقف' + (p.stopDays > 0 ? ' منذ ' + d + ' (' + p.stopDays + ' يوماً)' : '') }; }
    if (k === 'lagging' && st === 'active') return { to: 'lagging', data: { deviation: p.devPct != null ? String(p.devPct) : '', docNo: 'حسب ' + src, docDate: T }, label: 'متلكئ' + (p.devPct != null ? ' (الانحراف ' + p.devPct + '٪)' : '') };
    if (k === 'running' && (st === 'stopped' || st === 'lagging')) return { to: 'active', data: { docNo: 'حسب ' + src, docDate: T, reason: 'مستمر في ملف التخطيط' }, label: 'نافذ (مستمر)' };
    if ((k === 'terminated' || k === 'terminatedDone') && live) return { note: 'فسخ عقد في ملف التخطيط: انقل الحالة إلى «منهى» يدوياً بنوع الإنهاء ورقم الأمر' };
    if (k === 'withdrawn' && live) return { note: 'سحب عمل في ملف التخطيط: انقل الحالة إلى «مسحوب» يدوياً برقم قرار السحب' };
    return null;
  }
  /* ما يُحفظ في العقد من ملف التخطيط */
  const PKEYS = ['actualPct', 'planPct', 'devPct', 'finPct', 'raised', 'status', 'kind', 'committee', 'stopDays', 'extra', 'start', 'end', 'endNote', 'spent', 'amount', 'engineer', 'notes', 'district', 'sheet', 'row', 'name', 'contractNo', 'contractor'];
  function snapshot(p) { const o = {}; PKEYS.forEach(k => { if (p[k] != null && p[k] !== '') o[k] = p[k]; }); return o; }
  const same = (a, b) => { const x = Object.assign({}, a), y = Object.assign({}, b); ['at', 'file', 'how'].forEach(k => { delete x[k]; delete y[k]; }); return JSON.stringify(x) === JSON.stringify(y); };
  return { parse, tables, proposal, paidFull, snapshot, same, kindOf, pct, date, KIND_LABEL };
});
