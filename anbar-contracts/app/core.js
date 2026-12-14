'use strict';
/* نواة نظام قسم العقود: الثوابت، آلة حالات العقد، المهل، قواعد التحقق.
   لا تعتمد على الواجهة ولا على Electron: تعمل في الصفحة (window.Core) وفي Node للاختبار (require).
   كل قاعدة تأخذ نسختها من الإطار الحاكم للعقد (2014 / 2025)، والأرقام القابلة للتغيير في RULES_DEFAULT
   ويمكن للقسم تعديلها من «الإعدادات» دون إصدار جديد. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./law'), require('./sbd'));
  else root.Core = factory(root.Law, root.Sbd);
})(typeof self !== 'undefined' ? self : this, function (Law, Sbd) {

  /* ---------------- القوائم الثابتة ---------------- */
  const FRAMEWORKS = { '2014': Law.SOURCES['2014'].name, '2025': Law.SOURCES['2025'].name };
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
  const METHODS = { open: 'مناقصة عامة', limited: 'مناقصة محدودة', two_stage: 'مناقصة بمرحلتين', direct_inv: 'دعوة مباشرة', single: 'عطاء واحد (العرض الوحيد)', contest: 'أسلوب المسابقة', framework: 'اتفاق إطاري', direct: 'تعاقد مباشر' };   // م6 وم7 من تعليمات 1/2025 (التفاصيل في methods.js)   // OCDS: open / selective / limited / direct

  const STATUSES = {
    listed:     { label: 'مدرج (بانتظار الإعلان)', color: '#56708f', effect: 'أُدرج المشروع بكتاب جهة الإدراج، ويُعدّ الإعلان' },
    tender:     { label: 'معلن (مناقصة)',    color: '#4a6a8a', effect: 'تبدأ مدة تقديم العطاءات، ثم نفاذيتها من الغلق' },
    evaluation: { label: 'فتح وتحليل',      color: '#3f5f7f', effect: 'لجنتا الفتح والتحليل، والتأمينات الأولية تُتابع حتى انتهاء النفاذية' },
    review:     { label: 'لدى اللجنة المركزية للمصادقة على الإحالة', color: '#5b4f8a', effect: 'قرار اللجنة المركزية بالمصادقة على الإحالة: إلزامي قبل كتاب الإحالة' },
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
  const CANCEL_TENDER = [F('reason', 'سبب إلغاء المناقصة'), DOC_NO, DOC_DATE];
  /* بين الإحالة والتوقيع: إلغاء المناقصة قبل توقيع العقد، بنوعه ومبرر يُكتب يدوياً */
  const CANCEL_KINDS = { nokol: 'نكول المرشح عن توقيع العقد', other: 'إلغاء المناقصة قبل توقيع العقد لمبرر' };
  const CANCEL_BEFORE_SIGN = [F('cancelKind', 'نوع الإلغاء', 'select', { options: 'CANCEL_KINDS' }), F('reason', 'المبرر (يُكتب يدوياً)', 'textarea'), DOC_NO, DOC_DATE];
  /* بين التنفيذ والاستلام الأولي: سحب العمل (المرة الأولى أو الثانية) أو إنهاء العقد بالتراضي أو من طرف واحد */
  const WITHDRAW = [F('docNo', 'رقم قرار سحب العمل'), F('docDate', 'تاريخ القرار', 'date'), F('case', 'حالة السحب', 'select', { options: 'WITHDRAW_CASES', opt: true })];
  const TERMINATE = [F('termType', 'نوع الإنهاء', 'select', { options: 'TERM_TYPES' }), F('termBy', 'الطرف الذي طلب الإنهاء', 'select', { options: 'TERM_BY', opt: true }),
    F('reason', 'مبرر الإنهاء', 'textarea', { opt: true }), DOC_NO, DOC_DATE];
  /* جهة الإدراج: كتاب قسم التخطيط العام أو وزارة التخطيط، أو جهة أخرى يُكتب اسمها يدوياً */
  const LISTING_SOURCES = { planning: 'قسم التخطيط العام', ministry: 'وزارة التخطيط', other: 'جهة أخرى' };
  const listingSource = c => { const L = c.listing || {}; return L.source === 'other' ? (L.sourceOther || '').trim() : LISTING_SOURCES[L.source] || ''; };
  const TRANSITIONS = {
    listed:     { tender: [F('docDate', 'تاريخ الإعلان', 'date'), F('docNo', 'رقم المناقصة', 'text', { opt: true })], cancelled: [F('reason', 'سبب إلغاء الإدراج'), DOC_NO, DOC_DATE] },
    tender:     { evaluation: [F('openDate', 'تاريخ فتح العطاءات', 'date'), F('docNo', 'رقم محضر لجنة الفتح', 'text', { opt: true }), F('bidsCount', 'عدد العطاءات المقدمة', 'number', { opt: true })], cancelled: CANCEL_TENDER },
    evaluation: { review: [F('docNo', 'رقم محضر لجنة التحليل'), F('docDate', 'تاريخ المحضر', 'date'), F('winner', 'المرشح الأول (توصية اللجنة)')],
                  tender: [F('reason', 'سبب إعادة الإعلان'), DOC_NO, DOC_DATE], cancelled: CANCEL_TENDER },
    review:     { pending: [F('docDate', 'تاريخ قرار اللجنة المركزية (محضر الاجتماع)', 'date'), F('docNo', 'رقم القرار أو الكتاب المبلِّغ به', 'text', { opt: true }), F('winner', 'الشركة المصادق على الإحالة إليها'), F('amount', 'مبلغ الإحالة المصادق (د.ع)', 'number'), F('duration', 'مدة التنفيذ المصادقة (يوم)', 'number')],
                  evaluation: [F('reason', 'ملاحظات اللجنة (إعادة إلى لجنة التحليل)'), DOC_NO, DOC_DATE], cancelled: CANCEL_TENDER },
    pending:    { active: [DOC_DATE], cancelled: CANCEL_BEFORE_SIGN },
    active:     { stopped: [F('docNo', 'رقم أمر التوقف'), F('docDate', 'تاريخ أمر التوقف', 'date'), F('reason', 'سبب التوقف')],
                  lagging: [F('deviation', 'نسبة الانحراف ٪', 'number'), F('docNo', 'رقم محضر اللجنة الفنية'), F('docDate', 'تاريخ المحضر', 'date')],
                  withdrawn: WITHDRAW, terminated: TERMINATE,
                  prelim: [F('docNo', 'رقم شهادة الاستلام الأولي'), F('docDate', 'تاريخ الاستلام الأولي', 'date')] },
    stopped:    { active: [F('docNo', 'رقم أمر الاستئناف'), F('docDate', 'تاريخ الاستئناف', 'date')],
                  withdrawn: WITHDRAW, terminated: TERMINATE },
    lagging:    { active: [F('reason', 'المعالجة (عودة إلى النسب المخططة)'), DOC_NO, DOC_DATE],
                  withdrawn: WITHDRAW, terminated: TERMINATE },
    withdrawn:  { completion: [F('reason', 'طريقة الإكمال (لجنة / مقاول آخر)'), DOC_NO, DOC_DATE],
                  active: [F('approval', 'الجهة الموافقة على إلغاء السحب'), F('docNo', 'رقم كتاب الموافقة / قرار الإلغاء'), F('docDate', 'تاريخه', 'date'), F('reason', 'التعهد بمدة وجدول جديدين', 'textarea', { opt: true })] },
    completion: { closed: [] },
    terminated: { closed: [] },
    prelim:     { final: [F('docNo', 'رقم شهادة القبول النهائي'), F('docDate', 'تاريخ القبول النهائي', 'date')] },
    final:      { closed: [] }
  };
  /* حالات سحب العمل (الضابطة 17 في 2025، والضوابط 23 في 2014): warn = تستلزم إنذاراً مدته 15 يوم عمل قبل السحب */
  const WITHDRAW_CASES = {
    bankrupt: { label: 'الإفلاس أو الإعسار أو التصفية أو ما في حكمها', warn: false },
    assign: { label: 'التنازل عن المقاولة', warn: false },
    subcontract: { label: 'الإحالة لغيره دون موافقة', warn: false },
    bribe: { label: 'الرشوة أو الفساد أو الاحتيال أو التواطؤ', warn: false },
    seizure: { label: 'حجز قضائي يُعجزه عن الإيفاء', warn: true },
    dev40: { label: 'تجاوز الانحراف عن جدول التقدم 40٪', warn: true },
    abandon: { label: 'إيقاف العمل أو العجز 30 يوماً أو الإهمال أو التخلي (بتأييد المهندس)', warn: true },
    penaltyMax: { label: 'بلوغ الغرامات التأخيرية حدها الأعلى', warn: true }
  };
  const TERM_TYPES = { mutual: 'بالتراضي (رضائي)', unilateral: 'من طرف واحد (بطلب أحد الطرفين)', stop90: 'بعد توقف يتجاوز ٩٠ يوماً', public: 'للمصلحة العامة' };
  const TERM_BY = { buyer: 'جهة التعاقد', supplier: 'المتعاقد (الشركة)' };
  /* عدد مرات سحب العمل وإلغائه من سجل الحالات: إلغاء السحب للمرة الأولى باللجنة المركزية، والثانية بالمجلس الوزاري المختص */
  const withdrawCount = c => (c.history || []).filter(h => h.to === 'withdrawn').length;
  const unwithdrawCount = c => (c.history || []).filter(h => h.from === 'withdrawn' && h.to === 'active').length;
  const ORD = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة'];
  const nthAr = n => ORD[n - 1] || String(n);
  /* قرار السحب النافذ: آخر سحب لم يُلغَ بعده */
  function liveWithdrawal(c) { const H = c.history || []; let w = null; H.forEach(h => { if (h.to === 'withdrawn') w = h; else if (h.from === 'withdrawn' && h.to === 'active') w = null; }); return w; }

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
    framework2025From: Law.FROM_2025,   // نفاذ تعليمات 1/2025: العقد المبرم قبله تحكمه تعليمات 2/2014 (م41/أولاً)
    sign:      { '2014': { days: 14, work: true, ref: Law.cite('sign', '2014') }, '2025': { days: 30, work: false, ref: Law.cite('sign', '2025') } },
    archive:   { '2025': { days: 14, work: true, ref: Law.cite('archive', '2025') } },
    penalty:   { min: 10, max: 25, ref: 'سقف الغرامة التأخيرية بين 10٪ و25٪' },
    overhead:  { max: 20, ref: 'التحميلات الإدارية لا تزيد على 20٪' },
    perfBond:  { pct: 5, ref: 'التأمينات النهائية (حسن التنفيذ) 5٪' },
    extensionCap: { pct: 25, ref: 'التمديدات التراكمية فوق 25٪ من المدة تُعرض على اللجنة المركزية' },
    changeCap: { '2025': { pct: 30, ref: Law.cite('changeCap', '2025') } },
    amendGuarantee: { days: 30, work: true, ref: Law.cite('amendGuarantee', '2025') },
    bidBond:   { min: 1, max: 3, ref: 'التأمينات الأولية بين 1٪ و3٪ من الكلفة التخمينية، وتسري طوال نفاذية العطاء' },
    awardLetter: { days: 7, work: true, ref: 'كتاب الإحالة خلال 7 أيام عمل من المصادقة على الإحالة' },
    signWarn:  { days: 15, ref: 'الممتنع عن التوقيع خلال 15 يوماً من إنذاره ناكل تُصادر تأميناته الأولية' },
    perfCover: { ref: 'نفاذ خطاب حسن التنفيذ: من التوقيع حتى نهاية مدة العقد ومدة الصيانة' },
    guaranteeExpiry: { before: 30, ref: 'تنبيه قبل انتهاء خطاب الضمان (قابل للضبط)' },
    stop90:    { days: 90, decide: 60, ref: 'التوقف أكثر من 90 يوماً في المقاولات: الإنهاء أو الاستئناف خلال 60 يوماً' },
    stopNotice:{ days: 30, ref: Law.cite('stopNotice', '2025') },
    maintenance: { months: 12, ref: 'الصيانة 12 شهراً (365 يوماً) ما لم يُنص على غيرها' },
    finalAccept: { days: 30, ref: 'القبول النهائي خلال 30 يوماً من انتهاء الصيانة' },
    overdue:   { ref: 'تجاوز المدة دون استلام أولي: بدء احتساب الغرامات' },
    lagThreshold: { pct: 20, ref: 'التلكؤ انحراف مادي 20٪ فأكثر' },
    withdrawal: { warn: 15, objection: 14, measure: 30, years: 2, dev: 40, ref: 'سحب العمل' },
    noExtAfterPrelim: { ref: 'لا يُقبل طلب تمديد بعد شهادة الاستلام الأولي' },
    perfRelease: { ref: 'التأمينات النهائية لا تُطلق إلا بعد القبول النهائي وتصفية الحسابات' },
    weekend: [5, 6],   // الجمعة والسبت (getDay)
    holidays: []       // 'YYYY-MM-DD' — يضبطها القسم
  };
  /* سند القاعدة حسب إطار العقد (من law.js)، وإلا السند العام المحفوظ في القواعد */
  const refOf = (R, key, fw) => Law.cite(key, fw) || ((R || RULES_DEFAULT)[key] || {}).ref || '';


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
  function suggestFramework(c, rules) { return Law.frameworkOf(c.signDate || c.award && c.award.date || '', (rules || RULES_DEFAULT).framework2025From); }
  /* الغرامات التأخيرية: غرامة اليوم = (المبلغ الحالي ÷ المدة الحالية) × النسبة، والحد الأعلى = النسبة من المبلغ الحالي.
     تُحسب من اليوم التالي لتاريخ الإنجاز حتى الاستلام الأولي أو قرار السحب أو اليوم */
  function penaltyInfo(c, today) {
    const pct = num(c.penaltyPct), amt = currentAmount(c), dur = currentDuration(c), end = completionDate(c, today);
    if (!(pct > 0 && amt > 0 && dur > 0)) return null;
    const daily = amt / dur * pct / 100, cap = amt * pct / 100, capDays = Math.ceil(cap / daily);
    const lw = liveWithdrawal(c), w = lw && lw.data && lw.data.docDate;
    const stopAt = c.prelimDate || w || today || todayISO();
    const days = end ? Math.max(0, diffDays(end, stopAt) || 0) : 0;
    return { pct, daily, cap, capDays, days, accrued: Math.min(cap, daily * days), capDate: end ? addDays(end, capDays) : '', reached: days >= capDays, end };
  }
  const perfGuarantees = c => (c.guarantees || []).filter(g => g.type === 'performance');
  const liveGuarantee = g => !['released', 'liquidated'].includes(g.status);
  const PRE_AWARD = ['listed', 'tender', 'evaluation', 'review'];
  const AUDIT_398 = '2026-10-08';   // تاريخ تعميم وزارة التخطيط بقرار مجلس الوزراء 398/2026
  const isPreAward = c => PRE_AWARD.includes(c.status);
  /* المناقصة: نهاية نفاذية العطاءات = تاريخ الغلق + مدة النفاذية، ونسبة التأمينات الأولية من الكلفة التخمينية */
  function tenderInfo(c) {
    const t = c.tender || {}, est = num(t.estimate), bond = num(t.bondAmount), days = num(t.validityDays);
    const validityEnd = t.closeDate && days > 0 ? addDays(t.closeDate, days) : '', doc = Sbd.docOf(c), extra = doc ? num(Sbd.valueOf(c, doc, 'bondExtra')) : 0;
    // الوثائق القياسية: نفاذ ضمان العطاء 28 يوماً بعد انتهاء نفاذية العطاء
    return { est, bond, days, bondPct: est > 0 && bond > 0 ? bond / est * 100 : null, validityEnd, bondEnd: validityEnd && extra ? addDays(validityEnd, extra) : validityEnd, bondExtra: extra, doc };
  }
  /* مدة نفاذ خطاب حسن التنفيذ المطلوبة: تاريخ التوقيع + مدة العقد (مع التمديد والتوقف) + مدة الصيانة؛
     وبعد الاستلام الأولي: تاريخه + مدة الصيانة */
  function perfRequiredExpiry(c, rules, today) {
    const R = rules || RULES_DEFAULT, months = hasMaintenance(c) ? (num(c.maintenanceMonths) || R.maintenance.months) : 0;
    let base = '', how = '';
    if (c.prelimDate) { base = c.prelimDate; how = 'تاريخ الاستلام الأولي'; }
    else {
      const bySign = c.signDate && currentDuration(c) > 0 ? addDays(c.signDate, currentDuration(c) + stoppedDays(c, today)) : '', byEnd = completionDate(c, today);
      if (byEnd && (!bySign || byEnd > bySign)) { base = byEnd; how = 'تاريخ الإنجاز الحالي'; } else if (bySign) { base = bySign; how = 'تاريخ التوقيع + مدة العقد'; }
    }
    if (!base) return null;
    // الوثيقة القياسية: يبقى الضمان نافذاً حتى إصدار شهادة الأداء (28 يوماً بعد آخر فترة صيانة) أو 28 يوماً بعد الإكمال في الخدمات
    // والمدة من التعليمات إن نظمتها (القبول النهائي 30 يوماً في الأشغال)، وإلا من الوثيقة
    const doc = Sbd.docOf(c), mk = { works: 'perfCert', supply: 'perfReturn', services: 'perfValid' }[(Sbd.DOCS[doc] || {}).kind], e = mk ? Sbd.effective(c, doc, mk, R, c.framework) : null, extra = e ? num(e.v) : 0;
    const date = months ? addMonths(base, months) : base;
    return { date: extra ? addDays(date, extra) : date, base, how: how + (extra ? ' + ' + extra + ' يوماً (' + (e.by === 'ins' ? 'التعليمات: ' + e.ref : 'الوثيقة القياسية') + ')' : ''), months, extra };
  }
  /* فحص التأمينات الأولية: النسبة 1–3٪ من الكلفة التخمينية، ونفاذها يغطي نفاذية العطاء */
  function bidBondIssues(c, b, rules) {
    const R = rules || RULES_DEFAULT, I = tenderInfo(c), out = [], r = R.bidBond || RULES_DEFAULT.bidBond, amt = num(b.bondAmount != null ? b.bondAmount : b.amount);
    const est = I.est || num(c.amount);
    if (est > 0 && amt > 0) { const p = amt / est * 100; if (p + 1e-9 < r.min || p - 1e-9 > r.max) out.push('التأمينات الأولية ' + p.toFixed(2) + '٪ من ' + (I.est ? 'الكلفة التخمينية' : 'مبلغ العقد') + '، خارج ' + r.min + '–' + r.max + '٪'); }
    if (I.bond > 0 && amt > 0 && amt + 1 < I.bond) out.push('مبلغ التأمينات الأولية أقل من المطلوب في وثائق المناقصة (' + Math.round(I.bond).toLocaleString('en-US') + ' د.ع)');
    const exp = b.bondExpiry != null ? b.bondExpiry : b.expiryDate;
    if (exp && I.validityEnd && exp < I.validityEnd) out.push('نفاذ التأمينات الأولية ينتهي ' + fmtAr(exp) + ' قبل نهاية نفاذية العطاء ' + fmtAr(I.validityEnd));
    else if (exp && I.bondEnd && exp < I.bondEnd) out.push('نفاذ التأمينات الأولية ينتهي ' + fmtAr(exp) + '، والوثيقة القياسية (' + Sbd.DOCS[I.doc].short + ') تطلبه ' + I.bondExtra + ' يوماً بعد نفاذية العطاء: حتى ' + fmtAr(I.bondEnd));
    return out;
  }

  /* ---------------- آلة الحالات ---------------- */
  function allowedTransitions(c) { return c.legacy ? [] : Object.keys(TRANSITIONS[c.status || 'pending'] || {}); }
  function transitionFields(from, to) { return ((TRANSITIONS[from] || {})[to] || []).map(f => Object.assign({}, f, f.options === 'TERM_TYPES' ? { options: TERM_TYPES } : f.options === 'TERM_BY' ? { options: TERM_BY } : f.options === 'CANCEL_KINDS' ? { options: CANCEL_KINDS } : f.options === 'WITHDRAW_CASES' ? { options: Object.fromEntries(Object.entries(WITHDRAW_CASES).map(([k, v]) => [k, v.label])) } : {})); }
  /* شروط الانتقال: «منع» يوقف الانتقال، «تنبيه» يُعرض ويُسمح بالمتابعة */
  function checkTransition(c, to, data, rules) {
    const R = rules || RULES_DEFAULT, from = c.status || 'pending', d = data || {}, block = [], warn = [];
    if (!TRANSITIONS[from] || !TRANSITIONS[from][to]) return { ok: false, block: ['لا يجوز الانتقال من «' + STATUSES[from].label + '» إلى «' + ((STATUSES[to] || {}).label || to) + '»'], warn };
    for (const f of transitionFields(from, to)) if (!f.opt && (d[f.key] == null || String(d[f.key]).trim() === '')) block.push('الحقل «' + f.label + '» مطلوب');
    const fw = c.framework, TI = tenderInfo(c);
    if (to === 'evaluation' && from === 'tender' && d.openDate && c.tender && c.tender.closeDate && d.openDate < c.tender.closeDate) block.push('تاريخ الفتح أقدم من موعد غلق المناقصة (' + fmtAr(c.tender.closeDate) + ')');
    if (to === 'pending' && from === 'review' && d.docDate && TI.validityEnd && d.docDate > TI.validityEnd) warn.push('المصادقة بعد انتهاء نفاذية العطاءات (' + fmtAr(TI.validityEnd) + '): يلزم تمديد النفاذية والتأمينات الأولية بموافقة المرشحين');
    if (to === 'tender' && from === 'listed') {
      const L = c.listing || {};
      if (!listingSource(c)) block.push('حدّد جهة الإدراج (قسم التخطيط العام، وزارة التخطيط، أو اكتب اسم الجهة)');
      if (!L.docNo || !L.docDate) block.push('رقم كتاب الإدراج وتاريخه مطلوبان قبل الإعلان');
      if (L.docDate && d.docDate && d.docDate < L.docDate) block.push('تاريخ الإعلان أقدم من كتاب الإدراج (' + fmtAr(L.docDate) + ')');
    }
    if (to === 'pending' && from === 'review') {
      const t = c.tender || {};
      if (d.docDate && t.analysisDate && d.docDate < t.analysisDate) block.push('قرار اللجنة المركزية أقدم من محضر لجنة التحليل (' + fmtAr(t.analysisDate) + ')');
      if (d.amount != null && String(d.amount).trim() !== '' && !(num(d.amount) > 0)) block.push('مبلغ الإحالة المصادق غير صحيح');
      if (d.duration != null && String(d.duration).trim() !== '' && !(num(d.duration) > 0)) block.push('مدة التنفيذ المصادقة غير صحيحة');
      const w = (t.winner || '').trim(); if (w && d.winner && String(d.winner).trim() !== w) warn.push('الشركة المصادق عليها تختلف عن توصية لجنة التحليل (' + w + ')');
    }
    if (to === 'active' && from === 'pending' && !c.legacy && !(c.award || {}).approvalDate) block.push('لا يُوقَّع العقد دون قرار اللجنة المركزية للمصادقة على الإحالة: سجّل تاريخ القرار في «الإدراج والمناقصة» أو انقل المشروع عبر مرحلة اللجنة المركزية');
    if (to === 'active' && from === 'pending' && (c.award || {}).approvalDate && (c.award || {}).date && c.award.date < c.award.approvalDate) block.push('تاريخ كتاب الإحالة أقدم من قرار اللجنة المركزية (' + fmtAr(c.award.approvalDate) + ')');
    /* قرار مجلس الوزراء 398/2026 (تعميم التخطيط 8/10/2026): التدقيق المسبق لديوان الرقابة المالية قبل الإحالة، ويُشار إليه في ديباجة كتاب الإحالة */
    if (to === 'active' && from === 'pending' && !c.legacy && !(c.award || {}).auditDate && !(c.award || {}).auditNo && !((c.award || {}).date && c.award.date < AUDIT_398) && (num((c.award || {}).approvedAmount) || num(c.amount)) > (num((R.contractDoc || {}).auditMin) || 1e9)) warn.push('لم يُسجَّل كتاب ديوان الرقابة المالية بإكمال تدقيق الوثائق وإجراءات التعاقد (قرار مجلس الوزراء 398/2026): سجّله في «الإدراج والمناقصة» ليُذكر في ديباجة كتاب الإحالة');
    if (to === 'cancelled' && PRE_AWARD.includes(from) && from !== 'listed') warn.push('عند إلغاء المناقصة تُعاد التأمينات الأولية لجميع مقدمي العطاءات (' + refOf(R, 'bidReturn', fw) + ')');
    if (to === 'active' && from === 'pending') {
      if (!c.contractNo) block.push('رقم العقد مطلوب قبل النفاذ');
      if (!c.signDate) block.push('تاريخ توقيع العقد مطلوب قبل النفاذ');
      if (!perfGuarantees(c).some(liveGuarantee)) block.push('يجب تسجيل خطاب ضمان حسن التنفيذ قبل النفاذ');
      if (!c.framework) block.push('حدّد الإطار الحاكم للعقد (2014 أو 2025)');
    }
    if (to === 'lagging') { const dev = num(d.deviation); if (d.deviation != null && d.deviation !== '' && dev < R.lagThreshold.pct) warn.push('الانحراف ' + dev + '٪ أقل من عتبة ' + R.lagThreshold.pct + '٪ (' + refOf(R, 'lagThreshold', fw) + ')'); }
    if (to === 'withdrawn') {
      const wc = WITHDRAW_CASES[d.case], W = R.withdrawal || RULES_DEFAULT.withdrawal, src = refOf(R, 'withdrawal', fw);
      if (wc && wc.warn) warn.push('هذه الحالة تستلزم إنذاراً بتجاوزها خلال ' + W.warn + ' يوم عمل من التبلغ قبل السحب (' + src + '). تأكد من توجيهه ومضي مدته.');
      if (d.case === 'dev40') { const dv = lastDeviation(c); if (dv != null && dv <= W.dev) warn.push('آخر انحراف مسجّل ' + dv + '٪ ولم يتجاوز ' + W.dev + '٪'); }
      if (d.case === 'penaltyMax') { const P = penaltyInfo(c, d.docDate); if (P && !P.reached) warn.push('الغرامات المحسوبة لم تبلغ حدها الأعلى بعد (تبلغه في ' + fmtAr(P.capDate) + ')'); }
      if (!d.case) warn.push('حدّد حالة السحب من حالات ' + src + ' لتظهر مهلها');
      const n = withdrawCount(c) + 1;
      if (n > 1) warn.push('هذا سحب العمل للمرة ' + nthAr(n) + ': إلغاؤه لا يكون إلا بموافقة المجلس الوزاري المختص (' + src + ')');
    }
    if (to === 'active' && from === 'withdrawn') {
      const n = unwithdrawCount(c) + 1, src = refOf(R, 'withdrawal', fw);
      if (n === 1) warn.push('إلغاء سحب العمل للمرة الأولى: بالتماس المقاول خلال 14 يوماً مع تعهد بمدة وجدول جديدين، وبقرار اللجنة المركزية (' + src + ')');
      else if (n === 2) warn.push('إلغاء سحب العمل للمرة الثانية: يلزم موافقة المجلس الوزاري المختص (' + src + ')');
      else block.push('سبق إلغاء سحب العمل مرتين: لا يجوز إلغاؤه مرة أخرى (' + src + ')');
      const lw = liveWithdrawal(c), wd = lw && lw.data && lw.data.docDate;
      if (wd && d.docDate && d.docDate < wd) block.push('تاريخ إلغاء السحب أقدم من قرار السحب (' + fmtAr(wd) + ')');
    }
    if (to === 'cancelled' && from === 'pending' && d.reason != null && String(d.reason).trim() && String(d.reason).trim().length < 10) block.push('اكتب مبرر الإلغاء بوضوح (عشرة أحرف على الأقل)');
    if (to === 'cancelled' && from === 'pending' && d.cancelKind === 'nokol') warn.push('النكول: تُصادر التأمينات الأولية للناكل، ويجوز الإحالة على المرشح الثاني ضمن نفاذية العطاءات');
    if (to === 'terminated' && d.termType === 'unilateral' && !d.termBy) block.push('حدّد الطرف الذي طلب الإنهاء');
    if (to === 'terminated' && ['unilateral', 'public'].includes(d.termType) && !(d.reason && String(d.reason).trim())) block.push('اكتب مبرر الإنهاء');
    if (to === 'terminated' && d.termType === 'stop90' && from === 'stopped') { const sd = stoppedDays(c), lim = stopLimitOf(c, R); if (sd < lim) warn.push('مدة التوقف الحالية ' + sd + ' يوماً فقط، أقل من ' + lim + ' (' + refOf(R, 'stop90', fw) + ')'); }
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
    const t = c.tender = c.tender || {};
    if (to === 'tender' && h.from === 'listed') { t.announceDate = h.data.docDate; if (h.data.docNo) t.no = h.data.docNo; }
    if (to === 'evaluation' && h.from === 'tender') { t.openDate = h.data.openDate; if (h.data.docNo) t.openNo = h.data.docNo; }
    if (to === 'review') { t.analysisNo = h.data.docNo; t.analysisDate = h.data.docDate; t.winner = h.data.winner; }
    if (to === 'pending' && h.from === 'review') {
      const a = c.award = c.award || {}; a.approvalNo = h.data.docNo || ''; a.approvalDate = h.data.docDate; a.approvedTo = h.data.winner || ''; a.approvedAmount = h.data.amount || ''; a.approvedDuration = h.data.duration || '';
      if (!num(c.amount) && num(h.data.amount)) c.amount = String(h.data.amount); if (!num(c.duration) && num(h.data.duration)) c.duration = String(h.data.duration);
      if (!c.supplierId && !c.supplierName && h.data.winner) c.supplierName = h.data.winner;
    }
    if (to === 'final') c.finalDate = h.data.docDate;
    if (to === 'closed') c.closedAt = at;
    return c;
  }
  const isLocked = c => c.status === 'closed';
  /* آخر انحراف معروف: من محضر التلكؤ، أو من نسبتي الإنجاز في النظام الموحد */
  /* مصدر نسب الإنجاز الأحدث: ملف التخطيط (c.progress، نسب مئوية) أو لقطة النظام الموحد (c.link) */
  function progressSrc(c) {
    const L = c.link || {}, P = c.progress || {}, has = o => o.actualPct != null && o.actualPct !== '';
    if (has(P) && (!has(L) || String(P.at || '') >= String(L.at || ''))) return P;
    return L;
  }
  function lastDeviation(c) {
    const L = progressSrc(c), p = v => { const x = num(v); return v === '' || v == null ? null : (x <= 1.5 && L !== c.progress ? x * 100 : x); }, a = p(L.actualPct), pl = p(L.planPct);
    if (a != null && pl != null && pl > 0) return Math.round((pl - a) * 10) / 10;
    const h = (c.history || []).filter(x => x.to === 'lagging' && x.data && x.data.deviation !== '' && x.data.deviation != null).pop();
    return h ? num(h.data.deviation) : null;
  }
  const actualPctOf = c => { const L = progressSrc(c), v = L.actualPct; if (v === '' || v == null) return null; const x = num(v); return x <= 1.5 && L !== c.progress ? x * 100 : x; };
  /* حد التوقف: 90 يوماً للمقاولات (من الإعدادات)، وفي 2025: 30 للتجهيز وغير الاستشارية و60 للاستشارية (م23) */
  const stopLimitOf = (c, R) => c.framework === '2025' && c.type && c.type !== 'works' ? Law.stopLimit('2025', c.type) : num((R || RULES_DEFAULT).stop90.days) || 90;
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
    // رقم الاضبارة لا يُدخل يدوياً: يُكمَل من النظام الموحد عند الربط (برقم العقد والشركة أو باسم المشروع)
    if (!String(c.title || '').trim()) errors.push('اسم المشروع / موضوع العقد مطلوب');
    const fw = c.framework;
    if (c.penaltyPct !== '' && c.penaltyPct != null) { const p = num(c.penaltyPct); if (p < R.penalty.min || p > R.penalty.max) errors.push('سقف الغرامة ' + p + '٪ خارج الحدود ' + R.penalty.min + '–' + R.penalty.max + '٪ (' + refOf(R, 'penalty', fw) + ')'); }
    if (c.overheadPct !== '' && c.overheadPct != null && num(c.overheadPct) > R.overhead.max) errors.push('التحميلات الإدارية ' + num(c.overheadPct) + '٪ تتجاوز ' + R.overhead.max + '٪ (' + refOf(R, 'overhead', fw) + ')');
    if (fw === '2025' && num(c.amount) > 0 && num(c.amount) <= Law.n('2025:م38', 'min', 1e8)) warnings.push('مبلغ العقد لا يزيد على 100 مليون دينار (' + refOf(R, 'scope', '2025') + ')');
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
    if (g.type === 'bid') bidBondIssues(c, g, R).forEach(x => warnings.push(x + ' (' + refOf(R, 'bidBond', c.framework) + ')'));
    if (g.type === 'performance' && g.expiryDate) { const q = perfRequiredExpiry(c, R); if (q && g.expiryDate < q.date) warnings.push('نفاذ خطاب حسن التنفيذ ينتهي ' + fmtAr(g.expiryDate) + ' والمطلوب حتى ' + fmtAr(q.date) + ' (' + q.how + ' ' + fmtAr(q.base) + (q.months ? ' + الصيانة ' + q.months + ' شهراً' : '') + ')'); }
    if (g.type === 'performance' && num(c.amount) > 0 && num(g.amount) > 0) {
      const pct = num(g.amount) / num(c.amount) * 100;
      if (pct + 1e-9 < R.perfBond.pct) warnings.push('خطاب حسن التنفيذ ' + pct.toFixed(2) + '٪ من مبلغ العقد، أقل من ' + R.perfBond.pct + '٪ (' + refOf(R, 'perfBond', c.framework) + ')');
    }
    return { errors, warnings };
  }
  function validateMove(c, g, mv) {
    const errors = [];
    if (!MOVE_TYPES[mv.type]) errors.push('نوع الحركة مطلوب');
    if (!mv.date) errors.push('تاريخ الحركة مطلوب');
    if (mv.type === 'release' && g.type === 'performance' && !['final', 'closed', 'terminated'].includes(c.status)) errors.push('منع: ' + refOf(null, 'perfRelease', c.framework));
    if (mv.type === 'reduce' && g.type === 'performance' && !['prelim', 'final', 'closed'].includes(c.status)) errors.push('منع: تخفيض خطاب حسن التنفيذ لا يجوز قبل الاستلام الأولي');
    if (mv.type === 'reduce' && g.type === 'performance' && c.framework === '2014' && c.status === 'prelim') errors.push('منع: تخفيض خطاب حسن التنفيذ بعد الاستلام الأولي جائز في عقود 2025 فقط (' + Law.cite('perfReduce', '2025') + ')');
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
    if (num(a.durationDelta) > 0 && c.prelimDate && (!a.date || a.date >= c.prelimDate)) errors.push('منع: ' + refOf(R, 'noExtAfterPrelim', c.framework));
    if (a.reason === 'partner' && c.framework === '2025') { const ap = actualPctOf(c), min = Law.n('2025:الضابطة 14', 'minPct', 30); if (ap != null && ap < min) errors.push('منع: نسبة الإنجاز ' + Math.round(ap) + '٪ أقل من ' + min + '٪ (' + Law.cite('partner', '2025') + ')'); else if (ap == null) warnings.push('تحقق من أن نسبة الإنجاز ' + min + '٪ فأكثر قبل إدخال الشريك (' + Law.cite('partner', '2025') + ')'); }
    if (a.reason === 'deviation' && c.framework === '2025') warnings.push(Law.cite('deviation', '2025'));
    const others = (c.amendments || []).filter(x => x.id !== a.id && x.status === 'signed');
    const base = num(c.amount);
    if (base > 0) {
      const chg = others.filter(x => x.reason === 'change_order').reduce((s, x) => s + num(x.amountDelta), 0) + (a.reason === 'change_order' ? num(a.amountDelta) : 0);
      const pct = chg / base * 100, cap = (R.changeCap || {})[c.framework];
      if (cap && pct > cap.pct + 1e-9) errors.push('منع: أوامر التغيير التراكمية ' + pct.toFixed(1) + '٪ تتجاوز ' + cap.pct + '٪ (' + Law.cite('changeCap', c.framework) + ')');
      else if (pct > 0) warnings.push('أوامر التغيير التراكمية ' + pct.toFixed(1) + '٪ من مبلغ العقد' + (cap ? '' : ' (لا سقف في إطار 2014)'));
    }
    const dur = num(c.duration);
    if (dur > 0) { const ext = others.reduce((s, x) => s + num(x.durationDelta), 0) + num(a.durationDelta); const p = ext / dur * 100; if (p > R.extensionCap.pct + 1e-9) transfer.push('تحويل: التمديدات التراكمية ' + p.toFixed(1) + '٪ من المدة — ' + refOf(R, 'extensionCap', c.framework)); }
    return { errors, warnings, transfer };
  }

  /* ---------------- المهل (محرك التنبيهات) ----------------
     كل مهلة: { id, contractId, subject, subjectId, kind, title, start, due, metDate, state, ref, action }
     تُحسب من بيانات العقد في كل مرة (لا تُخزَّن)، فتتغير مع البيانات؛ والمهل اليدوية تُخزَّن في العقد (c.deadlines). */
  function deadlineState(due, metDate, today) { if (metDate) return 'met'; if (!due) return 'scheduled'; return due < today ? 'missed' : 'scheduled'; }
  function contractDeadlines(c, rules, today) {
    const R = rules || RULES_DEFAULT, T = today || todayISO(), out = [], fw = c.framework, st = c.status || 'pending';
    const push = o => { o.contractId = c.id; o.state = o.state || deadlineState(o.due, o.metDate, T); out.push(o); };
    if (st === 'closed' || c.legacy || st === 'cancelled' && !(c.bids || []).some(b => !b.returnDate && (b.bondAmount || b.bondExpiry))) return manualDeadlines(c, T);   // المستورد لا تُحسب مهله حتى يُراجع
    // المناقصة: الغلق، ونفاذية العطاءات، وكتاب الإحالة، وإنذار التوقيع، والتأمينات الأولية
    const TI = tenderInfo(c), TF = fw || Law.frameworkOf(T, R.framework2025From), tn = c.tender || {}, aw = c.award || {};
    if (st === 'tender' && tn.closeDate) push({ id: c.id + ':tclose', subject: 'contract', kind: 'tenderClose', title: 'غلق المناقصة وفتح العطاءات', start: tn.announceDate || tn.closeDate, due: tn.closeDate, metDate: '', ref: 'وثائق المناقصة — موعد الغلق', action: 'فتح العطاءات علناً في موعد الغلق بحضور مقدميها، وتنظيم محضر الفتح' });
    if ((PRE_AWARD.includes(st) || st === 'pending') && TI.validityEnd) push({ id: c.id + ':tvalid', subject: 'contract', kind: 'bidValidity', title: 'انتهاء نفاذية العطاءات (' + TI.days + ' يوماً من الغلق)', start: tn.closeDate, due: TI.validityEnd, metDate: c.signDate || '', ref: refOf(R, 'bidBond', TF), action: 'إكمال الإحالة والتوقيع قبلها، وإلا طلب تمديد النفاذية والتأمينات الأولية من المرشحين' });
    if (st === 'pending' && aw.approvalDate) { const r = R.awardLetter || RULES_DEFAULT.awardLetter; push({ id: c.id + ':aletter', subject: 'contract', kind: 'awardLetter', title: 'إصدار كتاب الإحالة', start: aw.approvalDate, due: addPeriod(aw.approvalDate, r.days, r.work, R), metDate: aw.date || '', ref: refOf(R, 'awardLetter', TF), action: 'إصدار كتاب الإحالة وتبليغ الفائز، وإعلام الآخرين بالنتيجة' }); }
    if (st === 'pending' && aw.warnDate) { const r = R.signWarn || RULES_DEFAULT.signWarn; push({ id: c.id + ':swarn', subject: 'contract', kind: 'signWarn', title: 'انتهاء مدة إنذار الفائز بالتوقيع', start: aw.warnDate, due: addDays(aw.warnDate, r.days), metDate: c.signDate || '', ref: refOf(R, 'signWarn', TF), action: 'عند الامتناع: ناكل، تُصادر تأميناته الأولية دون حكم قضائي، ويُفاتح المرشح الثاني ضمن النفاذية' }); }
    for (const b of (c.bids || [])) {
      if (b.returnDate || !b.bondExpiry && !b.bondAmount) continue;
      const rank = num(b.rank), top = rank >= 1 && rank <= 3 && !b.excluded, signed = !!c.signDate && !PRE_AWARD.includes(st) && st !== 'pending';
      const back = st === 'cancelled' ? (c.cancelledAt || '') : signed ? c.signDate : (!top && aw.approvalDate ? aw.approvalDate : '');
      if (back) push({ id: c.id + ':bret:' + b.id, subject: 'bid', subjectId: b.id, kind: 'bidReturn', title: 'إعادة التأمينات الأولية — ' + (b.company || 'مقدم عطاء'), start: back, due: back, metDate: '', ref: refOf(R, 'bidReturn', TF), action: 'إعادة التأمينات وتسجيل تاريخ إعادتها' });
      else if (b.bondExpiry && (PRE_AWARD.includes(st) || st === 'pending')) { const before = num(R.guaranteeExpiry.before); push({ id: c.id + ':bexp:' + b.id, subject: 'bid', subjectId: b.id, kind: 'bidBond', title: 'انتهاء التأمينات الأولية — ' + (b.company || 'مقدم عطاء'), start: addDays(b.bondExpiry, -before), due: b.bondExpiry, metDate: '', ref: refOf(R, 'bidBond', TF), action: TI.validityEnd && b.bondExpiry < TI.validityEnd ? 'نفاذها أقصر من نفاذية العطاء: مطالبة المصرف أو مقدم العطاء بتمديدها حتى ' + fmtAr(TI.validityEnd) : 'تمديدها إن امتدت النفاذية' }); }
    }
    // مهلة التوقيع (من التبلغ بالإحالة)
    const notif = c.award && (c.award.notifyDate || c.award.date);
    if (fw && R.sign[fw] && notif) { const r = R.sign[fw]; push({ id: c.id + ':sign', subject: 'contract', kind: 'sign', title: 'توقيع العقد', start: notif, due: addPeriod(notif, r.days, r.work, R), metDate: c.signDate || '', ref: r.ref + ' — ' + r.days + (r.work ? ' يوم عمل' : ' يوماً'), action: 'إنذار الفائز بالتوقيع، وإلا يُلغى وتُصادر التأمينات الأولية' }); }
    // أرشفة العقد على المنصة (2025)
    if (fw && (R.archive || {})[fw] && c.signDate) { const r = R.archive[fw]; push({ id: c.id + ':archive', subject: 'contract', kind: 'archive', title: 'أرشفة العقد على المنصة', start: c.signDate, due: addPeriod(c.signDate, r.days, r.work, R), metDate: c.archiveDate || (c.archiveNo ? c.signDate : ''), ref: r.ref, action: 'تسجيل رقم الأرشفة وتاريخها' }); }
    // تجاوز المدة دون استلام أولي
    const end = completionDate(c, T);
    if (end && ['active', 'lagging', 'stopped'].includes(st)) push({ id: c.id + ':end', subject: 'contract', kind: 'end', title: 'تاريخ الإنجاز الحالي', start: startOf(c), due: end, metDate: '', ref: refOf(R, 'overdue', fw), action: end < T ? 'المدة منتهية دون استلام أولي: تُحتسب الغرامات التأخيرية' : 'متابعة الإنجاز' });
    // بلوغ الغرامات التأخيرية حدها الأعلى: حالة من حالات سحب العمل
    const P = ['active', 'lagging'].includes(st) ? penaltyInfo(c, T) : null;
    if (P && P.capDate && P.end < T) push({ id: c.id + ':pmax', subject: 'contract', kind: 'penaltyMax', title: 'بلوغ الغرامات التأخيرية حدها الأعلى (' + P.pct + '٪)', start: P.end, due: P.capDate, metDate: '', ref: refOf(R, 'penalty', fw) + ' — ' + refOf(R, 'withdrawal', fw), action: 'إنذار 15 يوم عمل ثم سحب العمل أو لجنة إسراع' });
    // التوقف: إشعار المقاول (30 يوماً) وبلوغ 90 يوماً
    if (st === 'stopped') { const p = stopPeriods(c, T).filter(x => x.open)[0]; if (p) {
      if (fw === '2025') push({ id: c.id + ':stopnotice', subject: 'contract', kind: 'stopNotice', title: 'مهلة إشعار المقاول بعزمه المطالبة بنفقات التوقف', start: p.from, due: addDays(p.from, R.stopNotice.days), metDate: c.stopNoticeDate || '', ref: refOf(R, 'stopNotice', fw), action: 'تسجيل تاريخ إشعار المقاول إن ورد؛ بعدها لا تُقبل المطالبة' });
      const lim = stopLimitOf(c, R), reach = addDays(p.from, lim);
      push({ id: c.id + ':stop90', subject: 'contract', kind: 'stop90', title: 'بلوغ التوقف ' + lim + ' يوماً', start: p.from, due: reach, metDate: '', ref: refOf(R, 'stop90', fw), action: 'بحث الاستئناف أو الإنهاء' });
      if (reach < T) push({ id: c.id + ':stopdecide', subject: 'contract', kind: 'stopDecide', title: 'قرار جهة التعاقد بعد تجاوز التوقف', start: reach, due: addDays(reach, num(R.stop90.decide) || 60), metDate: '', ref: refOf(R, 'stop90', fw), action: 'الإنهاء ودفع مستحقات المنجز، أو الاستئناف الكلي أو الجزئي، أو الاستغناء عن الفقرات المتأثرة' });
    } }
    // سحب العمل: الاعتراض والذرعة والإكمال (الضابطة 17 في 2025، والضوابط 23 في 2014)
    if (['withdrawn', 'completion'].includes(st)) { const h = (c.history || []).filter(x => x.to === 'withdrawn').pop(), wd = h && h.data && h.data.docDate; if (wd) {
      const W = R.withdrawal || RULES_DEFAULT.withdrawal, src = refOf(R, 'withdrawal', fw);
      if (st === 'withdrawn') {
        push({ id: c.id + ':wobj', subject: 'contract', kind: 'wObjection', title: 'مدة اعتراض المقاول على قرار السحب', start: wd, due: addWorkDays(wd, W.objection, R), metDate: '', ref: src + ' — ' + W.objection + ' يوم عمل، والبت خلال ' + W.objection, action: 'البت في الاعتراض إن ورد (عدم البت رفض)، ثم التظلم أمام دائرة العقود الحكومية العامة' });
        push({ id: c.id + ':wmeas', subject: 'contract', kind: 'wMeasure', title: 'ذرعة واقع الحال', start: wd, due: addWorkDays(wd, W.measure, R), metDate: c.measureDate || '', ref: src + ' — ' + W.measure + ' يوم عمل', action: 'لجنة ذرعة مع المهندس المقيم والمقاول؛ عند الامتناع لجنة البت أو دعوى كشف مستعجل' });
      }
      push({ id: c.id + ':wdone', subject: 'contract', kind: 'wComplete', title: 'مباشرة إكمال الأعمال المتبقية', start: wd, due: addMonths(c.measureDate || wd, 12 * W.years), metDate: st === 'completion' ? ((c.history || []).filter(x => x.to === 'completion').pop() || { data: {} }).data.docDate || wd : '', ref: src + ' — بعد سنتين يسقط حق المطالبة بفرق البدلين', action: 'لجنة إكمال أو مقاول آخر، والاحتفاظ بخطاب حسن التنفيذ أو تسييله' });
    } }
    // الصيانة والقبول النهائي
    if (st === 'prelim' && c.prelimDate && hasMaintenance(c)) {
      const months = num(c.maintenanceMonths) || R.maintenance.months, mEnd = addMonths(c.prelimDate, months);
      push({ id: c.id + ':maint', subject: 'contract', kind: 'maintenance', title: 'نهاية مدة الصيانة (' + months + ' شهراً)', start: c.prelimDate, due: mEnd, metDate: '', ref: refOf(R, 'maintenance', fw), action: 'تبليغ العيوب خلالها أو خلال 14 يوماً بعدها' + (fw === '2025' ? '؛ ويُطلق نصف الأمانات بعد الاستلام الأولي (م31)' : '') });
      push({ id: c.id + ':finalacc', subject: 'contract', kind: 'finalAccept', title: 'القبول النهائي', start: mEnd, due: addDays(mEnd, R.finalAccept.days), metDate: c.finalDate || '', ref: refOf(R, 'finalAccept', fw), action: 'تشكيل لجنة الاستلام النهائي؛ ويبقى الضمان العشري (م870 من القانون المدني)' });
    }
    // الضمانات: الانتهاء
    for (const g of (c.guarantees || [])) {
      if (!liveGuarantee(g) || !g.expiryDate) continue;
      const before = num(R.guaranteeExpiry.before);
      push({ id: c.id + ':g:' + g.id, subject: 'guarantee', subjectId: g.id, kind: 'gExpiry', title: 'انتهاء ' + (GUARANTEE_TYPES[g.type] || 'ضمان') + (g.letterNo ? ' رقم ' + g.letterNo : ''), start: addDays(g.expiryDate, -before), due: g.expiryDate, metDate: '', ref: R.guaranteeExpiry.ref + ' — ' + before + ' يوماً', action: 'مفاتحة المصرف بالتمديد أو إلزام المقاول بتمديده' });
    }
    // نفاذ خطاب حسن التنفيذ: التوقيع + مدة العقد + الصيانة
    const PQ = !['final', 'closed', 'terminated', 'cancelled'].includes(st) && !PRE_AWARD.includes(st) ? perfRequiredExpiry(c, R, T) : null;
    if (PQ) for (const g of perfGuarantees(c)) {
      if (!liveGuarantee(g) || !g.expiryDate || g.expiryDate >= PQ.date) continue;
      push({ id: c.id + ':pc:' + g.id, subject: 'guarantee', subjectId: g.id, kind: 'perfCover', title: 'خطاب حسن التنفيذ' + (g.letterNo ? ' رقم ' + g.letterNo : '') + ' لا يغطي المدة المطلوبة (حتى ' + fmtAr(PQ.date) + ')', start: g.issueDate || c.signDate || T, due: g.expiryDate, metDate: '', ref: refOf(R, 'perfCover', fw) + ' — ' + PQ.how + ' ' + fmtAr(PQ.base) + (PQ.months ? ' + ' + PQ.months + ' شهراً' : ''), action: 'إلزام المقاول بتمديد الخطاب حتى ' + fmtAr(PQ.date) + ' قبل انتهائه' });
    }
    // ضمان ملحق أمر الغيار
    for (const a of (c.amendments || [])) {
      if (a.status === 'draft' || !(num(a.amountDelta) > 0) || !a.date) continue;
      const r = R.amendGuarantee, has = (c.guarantees || []).find(g => g.type === 'amendment' && g.amendmentId === a.id);
      push({ id: c.id + ':ag:' + a.id, subject: 'amendment', subjectId: a.id, kind: 'amendGuarantee', title: 'ضمان الملحق رقم ' + (a.no || '؟'), start: a.date, due: addPeriod(a.date, r.days, r.work, R), metDate: has ? (has.issueDate || a.date) : '', ref: refOf(R, 'amendGuarantee', fw), action: 'تسجيل ضمان الملحق، وإلا يُجمَّد الملحق' });
    }
    // مهل الوثيقة القياسية الحاكمة للعقد (الشروط العامة والخاصة وورقة البيانات)
    if (!PRE_AWARD.includes(st) && !['terminated', 'cancelled'].includes(st)) for (const o of Sbd.deadlines(c, sbdEvents(c, R, T), sbdAdd(R), T, R, c.framework || suggestFramework(c, R))) push(o);
    return out.concat(manualDeadlines(c, T));
  }
  /* أحداث العقد التي تُحسب منها مهل الوثيقة القياسية */
  function sbdEvents(c, rules, today) {
    const R = rules || RULES_DEFAULT, aw = c.award || {}, months = num(c.maintenanceMonths) || R.maintenance.months;
    const perf = perfGuarantees(c), rel = perf.map(g => (g.moves || []).filter(m => m.type === 'release').map(m => m.date)[0]).filter(Boolean)[0] || '';
    return { loa: aw.notifyDate || aw.date || '', sign: c.signDate || '', start: startOf(c), end: completionDate(c, today), prelim: c.prelimDate || '',
      defEnd: c.prelimDate && hasMaintenance(c) ? addMonths(c.prelimDate, months) : '', final: c.finalDate || '',
      perf: (perf[0] || {}).issueDate || (perf[0] ? c.signDate || '' : ''), perfFree: rel };
  }
  const sbdAdd = R => (d, n, u) => u === 'm' ? addMonths(d, n) : u === 'w' ? addWorkDays(d, n, R) : addDays(d, n);
  function sbdOf(c) { return Sbd.docOf(c); }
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
    if (c.status === 'stopped') { const sd = stoppedDays(c, T); add(sd >= stopLimitOf(c, R) ? 30 : 15, 'متوقف منذ ' + sd + ' يوماً'); }
    const P = ['active', 'lagging'].includes(c.status) ? penaltyInfo(c, T) : null; if (P && P.reached) add(20, 'بلغت الغرامات حدها الأعلى (حالة سحب عمل)');
    const sw = startWaiting(c); if (sw && ['active', 'lagging'].includes(c.status)) add(15, 'بانتظار ' + sw + ': مدة العقد لم تبدأ');
    const end = completionDate(c, T); if (end && end < T && ['active', 'lagging', 'stopped'].includes(c.status)) add(25, 'متجاوز المدة بـ ' + diffDays(end, T) + ' يوماً');
    const dls = contractDeadlines(c, R, T); const missed = dls.filter(d => d.state === 'missed' && d.kind !== 'end').length; if (missed) add(Math.min(30, 10 * missed), missed + ' مهلة فائتة');
    const PQ = ['active', 'lagging', 'stopped', 'prelim', 'pending'].includes(c.status) ? perfRequiredExpiry(c, R, T) : null;
    if (PQ && perfGuarantees(c).some(g => liveGuarantee(g) && g.expiryDate && g.expiryDate < PQ.date)) add(10, 'خطاب حسن التنفيذ لا يغطي المدة حتى ' + fmtAr(PQ.date));
    const soon = (c.guarantees || []).filter(g => liveGuarantee(g) && g.expiryDate && diffDays(T, g.expiryDate) <= num(R.guaranteeExpiry.before)).length; if (soon) add(10, soon + ' ضمان قريب الانتهاء أو منتهٍ');
    const base = num(c.amount); if (base > 0) { const chg = signedAmends(c).filter(a => a.reason === 'change_order').reduce((s, a) => s + num(a.amountDelta), 0) / base * 100; if (chg >= 25) add(10, 'أوامر التغيير ' + chg.toFixed(0) + '٪'); }
    const dur = num(c.duration); if (dur > 0) { const p = addedDuration(c) / dur * 100; if (p > R.extensionCap.pct) add(10, 'التمديدات ' + p.toFixed(0) + '٪ من المدة'); }
    score = Math.min(100, score);
    return { score, level: score >= 50 ? 'red' : score >= 20 ? 'amber' : 'green', reasons };
  }

  /* الأحكام النافذة على العقد محسوبة بأرقامه: لكل حكم { topic, t: العنوان، x: النص، ref: السند، lv: info | warn | bad }.
     المصدر: law.js (تعليمات 2014 أو 2025 حسب إطار العقد، والقانون المدني) */
  function legalFacts(c, rules, today) {
    const R = rules || RULES_DEFAULT, T = today || todayISO(), fw = c.framework, st = c.status || 'pending', out = [], type = c.type || 'works';
    const M = v => Math.round(v).toLocaleString('en-US') + ' د.ع', add = (topic, t, x, ref, lv) => out.push({ topic, t, x, ref: ref || '', lv: lv || 'info' });
    const sug = suggestFramework(c, R);
    if (!fw) add('framework', 'الإطار الحاكم غير محدد', sug ? 'تاريخ الإبرام يقتضي ' + Law.SOURCES[sug].name + '.' : 'يُحدَّد من تاريخ الإبرام: قبل ' + fmtAr(R.framework2025From) + ' تعليمات 2/2014، ومن بعده تعليمات 1/2025.', 'م41/أولاً من تعليمات 1/2025', 'bad');
    else add('framework', Law.SOURCES[fw].name, Law.SOURCES[fw].note + (sug && sug !== fw ? ' تنبيه: تاريخ الإبرام يقتضي إطار ' + sug + '.' : ''), 'م41/أولاً من تعليمات 1/2025', sug && sug !== fw ? 'warn' : 'info');
    const F = fw || sug || '2025';
    // الوثيقة القياسية: عمود العقد وترتيبه
    const doc = Sbd.docOf(c), sd = Sbd.suggest(c);
    if (!doc) add('sbd', 'الوثيقة القياسية غير محددة', 'المقترح لصيغة العقد وقيمته: ' + Sbd.DOCS[sd].name + '. تُحدَّد من تبويب «الوثيقة القياسية» لتُحسب مهل شروطها العامة وتُملأ نماذجها.', 'وثائق المناقصات القياسية — وزارة التخطيط', 'warn');
    else { const D = Sbd.DOCS[doc], V = Sbd.values(c, doc), sz = Sbd.sizeNote(c, doc), key = Sbd.params(doc).filter(p => ['signDays', 'perfDays', 'perfPct', 'defects', 'retentionPct', 'advancePct', 'interimPay', 'complStmt', 'claimNotice', 'payDays', 'acceptPay', 'tw'].includes(p.key) && V[p.key] !== '' && V[p.key] != null);
      add('sbd', 'سلّم الحكم: الإطار الحاكم هو المقياس', Sbd.hierarchy(c, F).map((h, i) => (i + 1) + '. ' + h).join(' — ') + '. فما نظمته التعليمات يُطبق بنصها ولو خالفته الوثيقة، وما لا نص فيه فيها يُؤخذ من الوثيقة القياسية' + (Sbd.docAuto(c) ? '؛ والوثيقة مقترحة تلقائياً، فتُؤكد من تبويبها' : '') + '.', 'م41 من تعليمات 1/2025 وإعمام 8035/2026', Sbd.docAuto(c) ? 'warn' : 'info');
      add('sbd', 'الوثيقة القياسية: ' + D.short, D.name + '. ' + (D.precedence.length ? 'أولوية وثائق العقد: ' + D.precedence.join(' ← ') + ' (' + D.precRef + '). ' : '') +
        key.map(p => { const e = Sbd.effective(c, doc, p.key, R, F); return p.label + ': ' + Sbd.fmtVal({ u: e.u }, e.v) + ' [' + (e.by === 'ins' ? 'التعليمات ' + e.ref : p.ref) + ']'; }).join('؛ ') + '. وتُقدَّم التعليمات على الوثيقة عند التعارض.' + (sz ? ' تنبيه: ' + sz : '') + (doc !== sd && D.kind === Sbd.DOCS[sd].kind ? ' المقترح لقيمة العقد: ' + Sbd.DOCS[sd].short + '.' : ''),
        'إعمام 8035/2026', sz || D.kind !== (Sbd.DOCS[sd] || {}).kind ? 'warn' : 'info');
      const X = Sbd.conflicts(c, R, F);
      if (X.length) add('sbd', 'ما تقدّمه التعليمات على الوثيقة القياسية', X.map(x => x.t + ': الوثيقة «' + x.sbd + '» والتعليمات «' + x.ins + '» (' + x.ref + ')').join('؛ ') + '.', 'إعمام 8035/2026: التعليمات مقدمة على الوثائق القياسية', 'info'); }
    if (st === 'pending') { const r = (R.sign || {})[F]; if (r) add('sign', 'مهلة توقيع العقد', r.days + (r.work ? ' يوم عمل' : ' يوماً') + ' من التبلغ بالإحالة. الممتنع بعد إنذاره 15 يوماً ناكلٌ تُصادر تأميناته الأولية دون حكم قضائي ويُدرج في القائمة السوداء.', refOf(R, 'sign', F)); }
    // الغرامات
    const P = penaltyInfo(c, T);
    if (P) add('penalty', 'الغرامات التأخيرية', 'غرامة اليوم الواحد ' + M(P.daily) + ' (المبلغ الحالي ÷ المدة الحالية × ' + P.pct + '٪)، والحد الأعلى ' + M(P.cap) + ' يُبلغ بعد ' + P.capDays + ' يوماً من انتهاء المدة' + (P.capDate ? ' (' + fmtAr(P.capDate) + ')' : '') + '.' +
      (P.days ? ' المترتب حتى ' + (c.prelimDate ? 'الاستلام الأولي' : 'اليوم') + ': ' + P.days + ' يوماً = ' + M(P.accrued) + (P.reached ? '، وبلغت حدها الأعلى: حالة سحب عمل بعد إنذار 15 يوم عمل.' : '.') : '') +
      ' تودع أمانات حتى التصفية، ويجوز تأجيل استقطاعها مرتين فقط، وتتوقف من تاريخ الاستلام الأولي أو قرار السحب. وهي شرط جزائي يجوز تخفيضه قضاءً إذا كان فادحاً (م170 مدني).', refOf(R, 'penalty', F), P.reached ? 'bad' : P.days ? 'warn' : 'info');
    else add('penalty', 'الغرامات التأخيرية', 'أدخل نسبة الغرامة (' + R.penalty.min + '–' + R.penalty.max + '٪) والمبلغ والمدة في «البيانات» لتُحسب غرامة اليوم وحدها الأعلى.', refOf(R, 'penalty', F), 'warn');
    // التمديد
    const dur = num(c.duration);
    if (dur > 0) { const used = addedDuration(c), cap = Math.floor(dur * R.extensionCap.pct / 100), left = cap - used;
      add('extension', 'التمديد', 'المضاف ' + used + ' يوماً من سقف ' + cap + ' يوماً (' + R.extensionCap.pct + '٪ من المدة)' + (left >= 0 ? '، والمتبقي قبل العرض على اللجنة المركزية ' + left + ' يوماً.' : '، وتجاوز السقف بـ ' + (-left) + ' يوماً: يُعرض على اللجنة المركزية.') +
        ' طلب المتعاقد خلال ' + (type === 'supply' ? 15 : 30) + ' يوماً من نشوء السبب، ولا يُقبل بعد الاستلام الأولي. الاعتراض على قرار التمديد خلال 7 أيام عمل.', refOf(R, 'extensionCap', F) + ' — ' + Law.basis('extension', F, { ar: false }), left < 0 ? 'warn' : 'info'); }
    // أوامر التغيير
    const base = num(c.amount);
    if (base > 0) { const chg = signedAmends(c).filter(a => a.reason === 'change_order').reduce((s2, a) => s2 + num(a.amountDelta), 0), pct = chg / base * 100, cap = ((R.changeCap || {})[F] || {}).pct;
      add('change', 'أوامر التغيير', 'التراكمي ' + M(chg) + ' = ' + pct.toFixed(1) + '٪ من مبلغ العقد' + (cap ? '؛ السقف ' + cap + '٪ (' + M(base * cap / 100) + ')، والمتبقي ' + M(Math.max(0, base * cap / 100 - chg)) + '. زيادة الفقرة فوق 20٪ بالسعر السائد، وحذفها يُعوَّض بما لا يزيد على 20٪ من كلفتها.' : '؛ لا سقف لمبلغ أوامر التغيير في تعليمات 2014، والزيادة فوق 20٪ من كمية الفقرة بالسعر السائد مع الأرباح والنفقات.') + ' كل ملحق أمر غيار يُستكمل ضمانه خلال 30 يوم عمل وإلا يُجمَّد (قرار 873/2025).',
        F === '2025' ? refOf(R, 'changeCap', F) : 'الضوابط 7 (2014)', cap && pct > cap ? 'bad' : 'info'); }
    // الضمانات
    if (base > 0) { const need = currentAmount(c) * R.perfBond.pct / 100, have = perfGuarantees(c).filter(liveGuarantee).reduce((s2, g) => s2 + num(g.amount), 0);
      add('guarantee', 'التأمينات النهائية (حسن التنفيذ)', R.perfBond.pct + '٪ من المبلغ الحالي = ' + M(need) + '، والمسجّل ساريًا ' + M(have) + '. تُمدَّد مع التوقف والتمديد، ويُحتفظ بها عند السحب أو الإخلال في الصيانة، وتُطلق بعد القبول النهائي وتصفية الحسابات' + (F === '2025' ? '، ويجوز تخفيضها بعد الاستلام الأولي بنسبة ما لا تشمله الصيانة (الضابطة 12). ويُستقطع 10٪ من كل سلفة أمانات حتى 5٪ من المبلغ، يُطلق نصفها بعد الاستلام الأولي (م31).' : '.'),
        refOf(R, 'perfBond', F), have + 1 < need && !['pending', 'cancelled'].includes(st) ? 'warn' : 'info'); }
    const PQ = !PRE_AWARD.includes(st) ? perfRequiredExpiry(c, R, T) : null;
    if (PQ) { const short = perfGuarantees(c).filter(g => liveGuarantee(g) && g.expiryDate && g.expiryDate < PQ.date);
      add('guarantee', 'نفاذ خطاب حسن التنفيذ', 'يلزم أن يبقى نافذاً حتى ' + fmtAr(PQ.date) + ' = ' + PQ.how + ' ' + fmtAr(PQ.base) + (PQ.months ? ' + الصيانة ' + PQ.months + ' شهراً' : '') + '، ويُمدَّد مع كل تمديد أو توقف.' + (short.length ? ' الخطاب' + (short[0].letterNo ? ' رقم ' + short[0].letterNo : '') + ' ينتهي ' + fmtAr(short[0].expiryDate) + ': يُلزم المقاول بتمديده.' : ''), refOf(R, 'perfCover', F), short.length ? 'warn' : 'info'); }
    if (PRE_AWARD.includes(st) || st === 'pending' || (c.bids || []).length) { const TI = tenderInfo(c), r = R.bidBond || RULES_DEFAULT.bidBond, tn = c.tender || {};
      const bad = (c.bids || []).map(b => [b, bidBondIssues(c, b, R)]).filter(x => x[1].length);
      add('tender', 'التأمينات الأولية ونفاذية العطاء', 'تُحدَّد في وثائق المناقصة بين ' + r.min + '٪ و' + r.max + '٪ من الكلفة التخمينية' + (TI.est ? ' (' + M(TI.est * r.min / 100) + ' – ' + M(TI.est * r.max / 100) + ')' : '') + (TI.bondPct != null ? '، والمحددة ' + M(TI.bond) + ' = ' + TI.bondPct.toFixed(2) + '٪' : '') + '. ' +
        (TI.validityEnd ? 'نفاذية العطاءات ' + TI.days + ' يوماً من الغلق ' + fmtAr(tn.closeDate) + ' حتى ' + fmtAr(TI.validityEnd) + '، ويجب أن يغطيها نفاذ التأمينات. ' : 'أدخل موعد الغلق ومدة النفاذية لتُحسب نهايتها. ') +
        'تُصادر دون حكم قضائي عند امتناع الفائز عن التوقيع بعد إنذاره 15 يوماً، أو سحب العطاء خلال النفاذية، أو عدم تقديم حسن التنفيذ؛ وتُعاد عند التوقيع، ولغير الثلاثة الأوائل بعد المصادقة على التوصية.' +
        (bad.length ? ' ملاحظات: ' + bad.map(x => (x[0].company || '؟') + ': ' + x[1].join('، ')).join(' | ') : ''), refOf(R, 'bidBond', F) + ' — ' + refOf(R, 'bidReturn', F), bad.length || (TI.bondPct != null && (TI.bondPct < r.min || TI.bondPct > r.max)) ? 'warn' : 'info');
      const w = (c.bids || []).find(b => num(b.rank) === 1);
      if (w && TI.est > 0 && num(w.amount) > 0) { const dv = (num(w.amount) - TI.est) / TI.est * 100; if (Math.abs(dv) > 20) add('tender', 'انحراف العطاء الفائز عن الكلفة التخمينية', 'عطاء ' + (w.company || 'المرشح الأول') + ' ينحرف ' + dv.toFixed(1) + '٪ عن الكلفة التخمينية: يُبيَّن تحليل اللجنة لسبب الانحراف قبل المصادقة.', 'تعليمات الإحالة — تحليل العطاءات', 'warn'); }
    }
    // التوقف
    const lim = stopLimitOf(c, R);
    if (st === 'stopped') { const sd = stoppedDays(c, T);
      add('stop', 'التوقف', 'متوقف منذ ' + sd + ' يوماً، وحد البحث ' + lim + ' يوماً' + (sd >= lim ? ': على جهة التعاقد خلال ' + (num(R.stop90.decide) || 60) + ' يوماً اختيار الإنهاء ودفع مستحقات المنجز، أو الاستئناف الكلي أو الجزئي، أو الاستغناء عن الفقرات المتأثرة.' : '.') + ' مدة التوقف قاطعة لمدة العقد ولا تُعد تمديداً، ويُلزم المتعاقد بتمديد الضمانات.' +
        (F === '2025' ? ' للمتعاقد المطالبة بنفقات التوقف إن أشعر بعزمه خلال 30 يوماً من التوقف، ويُعوَّض عند الإنهاء الرضائي إلا لقوة قاهرة أو انحراف أكثر من 20٪ أو دخوله الغرامات.' : ''), refOf(R, 'stop90', F), sd >= lim ? 'bad' : 'warn'); }
    else if (['active', 'lagging'].includes(st)) add('stop', 'طلب التوقف', F === '2025' ? 'يقدّمه المتعاقد خلال ' + (type === 'supply' ? 15 : 30) + ' يوماً من نشوء السبب (ومن أسبابه تأخر دفع المستحقات)، ويصدر بأمر إداري دون ملحق عقد، ولجهة التعاقد الأمر به دون طلب.' : 'يقدّمه المتعاقد خلال 7 أيام عمل من نشوء السبب، وتبت الجهة خلال 14 يوماً بأمر تحريري، ولها منحه دون طلب (إعمام 9034/2021).', Law.basis('stop', F, { ar: false }));
    // التلكؤ وسلّم الإجراءات
    if (type === 'works' && ['active', 'lagging'].includes(st)) { const dv = lastDeviation(c), W = R.withdrawal || RULES_DEFAULT.withdrawal, end = completionDate(c, T), late = end && end < T;
      const step = dv == null ? 'لا انحراف مسجّل (يُقرأ من محضر التلكؤ أو من نسبتي الإنجاز في النظام الموحد).' :
        dv > W.dev ? 'الانحراف ' + dv + '٪ تجاوز ' + W.dev + '٪: حالة سحب عمل بعد إنذار ' + W.warn + ' يوم عمل.' :
        dv >= R.lagThreshold.pct ? 'الانحراف ' + dv + '٪ (تلكؤ): محضر اللجنة الفنية وإفادة الشركة وطلب الإدراج في قائمة المتلكئين، ثم إنذار ثانٍ قبل ' + W.dev + '٪.' :
        dv >= 15 ? 'الانحراف ' + dv + '٪: إنذار رسمي لتلافي الانحراف قبل بلوغ ' + R.lagThreshold.pct + '٪.' :
        dv > 0 ? 'الانحراف ' + dv + '٪: كتاب حث قبل بلوغ 15٪.' : 'الانحراف ' + dv + '٪: لا إجراء.';
      add('lagging', 'التلكؤ وسلّم الإجراءات', step + (late ? ' انتهت المدة: الانحراف أكثر من 5٪ تلكؤ.' : '') + ' لا يُعد متلكئاً إن كان التأخر بسبب تأخر صرف السلف أو أوامر التغيير أو ظروف استثنائية. الإنذار إعذار يسبق الفسخ والتعويض (م177 مدني).',
        refOf(R, 'lagging', F), dv != null && dv > W.dev ? 'bad' : dv != null && dv >= 15 ? 'warn' : 'info'); }
    // سحب العمل
    if (['lagging', 'withdrawn', 'completion'].includes(st)) { const W = R.withdrawal || RULES_DEFAULT.withdrawal;
      add('withdrawal', 'سحب العمل', 'مباشر دون إنذار في الإفلاس والتنازل والإحالة دون موافقة والرشوة والفساد؛ وبعد إنذار ' + W.warn + ' يوم عمل في الحجز المعجز وتجاوز الانحراف ' + W.dev + '٪ والإيقاف أو التخلي 30 يوماً وبلوغ الغرامات حدها الأعلى. الاعتراض ' + W.objection + ' يوم عمل والتظلم ' + W.objection + ' يوم عمل، وذرعة واقع الحال خلال ' + W.measure + ' يوم عمل، وتتوقف الغرامات من تاريخ القرار، ويُحتفظ بخطاب حسن التنفيذ أو يُسيَّل. الإلغاء بالتماس خلال 14 يوماً لمرة واحدة. الإكمال بلجنة (تحميلات حتى ' + R.overhead.max + '٪) أو مقاول آخر، وإن لم يُباشر خلال ' + (W.years === 2 ? 'سنتين' : W.years + ' سنوات') + ' يسقط حق المطالبة بفرق البدلين. نفاذ السحب سبب للإدراج في القائمة السوداء.',
        refOf(R, 'withdrawal', F) + ' — ' + refOf(R, 'acceleration', F) + ' للإسراع', st === 'withdrawn' ? 'warn' : 'info'); }
    // الصرف
    if (['active', 'lagging', 'stopped', 'prelim'].includes(st)) add('payment', 'صرف المستحقات', 'السلفة المرحلية خلال ' + (type === 'supply' && F === '2014' ? 20 : type === 'consult' && F === '2014' ? 30 : 40) + ' يوم عمل (تدقيق المهندس المقيم 10 أيام). غير المتنازع عليه يُدفع. تأخر الصرف لسبب لا يعود للمتعاقد يمنحه ' + (F === '2025' ? 'بطلبه مدة توقف قاطعة أو تمديداً (الضابطة 8/م8)' : 'مدة توقف أو تمديداً لتجنب الغرامات (إعمام 20812/2020)') + '، ولا يُعد متلكئاً. الحجز التنفيذي على المستحقات النهائية فقط.', Law.basis('payment', F, { ar: false }));
    // الاستلام والصيانة والضمان العشري
    if (['prelim', 'final', 'closed'].includes(st) && hasMaintenance(c)) {
      const months = num(c.maintenanceMonths) || R.maintenance.months;
      if (st === 'prelim') add('maintenance', 'الصيانة والقبول النهائي', 'الصيانة ' + months + ' شهراً من ' + fmtAr(c.prelimDate) + ' حتى ' + fmtAr(addMonths(c.prelimDate, months)) + '. تُبلَّغ العيوب خلالها أو خلال 14 يوماً بعدها، ولا يُقبل التبليغ بعد ذلك، ويُنفَّذ ما يعجز عنه المقاول أمانةً على حسابه. شهادة القبول النهائي خلال ' + R.finalAccept.days + ' يوماً.', refOf(R, 'maintenance', F) + ' — ' + refOf(R, 'finalAccept', F));
      if (type === 'works' && (c.prelimDate || c.finalDate)) { const from = c.prelimDate || c.finalDate; add('decennial', 'الضمان العشري', 'يضمن المقاول والمهندس متضامنين ما يحدث من تهدم كلي أو جزئي في المنشأة حتى ' + fmtAr(addMonths(from, 120)) + ' (عشر سنوات من التسليم)، ويبقى بعد القبول النهائي.', 'م870 من القانون المدني العراقي'); }
    }
    if (st === 'terminated') add('termination', 'إنهاء العقد', 'الإنهاء دون موافقة المتعاقد يُعوَّض عنه بما لا يزيد على ' + (F === '2025' ? '4٪ من قيمة الأعمال غير المنفذة (م25)' : '5٪ من 80٪ من قيمة غير المنفذ (الضوابط 7)') + '. ويُطلق خطاب حسن التنفيذ مع بقاء ضمان صيانة المنفَّذ. الإنهاء الرضائي: تُستلم المواد المطروحة وتُدفع أقيامها (إعمام 1788/2021).', Law.basis('termination', F, { ar: false }));
    add('contract', 'القواعد العامة', 'إذا نفذ العقد كان لازماً، فلا يُرجع عنه ولا يُعدَّل إلا بنص في القانون أو بالتراضي (م146/1)، ويُنفَّذ بحسن نية (م150). الحوادث الاستثنائية العامة غير المتوقعة تُجيز للمحكمة رد الالتزام المرهق (م146/2)، واستحالة التنفيذ لسبب أجنبي تُنهي الالتزام (م425). المنازعات: ودياً ثم بالتحكيم ثم بالقضاء' + (F === '2025' ? ' (م35)' : '') + '.', 'القانون المدني العراقي رقم (40) لسنة 1951');
    return out;
  }

  /* ملخص يكتبه برنامج العقود للنظام الموحد (links.ct) — يُستعمل في المرحلة الثانية */
  function linkSummary(c, rules, today) {
    const T = today || todayISO();
    const g = (c.guarantees || []).filter(x => liveGuarantee(x) && x.expiryDate).sort((a, b) => a.expiryDate < b.expiryDate ? -1 : 1)[0];
    const la = signedAmends(c).sort((a, b) => (a.date || '') < (b.date || '') ? 1 : -1)[0];
    return { fileNo: c.fileNo, status: c.status, statusLabel: STATUSES[c.status || 'pending'].label, framework: c.framework || '', contractNo: c.contractNo || '', currentAmount: currentAmount(c), completion: completionDate(c, T), lastAmendment: la ? { no: la.no, date: la.date } : null, nextGuarantee: g ? { type: g.type, expiry: g.expiryDate } : null, at: T };
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  /* خط سير العقد من الإدراج إلى الإغلاق: لكل مرحلة تاريخها وسندها، وحالتها: done (تمت) / on (الحالية) / skip (لم تُسجَّل وتجاوزها الملف) / todo (قادمة).
     الحالات الجانبية (متوقف، متلكئ، مسحوب، إكمال، منهى، ملغى) تُعرض علامةً على المرحلة التي وقعت فيها */
  const JOURNEY = [['listed', 'الإدراج'], ['tender', 'الإعلان'], ['evaluation', 'الفتح والتحليل'], ['review', 'قرار اللجنة المركزية'], ['award', 'الإحالة'], ['sign', 'التوقيع'], ['exec', 'التنفيذ'], ['prelim', 'الاستلام الأولي'], ['final', 'القبول النهائي'], ['closed', 'الإغلاق']];
  const J_AT = { listed: 0, tender: 1, evaluation: 2, review: 3, pending: 5, active: 6, stopped: 6, lagging: 6, withdrawn: 6, completion: 6, terminated: 6, prelim: 7, final: 8, closed: 10 };
  function journey(c, today) {
    const L = c.listing || {}, t = c.tender || {}, aw = c.award || {}, H = c.history || [], T = today || todayISO();
    const hd = to => { const h = H.filter(x => x.to === to).pop(); return h ? (h.data && h.data.docDate) || h.at.slice(0, 10) : ''; };
    const info = {
      listed: { date: L.docDate, ref: [listingSource(c), L.docNo ? 'كتاب ' + L.docNo : ''].filter(Boolean).join(' · ') },
      tender: { date: t.announceDate || hd('tender'), ref: t.no ? 'مناقصة ' + t.no : '' },
      evaluation: { date: t.analysisDate || t.openDate, ref: t.analysisNo ? 'محضر التحليل ' + t.analysisNo : t.openDate ? 'الفتح ' + fmtAr(t.openDate) : '' },
      review: { date: aw.approvalDate, ref: aw.approvalDate ? 'اللجنة المركزية' + (aw.approvalNo ? ' ' + aw.approvalNo : '') : '' },
      award: { date: aw.date, ref: aw.letterNo ? 'كتاب الإحالة ' + aw.letterNo : '' },
      sign: { date: c.signDate, ref: c.contractNo ? 'عقد ' + c.contractNo : '' },
      exec: { date: startOf(c), ref: startOf(c) ? 'المباشرة' : '' },
      prelim: { date: c.prelimDate, ref: '' }, final: { date: c.finalDate, ref: '' }, closed: { date: (c.closedAt || '').slice(0, 10), ref: '' }
    };
    let cur = c.legacy ? -1 : J_AT[c.status] != null ? J_AT[c.status] : 5, side = null;
    if (c.status === 'cancelled') { const h = H.filter(x => x.to === 'cancelled').pop(), fr = h ? h.from : 'pending'; cur = fr === 'pending' ? 5 : J_AT[fr] != null ? J_AT[fr] : 0; side = 'cancelled'; }
    if (['stopped', 'lagging', 'withdrawn', 'completion', 'terminated'].includes(c.status)) side = c.status;
    if (c.status === 'pending' && !c.legacy && !aw.date && !c.signDate) cur = 4;   // بعد قرار اللجنة المركزية وقبل كتاب الإحالة
    if (c.legacy) { const k = JOURNEY.map(j => !!info[j[0]].date).lastIndexOf(true); cur = k + 1; }
    const steps = JOURNEY.map(([k, label], i) => { const x = info[k]; return { k, label, date: x.date || '', ref: x.ref || '', state: i < cur ? (x.date || i === 4 && cur > 5 ? 'done' : 'skip') : i === cur ? 'on' : 'todo' }; });
    if (c.status === 'closed') steps.forEach(s => { if (s.state === 'todo' || s.state === 'on') s.state = s.date ? 'done' : 'skip'; });
    /* مرحَّل إلى «مستلم أولياً» من ملف التخطيط (منجز ومسدَّد بالكامل): القبول النهائي والإغلاق يحتاجان تدقيقاً */
    if (c.planPrelim) steps.forEach(s => { if ((s.k === 'final' || s.k === 'closed') && s.state !== 'done') s.audit = 'يحتاج تدقيق'; else if (s.k === 'prelim' && s.state === 'done') s.ref = s.ref || 'ترحيل من ' + (c.planPrelim.srcName || 'ملف التخطيط') + ': منجز ومسدَّد بالكامل'; });
    const first = steps.find(s => s.date && s.state === 'done'), lastD = steps.filter(s => s.date).map(s => s.date).sort().pop();
    /* الفروع الجانبية: بين الإحالة والتوقيع (إلغاء المناقصة قبل التوقيع) وبين التنفيذ والاستلام الأولي (سحب العمل وإلغاؤه والإنهاء) */
    const branches = [], hDate = h => (h.data && h.data.docDate) || (h.at || '').slice(0, 10);
    const pre = H.filter(h => h.to === 'cancelled' && h.from === 'pending').map(h => ({ k: 'cancelled', label: (CANCEL_KINDS[(h.data || {}).cancelKind] || 'إلغاء المناقصة قبل توقيع العقد'), date: hDate(h), note: (h.data || {}).reason || '', color: STATUSES.cancelled.color }));
    if (pre.length) branches.push({ after: 4, title: 'بين الإحالة والتوقيع', items: pre });
    let wn = 0, un = 0; const ex = [];
    H.forEach(h => {
      const d = h.data || {};
      if (h.to === 'withdrawn') { wn++; ex.push({ k: 'withdrawn', label: 'سحب العمل (المرة ' + nthAr(wn) + ')', date: hDate(h), note: (WITHDRAW_CASES[d.case] || {}).label || '', color: STATUSES.withdrawn.color }); }
      else if (h.from === 'withdrawn' && h.to === 'active') { un++; ex.push({ k: 'unwithdraw', label: 'إلغاء سحب العمل (المرة ' + nthAr(un) + ')', date: hDate(h), note: d.approval || (un === 1 ? 'اللجنة المركزية' : 'المجلس الوزاري'), color: STATUSES.active.color }); }
      else if (h.to === 'terminated') ex.push({ k: 'terminated', label: 'إنهاء العقد ' + (TERM_TYPES[d.termType] || ''), date: hDate(h), note: [TERM_BY[d.termBy] ? 'بطلب ' + TERM_BY[d.termBy] : '', d.reason].filter(Boolean).join(' · '), color: STATUSES.terminated.color });
      else if (h.to === 'completion') ex.push({ k: 'completion', label: 'إكمال الأعمال المتبقية', date: hDate(h), note: d.reason || '', color: STATUSES.completion.color });
    });
    { const lw = ex.filter(x => x.k === 'withdrawn').pop(); if (lw) lw.last = true; }
    if (ex.length) branches.push({ after: 6, title: 'بين التنفيذ والاستلام الأولي', items: ex });
    let sideLabel = side ? STATUSES[side].label : '';
    if (side === 'withdrawn') sideLabel = 'مسحوب العمل (المرة ' + nthAr(withdrawCount(c)) + ')';
    if (side === 'terminated') { const h = H.filter(x => x.to === 'terminated').pop(), tt = h && TERM_TYPES[(h.data || {}).termType]; if (tt) sideLabel = 'منهى: ' + tt; }
    if (side === 'cancelled') { const h = H.filter(x => x.to === 'cancelled').pop(); if (h && h.from === 'pending') sideLabel = 'ملغاة قبل توقيع العقد'; }
    return { steps, cur, side, branches, sideLabel, sideColor: side ? STATUSES[side].color : '', since: first ? first.date : '', days: first ? diffDays(first.date, c.status === 'closed' && lastD ? lastD : T) : null };
  }
  function newListing() { const c = newContract(); c.status = 'listed'; c.listing = { source: 'planning' }; c.tender = {}; c.bids = []; return c; }
  function newTender() { const c = newContract(); c.status = 'tender'; c.tender = {}; c.bids = []; return c; }
  /* تسلسل العقد: «12/2026» (أو «2026/12»، أو «12» وسنته من تاريخ التوقيع أو الإحالة). لا يتكرر في السنة الواحدة */
  const digEn = v => String(v == null ? '' : v).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
  function contractSeq(c) {
    const s = digEn(c && c.contractNo).trim(); if (!s) return null;
    let m = /^(\d{1,5})\s*[\/\\\-]\s*(\d{4})$/.exec(s); if (m) return { n: +m[1], year: m[2] };
    m = /^(\d{4})\s*[\/\\\-]\s*(\d{1,5})$/.exec(s); if (m && +m[1] >= 1990) return { n: +m[2], year: m[1] };
    m = /^(\d{1,5})$/.exec(s); const y = String((c.signDate || (c.award || {}).date || '')).slice(0, 4);
    return m && /^\d{4}$/.test(y) ? { n: +m[1], year: y } : null;
  }
  /* فحص التسلسل في سنته: dup = العقود التي تحمل التسلسل نفسه، prev = أكبر تسلسل مسجل قبله، gap = التسلسلات بينهما غير المستعملة، next = التالي المقترح للسنة */
  function seqCheck(list, c, year) {
    const q = contractSeq(c), y = q ? q.year : (year || String((c.signDate || (c.award || {}).date || todayISO())).slice(0, 4));
    const used = (list || []).filter(x => x.id !== c.id).map(x => ({ x, s: contractSeq(x) })).filter(o => o.s && o.s.year === y);
    const nums = used.map(o => o.s.n), max = nums.length ? Math.max(...nums) : 0, r = { seq: q, year: y, next: max + 1, max, dup: [], prev: 0, gap: [] };
    if (!q) return r;
    r.dup = used.filter(o => o.s.n === q.n).map(o => o.x);
    const before = nums.filter(n => n < q.n); r.prev = before.length ? Math.max(...before) : 0;
    if (r.prev && q.n - r.prev > 1) for (let n = r.prev + 1; n < q.n && r.gap.length < 50; n++) r.gap.push(n);
    return r;
  }
  function seqMessages(list, c) {
    const r = seqCheck(list, c), e = [], w = [];
    if (String(c.contractNo || '').trim() && !r.seq) w.push('رقم العقد «' + c.contractNo + '» ليس بصيغة التسلسل/السنة (مثل ' + r.next + '/' + r.year + ')، فلا يُفحص تكراره');
    if (r.dup.length) e.push('تسلسل العقد ' + r.seq.n + ' لسنة ' + r.year + ' مستعمل في: ' + r.dup.map(x => x.title || x.fileNo || 'عقد ' + x.contractNo).join('، ') + ' — التسلسل التالي المتاح ' + r.next + '/' + r.year);
    else if (r.gap.length) w.push('يوجد قبل التسلسل ' + r.seq.n + '/' + r.year + ' تسلسل غير مستعمل: آخر مسجل ' + r.prev + '، والناقص ' + (r.gap.length > 8 ? r.gap.slice(0, 8).join('، ') + '… (' + r.gap.length + ')' : r.gap.join('، ')));
    return { errors: e, warnings: w, info: r };
  }
  function newContract() { return { id: uid(), updated: Date.now(), status: 'pending', fileNo: '', title: '', framework: '', conditions: '', type: 'works', method: 'open', startBasis: '', amount: '', duration: '', penaltyPct: '', overheadPct: '', maintenanceMonths: '', award: {}, special: {}, guarantees: [], amendments: [], history: [], deadlines: [], notes: '' }; }

  return {
    contractSeq, seqCheck, seqMessages,
    Law, refOf, WITHDRAW_CASES, TERM_BY, CANCEL_KINDS, withdrawCount, unwithdrawCount, liveWithdrawal, nthAr, penaltyInfo, lastDeviation, actualPctOf, progressSrc, stopLimitOf, legalFacts,
    FRAMEWORKS, CONDITIONS, CONTRACT_TYPES, METHODS, START_BASES, STATUSES, TRANSITIONS, TERM_TYPES, GUARANTEE_TYPES, GUARANTEE_FORMS, GUARANTEE_STATUSES, MOVE_TYPES,
    AMEND_REASONS, AMEND_STATUSES, PARTY_ROLES, DEADLINE_STATES, RULES_DEFAULT,
    parseD, fmtISO, fmtAr, addDays, addMonths, diffDays, addWorkDays, isWorkDay, todayISO, num,
    currentAmount, currentDuration, addedDuration, stoppedDays, stopPeriods, completionDate, startOf, startWaiting, syncStart, suggestFramework,
    allowedTransitions, transitionFields, checkTransition, applyTransition, isLocked, reviewLegacy,
    validateContract, validateGuarantee, validateMove, applyMove, validateAmendment,
    contractDeadlines, hasMaintenance, bucket, health, linkSummary, uid, newContract, newTender,
    LISTING_SOURCES, listingSource, JOURNEY, journey, newListing, PRE_AWARD, isPreAward, tenderInfo, perfRequiredExpiry, bidBondIssues, Sbd, sbdEvents, sbdAdd, sbdOf
  };
});
