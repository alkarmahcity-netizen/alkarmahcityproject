'use strict';
/* دور لجنتي فتح العطاءات وتحليلها: لجنتان من خارج قسم العقود، تعمل كل منهما في نافذة خاصة بها
   ولا ترى من البرنامج إلا المناقصات التي حددها القسم لها، ولا تُدخل إلا فقرات محضرها.
   - القسم يُصدر لكل لجنة «رمز دخول» لمناقصة محددة (مع أمر التشكيل)، صالحاً حتى تاريخ يحدده.
   - ما تُدخله اللجنة يُحفظ «مسودة اللجنة» في c.cmte[k].draft ولا يمس بيانات المناقصة،
     ثم «تُسلِّمه» فيُقفل عليها؛ والقسم يعتمده (فتنتقل العطاءات إلى ملف المناقصة) أو يعيده للتصحيح.
   - لجنة التحليل لا تبدأ إلا بعد اعتماد العطاءات (محضر الفتح)، وتُدخل التدقيق والأهلية والترتيب والتوصية فقط.
   الدوال نقية تعمل في الواجهة وفي main.js (حاسبة الخادم تخدم حاسبة اللجنة على الشبكة بالقواعد نفسها). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Committee = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const KINDS = { openMin: 'لجنة فتح العطاءات', analysis: 'لجنة تحليل العطاءات' };
  const MINUTE = { openMin: 'محضر لجنة فتح العطاءات', analysis: 'محضر لجنة تحليل العطاءات' };
  /* فقرات المحضر التي تكتبها كل لجنة */
  const F = { openMin: ['tenderNo', 'openDate', 'hour', 'orderNo', 'orderDate', 'members', 'notes'], analysis: ['tenderNo', 'meetDate', 'orderNo', 'orderDate', 'members', 'recommendation', 'notes'] };
  /* حقول العطاء: لجنة الفتح تُنشئ العطاءات، ولجنة التحليل تُكمل حقول التدقيق على العطاءات المعتمدة فقط */
  const OPEN_BID = ['id', 'company', 'amount', 'bondAmount', 'bondForm', 'bondBank', 'bondExpiry', 'rep', 'sealed', 'openNote'];
  const ANA_BID = ['corrAmount', 'qLegal', 'qFin', 'qTech', 'excluded', 'rank', 'note'];
  const STATUS = { active: 'بانتظار اللجنة', returned: 'أُعيد للتصحيح', submitted: 'سلّمت المحضر', approved: 'اعتُمد', stopped: 'أُوقف الرمز' };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const str = (v, n) => String(v == null ? '' : v).slice(0, n || 400);
  const numOrBlank = v => { if (v === '' || v == null) return ''; const x = +String(v).replace(/[,٬\s]/g, '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632); return isFinite(x) ? x : ''; };
  const isDate = v => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(String(v));
  function rnd6() {
    let n;
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); n = a[0]; }
    else n = require('crypto').randomInt(0, 2 ** 32);
    return String(100000 + (n % 900000));
  }
  /* رمز غير مستعمل في أي لجنة نافذة */
  function newCode(records) {
    const used = new Set(); (records || []).forEach(c => Object.values((c && c.cmte) || {}).forEach(e => { if (e && e.code) used.add(e.code); }));
    let x; do { x = rnd6(); } while (used.has(x)); return x;
  }
  const valid = (e, t) => !!(e && e.code && e.status !== 'stopped' && (!e.until || e.until >= (t || today())));
  const canEdit = (e, t) => valid(e, t) && (e.status === 'active' || e.status === 'returned');
  /* لجنة التحليل تبدأ بعد اعتماد العطاءات: محضر فتح معتمد، أو عطاءات سجّلها القسم بنفسه */
  const ready = (c, k) => k === 'openMin' || ((c.bids || []).length > 0 && !(c.cmte && c.cmte.openMin && c.cmte.openMin.status !== 'approved' && c.cmte.openMin.status !== 'stopped'));
  /* المناقصات التي يفتحها رمز: [{c, k}] */
  function find(records, code, t) {
    code = str(code, 12).replace(/\D/g, ''); if (code.length !== 6) return [];
    const out = [];
    for (const c of records || []) for (const k of Object.keys(KINDS)) { const e = c && c.cmte && c.cmte[k]; if (e && e.code === code && valid(e, t)) out.push({ c, k }); }
    return out;
  }
  /* الرموز النافذة (لحاسبة الخادم: معرفة الرمز من بصمته دون إرساله) */
  const codes = (records, t) => { const s = new Set(); (records || []).forEach(c => Object.values((c && c.cmte) || {}).forEach(e => { if (valid(e, t)) s.add(e.code); })); return [...s]; };
  const pick = (o, ks) => { const r = {}; ks.forEach(k => { if (o && o[k] !== undefined) r[k] = o[k]; }); return r; };
  /* ما تراه اللجنة من المناقصة: لا شيء خارج المحضر (لا العقد ولا الضمانات ولا الشركات ولا رموز اللجنة الأخرى) */
  function view(c, k) {
    const forms = (c.doc || {}).forms || {}, e = (c.cmte || {})[k] || {};
    return {
      id: c.id, title: c.title || '', fileNo: c.fileNo || '', framework: c.framework || '', type: c.type || '', status: c.status || '', funding: c.funding || '', updated: c.updated || 0,
      tender: pick(c.tender || {}, ['no', 'announceDate', 'closeDate', 'openDate', 'validityDays', 'estimate', 'bondAmount', 'analysisDate', 'bidsCount']),
      listing: pick(c.listing || {}, ['duration']),
      bids: k === 'analysis' ? (c.bids || []).map(b => pick(b, OPEN_BID.concat(ANA_BID))) : [],
      doc: { forms: { committees: forms.committees || {}, [k]: forms[k] || {} } },
      cmte: { [k]: Object.assign(pick(e, ['until', 'orderNo', 'orderDate', 'members', 'status', 'draft', 'submittedAt', 'note', 'by']), { ready: ready(c, k) }) }
    };
  }
  /* تنظيف ما ترسله اللجنة: فقرات محضرها وحقول العطاءات المسموحة فقط */
  function clean(c, k, draft) {
    const d = draft || {}, f = {};
    F[k].forEach(x => { const v = str((d.f || {})[x], x === 'members' || x === 'notes' || x === 'recommendation' ? 4000 : 200); f[x] = /Date$/.test(x) && !isDate(v) ? '' : v; });
    let bids;
    if (k === 'openMin') {
      bids = (Array.isArray(d.bids) ? d.bids : []).slice(0, 200).map((b, i) => ({
        id: /^[\w-]{1,64}$/.test(String(b.id || '')) ? String(b.id) : 'b' + Date.now().toString(36) + i, company: str(b.company, 200), amount: numOrBlank(b.amount), bondAmount: numOrBlank(b.bondAmount),
        bondForm: str(b.bondForm, 30), bondBank: str(b.bondBank, 120), bondExpiry: isDate(b.bondExpiry || '') ? str(b.bondExpiry, 10) : '', rep: str(b.rep, 120), sealed: b.sealed !== false, openNote: str(b.openNote, 300) }));
    } else {
      const got = new Map((Array.isArray(d.bids) ? d.bids : []).map(b => [String(b && b.id), b]));
      bids = (c.bids || []).map(b => { const g = got.get(String(b.id)) || {}; return { id: b.id, corrAmount: numOrBlank(g.corrAmount), qLegal: g.qLegal !== false, qFin: g.qFin !== false, qTech: g.qTech !== false, excluded: !!g.excluded, rank: numOrBlank(g.rank), note: str(g.note, 300) }; });
    }
    return { f, bids };
  }
  /* حفظ اللجنة أو تسليمها: action 'save' | 'submit' */
  function apply(c, k, draft, action, who, now, t) {
    const e = c && c.cmte && c.cmte[k];
    if (!KINDS[k] || !e) return { ok: false, error: 'لا توجد لجنة لهذه المناقصة' };
    if (!valid(e, t)) return { ok: false, error: 'انتهت صلاحية رمز اللجنة: راجع قسم العقود' };
    if (!canEdit(e, t)) return { ok: false, error: e.status === 'approved' ? 'اعتمد القسم المحضر: لا تعديل عليه' : 'سُلِّم المحضر إلى القسم: لا تعديل إلا إذا أعاده للتصحيح' };
    if (!ready(c, k)) return { ok: false, error: 'لم تُعتمد العطاءات من محضر لجنة الفتح بعد' };
    const D = clean(c, k, draft), at = now || Date.now(), name = str(who, 80) || 'عضو اللجنة';
    if (action === 'submit') {
      const er = [];
      if (k === 'openMin') { if (!D.bids.length) er.push('لم تُسجَّل عطاءات'); D.bids.forEach((b, i) => { if (!b.company.trim()) er.push('العطاء ' + (i + 1) + ': اسم مقدم العطاء مطلوب'); }); }
      else { const r1 = D.bids.filter(b => +b.rank === 1 && !b.excluded); if (r1.length !== 1) er.push(r1.length ? 'أكثر من عطاء بالتسلسل 1' : 'حدّد المرشح الأول (التسلسل 1)'); }
      if (er.length) return { ok: false, error: er.join(' · ') };
    }
    Object.assign(e, { draft: D, by: name, savedAt: at });
    if (action === 'submit') Object.assign(e, { status: 'submitted', submittedAt: at, note: '' });
    (e.log = e.log || []).push({ at, who: name, a: action === 'submit' ? 'سلّم المحضر للقسم' : 'حفظ' + (k === 'openMin' ? ' (' + D.bids.length + ' عطاء)' : '') });
    if (e.log.length > 200) e.log = e.log.slice(-200);
    return { ok: true };
  }
  /* القسم يُصدر الرمز (أو يجدده)؛ المسودة السابقة تبقى */
  function issue(c, k, o, records, who, now) {
    c.cmte = Object.assign({}, c.cmte); const old = c.cmte[k] || {};
    const e = c.cmte[k] = Object.assign({}, old, { code: newCode(records), until: str(o.until, 10), orderNo: str(o.orderNo, 60), orderDate: str(o.orderDate, 10), members: str(o.members, 4000),
      status: old.status === 'approved' ? 'approved' : old.status === 'submitted' ? 'submitted' : 'active', issuedAt: now || Date.now() });
    (e.log = e.log || []).push({ at: now || Date.now(), who: str(who, 80), a: old.code ? 'رمز جديد' : 'إصدار الرمز' });
    return e;
  }
  function setStatus(c, k, status, who, note, now) {
    const e = c.cmte && c.cmte[k]; if (!e) return null;
    e.status = status; if (note != null) e.note = str(note, 600);
    (e.log = e.log || []).push({ at: now || Date.now(), who: str(who, 80), a: { returned: 'أعاده القسم للتصحيح', approved: 'اعتمده القسم', stopped: 'أوقف القسم الرمز', active: 'أعاد القسم تفعيل الرمز' }[status] + (note ? ': ' + str(note, 120) : '') });
    return e;
  }
  return { KINDS, MINUTE, F, OPEN_BID, ANA_BID, STATUS, newCode, valid, canEdit, ready, find, codes, view, clean, apply, issue, setStatus, today };
});
