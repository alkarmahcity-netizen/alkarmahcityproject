/* الجدول السريع الذكي: من الوصف والكمية والمبلغ وتاريخ المباشرة والمدة يقترح البرنامج جدولاً كاملاً:
   1) نوع كل فقرة من اسمها (Logic.catsOf) ومرحلتها في تسلسل التنفيذ (تحضيرية، إزالة، حفريات، أنابيب، دفن، …، فحص، استلام).
   2) المدة تتناسب مع وزن الفقرة (المبلغ) بجذر تربيعي حتى لا تطول الفقرات الكبيرة بإفراط.
   3) العلاقات: كل فقرة تُربط SS بتأخير (نسبة التداخل) بالفقرة الأكبر من كل عمل يجب أن يسبقها (قواعد الفحص)،
      وإلا بأكبر فقرة في المرحلة السابقة؛ الاستلام FS بعد نهاية الأعمال.
   4) ملاءمة المدة: تُضرب المدد والتأخيرات بمعامل حتى تنتهي الأعمال عند النسبة المطلوبة من مدة العقد. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Auto = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PHASE = { clear: 1, exc: 2, pipes: 3, fill: 4, soil: 4, subbase: 5, form: 5, rebar: 5, irrig: 5, base: 6, curb: 6, pour: 6, plant: 6,
    asphalt: 7, pave: 7, block: 7, plaster: 8, tile: 9, paint: 10, test: 11, handover: 12 };
  const PRELIM = /(تحضيري|تحضيريه|تسليم الموقع|المباشره|مباشره|تحريك|موبلايز|مكتب|كرفان|المخططات التنفيذيه|مخططات تنفيذيه|التصاميم|تصاميم|سياج مؤقت|لوحه المشروع|mobili[sz]|preliminar|site office|site handover|commencement|shop drawing|submittal)/;
  const CLOSE = /(ختامي|ختاميه|النهائي|نهائي|نهائيه|الحاكيه|حاكيه|as.?built|final|رفع المخلفات|cleaning|snag)/;
  const nrm = s => String(s || '').toLowerCase().replace(/[ً-ٟـ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const OVER = { low: 0.6, mid: 0.35, high: 0.15 };   // تأخير SS = نسبة من مدة السابقة

  function plan(p, S, L, opts) {
    opts = opts || {};
    const ratio = Math.min(1, Math.max(0.5, +opts.ratio || 0.9));
    const ov = OVER[opts.overlap] != null ? OVER[opts.overlap] : OVER.mid;
    const tasks = JSON.parse(JSON.stringify(p.tasks || []));
    const st = S.structure(tasks);
    const leaves = st.filter(r => !r.group && String(r.t.name || '').trim());
    if (!leaves.length) return null;
    const start = S.toDay(p.startDate), D = Math.max(7, S.num(p.duration) || 180);
    if (start == null) return null;
    // النوع والمرحلة
    let lastPh = 2;
    const info = leaves.map(r => {
      const cats = L.catsOf(r.t.name);
      const pre = PRELIM.test(nrm(r.t.name)) && !cats.includes('handover');
      if (pre) cats.length = 0;
      const close = !pre && !cats.includes('handover') && CLOSE.test(nrm(r.t.name));
      const ph = pre ? 0 : close ? 11 : cats.length ? Math.max(...cats.map(c => PHASE[c] || 2)) : null;
      return { r, t: r.t, cats, ph, amt: S.num(r.t.amount), mile: S.num(r.t.dur) === 0 && r.t.dur !== '' && r.t.dur != null && !S.num(r.t.amount) };
    });
    info.forEach(x => { if (x.ph == null) x.ph = lastPh; else if (x.ph > 0 && x.ph < 11) lastPh = x.ph; });
    // المدة النسبية
    const wmax = Math.max(...info.map(x => x.amt), 0);
    info.forEach(x => {
      x.raw = x.mile || x.cats.includes('handover') ? 0 : x.ph === 0 ? 0.12 : wmax > 0 ? 0.25 + 0.75 * Math.sqrt(x.amt / wmax) : 0.6;
    });
    // العلاقات
    const byCat = c => info.filter(x => x.cats.includes(c));
    const biggest = arr => arr.reduce((m, x) => (!m || x.raw > m.raw || (x.raw === m.raw && x.amt > m.amt) ? x : m), null);
    const phases = [...new Set(info.map(x => x.ph))].sort((a, b) => a - b);
    const anchorOf = ph => biggest(info.filter(x => x.ph === ph && x.raw > 0)) || biggest(info.filter(x => x.ph === ph));
    for (const x of info) {
      x.links = [];
      if (x.cats.includes('handover')) continue;
      const preds = new Set();
      for (const [A, B, scope] of L.RULES) {
        if (!x.cats.includes(B) || x.cats.includes(A)) continue;
        let pool = byCat(A).filter(a => !a.cats.includes(B));
        if (scope === 'group') pool = pool.filter(a => a.r.parent === x.r.parent);
        const a = biggest(pool); if (a && a !== x) preds.add(a);
      }
      if (!preds.size && x.ph === 11) {   // الفحص والتشغيل: بعد أكبر عمل في مجموعته
        const a = biggest(info.filter(y => y.r.parent === x.r.parent && y.ph > 0 && y.ph < 11));
        if (a) preds.add(a);
      }
      const first = info.find(y => y.ph === 0);
      if (x.ph === 0 && first && first !== x) preds.add(first);   // التحضيرية تبدأ مع المباشرة
      if (!preds.size && x.ph > 0) {
        const lower = phases.filter(q => q < x.ph);
        if (lower.length) { const a = anchorOf(lower[lower.length - 1]); if (a && a !== x) preds.add(a); }
      }
      for (const a of preds) x.links.push({ a, type: x.ph >= 11 && x.ph !== 12 && a.ph < 11 ? 'FS' : 'SS' });
    }
    // الاستلام بعد كل الفقرات التي لا لاحقة لها
    const hand = info.filter(x => x.cats.includes('handover'));
    const assign = f => {
      for (const x of info) {
        const t = x.t;
        delete t.cons;
        t.dur = x.raw === 0 ? 0 : Math.max(x.ph === 0 ? 1 : 3, Math.round(x.raw * D * f));
        t.start = S.fromDay(start);
        const lagOf = a => Math.max(1, Math.round((a.raw === 0 ? 0 : Math.max(1, a.raw * D * f)) * ov));
        t.preds = [];
        for (const l of x.links) {
          if (l.type !== 'SS' || x.ph === 0) { t.preds.push({ id: l.a.t.id, type: l.type, lag: 0 }); continue; }
          t.preds.push({ id: l.a.t.id, type: 'SS', lag: lagOf(l.a) });
          // ولا تنتهي قبل انتهاء سابقتها (SS + FF كما في بريمافيرا)
          if (l.a.raw > 0 && x.raw > 0) t.preds.push({ id: l.a.t.id, type: 'FF', lag: Math.max(1, Math.round(t.dur * ov * 0.5)) });
        }
      }
      for (const h of hand) h.t.preds = [];
    };
    const others = R => R.leaves.filter(r => r.start != null && !hand.some(h => h.t === r.t));
    const linkHand = R => {   // الاستلام FS بعد كل فقرة لا لاحقة لها (نهايات الشبكة كما في بريمافيرا)
      const ends = others(R).filter(r => !r.succs.length);
      for (const h of hand) h.t.preds = ends.map(r => ({ id: r.t.id, type: 'FS', lag: 0 }));
    };
    // ملاءمة المدة: نهاية آخر فقرة عند ratio × مدة العقد
    const target = Math.max(7, Math.round(D * ratio));
    let f = 0.45;
    for (let k = 0; k < 8; k++) {
      assign(f);
      const R = S.compute(Object.assign({}, p, { tasks }));
      linkHand(R);
      const end = Math.max(...others(R).map(r => r.end));
      const span = end - start + 1;
      if (Math.abs(span - target) <= Math.max(1, target * 0.01)) break;
      f *= target / span;
    }
    // المجموعات لا تحمل تواريخ؛ الفقرات الفارغة الاسم تبقى كما هي
    return { tasks, count: info.length, phases: phases.length, factor: f };
  }
  return { plan, PHASE };
}));
