'use strict';
/* دائرة تسجيل الشركات (tasjeel.mot.gov.iq/sh2): صفحة استعلام لكل نوع شركة، بحث بجزء من الاسم أو رقم الإضبارة.
   أعمدة النتيجة تختلف بالنوع. في «المحدودة» صف لكل شخص (مساهم، مدير مفوض، محاسب…) مع مؤشرات الشركة:
   دمج، تصفية، شطب، حجز شركة، القائمة السوداء. هنا تُقرأ الأعمدة وتُجمع الصفوف لكل إضبارة،
   وتُرتب المرشحات لشركة البرنامج، وتُستخرج التنبيهات. لا يعتمد على الواجهة (يُختبر في Node). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./link.js'));
  else root.Registrar = factory(root.Link);
})(typeof self !== 'undefined' ? self : this, function (Link) {
  const BASE = 'https://tasjeel.mot.gov.iq/sh2/';
  const KINDS = {
    national: { page: 'national_page.aspx', label: 'محدودة المسؤولية' },
    contributer: { page: 'contributer.aspx', label: 'مساهمة' },
    tadamony: { page: 'Tadamony.aspx', label: 'تضامنية' },
    simple: { page: 'simple.aspx', label: 'بسيطة' },
    individual: { page: 'individual_project.aspx', label: 'مشروع فردي' },
    public: { page: 'public.aspx', label: 'عامة (حكومية)' },
    foreign: { page: 'forign_page.aspx', label: 'أجنبية (فرع / مكتب)' },
    archive: { page: 'Archive.aspx', label: 'مؤرشفة' }
  };
  /* التحقق الجماعي: المحدودة والمؤرشفة أولاً، والبقية إن لم يُعثر عليها */
  const QUICK = ['national', 'archive'];
  const urlOf = k => BASE + KINDS[k].page;
  const T = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const RN = s => T(s).replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const COLS = [
    ['fileNo', /رقم الاضبار/], ['certNo', /رقم الشهاده|رقم الاجاز/], ['certDate', /تاريخ الشهاده|تاريخ التسجيل/], ['issuer', /صادر الشهاده/],
    ['name', /^اسم الشركه$/], ['capital', /راس ?المال|راسمال/], ['activity', /^النشاط$/], ['address', /عنوان|^العنوان$|المقر/],
    ['person', /^الاسم$|^اسم المساهم$/], ['role', /الصفه القانونيه/], ['manager', /المدير المفوض|^اسم المدير$/], ['partner', /^المساهم$/], ['lawyer', /المشاور القانوني/],
    ['liquidation', /تصفيه/], ['struck', /^شطب$/], ['seized', /حجز شركه/], ['black', /القائمه السوداء/], ['merged', /^دمج$/], ['kurd', /كوردستان/],
    ['status', /^الحاله$|عامله او غير/], ['ministry', /الوزار/], ['nationality', /^الجنسيه$/], ['companyType', /^نوع الشركه$/], ['branch', /فرع/]
  ];
  function mapHead(head) { const m = {}; (head || []).forEach((h, i) => { const t = RN(h); for (const [k, re] of COLS) if (m[k] == null && re.test(t)) { m[k] = i; break; } }); return m; }
  const yes = v => /^(yes|نعم|1|true)$/i.test(T(v));
  /* «5/14/2007 12:00:00 AM» → 2007-05-14؛ «14/5/2007» → 2007-05-14 */
  function isoDate(v) {
    const t = T(v); let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?\s*(AM|PM)?)?$/i.exec(t);
    if (m) { const us = !!m[4] || +m[2] > 12; const [d, mo] = us ? [m[2], m[1]] : [m[1], m[2]]; if (+mo >= 1 && +mo <= 12 && +d >= 1 && +d <= 31) return m[3] + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); return m ? m[0] : '';
  }
  const num = v => { const t = T(v).replace(/[,٬]/g, ''); return /^\d+(\.\d+)?$/.test(t) ? +t : null; };
  const FLAGS = { liquidation: 'قيد التصفية', struck: 'مشطوبة', seized: 'محجوزة', black: 'في القائمة السوداء (مسجل الشركات)', merged: 'مدموجة' };

  /* صفوف صفحة واحدة → شركات مجمّعة بالإضبارة */
  function parse(kind, head, rows) {
    const m = mapHead(head), g = (r, k) => (m[k] == null ? '' : T(r[m[k]]));
    if (m.name == null) return { kind, error: 'لم يُعثر على عمود «اسم الشركة»', companies: [] };
    const by = new Map();
    for (const r of rows || []) {
      if (!r || !g(r, 'name')) continue;
      const fileNo = g(r, 'fileNo'), key = fileNo || g(r, 'name');
      let c = by.get(key);
      if (!c) {
        c = { kind, kindLabel: KINDS[kind] ? KINDS[kind].label : kind, fileNo, name: g(r, 'name'), certNo: g(r, 'certNo'), certDate: isoDate(g(r, 'certDate')), issuer: g(r, 'issuer'), capital: num(g(r, 'capital')), activity: g(r, 'activity'),
          address: g(r, 'address').replace(/\|a$/, '').split('|').filter(Boolean).join(' / '), status: g(r, 'status'), ministry: g(r, 'ministry'), nationality: g(r, 'nationality'), branch: g(r, 'branch'), companyType: g(r, 'companyType'), flags: {}, people: [] };
        by.set(key, c);
      }
      for (const f of Object.keys(FLAGS)) if (m[f] != null && yes(g(r, f))) c.flags[f] = true;
      if (m.kurd != null && yes(g(r, 'kurd'))) c.kurd = true;
      const add = (name, role) => { name = T(name); if (name && name !== '/' && !c.people.some(p => p.name === name && p.role === role)) c.people.push({ name, role }); };
      if (m.person != null) add(g(r, 'person'), g(r, 'role') || (m.person != null && /مساهم/.test(RN(head[m.person])) ? 'المساهم' : ''));
      if (m.manager != null) add(g(r, 'manager'), 'المدير المفوض');
      if (m.partner != null) add(g(r, 'partner'), 'المساهم');
      if (m.lawyer != null) add(g(r, 'lawyer'), 'المشاور القانوني');
    }
    const companies = [...by.values()].map(c => Object.assign(c, { manager: (c.people.find(p => /مدير/.test(RN(p.role))) || {}).name || '' }));
    if (kind === 'archive') companies.forEach(c => { c.archived = true; });
    return { kind, companies, rows: (rows || []).length };
  }

  /* نص البحث: رقم الإضبارة إن رُبطت، وإلا الاسم الصريح (بلا «شركة» ولا «للمقاولات العامة المحدودة») */
  const term = p => (p && p.reg && p.reg.fileNo) ? String(p.reg.fileNo) : Link.companyCore(p && p.name ? p.name : p).replace(/\s*\(مثال\)\s*/g, '').trim();
  const fullKey = s => RN(s).replace(/^(?:شركه|مكتب)\s+/, '').replace(/[\s.،,\-–_()«»"'/]+/g, '');
  const personKey = s => RN(s).replace(/[^ء-ي]+/g, '');
  /* ترتيب المرشحات لشركة البرنامج: الاسم الكامل، ثم الاسم الصريح، ثم المدير المفوض */
  function rank(party, companies) {
    const names = [party.name].concat(party.aliases || []).filter(Boolean), mgrs = [party.manager].concat(party.managers || []).filter(Boolean).flatMap(x => String(x).split(/\s*[،,]\s*/)).map(personKey).filter(Boolean);
    return (companies || []).map(c => {
      const full = names.some(n => fullKey(n) === fullKey(c.name)), core = names.some(n => Link.sameCompany(n, c.name)), mgr = mgrs.length && c.people.some(p => mgrs.includes(personKey(p.name)));
      const file = party.reg && party.reg.fileNo && String(party.reg.fileNo) === String(c.fileNo) && party.reg.kind === c.kind;
      const score = (file ? 8 : 0) + (full ? 4 : 0) + (core ? 2 : 0) + (mgr ? 2 : 0);
      return { c, score, full, core, mgr: !!mgr, file: !!file, sure: !!(file || full || (core && mgr)) };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score || (a.c.archived ? 1 : 0) - (b.c.archived ? 1 : 0));
  }
  /* ما يُحفظ مع الطرف */
  const snapshot = (c, at) => ({ kind: c.kind, kindLabel: c.kindLabel, fileNo: c.fileNo, name: c.name, certNo: c.certNo, certDate: c.certDate, capital: c.capital, activity: c.activity, address: c.address, status: c.status,
    manager: c.manager, people: (c.people || []).filter(p => /مدير|مساهم|شريك|مالك/.test(RN(p.role)) || !p.role).slice(0, 30), flags: Object.assign({}, c.flags), archived: !!c.archived, at });

  /* تنبيهات الشركة من سجلها. o.works: عقد أشغال (يُنبَّه إن لم يكن النشاط مقاولات) */
  function issues(reg, party, o) {
    if (!reg) return [];
    const out = [];
    Object.keys(FLAGS).forEach(f => { if (reg.flags && reg.flags[f]) out.push({ level: f === 'merged' ? 'warn' : 'bad', text: FLAGS[f] }); });
    if (reg.archived) out.push({ level: 'bad', text: 'إضبارتها في «الشركات المؤرشفة»' });
    if (reg.status && /غير عامل|منحل|مصفا|ملغا/.test(RN(reg.status))) out.push({ level: 'bad', text: 'الحالة: ' + reg.status });
    if ((!o || o.works !== false) && reg.activity && !/مقاول|انشاء|بناء|هندس/.test(RN(reg.activity))) out.push({ level: 'warn', text: 'نشاطها المسجل «' + reg.activity + '» وليس مقاولات' });
    const pm = party && [party.manager].concat(party.managers || []).filter(Boolean).flatMap(x => String(x).split(/\s*[،,]\s*/)).map(personKey).filter(Boolean);
    if (pm && pm.length && reg.manager && !pm.includes(personKey(reg.manager))) out.push({ level: 'warn', text: 'المدير المفوض في مسجل الشركات «' + reg.manager + '» يختلف عما في البرنامج' });
    return out;
  }
  const summary = r => [r.kindLabel, r.fileNo ? 'إضبارة ' + r.fileNo : '', r.certNo ? 'شهادة ' + r.certNo : '', r.certDate ? 'في ' + r.certDate : '', r.capital != null ? 'رأس المال ' + Number(r.capital).toLocaleString('en') : '', r.activity ? 'النشاط: ' + r.activity : '', r.manager ? 'المدير المفوض: ' + r.manager : ''].filter(Boolean).join(' · ');

  return { BASE, KINDS, QUICK, urlOf, mapHead, parse, term, rank, snapshot, issues, summary, isoDate, FLAGS, fullKey };
});
