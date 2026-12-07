'use strict';
/* لوحة الشركات: لكل شركة متعاقدة عدد مشاريعها وقيمتها، والمنجز وغير المنجز منها، والمتلكئ والمتوقف،
   ومتوسط الإنجاز الفعلي، والمصروف والمرفوع — من حالة العقد في البرنامج، ومن آخر موقف تخطيط (c.progress)
   وآخر ملف مالية (c.finance) استوردا إلى العقد. لا يعتمد على الواجهة (يُختبر في Node). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.Companies = factory(root.Core);
})(typeof self !== 'undefined' ? self : this, function (C) {
  const CAT = { done: 'منجز', run: 'قيد التنفيذ', lag: 'متلكئ', stop: 'متوقف / مسحوب / منهى', pre: 'لم يباشر' };
  const PRE_SIGN = ['listed', 'tender', 'evaluation', 'review', 'cancelled'];
  const n = v => { const x = C.num(v); return x || 0; };
  const has = v => v !== '' && v != null && !isNaN(+v);
  const NK = s => String(s || '').replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ًٌٍَُِّْـ]/g, '').replace(/^\s*شركه\s+/, '').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  /* تصنيف العقد: الحالة في البرنامج أولاً، وموقف التخطيط يُكمّل العقد النافذ (منجز/متلكئ/متوقف في الميدان) */
  function catOf(c) {
    const s = c.status, k = (c.progress || {}).kind;
    if (['prelim', 'final', 'closed'].includes(s) || (c.legacy && (c.prelimDate || c.finalDate))) return 'done';
    if (['withdrawn', 'terminated', 'completion'].includes(s)) return k === 'terminatedDone' ? 'done' : 'stop';
    if (s === 'stopped') return 'stop';
    if (s === 'lagging') return 'lag';
    if (s === 'pending' && !C.startOf(c)) return k === 'done' ? 'done' : k ? (k === 'lagging' ? 'lag' : k === 'running' ? 'run' : 'stop') : 'pre';
    if (k === 'done' || k === 'terminatedDone') return 'done';
    if (k === 'lagging') return 'lag';
    if (['stopped', 'withdrawn', 'terminated'].includes(k)) return 'stop';
    return 'run';
  }
  const yearOf = c => { const m = /(19|20)\d\d/.exec(c.signDate || (c.award || {}).date || c.contractNo || ''); return m ? +m[0] : 0; };
  /* أرقام العقد من المصادر */
  function figures(c) {
    const P = c.progress || {}, F = c.finance || {};
    const value = C.currentAmount(c) || n(F.amountAfter) || n(F.amount) || n(P.amount);
    const act = has(P.actualPct) ? +P.actualPct : null, plan = has(P.planPct) ? +P.planPct : null;
    const spent = has(F.spent) ? +F.spent : has(F.paidAdv) ? +F.paidAdv : has(P.spent) ? +P.spent : null;
    const raised = has(F.raised) ? +F.raised : has(P.raised) ? +P.raised : null;
    /* نسبة المصروف من المرفوع: من مصدر واحد فقط (المالية أو التخطيط)، ولا يُقسَم مصروف عقد على مرفوع عقد آخر */
    const pair = has(F.raised) && (has(F.spent) || has(F.paidAdv)) ? [has(F.spent) ? +F.spent : +F.paidAdv, +F.raised]
      : has(P.raised) && has(P.spent) ? [+P.spent, +P.raised] : null;
    const finPct = has(P.finPct) ? +P.finPct : has(F.finPct) ? +F.finPct : (spent != null && value ? Math.round(spent / value * 1000) / 10 : null);
    return { value, act, plan, spent, raised, pairSpent: pair && pair[1] > 0 ? pair[0] : null, pairRaised: pair && pair[1] > 0 ? pair[1] : null, finPct, planAt: P.at || '', finAt: F.at || '' };
  }
  /* records, parties → { list: [شركة]، totals، sources } */
  function board(records, parties) {
    const P = new Map((parties || []).filter(p => p.role === 'supplier').map(p => [p.id, p])), byName = new Map();
    for (const p of P.values()) [p.name].concat(p.aliases || []).forEach(a => { const k = NK(a); if (k && !byName.has(k)) byName.set(k, p.id); });
    const G = new Map(); let planAt = '', finAt = '';
    for (const c of records || []) {
      if (!c) continue;
      if (PRE_SIGN.includes(c.status) && !c.legacy) continue;   // قبل الإحالة: لا شركة متعاقدة بعد
      const nm = c.supplierId && P.get(c.supplierId) ? P.get(c.supplierId).name : c.supplierName || '';
      if (!nm) continue;
      const id = c.supplierId && P.get(c.supplierId) ? c.supplierId : byName.get(NK(nm)) || null, key = id ? 'p:' + id : 'n:' + NK(nm);
      const p = id ? P.get(id) : null;
      const g = G.get(key) || { key, id, name: p ? p.name : nm, party: p || null, n: 0, value: 0, cats: { done: 0, run: 0, lag: 0, stop: 0, pre: 0 }, vals: { done: 0, run: 0, lag: 0, stop: 0, pre: 0 }, actW: 0, actV: 0, actN: 0, actS: 0, spent: 0, raised: 0, pS: 0, pR: 0, hasFin: false, years: {}, contracts: [], guar: 0 };
      const f = figures(c), cat = catOf(c), y = yearOf(c);
      g.n++; g.value += f.value; g.cats[cat]++; g.vals[cat] += f.value;
      if (f.act != null) { g.actN++; g.actS += f.act; if (f.value) { g.actW += f.act * f.value; g.actV += f.value; } }
      if (f.spent != null) { g.spent += f.spent; g.hasFin = true; } if (f.raised != null) { g.raised += f.raised; g.hasFin = true; }
      if (f.pairRaised != null) { g.pS += f.pairSpent; g.pR += f.pairRaised; }
      if (y) { const Y = g.years[y] = g.years[y] || { n: 0, value: 0 }; Y.n++; Y.value += f.value; }
      g.guar += (c.guarantees || []).filter(x => !['released', 'liquidated'].includes(x.status) && x.expiryDate && x.expiryDate >= C.todayISO()).length;
      g.contracts.push(Object.assign({ id: c.id, title: c.title || '', contractNo: c.contractNo || '', fileNo: c.fileNo || '', status: c.status, cat, year: y, demo: !!c.demo }, f));
      if (f.planAt > planAt) planAt = f.planAt; if (f.finAt > finAt) finAt = f.finAt;
      G.set(key, g);
    }
    const list = [...G.values()].map(g => {
      const open = g.n - g.cats.done;
      const act = g.actV ? Math.round(g.actW / g.actV) : g.actN ? Math.round(g.actS / g.actN) : null;
      const level = g.cats.stop ? 'bad' : g.cats.lag ? 'warn' : 'ok';
      const flag = g.cats.stop ? (g.cats.stop + ' متوقف') + (g.cats.lag ? ' · ' + g.cats.lag + ' متلكئ' : '') : g.cats.lag ? 'تلكؤ في ' + g.cats.lag : 'منتظمة';
      const ys = Object.keys(g.years).map(Number).sort();
      g.contracts.sort((a, b) => (b.year - a.year) || (b.value - a.value));
      return Object.assign(g, { open, openValue: g.value - g.vals.done, doneValue: g.vals.done, act, level, flag, firstYear: ys[0] || 0, spentPct: g.pR ? Math.round(g.pS / g.pR * 100) : null, blacklisted: !!(g.party && g.party.blacklisted), mopLag: !!(g.party && g.party.mopLag) });
    });
    const T = { companies: list.length, n: 0, value: 0, done: 0, doneValue: 0, open: 0, openValue: 0, lag: 0, stop: 0, spent: 0, raised: 0, pS: 0, pR: 0, lagCo: 0 };
    list.forEach(g => { T.n += g.n; T.value += g.value; T.done += g.cats.done; T.doneValue += g.doneValue; T.open += g.open; T.openValue += g.openValue; T.lag += g.cats.lag; T.stop += g.cats.stop; T.spent += g.spent; T.raised += g.raised; T.pS += g.pS; T.pR += g.pR; if (g.level !== 'ok') T.lagCo++; });
    return { list, totals: T, sources: { planAt, finAt } };
  }
  const SORTS = { value: ['الأعلى قيمة', (a, b) => b.value - a.value], n: ['الأكثر مشاريع', (a, b) => b.n - a.n || b.value - a.value], open: ['الأكثر غير منجز', (a, b) => b.open - a.open || b.openValue - a.openValue], lag: ['الأكثر تلكؤاً', (a, b) => (b.cats.lag + b.cats.stop) - (a.cats.lag + a.cats.stop) || b.value - a.value], act: ['الأدنى إنجازاً', (a, b) => (a.act == null ? 101 : a.act) - (b.act == null ? 101 : b.act)], name: ['أبجدياً', (a, b) => a.name.localeCompare(b.name, 'ar')] };
  const FILTERS = { all: ['الكل', () => true], issue: ['لديها متلكئ أو متوقف', g => g.level !== 'ok'], ok: ['منتظمة', g => g.level === 'ok'], open: ['لديها غير منجز', g => g.open > 0], black: ['مدرجة في القائمة السوداء', g => g.blacklisted], mopLag: ['متلكئة في وزارة التخطيط', g => g.mopLag] };
  function filter(list, o) {
    o = o || {}; const q = NK(o.q || ''), F = (FILTERS[o.f] || FILTERS.all)[1], S = (SORTS[o.sort] || SORTS.value)[1];
    return list.filter(g => F(g) && (!q || NK(g.name).includes(q) || g.contracts.some(c => NK(c.title).includes(q) || String(c.contractNo).includes(o.q.trim()) || NK(c.fileNo).includes(q)))).sort(S);
  }
  return { board, filter, catOf, figures, CAT, SORTS, FILTERS, NK };
});
