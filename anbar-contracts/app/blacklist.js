'use strict';
/* القائمة السوداء والشركات المتلكئة من «منصة الاستعلام» في وزارة التخطيط (blacklist.mop.gov.iq).
   في المنصة ثلاث قوائم، وفي كل منها المدرجة والمرفوعة والمشطوبة معاً، فيُقرأ «وضع الشركة» لكل صف:
   - القائمة السوداء – القانونية:        اسم الشركة، المدير المفوض، تاريخ الإدراج، تاريخ الرفع الفعلي، الوضع، الملاحظات
   - القائمة السوداء – العقود الحكومية:  + الجنسية، الجهة طالبة الإدراج، قرار التعليق، قرار الإدراج، مدة الإدراج، سبب الإدراج
   - الشركات المتلكئة – العقود الحكومية: مثل السابقة دون قرار التعليق ومدته
   المطابقة بشركات البرنامج (الأطراف بصفة «شركة»): الاسم الصريح للشركة (Link.coKey) بعد حذف «شركة … للمقاولات العامة المحدودة».
   تكون «مؤكدة» إذا تطابق الاسم الكامل أو المدير المفوض أيضاً، وإلا «محتملة» يقرر فيها الموظف.
   لا يعتمد على الواجهة (يُختبر في Node). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./link.js'));
  else root.Blacklist = factory(root.Link);
})(typeof self !== 'undefined' ? self : this, function (Link) {
  const BASE = 'https://blacklist.mop.gov.iq/';
  const LISTS = {
    legal: { label: 'القائمة السوداء – الدائرة القانونية', kind: 'black', slug: 'القائمة-السوداء-القانونية' },
    contracts: { label: 'القائمة السوداء – العقود الحكومية', kind: 'black', slug: 'القائمة-السوداء-العقود-الحكومية' },
    lagging: { label: 'الشركات المتلكئة – العقود الحكومية', kind: 'lag', slug: 'الشركات-المتلكئة-العقود-الحكومية' }
  };
  const urlOf = k => BASE + encodeURIComponent(LISTS[k].slug) + '/';
  const T = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const RN = s => T(s).replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  /* الاسم الكامل بلا «شركة» ولا ترقيم ولا مسافات */
  const fullKey = s => RN(s).replace(/^(?:شركه|مكتب)\s+/, '').replace(/[\s.،,\-–_()«»"'/]+/g, '');
  const personKey = s => RN(s).replace(/[^ء-ي]+/g, '').replace(/^(?:السيد|السيده)/, '');

  const COLS = {
    name: /اسم الشركه|اسم الشركة|أسم الشركة|اسم المكتب/, manager: /المدير/, status: /وضع/, nationality: /الجنسي/, requester: /الجهه طالبه|الجهة طالبة/,
    suspend: /قرار التعليق/, decision: /قرار الادراج|قرار الإدراج/, listDate: /تاريخ الادراج|تاريخ الإدراج/, period: /مده الادراج|مدة الإدراج|مدة الادراج/,
    liftDate: /تاريخ الرفع/, notes: /ملاحظ/, reason: /سبب/
  };
  const mapHead = head => { const m = {}; (head || []).forEach((h, i) => { const t = T(h); for (const [k, re] of Object.entries(COLS)) if (m[k] == null && (re.test(t) || re.test(RN(t)))) { m[k] = i; break; } }); return m; };
  /* وضع الشركة: مدرجة / ممنوعة → listed، مشطوبة → struck (شُطب تسجيلها، فلا يُتعاقد معها)، مرفوعة → lifted */
  function statusOf(s) {
    const t = RN(s);
    if (/مرفوع|رفعت|رفع/.test(t)) return 'lifted';
    if (/مشطوب|شطب/.test(t)) return 'struck';
    if (/مدرج|ممنوع|معلق/.test(t)) return 'listed';
    return t ? 'other' : 'listed';
  }
  const STATUS = { listed: 'مدرجة', struck: 'مشطوبة', lifted: 'مرفوعة', other: 'غير محدد' };
  const active = e => e.status === 'listed' || e.status === 'struck';

  /* قراءة قائمة: الرأس والصفوف كما تعرضها المنصة (أو كما نُسخت إلى Excel) */
  function parse(key, head, rows) {
    const m = mapHead(head), g = (r, k) => (m[k] == null ? '' : T(r[m[k]]));
    if (m.name == null) return { key, error: 'لم يُعثر على عمود «اسم الشركة»', entries: [] };
    const entries = [];
    for (const r of rows || []) {
      if (!r) continue;
      const name = g(r, 'name'); if (!name || name.length < 3) continue;
      const e = { list: key, name, manager: g(r, 'manager').replace(/^\/$/, ''), statusText: g(r, 'status'), status: statusOf(g(r, 'status')) };
      ['nationality', 'requester', 'suspend', 'decision', 'listDate', 'period', 'liftDate', 'notes', 'reason'].forEach(k => { const v = g(r, k); if (v) e[k] = v; });
      entries.push(e);
    }
    return { key, entries, columns: Object.keys(m) };
  }
  /* تمييز القائمة من رأس ملف منسوخ */
  function guessList(head) {
    const m = mapHead(head);
    if (m.listDate != null && m.requester == null) return 'legal';
    if (m.suspend != null || m.period != null) return 'contracts';
    return m.requester != null ? 'lagging' : '';
  }
  /* إيجاد صف الرأس في ورقة Excel */
  function findHeader(rows) {
    for (let i = 0; i < Math.min(30, (rows || []).length); i++) { const m = mapHead(rows[i] || []); if (m.name != null && m.status != null) return i; }
    return -1;
  }

  /* مطابقة شركات البرنامج. parties: الأطراف؛ entries: صفوف القوائم كلها.
     النتيجة: { add, maybe, lift, keep, lagAdd, lagLift, hits } لكل منها { party, entries, sure } */
  function match(parties, entries) {
    const P = (parties || []).filter(p => p && p.role === 'supplier');
    const idx = new Map();
    (entries || []).forEach(e => { const k = Link.coKey(e.name); if (k) (idx.get(k) || idx.set(k, []).get(k)).push(e); });
    const keys = [...idx.keys()];
    const out = { add: [], maybe: [], lift: [], keep: [], lagAdd: [], lagLift: [], hits: 0 };
    for (const p of P) {
      const names = [p.name].concat(p.aliases || []).filter(Boolean), mgrs = [p.manager].concat(p.managers || []).filter(Boolean).flatMap(x => String(x).split(/\s*[،,]\s*/));
      const found = new Map();
      for (const nm of names) {
        const k = Link.coKey(nm); if (!k) continue;
        for (const kk of keys) if (kk === k || (kk.length >= 5 && k.length >= 5 && (kk.startsWith(k) || k.startsWith(kk)) && Math.abs(kk.length - k.length) <= 3)) idx.get(kk).forEach(e => {
          const sure = fullKey(e.name) === fullKey(nm) || (e.manager && mgrs.some(m => personKey(m) && personKey(m) === personKey(e.manager)));
          const prev = found.get(e); if (!prev || (sure && !prev.sure)) found.set(e, { e, sure });
        });
      }
      if (!found.size) {
        if (p.mop && p.mop.black && p.blacklisted) out.lift.push({ party: p, entries: [], sure: true, why: 'لم تعد في القائمة' });
        if (p.mop && p.mop.lag && p.mopLag) out.lagLift.push({ party: p, entries: [], sure: true, why: 'لم تعد في القائمة' });
        continue;
      }
      out.hits++;
      const F = [...found.values()], E = F.map(x => x.e), sure = F.some(x => x.sure);
      const B = F.filter(x => LISTS[x.e.list].kind === 'black'), L = F.filter(x => LISTS[x.e.list].kind === 'lag');
      const bAct = B.filter(x => active(x.e)), lAct = L.filter(x => active(x.e));
      const bSure = bAct.some(x => x.sure), lSure = lAct.some(x => x.sure);
      const item = { party: p, entries: E, sure };
      if (bAct.length) {
        if (p.blacklisted) out.keep.push(Object.assign({}, item, { sure: bSure }));
        else (bSure ? out.add : out.maybe).push(Object.assign({}, item, { sure: bSure, kind: 'black' }));
      } else if (p.blacklisted && B.length) out.lift.push(Object.assign({}, item, { sure: !!(p.mop && p.mop.black), why: 'مرفوعة في المنصة' + (B[0].e.liftDate ? ' بتاريخ ' + B[0].e.liftDate : '') }));
      if (lAct.length && !p.mopLag) (lSure ? out.lagAdd : out.maybe).push(Object.assign({}, item, { sure: lSure, kind: 'lag' }));
      else if (!lAct.length && p.mopLag && L.length) out.lagLift.push(Object.assign({}, item, { sure: true, why: 'مرفوعة من قائمة المتلكئة' }));
    }
    return out;
  }

  /* تطبيق ما وافق عليه الموظف. dec: [{ id, black?: true|false, lag?: true|false }]؛ E: صفوف المطابقة لكل طرف */
  function apply(parties, dec, found, at) {
    const byId = new Map((parties || []).map(p => [p.id, p])); let n = 0;
    for (const d of dec || []) {
      const p = byId.get(d.id); if (!p) continue;
      const ents = (found && found[d.id]) || [];
      p.mop = Object.assign({}, p.mop, { at, entries: ents.map(e => ({ list: e.list, name: e.name, status: e.status, statusText: e.statusText, decision: e.decision || e.listDate || '', liftDate: e.liftDate || '', reason: e.reason || e.notes || '', requester: e.requester || '' })) });
      if (d.black === true) { p.blacklisted = true; p.mop.black = true; }
      if (d.black === false) { p.blacklisted = false; p.mop.black = false; }
      if (d.lag === true) { p.mopLag = true; p.mop.lag = true; }
      if (d.lag === false) { p.mopLag = false; p.mop.lag = false; }
      p.updated = Date.now(); n++;
    }
    return n;
  }
  const summary = e => [STATUS[e.status] + (e.statusText && STATUS[e.status] !== e.statusText ? ' (' + e.statusText + ')' : ''), e.decision ? 'قرار ' + e.decision : e.listDate ? 'أُدرجت ' + e.listDate : '', e.liftDate ? 'رُفعت ' + e.liftDate : '', e.requester ? 'بطلب ' + e.requester : '', e.reason || e.notes || ''].filter(Boolean).join(' · ');

  return { BASE, LISTS, urlOf, parse, guessList, findHeader, mapHead, statusOf, STATUS, active, match, apply, summary, fullKey };
});
