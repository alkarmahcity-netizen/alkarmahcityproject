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
    const list = (stops || []).map(s => ({ a: toDay(s.from), b: toDay(s.to) }))
      .filter(s => s.a != null && s.b != null && s.b >= s.a).sort((x, y) => x.a - y.a);
    const merged = [];
    for (const s of list) {
      const last = merged[merged.length - 1];
      if (last && s.a <= last.b + 1) last.b = Math.max(last.b, s.b);
      else merged.push({ a: s.a, b: s.b });
    }
    return { list, merged };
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
    exts.forEach((e, i) => parts.push(num(e.days) + ' (' + (e.label || ('مدة ' + (i + 1))) + ')'));
    const stopIn = start == null ? 0 : st.merged.filter(s => s.a >= start).reduce((a, s) => a + (s.b - s.a + 1), 0);
    if (stopIn) parts.push(stopIn + ' (توقف)');
    const grand = total + stopIn;
    return { start, orig, extDays, stopDays: stopIn, allStopDays: stopDays, total: grand, end, endBase, endOrig,
      formula: parts.length > 1 ? parts.join(' + ') + ' = ' + grand + ' يوماً' : grand + ' يوماً' };
  }

  /* الحساب الكامل للمشروع */
  function compute(p) {
    const tasks = p.tasks || [];
    const st = normStops(p.stops);
    const S = structure(tasks);
    const rows = S.map(r => ({ ...r, amount: 0, weight: 0, start: null, end: null, dur: 0, work: 0, baseStart: null, shifted: false, stretched: 0, actual: 0, milestone: false }));
    // الفقرات الطرفية أولاً
    for (const r of rows) {
      if (r.group) continue;
      const t = r.t;
      r.amount = num(t.amount);
      const s0 = toDay(t.start);
      const dur = Math.max(0, Math.round(num(t.dur)));
      r.milestone = dur === 0;
      r.actual = Math.min(100, Math.max(0, num(t.actual)));
      if (s0 == null) continue;
      r.baseStart = s0;
      const s = shiftStart(s0, st);
      r.start = s; r.shifted = s !== s0;
      r.work = dur;
      r.end = dur === 0 ? s : addWork(s, dur, st.merged);
      r.dur = dur === 0 ? 0 : r.end - r.start + 1;
      r.stretched = dur === 0 ? 0 : r.dur - dur;
    }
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
      r.work = a == null ? 0 : workDays(a, b, st.merged);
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
    const contract = contractInfo(p, st);
    let projStart = contract.start, projEnd = contract.end;
    for (const r of leaves) if (r.start != null) {
      projStart = projStart == null ? r.start : Math.min(projStart, r.start);
      projEnd = projEnd == null ? r.end : Math.max(projEnd, r.end);
    }
    const totalWeight = leaves.reduce((a, r) => a + r.weight, 0);
    const res = { rows, leaves, stops: st, contract, sumItems, base, totalWeight, projStart, projEnd };
    res.plannedAt = d => plannedAt(res, d);
    res.months = monthly(res);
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
      v += r.weight * workDays(r.start, d, res.stops.merged) / tot;
    }
    return v * 100;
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
      out.push({ y, m, label: MONTHS[m], start: s, end: e, days: e - s + 1, cum, pct: cum - prev });
      prev = cum;
      m++; if (m > 11) { m = 0; y++; }
    }
    return out;
  }

  function warnings(p, res) {
    const w = [];
    const ce = res.contract.end;
    for (const r of res.leaves) {
      const name = (r.t.name || '').trim() || '(بلا اسم)';
      if (r.start == null) w.push({ i: r.i, msg: `الفقرة ${r.code} «${name}»: لا يوجد تاريخ بداية` });
      else if (ce != null && r.end > ce) w.push({ i: r.i, msg: `الفقرة ${r.code} «${name}» تنتهي ${fmtDate(r.end)} بعد انتهاء مدة العقد ${fmtDate(ce)}` });
      if (res.contract.start != null && r.start != null && r.start < res.contract.start) w.push({ i: r.i, msg: `الفقرة ${r.code} «${name}» تبدأ قبل تاريخ المباشرة` });
    }
    if (p.weightBase === 'contract' && Math.abs(res.totalWeight - 1) > 0.0005 && res.base > 0)
      w.push({ i: -1, msg: `مجموع أوزان الفقرات ${(res.totalWeight * 100).toFixed(2)}% (الأساس مبلغ العقد) — المنحني لن يصل 100%` });
    return w;
  }

  /* نص المدة: 360 + 43 (أ.ت 1) ... */
  const money = v => Math.round(num(v)).toLocaleString('en-US');

  return { toDay, fromDay, fmtDate, ymd, monthStart, num, money, compute, normStops, segments, workDays, addWork, shiftStart, structure, MONTHS };
});
