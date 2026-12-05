'use strict';
/* الربط مع مشاريع النظام الموحد (سجل المشاريع المشترك registry.json، الموقف العام).
   مفاتيح المطابقة ثلاثة، ويكفي اثنان منها:
   - رقم العقد: الرقم نفسه، وسنته إن عُرفت في الطرفين (أرقام العقود تبدأ من جديد كل سنة).
   - اسم الشركة الصريح: «روعة البارق» لا «شركة روعة البارق للمقاولات العامة لصاحبها فلان».
   - اسم المشروع: لا يُحسب إلا إذا تطابق بنسبة 90٪ فأكثر.
   فالربط: رقم العقد + الشركة، أو أحدهما + اسم المشروع (٩٠٪). وإن طابق العقدَ أكثرُ من مشروع بالدرجة نفسها يُترك للاختيار. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Link = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const NAME_MIN = 0.9;
  const toEn = s => String(s == null ? '' : s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
  const RN = s => toEn(s).replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();

  /* اسم الشركة الصريح */
  const LEAD = /^(?:شركه|شركات|مكتب|مؤسسه|مجموعه|مصنع|معمل|ورشه|المقاول|مقاول)\s+/;
  const OWNER = /\s+(?:ل|و)?(?:صاحب|صاحبه|صاحبها|صاحبتها|مالك|مالكها|لمالكها|مديرها|المدير|مدير|وشريكه|شريكه|وشركاه|شركاه|وشركاءه|ومالكها|ممثله|ويمثلها|يمثلها)(?:\s|$).*$/;
  const KIND = /^(?:ل|و|ول|لل|وال|ال)?(?:مقاولات|مقاولاتها|تجاره|التجاره|تجاريه|استثمار|استثمارات|استثماريه|خدمات|خدميه|انشاءات|انشائيه|اعمار|بناء|هندسه|هندسيه|استشارات|استشاريه|نقل|توريد|توريدات|تجهيز|تجهيزات|صناعه|صناعات|زراعه|زراعيه|سياحه|عامه|العامه|محدوده|المحدوده|مساهمه|المسوليه|المسؤوليه|ذ|م|خاصه|الخاصه|العقاريه|عقاريه|والطرق|طرق|جسور|مشاريع|المشاريع|حلول|تكنولوجيا|الكترونيه|مختلطه|اهليه|فرع)$/;
  function companyCore(name) {
    let s = RN(name);
    if (!s) return '';
    const par = (s.match(/\(([^)]+)\)/g) || []).map(x => x.slice(1, -1).trim()).filter(x => x && !/^مثال$/.test(x));
    s = s.replace(OWNER, '');
    for (let i = 0; i < 3 && LEAD.test(s); i++) s = s.replace(LEAD, '');
    if (par.length) s = par[0];
    const toks = s.replace(/[()«»"'.,،\-–—/\\]+/g, ' ').split(' ').filter(Boolean).filter(t => t !== 'مثال');
    const cut = toks.findIndex((t, i) => i > 0 && KIND.test(t));
    return (cut > 0 ? toks.slice(0, cut) : toks).join(' ');
  }
  /* مفتاح المقارنة: بلا مسافات ولا «ال» في أول الكلمات («البارق» = «بارق») */
  const coKey = name => companyCore(name).split(' ').map(t => t.replace(/^ال(?=..)/, '')).join('');
  function sameKey(x, y) {
    if (!x || !y) return false;
    if (x === y) return true;
    const [s, l] = x.length < y.length ? [x, y] : [y, x];
    return s.length >= 5 && l.startsWith(s) && l.length - s.length <= 3;   // «الصقر» و«الصقر الذهبي» لا؛ «البارق» و«البارقي» نعم
  }
  const sameCompany = (a, b) => sameKey(coKey(a), coKey(b));

  /* رقم العقد وسنته */
  function contractKey(no, year) {
    const t = toEn(no), m = /(\d+)/.exec(t);
    const y = (/(?:\/|لسنه|لسنة|سنه|سنة|\s)\s*((?:19|20)\d{2})\b/.exec(RN(t)) || [])[1] || (/^(?:19|20)\d{2}$/.test(String(year || '').trim()) ? String(year).trim() : '');
    return { no: m ? String(+m[1]) : '', year: y };
  }
  const sameContract = (a, b) => !!(a.no && b.no && a.no === b.no && (!a.year || !b.year || a.year === b.year));

  /* اسم المشروع: نسبة التطابق (Levenshtein) بعد توحيد الكتابة وحذف علامات الترقيم */
  const titleN = s => RN(s).replace(/[()«»"'.,،:؛\-–—/\\]+/g, ' ').replace(/(^| )(?:مشروع|م)(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
  function similarity(a, b) {
    const x = titleN(a), y = titleN(b);
    if (!x || !y) return 0;
    if (x === y) return 1;
    const n = x.length, m = y.length;
    if (Math.min(n, m) / Math.max(n, m) < NAME_MIN - 0.02) return Math.min(n, m) / Math.max(n, m) * 0.9;
    let prev = new Array(m + 1), cur = new Array(m + 1);
    for (let j = 0; j <= m; j++) prev[j] = j;
    for (let i = 1; i <= n; i++) {
      cur[0] = i;
      for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
      [prev, cur] = [cur, prev];
    }
    return 1 - prev[m] / Math.max(n, m);
  }

  /* مطابقة كل العقود بالمشاريع. ctx: { companyOf(c) } اسم شركة العقد.
     النتيجة لكل عقد: { status: linked | ambiguous | none, project, how, sim, cands } */
  function match(records, projects, ctx) {
    const P = (projects || []).filter(p => p && (p.name || p.contractNo)).map(p => ({ p, ck: contractKey(p.contractNo, p.year), co: coKey(p.contractor) }));
    const byNo = new Map(), byCo = new Map();
    P.forEach(x => { if (x.ck.no) (byNo.get(x.ck.no) || byNo.set(x.ck.no, []).get(x.ck.no)).push(x); if (x.co) (byCo.get(x.co) || byCo.set(x.co, []).get(x.co)).push(x); });
    const out = new Map();
    for (const c of records || []) {
      const ck = contractKey(c.contractNo, (c.source && c.source.year) || String(c.signDate || '').slice(0, 4)), co = ctx && ctx.companyOf ? ctx.companyOf(c) : (c.supplierName || ''), cok = coKey(co);
      const cand = new Set([...(ck.no ? byNo.get(ck.no) || [] : []), ...(cok ? byCo.get(cok) || [] : [])]);
      if (cok) for (const [k, L] of byCo) if (k !== cok && sameKey(cok, k)) L.forEach(x => cand.add(x));
      const ok = [];
      for (const x of cand) {
        const n = sameContract(ck, x.ck), s = sameKey(cok, x.co), sim = similarity(c.title, x.p.name), t = sim >= NAME_MIN;
        if ((n && s) || (n && t) || (s && t)) ok.push({ p: x.p, sim, score: (n ? 2 : 0) + (s ? 2 : 0) + sim * 2, how: [n && 'رقم العقد', s && 'الشركة', t && 'اسم المشروع ' + Math.round(sim * 100) + '٪'].filter(Boolean).join(' + ') });
      }
      ok.sort((a, b) => b.score - a.score);
      if (!ok.length) out.set(c.id, { status: 'none', cands: [] });
      else if (ok.length > 1 && ok[0].score - ok[1].score < 0.05 && String(ok[0].p.fileNo) !== String(ok[1].p.fileNo)) out.set(c.id, { status: 'ambiguous', cands: ok.slice(0, 5) });
      else out.set(c.id, Object.assign({ status: 'linked', project: ok[0].p, cands: ok.slice(0, 5) }, { how: ok[0].how, sim: ok[0].sim }));
    }
    return out;
  }
  /* لقطة المشروع المحفوظة في العقد (تُعرض في ملف العقد دون الحاجة إلى ملف الموحد) */
  const SNAP = ['fileNo', 'name', 'contractor', 'contractNo', 'year', 'district', 'fund', 'orig', 'total', 'start', 'dur', 'totalDays', 'planEnd', 'actualEnd', 'planPct', 'actualPct', 'status'];
  const snapshot = p => { const o = {}; SNAP.forEach(k => { if (p[k] != null && p[k] !== '') o[k] = p[k]; }); if (o.fileNo != null) o.fileNo = String(o.fileNo); return o; };
  /* البحث المتقارب عن اسم شركة: يتسامح مع الهمزات والتاء المربوطة والياء والتشكيل و«شركة» و«ال» والمسافات والأخطاء الإملائية القليلة.
     النتيجة مرتبة: [{ name, score }] والدرجة بين 0 و1 */
  const bigrams = k => { const o = new Map(); for (let i = 0; i < k.length - 1; i++) { const g = k.slice(i, i + 2); o.set(g, (o.get(g) || 0) + 1); } return o; };
  function dice(a, b) {
    if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
    const A = bigrams(a), B = bigrams(b); let n = 0;
    for (const [g, x] of A) n += Math.min(x, B.get(g) || 0);
    return 2 * n / (a.length - 1 + b.length - 1);
  }
  function lev(x, y) {
    const n = x.length, m = y.length; if (!n || !m) return 0;
    let prev = Array.from({ length: m + 1 }, (_, j) => j), cur = new Array(m + 1);
    for (let i = 1; i <= n; i++) { cur[0] = i; for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); [prev, cur] = [cur, prev]; }
    return 1 - prev[m] / Math.max(n, m);
  }
  const flat = s => RN(s).replace(/[()«»"'.,،:؛\-–—/\\]+/g, ' ').split(' ').filter(t => t && t !== 'مثال').map(t => t.replace(/^ال(?=..)/, '')).join('');
  function coScore(q, name) {
    const qk = coKey(q) || flat(q), k = coKey(name) || flat(name), qf = flat(q), nf = flat(name);
    if (!qk || !k) return 0;
    if (qk === k || qf === nf) return 1;
    let s = 0;
    if (k.startsWith(qk) || nf.startsWith(qf)) s = 0.95;
    else if (k.includes(qk) || nf.includes(qf)) s = qk.length >= 3 ? 0.85 : 0.5;
    s = Math.max(s, dice(qk, k), lev(qk, k) * 0.95);
    if (qk.length < k.length) s = Math.max(s, lev(qk, k.slice(0, qk.length)) * 0.9);   // بداية الاسم مع خطأ إملائي («البارك» ← «البارق للمقاولات»)
    return Math.min(1, s);
  }
  function suggest(q, names, limit, min) {
    if (!String(q || '').trim()) return [];
    const seen = new Set(), out = [];
    for (const n of names || []) { const t = String(n || '').trim(); if (!t || seen.has(t)) continue; seen.add(t); const score = coScore(q, t); if (score >= (min == null ? 0.5 : min)) out.push({ name: t, score }); }
    return out.sort((a, b) => b.score - a.score || a.name.length - b.name.length).slice(0, limit || 8);
  }
  /* اسم مكتوب يشبه شركة مسجلة ولا يطابقها حرفياً: «هل تقصد …؟» */
  function nearName(q, names) { const t = String(q || '').trim(); if (!t || (names || []).some(n => String(n).trim() === t)) return null; const s = suggest(t, names, 1, 0.8)[0]; return s || null; }
  /* ملف عقد من مشروع في النظام الموحد ليس له ملف في العقود (المشاريع القديمة): يُنشأ «سجلاً مستورداً» يُراجَع فتُحدَّد حالته الفعلية،
     ثم تُضاف ملاحقه ويُغلق كأي عقد. فرق الكلفة الكلية عن الأصلية والمدة الكلية عن الأصلية يُنبَّه عليه ليُسجَّل ملاحق. */
  function toContract(p, opt) {
    const o = opt || {}, n = x => { const v = Number(String(x == null ? '' : x).replace(/[,\s]/g, '')); return isFinite(v) && v > 0 ? v : 0; };
    const iso = x => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(x || '')); return m ? m[0] : ''; };
    const orig = n(p.orig), total = n(p.total), dur = n(p.dur), tdays = n(p.totalDays), notes = [];
    const amount = orig || total, yr = String(p.year || '').trim(), no = String(p.contractNo || '').trim();
    if (orig && total && total !== orig) notes.push('الكلفة الكلية في النظام الموحد ' + total.toLocaleString('en-US') + ' والأصلية ' + orig.toLocaleString('en-US') + ' (الفرق ' + (total - orig).toLocaleString('en-US') + '): سجّل أوامر التغيير ملاحق في «الملاحق»');
    if (dur && tdays && tdays !== dur) notes.push('المدة الكلية في النظام الموحد ' + tdays + ' يوماً والأصلية ' + dur + ' (الفرق ' + (tdays - dur) + '): سجّل التمديدات ملاحق في «الملاحق»');
    if (!no) notes.push('لا رقم عقد في النظام الموحد: أكمله من الاضبارة');
    if (!amount) notes.push('لا مبلغ للعقد في النظام الموحد');
    return { id: 'reg-' + String(p.fileNo).replace(/[^\w؀-ۿ-]/g, '-') + '-' + (o.uid || Date.now().toString(36)), legacy: true, status: 'pending', updated: o.now || Date.now(),
      fileNo: p.fileNo != null ? String(p.fileNo) : '', title: String(p.name || '(بلا اسم مشروع)').trim(), contractNo: no ? (yr && !no.includes('/') ? no + '/' + yr : no) : '',
      supplierName: String(p.contractor || '').trim(), buyer: 'ديوان محافظة الأنبار', type: 'works', method: '', startBasis: '', conditions: '', framework: '',
      amount: amount || '', duration: dur || '', startDate: iso(p.start), signDate: '', award: {}, funding: String(p.fund || '').trim(), beneficiary: '',
      listing: p.district ? { district: String(p.district).trim(), has: { district: true } } : undefined,
      source: { kind: 'registry', fileNo: p.fileNo != null ? String(p.fileNo) : '', year: yr, status: p.status || '' }, importNotes: notes, importFixes: [],
      link: Object.assign(snapshot(p), { how: 'أُنشئ من النظام الموحد', at: o.today || '' }),
      penaltyPct: '', overheadPct: '', maintenanceMonths: '', special: {}, guarantees: [], amendments: [], history: [], deadlines: [], notes: '' };
  }
  return { toContract, suggest, coScore, nearName, companyCore, coKey, sameCompany, contractKey, sameContract, similarity, match, snapshot, NAME_MIN };
});
