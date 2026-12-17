/* فحص تسلسل الفقرات (منطق الجدول):
   1) قواعد الخبرة الهندسية: يُتعرَّف على نوع الفقرة من اسمها (حفريات، دفن، سب بيس، إسفلت، حديد تسليح، صب…)
      وتُنبَّه الفقرة التي تبدأ قبل بدء العمل الذي يجب أن يسبقها، مع إصلاح مقترح (علاقة SS بتأخير).
   2) فحوص بنية العلاقات كما في بريمافيرا: تأخير سالب، علاقة زائدة، نهايات مفتوحة، فقرة مسعّرة بمدة صفر،
      الاستلام قبل انتهاء الأعمال.
   كل ملاحظة: { key, sev: 'warn'|'info', i, msg, fix?: {kind:'link', from, to, type, lag} | {kind:'unlink', from, to} } */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Logic = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const nrm = s => String(s || '').toLowerCase().replace(/[ً-ٟـ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
  // أنواع الأعمال: كلمات تُطابق كلمات الاسم كاملة بعد حذف السوابق (ال، بال، لل، و…)؛ النجمة = بداية الكلمة. [الكلمات، عربي، إنجليزي]
  const CATS = {
    clear: [['تنظيف موقع', 'ازاله*', 'قلع', 'هدم', 'تسويه موقع', 'site clearance', 'clearing', 'demolition*'], 'إزالة وتنظيف الموقع', 'site clearance'],
    exc: [['حفر*', 'excavat*', 'trench*'], 'الحفريات', 'excavation'],
    pipes: [['انبوب*', 'انابيب*', 'مجاري', 'منهول*', 'مانهول*', 'بربخ*', 'عباره', 'عبارات', 'pipe*', 'manhole*', 'culvert*', 'sewer*'], 'الأنابيب والمجاري', 'pipes & drainage'],
    fill: [['دفن', 'ردم', 'backfill*', 'embankment*', 'fill'], 'الدفن والردم', 'backfilling'],
    subbase: [['سب بيس', 'سبيس', 'خابط', 'sub base', 'subbase'], 'طبقة السب بيس', 'sub-base'],
    base: [['طبقه اساس', 'بيس كورس', 'base course', 'aggregate base', 'roadbase'], 'طبقة الأساس', 'base course'],
    asphalt: [['اسفلت*', 'asphalt*', 'wearing course', 'binder course'], 'الإسفلت', 'asphalt'],
    curb: [['كربستون', 'قوالب جانبيه', 'curb*', 'kerb*'], 'القوالب الجانبية (الكربستون)', 'kerbs'],
    pave: [['مقرنص', 'انترلوك', 'interlock*', 'paver*', 'paving block*'], 'المقرنص', 'interlock paving'],
    form: [['شدات', 'شداد', 'قالب', 'قوالب', 'formwork', 'shuttering'], 'القوالب (الشدات)', 'formwork'],
    rebar: [['حديد تسليح', 'rebar', 'reinforcement', 'reinforcing'], 'حديد التسليح', 'reinforcement'],
    pour: [['صب', 'خرسانه', 'كونكريت', 'concrete', 'pour*', 'casting'], 'صب الخرسانة', 'concrete pouring'],
    block: [['طابوق', 'بلوك', 'blockwork', 'brickwork', 'masonry', 'brick*'], 'البناء بالطابوق', 'blockwork'],
    plaster: [['لبخ', 'لياسه', 'plaster*', 'render*'], 'اللبخ', 'plastering'],
    paint: [['صبغ', 'طلاء', 'دهان', 'paint*'], 'الصبغ', 'painting'],
    tile: [['كاشي', 'سيراميك', 'بورسلين', 'مرمر', 'tiling', 'tile*', 'ceramic', 'porcelain', 'marble'], 'التغليف (الكاشي والسيراميك)', 'tiling'],
    soil: [['تربه حمراء', 'تربه زراعيه', 'تهيئه تربه', 'تجهيز تربه', 'سماد', 'تسميد', 'بتموس', 'topsoil'], 'تجهيز التربة', 'soil preparation'],
    irrig: [['ري', 'سقي', 'تنقيط', 'تقطير', 'irrigation', 'sprinkler*', 'drip'], 'منظومة الري', 'irrigation'],
    plant: [['زراعه', 'شتل*', 'شجره', 'شجر', 'اشجار', 'شجيرات', 'نخيل', 'نخله', 'ثيل', 'نجيل', 'زهور', 'planting', 'tree*', 'turf', 'shrub*', 'palm*', 'grass'], 'الزراعة', 'planting'],
    test: [['فحص', 'فحوصات', 'تشغيل', 'اختبار', 'test*', 'commission*'], 'الفحص والتشغيل', 'testing'],
    handover: [['استلام اولي', 'استلام نهائي', 'تسليم نهائي', 'handover', 'final acceptance', 'taking over'], 'الاستلام', 'handover']
  };
  // نوع يُلغي أنواعاً أخرى في الفقرة نفسها (مثل «تجهيز التربة الصالحة للزراعة» ليست زراعة، و«شجرة البيزيا لبخ» ليست لبخاً)
  const EXCL = { soil: ['plant', 'pour'], irrig: ['pipes', 'plant'], plant: ['plaster', 'paint', 'pour'], curb: ['form', 'pour'], pave: ['pour'],
    test: ['clear', 'exc', 'pipes', 'fill', 'subbase', 'base', 'asphalt', 'curb', 'pave', 'form', 'rebar', 'pour', 'block', 'plaster', 'paint', 'tile', 'soil', 'irrig', 'plant'] };
  // [السابق، اللاحق، النطاق: all | group]
  const RULES = [
    ['clear', 'exc', 'all'], ['exc', 'fill', 'all'], ['exc', 'pipes', 'all'], ['pipes', 'fill', 'all'],
    ['fill', 'subbase', 'all'], ['subbase', 'base', 'all'], ['base', 'asphalt', 'all'], ['subbase', 'asphalt', 'all'],
    ['pipes', 'asphalt', 'all'], ['curb', 'asphalt', 'all'], ['curb', 'pave', 'all'], ['subbase', 'pave', 'all'],
    ['form', 'pour', 'group'], ['rebar', 'pour', 'group'], ['block', 'plaster', 'all'], ['plaster', 'paint', 'all'], ['plaster', 'tile', 'all'],
    ['soil', 'plant', 'all'], ['irrig', 'plant', 'all']
  ];
  const strip = t => { const v = [t]; const m = /^(و|ف)?(ب|ل|ك)?(ال|ل)?(.{2,})$/.exec(t); if (m && m[4] !== t) v.push(m[4]); const m2 = /^(و|ف)?(ال)(.{2,})$/.exec(t); if (m2) v.push(m2[3]); return v; };
  const wordOk = (cands, w) => (w.endsWith('*') ? cands.some(c => c.startsWith(w.slice(0, -1))) : cands.includes(w));
  const KW = {};
  for (const k of Object.keys(CATS)) KW[k] = CATS[k][0].map(p => nrm(p).split(' '));
  function catsOf(name) {
    const toks = nrm(name).split(/[^a-z0-9ء-ي]+/).filter(Boolean).map(strip);
    let out = Object.keys(KW).filter(k => KW[k].some(ws => toks.some((_, i) => ws.every((w, j) => toks[i + j] && wordOk(toks[i + j], w)))));
    const drop = new Set(); out.forEach(k => (EXCL[k] || []).forEach(x => drop.add(x)));
    // «تسليم الموقع» للمقاول في بداية العمل ليس استلام المشروع
    if (/\b(site handover|handover of (the )?site|handing over (of )?(the )?site|site hand over)\b/.test(nrm(name))) drop.add('handover');
    return out.filter(k => !drop.has(k));
  }
  const fmt = d => { const x = new Date(d * 86400000); return String(x.getUTCDate()).padStart(2, '0') + '/' + String(x.getUTCMonth() + 1).padStart(2, '0') + '/' + x.getUTCFullYear(); };

  function check(R, P, lang) {
    const en = lang === 'en';
    const out = [];
    const leaves = R.leaves.filter(r => r.start != null);
    const label = r => (en ? `${r.code} "${(r.t.name || '').trim()}"` : `${r.code} «${(r.t.name || '').trim()}»`);
    const cat = k => (en ? CATS[k][2] : CATS[k][1]);
    const tag = new Map(leaves.map(r => [r, catsOf(r.t.name)]));
    const linked = (a, b) => b.preds.some(L => L.from === a);

    /* 1) قواعد التسلسل: لكل فقرة كل الأعمال التي بدأت هي قبلها، في ملاحظة واحدة */
    const viol = new Map();
    for (const [A, B, scope] of RULES) {
      const as = leaves.filter(r => tag.get(r).includes(A) && !tag.get(r).includes(B));
      const bs = leaves.filter(r => tag.get(r).includes(B) && !tag.get(r).includes(A));
      if (!as.length || !bs.length) continue;
      for (const b of bs) {
        const pool = scope === 'group' ? as.filter(a => a.parent === b.parent) : as;
        if (!pool.length) continue;
        const first = pool.reduce((m, a) => (a.start < m.start ? a : m));
        if (b.start >= first.start || pool.some(a => linked(a, b))) continue;
        if (!viol.has(b)) viol.set(b, []);
        viol.get(b).push({ A, B, first });
      }
    }
    for (const [b, vs] of viol) {
      const B = vs[0].B;
      const lim = vs.reduce((m, v) => (v.first.start > m.first.start ? v : m));   // الأشد: أحدثها بدءاً
      const lag = Math.max(1, Math.min(30, Math.round(lim.first.work * 0.25)));
      const list = vs.map(v => (en ? `${cat(v.A)} — ${label(v.first)} (${fmt(v.first.start)})` : `${cat(v.A)} — الفقرة ${label(v.first)} (${fmt(v.first.start)})`)).join(en ? '; ' : '، ');
      out.push({
        key: `seq:${b.t.id}:${vs.map(v => v.A).sort().join('+')}`, sev: 'warn', i: b.i, rel: lim.first.i,
        msg: en ? `Sequence: ${label(b)} (${cat(B)}) starts ${fmt(b.start)}, before: ${list}.`
                : `خطأ تسلسل: الفقرة ${label(b)} (${cat(B)}) تبدأ ${fmt(b.start)} قبل بدء: ${list}.`,
        hint: en ? `Suggested: link it SS+${lag} to ${lim.first.code} (starts ${lag} working days after it starts).` : `المقترح: ربطها بالفقرة ${lim.first.code} بعلاقة SS+${lag} (تبدأ بعد بدئها بـ ${lag} يوم عمل).`,
        fix: { kind: 'link', from: lim.first.t.id, to: b.t.id, type: 'SS', lag }
      });
    }
    /* الاستلام يجب أن يكون بعد انتهاء الأعمال */
    const hand = leaves.filter(r => tag.get(r).includes('handover'));
    for (const h of hand) {
      const others = leaves.filter(r => !tag.get(r).includes('handover') && r !== h);
      if (!others.length) continue;
      const last = others.reduce((m, r) => (r.end > m.end ? r : m));
      if ((h.milestone ? h.start < last.end : h.start <= last.end) && !linked(last, h)) out.push({
        key: `seq:handover:${h.t.id}`, sev: 'warn', i: h.i, rel: last.i,
        msg: en ? `Sequence: handover ${label(h)} starts ${fmt(h.start)} before the works finish (${label(last)} finishes ${fmt(last.end)}).`
                : `خطأ تسلسل: الاستلام ${label(h)} يبدأ ${fmt(h.start)} قبل انتهاء الأعمال (الفقرة ${label(last)} تنتهي ${fmt(last.end)}).`,
        hint: en ? `Suggested: link it FS to ${last.code}.` : `المقترح: ربطه بالفقرة ${last.code} بعلاقة FS (يبدأ بعد انتهائها).`,
        fix: { kind: 'link', from: last.t.id, to: h.t.id, type: 'FS', lag: 0 }
      });
    }

    /* 2) بنية العلاقات */
    for (const L of R.links) {
      if (L.type === 'FS' && L.lag < 0) out.push({
        key: `lead:${L.from.t.id}>${L.to.t.id}`, sev: 'warn', i: L.to.i, rel: L.from.i,
        msg: en ? `Negative lag: ${L.to.code} is linked FS${L.lag} to ${L.from.code} — it starts before its predecessor finishes.` : `تأخير سالب: الفقرة ${L.to.code} مرتبطة بـ ${L.from.code} بعلاقة FS${L.lag}، أي تبدأ قبل انتهاء سابقتها.`,
        hint: en ? 'Use an SS link with a positive lag instead.' : 'الأوضح استعمال علاقة SS بتأخير موجب بدلاً منه.'
      });
      if ((L.type === 'SS' || L.type === 'FF') && L.lag < 0) out.push({
        key: `lead:${L.from.t.id}>${L.to.t.id}`, sev: 'warn', i: L.to.i, rel: L.from.i,
        msg: en ? `Negative lag: ${L.to.code} ${L.type}${L.lag} — it starts/finishes before ${L.from.code}.` : `تأخير سالب: الفقرة ${L.to.code} ${L.type}${L.lag} — تبدأ أو تنتهي قبل ${L.from.code}.`
      });
    }
    // علاقة زائدة: A→C مع وجود A→B→C (كلها FS)
    for (const L of R.links) {
      if (L.type !== 'FS') continue;
      const A = L.from, C = L.to;
      const via = A.succs.find(x => x.type === 'FS' && x.to !== C && x.to.succs.some(y => y.type === 'FS' && y.to === C && y.lag >= 0) && x.lag >= 0 && L.lag <= 0);
      if (via) out.push({
        key: `redundant:${A.t.id}>${C.t.id}`, sev: 'info', i: C.i, rel: A.i,
        msg: en ? `Redundant link: ${C.code} ← ${A.code} is already implied through ${via.to.code}.` : `علاقة زائدة: ربط ${C.code} بـ ${A.code} متحقق أصلاً عن طريق ${via.to.code}.`,
        hint: en ? 'Removing it keeps the schedule the same and clearer.' : 'حذفها لا يغيّر الجدول ويجعله أوضح.',
        fix: { kind: 'unlink', from: A.t.id, to: C.t.id }
      });
    }
    // نهايات مفتوحة (عند الاعتماد على الربط)
    if (R.links.length >= 3) {
      const ps = R.projStart, pe = R.projEnd, lastEnd = Math.max(...leaves.map(r => r.end));
      const noPred = leaves.filter(r => !r.preds.length && !r.succs.length);
      const openS = leaves.filter(r => !r.succs.length && r.preds.length && r.end < Math.min(pe, lastEnd) && !tag.get(r).includes('handover'));
      if (noPred.length) out.push({
        key: 'open:unlinked', sev: 'info', i: noPred[0].i,
        msg: en ? `${noPred.length} activities are not linked to any other (e.g. ${noPred.slice(0, 6).map(r => r.code).join(', ')}): their dates do not follow changes in the sequence.`
                : `${noPred.length} فقرة غير مرتبطة بأي فقرة (مثل ${noPred.slice(0, 6).map(r => r.code).join('، ')}): تواريخها لا تتبع تغيّر التسلسل.`
      });
      if (openS.length) out.push({
        key: 'open:succ', sev: 'info', i: openS[0].i,
        msg: en ? `${openS.length} activities have no successor and finish before the end (e.g. ${openS.slice(0, 6).map(r => r.code).join(', ')}): a delay in them will not show on the critical path.`
                : `${openS.length} فقرة بلا فقرة لاحقة وتنتهي قبل نهاية المشروع (مثل ${openS.slice(0, 6).map(r => r.code).join('، ')}): تأخرها لا يظهر على المسار الحرج.`
      });
      void ps;
    }
    // فقرة مسعّرة بمدة صفر
    for (const r of leaves) if (r.milestone && r.amount > 0) out.push({
      key: `zero:${r.t.id}`, sev: 'warn', i: r.i,
      msg: en ? `${label(r)} has an amount but zero duration: its whole weight falls on one day.` : `الفقرة ${label(r)} مسعّرة ومدتها صفر: وزنها كله يقع في يوم واحد.`
    });
    const ign = new Set((P && P.ignoreChecks) || []);
    return out.filter(x => !ign.has(x.key));
  }
  return { check, catsOf, nrm, CATS, RULES };
}));
