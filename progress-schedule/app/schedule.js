/* محرك الحساب لبرنامج جداول تقدم العمل.
   - التواريخ تُخزَّن نصاً "YYYY-MM-DD" وتُحسب داخلياً بالأيام (عدد صحيح منذ 1970، توقيت UTC فلا تتأثر بالتوقيت الصيفي).
   - مدة الفقرة بالأيام التقويمية شاملة يوم البداية: النهاية = البداية + المدة - 1 (المدة 0 = حدث رئيسي).
   - التوقف قاطع: أيامه لا يُعمل فيها. الفقرة التي تعبر التوقف تتمدد بعدد أيامه، والتي تبدأ داخله تبدأ بعد انتهائه،
     وكل فقرة تبدأ بعد بداية التوقف تزحف بعدد أيامه (يبقى الجدول الأصلي كما أُدخل).
   - الوزن = مبلغ الفقرة ÷ مجموع مبالغ الفقرات (أو مبلغ العقد حسب الإعداد)، والتوزيع خطي على أيام العمل الفعلية لكل فقرة.
   يعمل في الواجهة وفي node (للاختبارات). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sched = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DAY = 86400000;
  const MONTHS = ['كانون2', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين1', 'تشرين2', 'كانون1'];
  /* اللغة وأسماء الأشهر وبداية الأسبوع (getUTCDay: السبت 6) والمنازل العشرية للعملة — تضبطها الواجهة */
  const LOC = { lang: 'ar', months: MONTHS, weekStart: 6, dec: 0 };
  const setLocale = o => Object.assign(LOC, o || {});
  const EN = () => LOC.lang === 'en';

  function toDay(s) {
    if (s == null || s === '') return null;
    if (typeof s === 'number') return Math.floor(s);
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s).trim());
    if (m) return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY);
    const d = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(String(s).trim());   // يوم/شهر/سنة
    if (d) return Math.round(Date.UTC(+d[3], +d[2] - 1, +d[1]) / DAY);
    return null;
  }
  function fromDay(n) {
    if (n == null || !isFinite(n)) return '';
    const d = new Date(n * DAY);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  function fmtDate(n) {
    if (n == null || !isFinite(n)) return '';
    const d = new Date(n * DAY);
    return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear();
  }
  const ymd = n => { const d = new Date(n * DAY); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() }; };
  const monthStart = (y, m) => Math.round(Date.UTC(y, m, 1) / DAY);
  const num = v => { const x = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; };

  /* التوقفات بصيغة أيام، مرتبة ومدمجة عند التداخل (للعدّ)، مع الإبقاء على علامة الترحيل لكل توقف */
  function normStops(stops) {
    // التوقف قاطع لكل الأعمال ويرحّل كل الفقرات التي تبدأ بعد بدايته (دائماً)
    // التوقف لا يُعتمد إلا بذكر سببه: المدخل بلا سبب يبقى «معلّقاً» (pending) ولا يدخل في الحساب
    const all = (stops || []).map((s, i) => ({ a: toDay(s.from), b: toDay(s.to), i, why: String((s && s.reason) || '').trim() }))
      .filter(s => s.a != null && s.b != null && s.b >= s.a);
    const pending = all.filter(s => !s.why);
    const list = all.filter(s => s.why).sort((x, y) => x.a - y.a);
    const merged = [];
    for (const s of list) {
      const last = merged[merged.length - 1];
      if (last && s.a <= last.b + 1) last.b = Math.max(last.b, s.b);
      else merged.push({ a: s.a, b: s.b });
    }
    return { list, merged, pending };
  }
  const inStop = (d, merged) => { for (const s of merged) { if (d < s.a) return null; if (d <= s.b) return s; } return null; };
  /* عدد أيام العمل (غير المتوقفة) في المدى [a,b] */
  function workDays(a, b, merged) {
    if (b < a) return 0;
    let n = b - a + 1;
    for (const s of merged) { const x = Math.max(a, s.a), y = Math.min(b, s.b); if (y >= x) n -= (y - x + 1); }
    return n;
  }
  /* اليوم الذي تنتهي فيه n يوم عمل بدءاً من a (a يوم عمل) */
  function addWork(a, n, merged) {
    let d = a, left = n;
    while (left > 0) {
      const s = inStop(d, merged);
      if (s) { d = s.b + 1; continue; }
      // أقرب توقف بعد d
      let next = null;
      for (const t of merged) if (t.a > d) { next = t; break; }
      const room = next ? next.a - d : Infinity;
      if (left <= room) return d + left - 1;
      left -= room; d = next.b + 1;
    }
    return d - 1;
  }
  /* بداية الفقرة بعد ترحيل التوقفات (المدخلة على الجدول الأصلي) */
  function shiftStart(d, st) {
    let cur = d;
    for (const s of st.list) if (cur >= s.a) cur += (s.b - s.a + 1);
    let s;
    while ((s = inStop(cur, st.merged))) cur = s.b + 1;
    return cur;
  }

  /* أجزاء العمل الفعلية للمدى [a,b] بعد قطع أيام التوقف (لرسم الشريط مقطوعاً) */
  function segments(a, b, merged) {
    const out = []; let cur = a;
    for (const s of merged) {
      if (s.b < cur) continue;
      if (s.a > b) break;
      if (s.a > cur) out.push([cur, s.a - 1]);
      cur = s.b + 1;
    }
    if (cur <= b) out.push([cur, b]);
    return out;
  }

  /* أنواع قيود التواريخ */
  const CONS = {
    SNET: 'لا تبدأ قبل', SNLT: 'لا تبدأ بعد', FNET: 'لا تنتهي قبل', FNLT: 'لا تنتهي بعد', MSO: 'تبدأ في', MFO: 'تنتهي في'
  };
  const CONS_EN = { SNET: 'Start no earlier than', SNLT: 'Start no later than', FNET: 'Finish no earlier than', FNLT: 'Finish no later than', MSO: 'Must start on', MFO: 'Must finish on' };
  const consName = k => (EN() ? CONS_EN : CONS)[k];
  const consText = c => (c && CONS[c.type] && toDay(c.date) != null ? consName(c.type) + ' ' + fmtDate(toDay(c.date)) : '');
  /* «لا تبدأ قبل 01/03/2026» أو «SNET 2026-03-01» ← قيد */
  function parseCons(text) {
    const s = String(text || '').replace(/\s+/g, ' ').trim(); if (!s) return null;
    const m = /(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}|\d{4}-\d{1,2}-\d{1,2})/.exec(s);
    const d = m ? toDay(m[1]) : null; if (d == null) return undefined;
    const head = s.replace(m[1], '').trim().replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').toUpperCase();
    for (const [k, v] of Object.entries(CONS)) if (head === k || head === v.replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي') || head === CONS_EN[k].toUpperCase()) return { type: k, date: fromDay(d) };
    return undefined;
  }

  /* الترقيم الآلي والهيكل: كل فقرة لها level (0 = مجموعة رئيسية...). المجموعة = فقرة تليها فقرات بمستوى أعمق */
  function structure(tasks) {
    const out = tasks.map((t, i) => ({ t, i, level: Math.max(0, t.level | 0), parent: -1, children: [] }));
    const stack = [];
    for (const r of out) {
      while (stack.length && stack[stack.length - 1].level >= r.level) stack.pop();
      // لا يُسمح بقفزة أكثر من مستوى
      if (r.level > (stack.length ? stack[stack.length - 1].level + 1 : 0)) r.level = stack.length ? stack[stack.length - 1].level + 1 : 0;
      if (stack.length) { r.parent = stack[stack.length - 1].i; out[r.parent].children.push(r.i); }
      stack.push(r);
    }
    const counters = [];
    for (const r of out) {
      counters.length = r.level + 1;
      counters[r.level] = (counters[r.level] || 0) + 1;
      r.code = counters.slice(0, r.level + 1).map(x => x || 1).join('.');
      r.group = r.children.length > 0;
    }
    return out;
  }

  function contractInfo(p, st) {
    const start = toDay(p.startDate);
    const orig = num(p.duration);
    const exts = (p.extensions || []).filter(e => num(e.days));
    const extDays = exts.reduce((a, e) => a + num(e.days), 0);
    const stopDays = st.merged.reduce((a, s) => a + (s.b - s.a + 1), 0);
    const total = orig + extDays;
    let end = null, endBase = null, endOrig = null;
    if (start != null && total > 0) {
      const off = p.countStartDay ? -1 : 0;   // افتراضياً: تاريخ الانتهاء = المباشرة + المدة (كما في الكتب الرسمية)
      endOrig = start + orig + off;
      endBase = start + total + off;
      // أيام التوقف تضاف الى المدة (فقط التوقفات الواقعة بعد المباشرة وقبل الانتهاء الجاري)
      end = endBase;
      for (const s of st.merged) if (s.a >= start && s.a <= end) end += (s.b - s.a + 1);
    }
    const parts = [String(orig)];
    exts.forEach((e, i) => parts.push(num(e.days) + ' (' + (e.label || ((EN() ? 'Ext. ' : 'مدة ') + (i + 1))) + ')'));
    const stopIn = start == null ? 0 : st.merged.filter(s => s.a >= start).reduce((a, s) => a + (s.b - s.a + 1), 0);
    if (stopIn) parts.push(stopIn + (EN() ? ' (suspension)' : ' (توقف)'));
    const grand = total + stopIn;
    return { start, orig, extDays, stopDays: stopIn, allStopDays: stopDays, total: grand, end, endBase, endOrig,
      formula: (parts.length > 1 ? parts.join(' + ') + ' = ' : '') + grand + (EN() ? ' days' : ' يوماً') };
  }

  /* تقويم العمل: أيام الأسبوع (حسب getUTCDay: الأحد 0 … السبت 6) والعطل الرسمية.
     عند تفعيله تُحسب مدد الفقرات والتأخير بأيام العمل، ولا تؤثر العطل في مدة العقد (أيام تقويمية) */
  const dowOf = d => (((d % 7) + 7) % 7 + 4) % 7;   // 1/1/1970 خميس
  function calendarOf(p, st) {
    const c = (p && p.calendar) || {};
    let wk = Array.isArray(c.work) && c.work.length === 7 ? c.work.map(Boolean) : [true, true, true, true, true, false, true];
    if (!wk.some(Boolean)) wk = [true, true, true, true, true, true, true];
    const on = !!c.on;
    const hol = new Map();
    if (on) for (const h of c.holidays || []) { const a = toDay(h.date), b = h.to ? toDay(h.to) : a; if (a != null && b != null) for (let d = a; d <= b && d - a < 60; d++) hol.set(d, h.name || ''); }
    const nonWork = d => on && (!wk[dowOf(d)] || hol.has(d));
    const off = d => !!inStop(d, st.merged) || nonWork(d);
    return { on, wk, hol, nonWork, off };
  }

  /* الحساب الكامل للمشروع */
  function compute(p) {
    const tasks = p.tasks || [];
    const st = normStops(p.stops);
    const S = structure(tasks);
    const rows = S.map(r => ({ ...r, amount: 0, weight: 0, start: null, end: null, dur: 0, work: 0, baseStart: null, shifted: false, stretched: 0, actual: 0, milestone: false }));
    /* الفقرات الطرفية: الجدولة بالأيام الفعلية للعمل (أيام التوقف لا تُعد)، مثل بريمافيرا:
       - فقرة بلا علاقات: تبدأ من تاريخها المدخل (مع زحف التوقفات).
       - فقرة لها فقرات سابقة: بدايتها تُحسب من العلاقات (FS/SS/FF/SF مع التأخير lag بأيام العمل) والتاريخ المدخل لا يُعتمد.
       الحساب بفهرس أيام العمل: w(d) = عدد أيام العمل من مرجع ثابت، فتصبح العلاقات جمعاً وطرحاً. */
    const byId = new Map();
    rows.forEach(r => { if (r.t && r.t.id != null) byId.set(r.t.id, r); });
    let ref = null;
    for (const r of rows) { const d = toDay(r.t.start); if (d != null) ref = ref == null ? d : Math.min(ref, d); }
    for (const x of st.merged) ref = ref == null ? x.a : Math.min(ref, x.a);
    if (toDay(p.startDate) != null) ref = ref == null ? toDay(p.startDate) : Math.min(ref, toDay(p.startDate));
    const T0 = (ref == null ? 0 : ref) - 3000;
    // فهرس أيام العمل (تُستبعد أيام التوقف، وأيام العطل عند تفعيل التقويم): cum[k] = عدد أيام العمل في [T0, T0+k-1]
    const cal = calendarOf(p, st);
    const cum = [0], days = [];
    const grow = k => { while (cum.length - 1 <= k) { const j = cum.length - 1, d = T0 + j, w = !cal.off(d); cum.push(cum[j] + (w ? 1 : 0)); if (w) days.push(d); } };
    const W = d => { const k = d - T0; if (k < 0) return k; grow(k); return cum[k + 1] - 1; };   // يوم العمل d ← ترتيبه؛ يوم العطلة ← ترتيب آخر يوم عمل قبله
    const D = i => { while (days.length <= i) grow(cum.length + 500); return days[Math.max(0, i)]; };
    cal.work = (a, b) => (b < a ? 0 : W(b) - W(a) + (cal.off(a) ? 0 : 1));   // أيام العمل في [a,b]
    const LINK = /^(FS|SS|FF|SF)$/;
    for (const r of rows) {
      if (r.group) continue;
      const t = r.t;
      r.amount = num(t.amount);
      r.work = Math.max(0, Math.round(num(t.dur)));
      r.milestone = r.work === 0;
      r.actual = Math.min(100, Math.max(0, num(t.actual)));
      r.baseStart = toDay(t.start);
      r.preds = [];
      r.succs = [];
      r.es = null; r.ef = null; r.driven = false;
    }
    for (const r of rows) {
      if (r.group) continue;
      for (const l of (Array.isArray(r.t.preds) ? r.t.preds : [])) {
        const pr = byId.get(l && l.id);
        if (!pr || pr === r || pr.group) continue;
        const L = { from: pr, to: r, type: LINK.test(l.type) ? l.type : 'FS', lag: Math.round(num(l.lag)) };
        r.preds.push(L); pr.succs.push(L);
      }
    }
    const leaves0 = rows.filter(r => !r.group);
    // ترتيب طوبولوجي (Kahn)؛ الحلقات تُكسر وتُسجّل
    const indeg = new Map(leaves0.map(r => [r, r.preds.length]));
    const order = [], queue = leaves0.filter(r => !r.preds.length);
    while (queue.length) { const r = queue.shift(); order.push(r); for (const L of r.succs) { indeg.set(L.to, indeg.get(L.to) - 1); if (!indeg.get(L.to)) queue.push(L.to); } }
    const cyc = leaves0.filter(r => !order.includes(r));
    cyc.forEach(r => { r.cycle = true; order.push(r); });
    const len = r => (r.milestone ? 0 : r.work - 1);
    /* قيود التواريخ (مثل بريمافيرا): تاريخ القيد يوم فعلي لا يُرحَّل مع التوقفات.
       قيد البداية يُقرّب الى أول يوم عمل بعده، وقيد النهاية الى آخر يوم عمل قبله */
    const Wb = d => W(d);                                         // يوم التوقف ← آخر يوم عمل قبله
    const Wf = d => (cal.off(d) ? W(d) + 1 : W(d));     // يوم التوقف أو العطلة ← أول يوم عمل بعده
    for (const r of rows) {
      if (r.group) continue;
      const c = r.t.cons, d = c && CONS[c.type] ? toDay(c.date) : null;
      r.cons = d == null ? null : { type: c.type, day: d };
    }
    for (const r of order) {
      let es = null;
      const live = r.preds.filter(L => L.from.es != null && !(r.cycle && L.from.cycle));
      if (live.length) {
        for (const L of live) {
          const P = L.from;
          let v;
          if (L.type === 'FS') v = P.ef + (P.milestone ? 0 : 1) + L.lag;
          else if (L.type === 'SS') v = P.es + L.lag;
          else if (L.type === 'FF') v = P.ef + L.lag - len(r);
          else v = P.es + L.lag - len(r);   // SF
          es = es == null ? v : Math.max(es, v);
        }
        r.driven = true;
      } else if (r.baseStart != null) {
        es = Wf(shiftStart(r.baseStart, st));
      }
      const c = r.cons;
      if (c) {
        const e0 = es;
        if (c.type === 'SNET') es = es == null ? Wf(c.day) : Math.max(es, Wf(c.day));
        else if (c.type === 'FNET') es = es == null ? Wb(c.day) - len(r) : Math.max(es, Wb(c.day) - len(r));
        else if (c.type === 'MSO') es = Wf(c.day);
        else if (c.type === 'MFO') es = Wb(c.day) - len(r);
        else if (es == null) es = c.type === 'SNLT' ? Wb(c.day) : Wb(c.day) - len(r);   // SNLT/FNLT بلا تاريخ: تُوضع عند القيد
        r.consMoved = e0 != null && es !== e0;
      }
      if (es == null) continue;
      r.es = es; r.ef = es + len(r);
      r.start = D(es); r.end = D(r.ef);
      r.shifted = !r.driven && !r.consMoved && r.start !== r.baseStart;
      r.dur = r.milestone ? 0 : r.end - r.start + 1;
      r.stretched = r.milestone ? 0 : (r.end - r.start + 1) - workDays(r.start, r.end, st.merged);   // أيام التوقف داخل الفقرة
      r.offDays = r.milestone ? 0 : r.dur - r.work - r.stretched;                                     // العطل داخلها
    }
    // المسار الحرج: الحساب العكسي من نهاية المشروع، والفائض الكلي بأيام العمل
    let fin = null;
    for (const r of order) if (r.ef != null) fin = fin == null ? r.ef : Math.max(fin, r.ef);
    const contract = contractInfo(p, st);
    if (p.floatTo === 'contract' && contract.end != null) fin = Wb(contract.end);   // الفائض حتى انتهاء العقد (السالب = تأخير عنه)
    for (let k = order.length - 1; k >= 0; k--) {
      const r = order[k]; if (r.es == null) continue;
      let lf = fin;
      for (const L of r.succs) {
        const S2 = L.to; if (S2.ls == null || (r.cycle && S2.cycle)) continue;
        let v;
        if (L.type === 'FS') v = S2.ls - (r.milestone ? 0 : 1) - L.lag;
        else if (L.type === 'SS') v = S2.ls - L.lag + len(r);
        else if (L.type === 'FF') v = S2.lf - L.lag;
        else v = S2.lf - L.lag + len(r);   // SF
        lf = Math.min(lf, v);
      }
      const c = r.cons;
      if (c) {
        if (c.type === 'SNLT') lf = Math.min(lf, Wb(c.day) + len(r));
        else if (c.type === 'FNLT') lf = Math.min(lf, Wb(c.day));
        else if (c.type === 'MSO') lf = Wf(c.day) + len(r);
        else if (c.type === 'MFO') lf = Wb(c.day);
        // قيد لا يمكن الوفاء به
        if ((c.type === 'SNLT' && r.es > Wb(c.day)) || (c.type === 'FNLT' && r.ef > Wb(c.day))) r.consBroken = true;
      }
      r.lf = lf; r.ls = lf - len(r);
      r.float = r.ls - r.es;
      r.critical = r.float <= 0;
    }
    const cycles = cyc;
    // المجموعات: من الأعمق الى الأعلى
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (!r.group) continue;
      let a = null, b = null, amt = 0;
      for (const c of r.children) {
        const k = rows[c];
        amt += k.amount;
        if (k.start != null) { a = a == null ? k.start : Math.min(a, k.start); b = b == null ? k.end : Math.max(b, k.end); }
      }
      r.amount = amt; r.start = a; r.end = b;
      r.dur = a == null ? 0 : b - a + 1;
      r.work = a == null ? 0 : cal.work(a, b);
    }
    const leaves = rows.filter(r => !r.group);
    const sumItems = leaves.reduce((a, r) => a + r.amount, 0);
    const base = p.weightBase === 'contract' && num(p.revisedAmount || p.contractAmount) > 0 ? num(p.revisedAmount || p.contractAmount) : sumItems;
    for (const r of leaves) r.weight = base > 0 ? r.amount / base : 0;
    for (let i = rows.length - 1; i >= 0; i--) { const r = rows[i]; if (r.group) r.weight = r.children.reduce((a, c) => a + rows[c].weight, 0); }
    // الإنجاز الفعلي للمجموعة = متوسط مرجَّح
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i]; if (!r.group) continue;
      r.actual = r.weight > 0 ? r.children.reduce((a, c) => a + rows[c].weight * rows[c].actual, 0) / r.weight : 0;
    }
    let projStart = contract.start, projEnd = contract.end;
    for (const r of leaves) if (r.start != null) {
      projStart = projStart == null ? r.start : Math.min(projStart, r.start);
      projEnd = projEnd == null ? r.end : Math.max(projEnd, r.end);
    }
    const totalWeight = leaves.reduce((a, r) => a + r.weight, 0);
    const links = []; for (const r of leaves) for (const L of r.preds) links.push(L);
    const res = { rows, leaves, links, cycles, stops: st, cal, contract, sumItems, base, totalWeight, projStart, projEnd };
    res.plannedAt = d => plannedAt(res, d);
    res.months = monthly(res);
    res.periods = (a, b, unit) => periodPlan(res, periods(a, b, unit));
    res.statusDay = toDay(p.statusDate);
    res.plannedStatus = res.statusDay != null ? res.plannedAt(res.statusDay) : null;
    res.actualStatus = leaves.reduce((a, r) => a + r.weight * r.actual / 100, 0) * 100;
    res.warnings = warnings(p, res);
    return res;
  }

  /* النسبة المخططة التراكمية (%) حتى نهاية اليوم d */
  function plannedAt(res, d) {
    let v = 0;
    for (const r of res.leaves) {
      if (r.start == null || !r.weight) continue;
      if (d >= r.end) { v += r.weight; continue; }
      if (d < r.start) continue;
      const tot = r.work || 1;
      v += r.weight * res.cal.work(r.start, d) / tot;
    }
    return v * 100;
  }

  /* تقسيم الزمن: day | week | month | quarter بين يومين a..b (أعمدة كاملة)
     الأسبوع يبدأ يوم السبت. لكل فترة: start, end, label (السطر السفلي), top (السطر العلوي: الشهر/السنة) */
  function periods(a, b, unit) {
    const out = [];
    if (a == null || b == null || b < a) return out;
    const dow = d => (new Date(d * DAY).getUTCDay() - LOC.weekStart + 7) % 7;   // 0 = أول يوم في الأسبوع (السبت افتراضياً)
    let s;
    if (unit === 'day') s = a;
    else if (unit === 'week') s = a - dow(a);
    else if (unit === 'quarter') { const x = ymd(a); s = monthStart(x.y, x.m - x.m % 3); }
    else { const x = ymd(a); s = monthStart(x.y, x.m); }
    while (s <= b) {
      let e;
      const x = ymd(s);
      if (unit === 'day') e = s;
      else if (unit === 'week') e = s + 6;
      else if (unit === 'quarter') e = monthStart(x.m + 3 > 11 ? x.y + 1 : x.y, (x.m + 3) % 12) - 1;
      else e = monthStart(x.m === 11 ? x.y + 1 : x.y, (x.m + 1) % 12) - 1;
      const per = { start: s, end: e, days: e - s + 1, y: x.y, m: x.m };
      if (unit === 'day') { per.label = String(x.d); per.top = LOC.months[x.m] + ' ' + x.y; }
      else if (unit === 'week') { per.label = String(x.d).padStart(2, '0') + '/' + String(x.m + 1).padStart(2, '0'); per.top = LOC.months[x.m] + ' ' + x.y; }
      else if (unit === 'quarter') { per.label = (EN() ? 'Q' : 'ربع ') + (Math.floor(x.m / 3) + 1); per.top = String(x.y); }
      else { per.label = LOC.months[x.m]; per.top = String(x.y); }
      out.push(per);
      s = e + 1;
    }
    return out;
  }
  /* النسب المخططة لكل فترة */
  function periodPlan(res, list) {
    let prev = list.length ? plannedAt(res, list[0].start - 1) : 0;
    return list.map(p => { const cum = plannedAt(res, p.end); const o = Object.assign({}, p, { cum, pct: cum - prev }); prev = cum; return o; });
  }

  function monthly(res) {
    if (res.projStart == null) return [];
    const a = ymd(res.projStart), b = ymd(res.projEnd);
    const out = [];
    let y = a.y, m = a.m, prev = 0;
    while (y < b.y || (y === b.y && m <= b.m)) {
      const s = monthStart(y, m), e = monthStart(m === 11 ? y + 1 : y, (m + 1) % 12) - 1;
      const cum = plannedAt(res, e);
      let amt = 0;
      out.push({ y, m, label: LOC.months[m], start: s, end: e, days: e - s + 1, cum, pct: cum - prev });
      prev = cum;
      m++; if (m > 11) { m = 0; y++; }
    }
    return out;
  }

  function warnings(p, res) {
    const w = [];
    const ce = res.contract.end, en = EN();
    for (const r of res.leaves) {
      const name = (r.t.name || '').trim() || (en ? '(unnamed)' : '(بلا اسم)');
      const it = en ? `Activity ${r.code} "${name}"` : `الفقرة ${r.code} «${name}»`;
      if (r.consBroken) w.push({ i: r.i, msg: en ? `${it}: constraint "${consText(r.t.cons)}" cannot be met (finishes ${fmtDate(r.end)})` : `${it}: لا يمكن الوفاء بقيد «${consText(r.t.cons)}» (تنتهي ${fmtDate(r.end)})` });
      else if (r.float != null && r.float < 0) w.push({ i: r.i, msg: en ? `${it}: negative float ${r.float} days (a constraint or the contract end is not met by this sequence)` : `${it}: فائض سالب ${r.float} يوم (قيد أو انتهاء العقد لا يتحقق بهذا التسلسل)` });
      if (r.cycle) w.push({ i: r.i, msg: en ? `${it} is inside a circular link — check the predecessors` : `${it} داخل حلقة ربط دائرية — راجع الفقرات السابقة` });
      if (r.start == null) w.push({ i: r.i, msg: en ? `${it}: no start date` : `${it}: لا يوجد تاريخ بداية` });
      else if (ce != null && r.end > ce) w.push({ i: r.i, msg: en ? `${it} finishes ${fmtDate(r.end)}, after the contract end ${fmtDate(ce)}` : `${it} تنتهي ${fmtDate(r.end)} بعد انتهاء مدة العقد ${fmtDate(ce)}` });
      if (res.contract.start != null && r.start != null && r.start < res.contract.start) w.push({ i: r.i, msg: en ? `${it} starts before the commencement date` : `${it} تبدأ قبل تاريخ المباشرة` });
    }
    for (const s of res.stops.pending) w.push({ i: -1, stop: s.i, msg: en ? `Suspension ${fmtDate(s.a)} — ${fmtDate(s.b)} is not counted: enter the reason for the suspension to approve it` : `التوقف من ${fmtDate(s.a)} الى ${fmtDate(s.b)} غير معتمد: اذكر سبب التوقف لكي يُعتمد ويُحتسب` });
    if (p.weightBase === 'contract' && Math.abs(res.totalWeight - 1) > 0.0005 && res.base > 0)
      w.push({ i: -1, msg: en ? `Total activity weights ${(res.totalWeight * 100).toFixed(2)}% (base: contract amount) — the curve will not reach 100%` : `مجموع أوزان الفقرات ${(res.totalWeight * 100).toFixed(2)}% (الأساس مبلغ العقد) — المنحني لن يصل 100%` });
    return w;
  }

  /* نص الفقرات السابقة كما في MS Project / بريمافيرا: «2.1، 3.2SS+5، 4.1FF-3»
     codeOf(id) ← رقم الفقرة، idOf(code) ← معرّفها. تُقبل الفاصلة العربية والإنجليزية والفاصلة المنقوطة */
  function formatPreds(preds, codeOf) {
    return (preds || []).map(l => {
      const c = codeOf(l.id); if (!c) return null;
      const lag = Math.round(num(l.lag));
      const t = l.type && l.type !== 'FS' ? l.type : (lag ? 'FS' : '');
      return c + t + (lag ? (lag > 0 ? '+' : '') + lag : '');
    }).filter(Boolean).join(EN() ? ', ' : '، ');
  }
  function parsePreds(text, idOf) {
    const out = [], bad = [];
    const norm = String(text || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[−–]/g, '-');
    for (const raw of norm.split(/[,،;؛]+/)) {
      const x = raw.replace(/\s+/g, '').toUpperCase(); if (!x) continue;
      const m = /^(\d+(?:\.\d+)*)(FS|SS|FF|SF)?([+-]\d+)?(D|ي|يوم)?$/.exec(x);
      const id = m ? idOf(m[1]) : null;
      if (!m || id == null) { bad.push(raw.trim()); continue; }
      if (out.some(l => l.id === id)) continue;
      out.push({ id, type: m[2] || 'FS', lag: m[3] ? +m[3] : 0 });
    }
    return { preds: out, bad };
  }

  /* نص المدة: 360 + 43 (أ.ت 1) ... */
  const money = (v, dec) => { const d = dec == null ? LOC.dec : dec; return num(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };

  return { toDay, fromDay, fmtDate, ymd, monthStart, num, money, compute, CONS, consText, parseCons, periods, formatPreds, parsePreds, normStops, calendarOf, dowOf, segments, workDays, addWork, shiftStart, structure, MONTHS, LOC, setLocale, CONS_EN, consName };
});
