'use strict';
/* نواة نظام قسم العقود: الثوابت، آلة حالات العقد، المهل، قواعد التحقق.
   لا تعتمد على الواجهة ولا على Electron: تعمل في الصفحة (window.Core) وفي Node للاختبار (require).
   كل قاعدة تأخذ نسختها من الإطار الحاكم للعقد (2014 / 2025)، والأرقام القابلة للتغيير في RULES_DEFAULT
   ويمكن للقسم تعديلها من «الإعدادات» دون إصدار جديد. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  /* ---------------- القوائم الثابتة ---------------- */
  const FRAMEWORKS = { '2014': 'تعليمات تنفيذ العقود الحكومية 2/2014', '2025': 'تعليمات تنفيذ العقود الحكومية 1/2025' };
  const CONDITIONS = {
    civil: 'شروط المقاولة لأعمال الهندسة المدنية',
    elecmech: 'شروط المقاولة للأعمال الكهربائية والميكانيكية',
    sbd_works: 'الوثيقة القياسية — أشغال',
    sbd_small: 'الوثيقة القياسية — أشغال صغيرة',
    sbd_supply: 'الوثيقة القياسية — تجهيز',
    sbd_consult: 'الوثيقة القياسية — خدمات استشارية',
    other: 'أخرى'
  };
  /* صيغة العقد. الإشراف والاستشارة والخدمات بلا مدة صيانة ولا قبول نهائي بعدها */
  const CONTRACT_TYPES = { works: 'عقد مقاولة (أشغال)', supply: 'عقد تجهيز', supervision: 'عقد إشراف', consult: 'عقد استشارة', services: 'عقد خدمات' };
  const hasMaintenance = c => !['supervision', 'consult', 'services'].includes(c.type);
  /* أساس المباشرة حسب بنود العقد: تبدأ مدة العقد من تاريخ الحدث المذكور في العقد */
  const START_BASES = {
    sign: { label: 'مباشرة بعد توقيع العقد', field: 'signDate', event: 'توقيع العقد' },
    ratify: { label: 'مباشرة بعد تصديق العقد', field: 'ratifyDate', event: 'تصديق العقد' },
    site: { label: 'مباشرة بعد تسليم الموقع', field: 'siteDate', event: 'تسليم الموقع' },
    engineer: { label: 'مباشرة بعد مباشرة المهندس المقيم', field: 'engineerDate', event: 'مباشرة المهندس المقيم' }
  };
  const METHODS = { open: 'مناقصة عامة', limited: 'مناقصة محدودة', direct_inv: 'دعوة مباشرة', direct: 'تعاقد مباشر' };   // OCDS: open / selective / limited / direct

  const STATUSES = {
    pending:    { label: 'بانتظار التوقيع', color: '#8a6d1f', effect: 'تبدأ مهلة التوقيع' },
    cancelled:  { label: 'ملغى',            color: '#7a7a7a', effect: 'مصادرة التأمينات الأولية', terminal: true },
    active:     { label: 'نافذ',            color: '#1f6f43', effect: 'تبدأ مدة العقد ومهله' },
    stopped:    { label: 'متوقف',           color: '#9a5b00', effect: 'المدة لا تُحتسب، ويُلزم المقاول بتمديد الضمانات' },
    lagging:    { label: 'متلكئ',           color: '#b3261e', effect: 'يبدأ مسار الإنذار والإدراج' },
    withdrawn:  { label: 'مسحوب',           color: '#7d1d1d', effect: 'تتوقف الغرامات، ويُحتفظ بالضمان أو يُسيَّل' },
    completion: { label: 'إكمال وتصفية',     color: '#6b3fa0', effect: 'الحساب على المقاول المخل' },
    terminated: { label: 'منهى',            color: '#555b6e', effect: 'تسوية المستحقات، ويُطلق الضمان مع بقاء ضمان صيانة المنفَّذ' },
    prelim:     { label: 'مستلم أولياً',     color: '#1d5f8a', effect: 'تتوقف الغرامات، وتبدأ الصيانة، ويُطلق نصف الأمانات' },
    final:      { label: 'مستلم نهائياً',    color: '#0f4c6e', effect: 'إطلاق خطاب حسن التنفيذ وباقي الأمانات' },
    closed:     { label: 'مغلق',            color: '#2b2b2b', effect: 'يُقفل الملف ولا يُعدَّل', terminal: true }
  };

  /* الانتقالات المسموحة، ولكل انتقال الحقول التي يطلبها (تُملأ في معالج الانتقال وتُحفظ في سجل الحالات) */
  const F = (key, label, type, extra) => Object.assign({ key, label, type: type || 'text' }, extra || {});
  const DOC_NO = F('docNo', 'رقم الكتاب / القرار'), DOC_DATE = F('docDate', 'تاريخه', 'date');
  const TRANSITIONS = {
    pending:    { active: [DOC_DATE], cancelled: [F('reason', 'سبب الإلغاء (النكول)'), DOC_NO, DOC_DATE] },
    active:     { stopped: [F('docNo', 'رقم أمر التوقف'), F('docDate', 'تاريخ أمر التوقف', 'date'), F('reason', 'سبب التوقف')],
                  lagging: [F('deviation', 'نسبة الانحراف ٪', 'number'), F('docNo', 'رقم محضر اللجنة الفنية'), F('docDate', 'تاريخ المحضر', 'date')],
                  terminated: [F('termType', 'نوع الإنهاء', 'select', { options: 'TERM_TYPES' }), DOC_NO, DOC_DATE],
                  prelim: [F('docNo', 'رقم شهادة الاستلام الأولي'), F('docDate', 'تاريخ الاستلام الأولي', 'date')] },
    stopped:    { active: [F('docNo', 'رقم أمر الاستئناف'), F('docDate', 'تاريخ الاستئناف', 'date')],
                  terminated: [F('termType', 'نوع الإنهاء', 'select', { options: 'TERM_TYPES' }), DOC_NO, DOC_DATE] },
    lagging:    { active: [F('reason', 'المعالجة (عودة إلى النسب المخططة)'), DOC_NO, DOC_DATE],
                  withdrawn: [F('docNo', 'رقم قرار سحب العمل'), F('docDate', 'تاريخ القرار', 'date')] },
    withdrawn:  { completion: [F('reason', 'طريقة الإكمال (لجنة / مقاول آخر)'), DOC_NO, DOC_DATE] },
    completion: { closed: [] },
    terminated: { closed: [] },
    prelim:     { final: [F('docNo', 'رقم شهادة القبول النهائي'), F('docDate', 'تاريخ القبول النهائي', 'date')] },
    final:      { closed: [] }
  };
  const TERM_TYPES = { stop90: 'بعد توقف يتجاوز ٩٠ يوماً', mutual: 'رضائي (بالتراضي)', public: 'للمصلحة العامة' };

  const GUARANTEE_TYPES = { bid: 'تأمينات أولية', performance: 'حسن تنفيذ', advance: 'سلفة تشغيلية', retention: 'أمانات صيانة', amendment: 'ضمان ملحق (أمر غيار)' };
  const GUARANTEE_FORMS = { lg: 'خطاب ضمان', cheque: 'صك مصدق', bill: 'سفتجة', cash: 'نقد', withheld: 'مستحقات محجوزة' };
  const GUARANTEE_STATUSES = { valid: 'سارٍ', extended: 'ممدد', reduced: 'مخفّض', held: 'محتجز', liquidated: 'مسيّل', released: 'مطلق' };
  const MOVE_TYPES = { confirm: 'تأييد صحة الصدور', extend: 'تمديد', reduce: 'تخفيض', hold: 'احتجاز', liquidate: 'مصادرة / تسييل', release: 'إطلاق' };
  const MOVE_TO_STATUS = { extend: 'extended', reduce: 'reduced', hold: 'held', liquidate: 'liquidated', release: 'released' };

  const AMEND_REASONS = { change_order: 'أمر تغيير', extension: 'مدة إضافية', deviation: 'قبول حيود', partner: 'إدخال شريك', guarantee_cut: 'تخفيض ضمان', quantity: 'تعديل كميات', other: 'أخرى' };
  const AMEND_STATUSES = { draft: 'مسودة', signed: 'موقّع (مقفل)', frozen: 'مجمّد (لم يُستكمل ضمانه)' };
  const PARTY_ROLES = { supplier: 'شركة / مقاول', bank: 'مصرف', buyer: 'جهة التعاقد', reviewer: 'جهة رقابية' };
  const DEADLINE_STATES = { scheduled: 'مجدولة', met: 'متحققة', missed: 'فائتة', partial: 'متحققة جزئياً' };

  /* القواعد بأرقامها: تُحفظ نسخة منها في الإعدادات ويعدّلها القسم. سند كل قاعدة يظهر مع تنبيهها */
  const RULES_DEFAULT = {
    framework2025From: '2025-07-01',   // تاريخ نفاذ تعليمات 2025 لاقتراح الإطار — يُتحقق منه من النص
    sign:      { '2014': { days: 14, work: true, ref: 'إعمام 9034/2021' }, '2025': { days: 30, work: false, ref: 'م17 — من التبلغ بالإحالة' } },
    archive:   { '2025': { days: 14, work: true, ref: 'الضابطة 3 — أرشفة العقد وملاحقه على المنصة' } },
    penalty:   { min: 10, max: 25, ref: 'سقف الغرامة التأخيرية بين 10٪ و25٪' },
    overhead:  { max: 20, ref: 'التحميلات الإدارية لا تزيد على 20٪' },
    perfBond:  { pct: 5, ref: 'خطاب حسن التنفيذ 5٪' },
    extensionCap: { pct: 25, ref: 'التمديدات التراكمية فوق 25٪ من المدة تُحال إلى اللجنة المركزية' },
    changeCap: { '2025': { pct: 30, ref: 'م25 — أوامر التغيير لا تتجاوز 30٪ من مبلغ العقد' } },
    amendGuarantee: { days: 30, work: true, ref: 'قرار 873/2025 — ضمان ملحق أمر الغيار خلال 30 يوم عمل وإلا يُجمَّد' },
    guaranteeExpiry: { before: 30, ref: 'تنبيه قبل انتهاء خطاب الضمان (قابل للضبط)' },
    stop90:    { days: 90, ref: 'م41/2 — التوقف المتصل أكثر من 90 يوماً يستوجب بحث الاستئناف أو صيغة جديدة' },
    stopNotice:{ days: 30, ref: 'م41/1 — إشعار المقاول خلال 30 يوماً من أمر التوقف للمطالبة بالتعويض' },
    maintenance: { months: 12, ref: 'م50 — الصيانة 12 شهراً ما لم يُنص على غيرها' },
    finalAccept: { days: 30, ref: 'م64/1 — القبول النهائي خلال 30 يوماً من انتهاء الصيانة' },
    overdue:   { ref: 'تجاوز المدة دون استلام أولي: بدء احتساب الغرامات' },
    lagThreshold: { pct: 20, ref: 'انحراف 20٪ فأكثر بمحضر اللجنة الفنية (الضابطة 17 — 2025)' },
    noExtAfterPrelim: { ref: 'م45/2 — لا يُقبل طلب تمديد بعد شهادة الاستلام' },
    perfRelease: { ref: 'م10/2 — خطاب حسن التنفيذ لا يُطلق إلا بعد القبول النهائي وتصفية الحسابات' },
    weekend: [5, 6],   // الجمعة والسبت (getDay)
    holidays: []       // 'YYYY-MM-DD' — يضبطها القسم
  };

  /* ---------------- التواريخ ---------------- */
  const pad = n => String(n).padStart(2, '0');
  function parseD(s) { if (!s) return null; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s)); if (!m) return null; return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); }
  function fmtISO(d) { return d ? d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) : ''; }
  /* عرض التاريخ: السنة يساراً والشهر في الوسط واليوم يميناً (يُكتب سنة/شهر/يوم فيظهر كذلك في سطر LTR داخل الصفحة RTL) */
  function fmtAr(s) { const d = parseD(s); return d ? d.getUTCFullYear() + '/' + pad(d.getUTCMonth() + 1) + '/' + pad(d.getUTCDate()) : ''; }
  function addDays(s, n) { const d = parseD(s); if (!d) return ''; d.setUTCDate(d.getUTCDate() + n); return fmtISO(d); }
  function addMonths(s, n) { const d = parseD(s); if (!d) return ''; const day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, last)); return fmtISO(d); }
  function diffDays(a, b) { const x = parseD(a), y = parseD(b); return x && y ? Math.round((y - x) / 86400000) : null; }   // b - a
  function isWorkDay(s, rules) { const d = parseD(s); const r = rules || RULES_DEFAULT; return !(r.weekend || []).includes(d.getUTCDay()) && !(r.holidays || []).includes(s); }
  /* أيام العمل: لا يُحسب يوم البدء، ويُعدّ n يوم عمل بعده */
  function addWorkDays(s, n, rules) { if (!parseD(s)) return ''; let cur = s, k = 0; while (k < n) { cur = addDays(cur, 1); if (isWorkDay(cur, rules)) k++; } return cur; }
  function addPeriod(s, days, work, rules) { return work ? addWorkDays(s, days, rules) : addDays(s, days); }
  function todayISO() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  /* ---------------- المبالغ والمدد المحسوبة ---------------- */
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
  const signedAmends = c => (c.amendments || []).filter(a => a.status === 'signed');
  function currentAmount(c) { return num(c.amount) + signedAmends(c).reduce((s, a) => s + num(a.amountDelta), 0); }
  function addedDuration(c) { return signedAmends(c).reduce((s, a) => s + num(a.durationDelta), 0); }
  function currentDuration(c) { return num(c.duration) + addedDuration(c); }
  /* أيام التوقف المنتهية (من سجل الحالات): لا تُحتسب من المدة فتؤخر تاريخ الإنجاز */
  function stopPeriods(c, today) {
    const out = []; let open = null;
    for (const h of (c.history || [])) {
      if (h.to === 'stopped') open = h.data && h.data.docDate || h.at && h.at.slice(0, 10);
      else if (h.from === 'stopped' && open) { out.push({ from: open, to: (h.data && h.data.docDate) || (h.at || '').slice(0, 10) }); open = null; }
    }
    if (open) out.push({ from: open, to: today || todayISO(), open: true });
    return out;
  }
  function stoppedDays(c, today) { return stopPeriods(c, today).reduce((s, p) => s + Math.max(0, diffDays(p.from, p.to) || 0), 0); }
  /* تاريخ الإنجاز الحالي = المباشرة + المدة الأصلية + المدد المضافة + أيام التوقف (اليوم الأول هو يوم المباشرة) */
  /* تاريخ المباشرة: من حدث أساس المباشرة إن حُدد في العقد، وإلا المكتوب يدوياً. '' = لم تبدأ المدة بعد */
  function startOf(c) { const b = START_BASES[c.startBasis]; return b ? (c[b.field] || '') : (c.startDate || ''); }
  /* ما ينتظره العقد ليبدأ: اسم الحدث إن كان الأساس محدداً وتاريخه فارغاً */
  function startWaiting(c) { const b = START_BASES[c.startBasis]; return b && !c[b.field] ? b.event : ''; }
  function syncStart(c) { if (START_BASES[c.startBasis]) c.startDate = startOf(c); return c; }
  function completionDate(c, today) { const s = startOf(c); if (!s || !num(c.duration)) return ''; return addDays(s, currentDuration(c) + stoppedDays(c, today) - 1); }
  function suggestFramework(c, rules) { const d = c.signDate || c.award && c.award.date || ''; if (!d) return ''; return d >= ((rules || RULES_DEFAULT).framework2025From || '9999') ? '2025' : '2014'; }
  const perfGuarantees = c => (c.guarantees || []).filter(g => g.type === 'performance');
  const liveGuarantee = g => !['released', 'liquidated'].includes(g.status);

  /* ---------------- آلة الحالات ---------------- */
  function allowedTransitions(c) { return c.legacy ? [] : Object.keys(TRANSITIONS[c.status || 'pending'] || {}); }
  function transitionFields(from, to) { return ((TRANSITIONS[from] || {})[to] || []).map(f => Object.assign({}, f, f.options === 'TERM_TYPES' ? { options: TERM_TYPES } : {})); }
  /* شروط الانتقال: «منع» يوقف الانتقال، «تنبيه» يُعرض ويُسمح بالمتابعة */
  function checkTransition(c, to, data, rules) {
    const R = rules || RULES_DEFAULT, from = c.status || 'pending', d = data || {}, block = [], warn = [];
    if (!TRANSITIONS[from] || !TRANSITIONS[from][to]) return { ok: false, block: ['لا يجوز الانتقال من «' + STATUSES[from].label + '» إلى «' + ((STATUSES[to] || {}).label || to) + '»'], warn };
    for (const f of transitionFields(from, to)) if (d[f.key] == null || String(d[f.key]).trim() === '') block.push('الحقل «' + f.label + '» مطلوب');
    if (to === 'active' && from === 'pending') {
      if (!c.contractNo) block.push('رقم العقد مطلوب قبل النفاذ');
      if (!c.signDate) block.push('تاريخ توقيع العقد مطلوب قبل النفاذ');
      if (!perfGuarantees(c).some(liveGuarantee)) block.push('يجب تسجيل خطاب ضمان حسن التنفيذ قبل النفاذ');
      if (!c.framework) block.push('حدّد الإطار الحاكم للعقد (2014 أو 2025)');
    }
    if (to === 'lagging') { const dev = num(d.deviation); if (d.deviation != null && d.deviation !== '' && dev < R.lagThreshold.pct) warn.push('الانحراف ' + dev + '٪ أقل من عتبة ' + R.lagThreshold.pct + '٪ (' + R.lagThreshold.ref + ')'); }
    if (to === 'terminated' && d.termType === 'stop90' && from === 'stopped') { const sd = stoppedDays(c); if (sd < R.stop90.days) warn.push('مدة التوقف الحالية ' + sd + ' يوماً فقط، أقل من ' + R.stop90.days); }
    if (to === 'terminated' && d.termType === 'stop90' && from !== 'stopped') warn.push('الإنهاء «بعد توقف يتجاوز ٩٠ يوماً» والعقد غير متوقف');
    if (to === 'closed') {
      if (c.actualSpent == null || c.actualSpent === '') block.push('المصروف الفعلي مطلوب للإغلاق');
      if (!c.settlement) block.push('نتيجة التصفية مطلوبة للإغلاق');
      if ((c.amendments || []).some(a => a.status === 'draft')) block.push('توجد ملاحق مسودة: وقّعها أو احذفها قبل الإغلاق');
    }
    if (to === 'final' && (c.guarantees || []).some(g => g.type === 'performance' && g.status === 'released')) warn.push('خطاب حسن التنفيذ مسجَّل مطلقاً قبل القبول النهائي');
    if (['prelim', 'final'].includes(to) && d.docDate && c.history && c.history.length) { const last = c.history[c.history.length - 1]; const ld = last.data && last.data.docDate; if (ld && d.docDate < ld) block.push('التاريخ أقدم من تاريخ آخر انتقال (' + fmtAr(ld) + ')'); }
    return { ok: !block.length, block, warn };
  }
  function applyTransition(c, to, data, user, now) {
    const at = now || new Date().toISOString();
    const h = { from: c.status || 'pending', to, at, by: user || '', data: Object.assign({}, data || {}) };
    c.history = (c.history || []).concat([h]);
    c.status = to;
    if (to === 'active' && h.from === 'pending' && !START_BASES[c.startBasis] && !c.startDate && h.data.docDate) c.startDate = h.data.docDate;
    syncStart(c);
    if (to === 'prelim') c.prelimDate = h.data.docDate;
    if (to === 'final') c.finalDate = h.data.docDate;
    if (to === 'closed') c.closedAt = at;
    return c;
  }
  const isLocked = c => c.status === 'closed';
  /* مراجعة سجل مستورد: يحدد الموظف الحالة الفعلية مباشرة (دون المرور بالانتقالات)، فتبدأ متابعة مهله */
  function reviewLegacy(c, to, data, user, now) {
    if (!c.legacy) throw new Error('العقد ليس سجلاً مستورداً');
    if (!STATUSES[to]) throw new Error('حالة غير معروفة');
    const d = Object.assign({}, data || {});
    c.history = (c.history || []).concat([{ from: 'legacy', to, at: now || new Date().toISOString(), by: user || '', data: Object.assign({ note: 'مراجعة سجل مستورد' }, d) }]);
    c.status = to; c.legacy = false; c.reviewedAt = now || new Date().toISOString();
    for (const k of ['startBasis', 'ratifyDate', 'siteDate', 'engineerDate']) if (d[k] != null && d[k] !== '') c[k] = d[k];
    if (d.startDate && !START_BASES[c.startBasis]) c.startDate = d.startDate;
    syncStart(c);
    if (to === 'prelim' || to === 'final') c.prelimDate = d.prelimDate || c.prelimDate || d.docDate;
    if (to === 'final') c.finalDate = d.docDate || c.finalDate;
    if (to === 'closed') c.closedAt = c.reviewedAt;
    return c;
  }


  /* ---------------- التحقق عند الإدخال ---------------- */
  function validateContract(c, rules) {
    const R = rules || RULES_DEFAULT, errors = [], warnings = [];
    if (!String(c.fileNo || '').trim() && !String(c.contractNo || '').trim()) errors.push('رقم الاضبارة أو رقم العقد مطلوب');
    else if (!String(c.fileNo || '').trim()) warnings.push('رقم الاضبارة فارغ: لن يرتبط العقد بالنظام الموحد حتى يُدخل');
    if (!String(c.title || '').trim()) errors.push('اسم المشروع / موضوع العقد مطلوب');
    if (c.penaltyPct !== '' && c.penaltyPct != null) { const p = num(c.penaltyPct); if (p < R.penalty.min || p > R.penalty.max) errors.push('سقف الغرامة ' + p + '٪ خارج الحدود ' + R.penalty.min + '–' + R.penalty.max + '٪ (' + R.penalty.ref + ')'); }
    if (c.overheadPct !== '' && c.overheadPct != null && num(c.overheadPct) > R.overhead.max) errors.push('التحميلات الإدارية ' + num(c.overheadPct) + '٪ تتجاوز ' + R.overhead.max + '٪ (' + R.overhead.ref + ')');
    if (num(c.amount) < 0) errors.push('مبلغ العقد لا يكون سالباً');
    if (c.signDate && c.award && c.award.date && c.signDate < c.award.date) errors.push('تاريخ التوقيع أقدم من تاريخ الإحالة');
    const st0 = startOf(c), b0 = START_BASES[c.startBasis];
    if (st0 && c.signDate && st0 < c.signDate) warnings.push((b0 ? 'تاريخ ' + b0.event : 'تاريخ المباشرة') + ' أقدم من تاريخ التوقيع');
    if (b0 && !c[b0.field] && ['active', 'lagging', 'stopped'].includes(c.status)) warnings.push('أساس المباشرة «' + b0.label + '» وتاريخ ' + b0.event + ' فارغ: لم تبدأ مدة العقد ولا يُحسب تاريخ الإنجاز');
    const sug = suggestFramework(c, R); if (c.framework && sug && sug !== c.framework) warnings.push('الإطار المختار ' + c.framework + ' بينما يقترح تاريخ الإبرام إطار ' + sug + ' — تأكد');
    return { errors, warnings };
  }
  function validateGuarantee(c, g, rules) {
    const R = rules || RULES_DEFAULT, errors = [], warnings = [];
    if (!g.type) errors.push('نوع الضمان مطلوب');
    if (!(num(g.amount) > 0)) errors.push('مبلغ الضمان مطلوب');
    if (g.form === 'lg' && !g.bankId && !g.bankName) errors.push('المصرف مطلوب لخطاب الضمان');
    if (g.issueDate && g.expiryDate && g.expiryDate <= g.issueDate) errors.push('تاريخ الانتهاء يجب أن يكون بعد تاريخ الإصدار');
    if (g.type === 'performance' && num(c.amount) > 0 && num(g.amount) > 0) {
      const pct = num(g.amount) / num(c.amount) * 100;
      if (pct + 1e-9 < R.perfBond.pct) warnings.push('خطاب حسن التنفيذ ' + pct.toFixed(2) + '٪ من مبلغ العقد، أقل من ' + R.perfBond.pct + '٪ (' + R.perfBond.ref + ')');
    }
    return { errors, warnings };
  }
  function validateMove(c, g, mv) {
    const errors = [];
    if (!MOVE_TYPES[mv.type]) errors.push('نوع الحركة مطلوب');
    if (!mv.date) errors.push('تاريخ الحركة مطلوب');
    if (mv.type === 'release' && g.type === 'performance' && !['final', 'closed'].includes(c.status)) errors.push('منع: ' + RULES_DEFAULT.perfRelease.ref);
    if (mv.type === 'reduce' && g.type === 'performance' && !['prelim', 'final', 'closed'].includes(c.status)) errors.push('منع: تخفيض خطاب حسن التنفيذ لا يجوز قبل الاستلام الأولي');
    if (mv.type === 'reduce' && g.type === 'performance' && c.framework === '2014' && c.status === 'prelim') errors.push('منع: تخفيض خطاب حسن التنفيذ بعد الاستلام الأولي جائز في عقود 2025 فقط');
    if (mv.type === 'extend' && !mv.newExpiry) errors.push('تاريخ الانتهاء الجديد مطلوب للتمديد');
    if (mv.type === 'reduce' && !(num(mv.newAmount) > 0)) errors.push('المبلغ الجديد مطلوب للتخفيض');
    if (mv.type === 'reduce' && num(mv.newAmount) >= num(g.amount)) errors.push('المبلغ الجديد يجب أن يكون أقل من الحالي');
    if (['released', 'liquidated'].includes(g.status)) errors.push('الضمان ' + GUARANTEE_STATUSES[g.status] + ' ولا تُسجَّل عليه حركة');
    return { errors };
  }
  function applyMove(g, mv) {
    g.moves = (g.moves || []).concat([mv]);
    if (mv.type === 'confirm') { g.confirmNo = mv.docNo || g.confirmNo; g.confirmDate = mv.date; }
    if (mv.type === 'extend') g.expiryDate = mv.newExpiry;
    if (mv.type === 'reduce') g.amount = num(mv.newAmount);
    if (MOVE_TO_STATUS[mv.type]) g.status = MOVE_TO_STATUS[mv.type];
    return g;
  }
  /* الملحق: «منع» عند تجاوز سقف أوامر التغيير (2025)، وعند طلب مدة بعد الاستلام الأولي، وعند تاريخ أقدم من سابقه */
  function validateAmendment(c, a, rules) {
    const R = rules || RULES_DEFAULT, errors = [], warnings = [], transfer = [];
    if (!a.reason) errors.push('سبب الملحق مطلوب');
    if (a.status === 'signed') {
      if (!a.no) errors.push('رقم الملحق مطلوب للتوقيع');
      if (!a.date) errors.push('تاريخ الملحق مطلوب للتوقيع');
      const prev = (c.amendments || []).filter(x => x.id !== a.id && x.status === 'signed' && x.date);
      const latest = prev.reduce((m, x) => x.date > m ? x.date : m, '');
      if (a.date && latest && a.date < latest) errors.push('منع: تاريخ الملحق أقدم من آخر ملحق موقّع (' + fmtAr(latest) + ')؛ التصحيح يكون بملحق جديد');
    }
    if (num(a.durationDelta) > 0 && c.prelimDate && (!a.date || a.date >= c.prelimDate)) errors.push('منع: ' + R.noExtAfterPrelim.ref);
    const others = (c.amendments || []).filter(x => x.id !== a.id && x.status === 'signed');
    const base = num(c.amount);
    if (base > 0) {
      const chg = others.filter(x => x.reason === 'change_order').reduce((s, x) => s + num(x.amountDelta), 0) + (a.reason === 'change_order' ? num(a.amountDelta) : 0);
      const pct = chg / base * 100, cap = (R.changeCap || {})[c.framework];
      if (cap && pct > cap.pct + 1e-9) errors.push('منع: أوامر التغيير التراكمية ' + pct.toFixed(1) + '٪ تتجاوز ' + cap.pct + '٪ (' + cap.ref + ')');
      else if (pct > 0) warnings.push('أوامر التغيير التراكمية ' + pct.toFixed(1) + '٪ من مبلغ العقد' + (cap ? '' : ' (لا سقف في إطار 2014)'));
    }
    const dur = num(c.duration);
    if (dur > 0) { const ext = others.reduce((s, x) => s + num(x.durationDelta), 0) + num(a.durationDelta); const p = ext / dur * 100; if (p > R.extensionCap.pct + 1e-9) transfer.push('تحويل: التمديدات التراكمية ' + p.toFixed(1) + '٪ من المدة — ' + R.extensionCap.ref); }
    return { errors, warnings, transfer };
  }

  /* ---------------- المهل (محرك التنبيهات) ----------------
     كل مهلة: { id, contractId, subject, subjectId, kind, title, start, due, metDate, state, ref, action }
     تُحسب من بيانات العقد في كل مرة (لا تُخزَّن)، فتتغير مع البيانات؛ والمهل اليدوية تُخزَّن في العقد (c.deadlines). */
  function deadlineState(due, metDate, today) { if (metDate) return 'met'; if (!due) return 'scheduled'; return due < today ? 'missed' : 'scheduled'; }
  function contractDeadlines(c, rules, today) {
    const R = rules || RULES_DEFAULT, T = today || todayISO(), out = [], fw = c.framework, st = c.status || 'pending';
    const push = o => { o.contractId = c.id; o.state = o.state || deadlineState(o.due, o.metDate, T); out.push(o); };
    if (st === 'closed' || st === 'cancelled' || c.legacy) return manualDeadlines(c, T);   // المستورد لا تُحسب مهله حتى يُراجع
    // مهلة التوقيع (من التبلغ بالإحالة)
    const notif = c.award && (c.award.notifyDate || c.award.date);
    if (fw && R.sign[fw] && notif) { const r = R.sign[fw]; push({ id: c.id + ':sign', subject: 'contract', kind: 'sign', title: 'توقيع العقد', start: notif, due: addPeriod(notif, r.days, r.work, R), metDate: c.signDate || '', ref: r.ref + ' — ' + r.days + (r.work ? ' يوم عمل' : ' يوماً'), action: 'إنذار الفائز بالتوقيع، وإلا يُلغى وتُصادر التأمينات الأولية' }); }
    // أرشفة العقد على المنصة (2025)
    if (fw && (R.archive || {})[fw] && c.signDate) { const r = R.archive[fw]; push({ id: c.id + ':archive', subject: 'contract', kind: 'archive', title: 'أرشفة العقد على المنصة', start: c.signDate, due: addPeriod(c.signDate, r.days, r.work, R), metDate: c.archiveDate || (c.archiveNo ? c.signDate : ''), ref: r.ref, action: 'تسجيل رقم الأرشفة وتاريخها' }); }
    // تجاوز المدة دون استلام أولي
    const end = completionDate(c, T);
    if (end && ['active', 'lagging', 'stopped'].includes(st)) push({ id: c.id + ':end', subject: 'contract', kind: 'end', title: 'تاريخ الإنجاز الحالي', start: startOf(c), due: end, metDate: '', ref: R.overdue.ref, action: end < T ? 'المدة منتهية دون استلام أولي: تُحتسب الغرامات التأخيرية' : 'متابعة الإنجاز' });
    // التوقف: إشعار المقاول (30 يوماً) وبلوغ 90 يوماً
    if (st === 'stopped') { const p = stopPeriods(c, T).filter(x => x.open)[0]; if (p) {
      push({ id: c.id + ':stopnotice', subject: 'contract', kind: 'stopNotice', title: 'مهلة إشعار المقاول بالتعويض عن الإيقاف', start: p.from, due: addDays(p.from, R.stopNotice.days), metDate: c.stopNoticeDate || '', ref: R.stopNotice.ref, action: 'تسجيل تاريخ إشعار المقاول إن ورد' });
      push({ id: c.id + ':stop90', subject: 'contract', kind: 'stop90', title: 'بلوغ التوقف ' + R.stop90.days + ' يوماً', start: p.from, due: addDays(p.from, R.stop90.days), metDate: '', ref: R.stop90.ref, action: 'بحث الاستئناف أو الإنهاء' });
    } }
    // الصيانة والقبول النهائي
    if (st === 'prelim' && c.prelimDate && hasMaintenance(c)) {
      const months = num(c.maintenanceMonths) || R.maintenance.months, mEnd = addMonths(c.prelimDate, months);
      push({ id: c.id + ':maint', subject: 'contract', kind: 'maintenance', title: 'نهاية مدة الصيانة (' + months + ' شهراً)', start: c.prelimDate, due: mEnd, metDate: '', ref: R.maintenance.ref, action: 'تبليغ العيوب خلالها أو خلال 14 يوماً بعدها' });
      push({ id: c.id + ':finalacc', subject: 'contract', kind: 'finalAccept', title: 'القبول النهائي', start: mEnd, due: addDays(mEnd, R.finalAccept.days), metDate: c.finalDate || '', ref: R.finalAccept.ref, action: 'تشكيل لجنة الاستلام النهائي' });
    }
    // الضمانات: الانتهاء
    for (const g of (c.guarantees || [])) {
      if (!liveGuarantee(g) || !g.expiryDate) continue;
      const before = num(R.guaranteeExpiry.before);
      push({ id: c.id + ':g:' + g.id, subject: 'guarantee', subjectId: g.id, kind: 'gExpiry', title: 'انتهاء ' + (GUARANTEE_TYPES[g.type] || 'ضمان') + (g.letterNo ? ' رقم ' + g.letterNo : ''), start: addDays(g.expiryDate, -before), due: g.expiryDate, metDate: '', ref: R.guaranteeExpiry.ref + ' — ' + before + ' يوماً', action: 'مفاتحة المصرف بالتمديد أو إلزام المقاول بتمديده' });
    }
    // ضمان ملحق أمر الغيار
    for (const a of (c.amendments || [])) {
      if (a.status === 'draft' || !(num(a.amountDelta) > 0) || !a.date) continue;
      const r = R.amendGuarantee, has = (c.guarantees || []).find(g => g.type === 'amendment' && g.amendmentId === a.id);
      push({ id: c.id + ':ag:' + a.id, subject: 'amendment', subjectId: a.id, kind: 'amendGuarantee', title: 'ضمان الملحق رقم ' + (a.no || '؟'), start: a.date, due: addPeriod(a.date, r.days, r.work, R), metDate: has ? (has.issueDate || a.date) : '', ref: r.ref, action: 'تسجيل ضمان الملحق، وإلا يُجمَّد الملحق' });
    }
    return out.concat(manualDeadlines(c, T));
  }
  function manualDeadlines(c, T) {
    return (c.deadlines || []).map(d => ({ id: c.id + ':m:' + d.id, manualId: d.id, contractId: c.id, subject: 'manual', kind: d.kind || 'manual', title: d.title, start: d.start, due: d.due || (d.start && d.days ? addPeriod(d.start, num(d.days), !!d.work, null) : ''), metDate: d.metDate || '', ref: d.ref || '', action: d.note || '', state: d.partial && !d.metDate ? 'partial' : undefined })).map(o => { o.state = o.state || deadlineState(o.due, o.metDate, T); return o; });
  }
  /* تصنيف لمركز المهل: فائتة / هذا الأسبوع (7 أيام) / قادمة (حتى 60 يوماً) */
  function bucket(dl, today, weekDays, horizon) {
    if (dl.state === 'met') return 'done';
    if (!dl.due) return 'later';
    const n = diffDays(today, dl.due);
    if (n < 0) return 'overdue';
    if (n <= (weekDays || 7)) return 'week';
    if (n <= (horizon || 60)) return 'upcoming';
    return 'later';
  }

  /* مؤشر صحة العقد: 0 (جيد) .. 100 (حرج) مع الأسباب */
  function health(c, rules, today) {
    const R = rules || RULES_DEFAULT, T = today || todayISO(), reasons = []; let score = 0;
    const add = (n, why) => { score += n; reasons.push(why); };
    if (c.legacy) return { score: 0, level: 'grey', reasons: ['سجل مستورد لم يُراجع بعد'] };
    if (['lagging', 'withdrawn'].includes(c.status)) add(40, 'العقد ' + STATUSES[c.status].label);
    if (c.status === 'stopped') { const sd = stoppedDays(c, T); add(sd >= R.stop90.days ? 30 : 15, 'متوقف منذ ' + sd + ' يوماً'); }
    const sw = startWaiting(c); if (sw && ['active', 'lagging'].includes(c.status)) add(15, 'بانتظار ' + sw + ': مدة العقد لم تبدأ');
    const end = completionDate(c, T); if (end && end < T && ['active', 'lagging', 'stopped'].includes(c.status)) add(25, 'متجاوز المدة بـ ' + diffDays(end, T) + ' يوماً');
    const dls = contractDeadlines(c, R, T); const missed = dls.filter(d => d.state === 'missed' && d.kind !== 'end').length; if (missed) add(Math.min(30, 10 * missed), missed + ' مهلة فائتة');
    const soon = (c.guarantees || []).filter(g => liveGuarantee(g) && g.expiryDate && diffDays(T, g.expiryDate) <= num(R.guaranteeExpiry.before)).length; if (soon) add(10, soon + ' ضمان قريب الانتهاء أو منتهٍ');
    const base = num(c.amount); if (base > 0) { const chg = signedAmends(c).filter(a => a.reason === 'change_order').reduce((s, a) => s + num(a.amountDelta), 0) / base * 100; if (chg >= 25) add(10, 'أوامر التغيير ' + chg.toFixed(0) + '٪'); }
    const dur = num(c.duration); if (dur > 0) { const p = addedDuration(c) / dur * 100; if (p > R.extensionCap.pct) add(10, 'التمديدات ' + p.toFixed(0) + '٪ من المدة'); }
    score = Math.min(100, score);
    return { score, level: score >= 50 ? 'red' : score >= 20 ? 'amber' : 'green', reasons };
  }

  /* ملخص يكتبه برنامج العقود للنظام الموحد (links.ct) — يُستعمل في المرحلة الثانية */
  function linkSummary(c, rules, today) {
    const T = today || todayISO();
    const g = (c.guarantees || []).filter(x => liveGuarantee(x) && x.expiryDate).sort((a, b) => a.expiryDate < b.expiryDate ? -1 : 1)[0];
    const la = signedAmends(c).sort((a, b) => (a.date || '') < (b.date || '') ? 1 : -1)[0];
    return { fileNo: c.fileNo, status: c.status, statusLabel: STATUSES[c.status || 'pending'].label, framework: c.framework || '', contractNo: c.contractNo || '', currentAmount: currentAmount(c), completion: completionDate(c, T), lastAmendment: la ? { no: la.no, date: la.date } : null, nextGuarantee: g ? { type: g.type, expiry: g.expiryDate } : null, at: T };
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function newContract() { return { id: uid(), updated: Date.now(), status: 'pending', fileNo: '', title: '', framework: '', conditions: '', type: 'works', method: 'open', startBasis: '', amount: '', duration: '', penaltyPct: '', overheadPct: '', maintenanceMonths: '', award: {}, special: {}, guarantees: [], amendments: [], history: [], deadlines: [], notes: '' }; }

  return {
    FRAMEWORKS, CONDITIONS, CONTRACT_TYPES, METHODS, START_BASES, STATUSES, TRANSITIONS, TERM_TYPES, GUARANTEE_TYPES, GUARANTEE_FORMS, GUARANTEE_STATUSES, MOVE_TYPES,
    AMEND_REASONS, AMEND_STATUSES, PARTY_ROLES, DEADLINE_STATES, RULES_DEFAULT,
    parseD, fmtISO, fmtAr, addDays, addMonths, diffDays, addWorkDays, isWorkDay, todayISO, num,
    currentAmount, currentDuration, addedDuration, stoppedDays, stopPeriods, completionDate, startOf, startWaiting, syncStart, suggestFramework,
    allowedTransitions, transitionFields, checkTransition, applyTransition, isLocked, reviewLegacy,
    validateContract, validateGuarantee, validateMove, applyMove, validateAmendment,
    contractDeadlines, hasMaintenance, bucket, health, linkSummary, uid, newContract
  };
});
