'use strict';
/* محرك الوثائق القياسية — قلب النظام.
   كل عقد يُربط بوثيقته القياسية (c.sbd)، فتصير الوثيقة عموده وترتيبه:
   - أولوية وثائق العقد كما في الوثيقة.
   - بيانات العقد (ورقة بيانات العطاء والشروط الخاصة) حقولٌ للعقد بقيمها الافتراضية من الوثيقة (c.sbdData)، وبعضها مربوط بحقول الملف (المدة، الغرامة، الصيانة، النفاذية).
   - مهل الشروط العامة تُحسب من أحداث العقد (الإحالة، التوقيع، المباشرة، الإنجاز، الاستلام الأولي، نهاية الصيانة، القبول النهائي) ومن أحداث يسجلها القسم (c.sbdEv)،
     ويُؤشَّر تنفيذها في c.sbdDone.
   - التعارض مع التعليمات: تُقدَّم التعليمات على الوثائق القياسية (إعمام 8035/2026)، فيُعرض الفرق ولا يُحسب به.
   الأرقام هنا مستخرجة من الوثائق القياسية التي زوّد بها القسم (الأشغال العامة، المتوسطة، الصغيرة، التصميم والتنفيذ، السلع، الخدمات غير الاستشارية،
   ونموذج تقرير تقييم المستشارين)، والنص الكامل للوثائق في standards.js.
   لا يعتمد على الواجهة: يعمل في الصفحة (window.Sbd) وفي Node للاختبار. التواريخ تُمرَّر إليه محسوبة من core.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sbd = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  /* ---------------- الوثائق ---------------- */
  const DOCS = {
    works_public: { short: 'الأشغال العامة', name: 'وثائق العطاء القياسية للمناقصات التنافسية العامة لعقود تنفيذ الأشغال العامة', kind: 'works',
      scope: 'للمشاريع الكبيرة التي تتوفر لها الوثائق الفنية الكاملة (المخططات وجداول الكميات والمواصفات)، والمقاول ينفذ وفق تصميم صاحب العمل.',
      precedence: ['اتفاقية العقد', 'الشروط الخاصة (أ) بيانات العقد', 'الشروط الخاصة (ب)', 'الشروط العامة', 'كتاب الإحالة', 'المخططات', 'الجداول', 'المواصفات', 'كتاب العطاء'], precRef: 'GCC 1/5',
      parts: 'تسعة أقسام: التعليمات، (ورقة البيانات غير مرفقة في النسخة)، التقييم والتأهيل، الاستمارات، الدول المؤهلة، المتطلبات، الشروط العامة، الشروط الخاصة، النماذج' },
    works_medium: { short: 'الأشغال المتوسطة', name: 'وثائق المناقصات القياسية لتنفيذ عقود الأشغال المتوسطة', kind: 'works',
      scope: 'لعقود الأشغال التي تتراوح كلفتها التخمينية بين 5 و10 مليار دينار.', min: 5e9, max: 10e9,
      precedence: ['اتفاقية العقد', 'الشروط الخاصة', 'الشروط العامة', 'كتاب الإحالة', 'المواصفات', 'المخططات', 'الجداول الكاملة', 'التعديلات على استمارة العطاء', 'استمارة تقديم العطاء'], precRef: 'اتفاقية العقد م1' },
    works_small: { short: 'الأشغال الصغيرة', name: 'وثائق المناقصات القياسية لتنفيذ عقود الأشغال الصغيرة', kind: 'works',
      scope: 'لعقود الأشغال التي تقل كلفتها التخمينية عن 5 مليار دينار.', max: 5e9,
      precedence: ['اتفاقية العقد', 'الشروط الخاصة', 'الشروط العامة', 'خطاب القبول (الإحالة)', 'المواصفات', 'المخططات', 'الجداول الكاملة', 'التعديلات على خطاب العطاء', 'خطاب العطاء'], precRef: 'اتفاقية العقد م1' },
    design_build: { short: 'التصميم والتنفيذ', name: 'وثائق العطاء النموذجية للمناقصات المحدودة لعقود تصميم وتنفيذ الأشغال العامة', kind: 'works', db: true,
      scope: 'للمناقصات المحدودة لمشاريع البنى التحتية حين يتضمن العقد إعداد التصاميم والتجهيز والتنفيذ والنصب والتشغيل، ويتحمل المقاول مسؤولية التصميم.',
      precedence: ['اتفاقية العقد', 'الشروط الخاصة (أ)', 'الشروط الخاصة (ب)', 'الشروط العامة', 'كتاب الإحالة', 'متطلبات صاحب العمل', 'الجداول', 'العطاء', 'مقترح المقاول'], precRef: 'GCC 1/5' },
    goods: { short: 'تجهيز السلع', name: 'وثائق العطاء القياسية لتجهيز السلع بأسلوب تنافسي عام', kind: 'supply',
      scope: 'لتجهيز السلع والخدمات المتصلة بها في المشاريع الممولة من الموازنة الاتحادية، دون تأهيل مسبق.',
      precedence: ['اتفاقية العقد', 'الشروط الخاصة', 'الشروط العامة', 'المتطلبات الفنية (جدول المتطلبات والمواصفات)', 'عطاء المجهز وجدول الأسعار', 'خطاب قبول المشتري'], precRef: 'صيغة العقد م3' },
    services: { short: 'الخدمات غير الاستشارية', name: 'وثائق المناقصة لعقود الخدمات غير الاستشارية', kind: 'services',
      scope: 'للخدمات غير الاستشارية بالمبلغ الإجمالي (تشغيل، صيانة، نقل، تنظيف…) حيث تُقاس المخرجات بجدول الفعاليات.',
      precedence: ['صيغة العقد', 'الشروط الخاصة', 'الشروط العامة', 'الشروط المرجعية', 'جدول الفعاليات المسعر', 'كتاب الإحالة', 'عطاء مقدم الخدمات', 'الملاحق'], precRef: 'صيغة العقد م1' },
    consult_eval: { short: 'تقييم المستشارين', name: 'نموذج تقرير تقييم اختيار المستشارين', kind: 'consult',
      scope: 'تقرير لجنة التقييم لاختيار الاستشاري: التقييم الفني ثم المالي ثم الدمج (الجودة والكلفة).',
      precedence: [], precRef: '' }
  };
  /* ما يقابل «شروط العقد» القديمة في الملفات */
  const FROM_CONDITIONS = { sbd_works: 'works_public', sbd_small: 'works_small', sbd_supply: 'goods', sbd_consult: 'consult_eval' };

  /* اقتراح الوثيقة من صيغة العقد وقيمته */
  function suggest(c) {
    const t = c.type || 'works';
    if (t === 'supply') return 'goods';
    if (t === 'services') return 'services';
    if (t === 'consult' || t === 'supervision') return 'consult_eval';
    if (c.designBuild) return 'design_build';
    const v = +String(c.amount || (c.tender || {}).estimate || '').replace(/[^\d.]/g, '') || 0;
    if (!v) return 'works_public';
    return v < 5e9 ? 'works_small' : v <= 10e9 ? 'works_medium' : 'works_public';
  }
  /* الوثيقة الحاكمة: المحددة في الملف، أو المقابلة لوثيقة الشروط، وإلا فالمقترحة لعقد تحكمه تعليمات 1/2025 ولم تُحدَّد له وثيقة شروط:
     الإطار الحاكم هو المقياس، وما لا نص فيه في التعليمات تكمله الوثيقة القياسية. (العقد على شروط المقاولة المدنية أو الكهربائية تكمله تلك الشروط) */
  const docAuto = c => !(c.sbd && DOCS[c.sbd]) && !FROM_CONDITIONS[c.conditions] && c.framework === '2025' && !c.conditions;
  function docOf(c) { return c.sbd && DOCS[c.sbd] ? c.sbd : FROM_CONDITIONS[c.conditions] || (docAuto(c) ? suggest(c) : ''); }
  function sizeNote(c, id) {
    const d = DOCS[id], v = +String(c.amount || (c.tender || {}).estimate || '').replace(/[^\d.]/g, '') || 0;
    if (!d || d.kind !== 'works' || !v) return '';
    if (d.max && v >= d.max) return 'قيمة العقد تتجاوز حد ' + d.short + ' (' + d.max / 1e9 + ' مليار).';
    if (d.min && v < d.min) return 'قيمة العقد دون حد ' + d.short + ' (' + d.min / 1e9 + ' مليار).';
    return '';
  }

  /* ---------------- بيانات العقد (ورقة البيانات والشروط الخاصة) ----------------
     u: d يوم، w يوم عمل، m شهر، p نسبة، t نص. field: حقل الملف المرتبط. src: BDS ورقة البيانات / SCC الشروط الخاصة / GCC الشروط العامة / ITB التعليمات */
  const P = (key, label, u, def, ref, extra) => Object.assign({ key, label, u, def, ref }, extra || {});
  const W_COMMON = (v) => [
    P('duration', 'مدة الإنجاز', 'd', '', v.dur, { field: 'duration', src: 'SCC' }),
    P('defects', 'فترة إصلاح العيوب (الصيانة)', 'm', 12, v.def, { field: 'maintenanceMonths', src: 'SCC' }),
    P('penaltyPct', 'الحد الأعلى للغرامات التأخيرية (٪ من مبلغ العقد النهائي)', 'p', '', 'SCC 8/7', { field: 'penaltyPct', src: 'SCC' }),
    P('perfPct', 'ضمان حسن الأداء (٪ من مبلغ العقد)', 'p', 5, 'SCC 4/2', { src: 'SCC' }),
    P('validity', 'مدة نفاذية العطاء', 'd', '', 'BDS / ITB', { field: 'tender.validityDays', src: 'BDS' }),
    P('bondExtra', 'نفاذ ضمان العطاء بعد انتهاء نفاذية العطاء', 'd', 28, v.bond, { src: 'ITB' }),
    P('signDays', 'توقيع العقد من التبلغ بالإحالة', v.signU, v.sign, v.signRef, { src: 'ITB' }),
    P('perfDays', 'تقديم ضمان حسن الأداء من التبلغ بالإحالة', v.perfU, v.perf, v.perfRef, { src: 'ITB' }),
    P('advancePct', 'الحد الأعلى للدفعة المقدمة (٪)', 'p', '', 'SCC 14/2', { src: 'SCC' }),
    P('advanceDays', 'دفع القسط الأول من الدفعة المقدمة من كتاب الإحالة', 'd', 42, 'GCC 14/7(أ)', { src: 'GCC' }),
    P('retentionPct', 'نسبة الاستقطاعات النقدية من كل سلفة', 'p', 10, 'SCC 14/3', { src: 'SCC' }),
    P('retentionCap', 'حد الاستقطاعات (٪ من مبلغ العقد)', 'p', 5, 'SCC 14/3', { src: 'SCC' }),
    P('programDays', 'تقديم منهاج العمل الزمني من إشعار المباشرة', 'd', 28, 'GCC 8/3', { src: 'GCC' }),
    P('insuranceDays', 'تقديم وثائق التأمين من المباشرة', 'd', 28, 'SCC 18/1 (14–28 يوماً)', { src: 'SCC' }),
    P('interimCert', 'إصدار شهادة السلفة المرحلية من استلام الكشف', 'd', v.cert, 'GCC 14/6', { src: 'GCC' }),
    P('interimPay', 'دفع السلفة المرحلية من تسلم المهندس الكشف', 'd', 56, 'GCC 14/7(ب)', { src: 'GCC' }),
    P('toCert', 'إصدار شهادة الاستلام الأولي من طلب المقاول (وإلا تُعد صادرة)', 'd', v.to, 'GCC 10/1', { src: 'GCC' }),
    P('complStmt', 'تقديم كشف سلفة الإكمال من الاستلام الأولي', 'd', v.compl, 'GCC 14/10', { src: 'GCC' }),
    P('perfCert', 'إصدار شهادة الاستلام النهائي (الأداء) بعد آخر فترة صيانة', 'd', 28, 'GCC 11/9', { src: 'GCC' }),
    P('perfReturn', 'إعادة ضمان حسن الأداء من الاستلام النهائي', 'd', 28, 'GCC 4/2', { src: 'GCC' }),
    P('ret2', 'إطلاق النصف الثاني من الاستقطاعات من الاستلام النهائي', 'd', 21, 'GCC 14/9', { src: 'GCC' }),
    P('draftFinal', 'تقديم مسودة كشف الحساب النهائي من الاستلام النهائي', 'd', 56, 'GCC 14/11', { src: 'GCC' }),
    P('finalCert', 'إصدار شهادة الحساب النهائي من تسلم الكشف وخطاب الإطلاق', 'd', 28, 'GCC 14/13', { src: 'GCC' }),
    P('claimNotice', 'إشعار المطالبة من العلم بالواقعة (وإلا سقط الحق)', 'd', 28, 'GCC 20/1', { src: 'GCC' }),
    P('claimDetail', 'المطالبة المفصلة من العلم بالواقعة', 'd', 42, 'GCC 20/1', { src: 'GCC' }),
    P('claimReply', 'رد المهندس على المطالبة من تسلمها', 'd', 42, 'GCC 20/1', { src: 'GCC' }),
    P('dabDecision', 'قرار مجلس فض الخلافات من الإحالة إليه', 'd', 84, 'GCC 20/4', { src: 'GCC' }),
    P('dabDissat', 'إشعار عدم الرضا بقرار المجلس', 'd', 28, 'GCC 20/4', { src: 'GCC' }),
    P('noCommence', 'حق المقاول بالإنهاء إن لم يتسلم إشعار المباشرة', 'd', 180, 'GCC 8/1(هـ)', { src: 'GCC' }),
    P('lateInterest', 'فائدة تأخر الدفع', 't', 'سعر البنك المركزي + 3٪', 'GCC 14/8', { src: 'GCC' })
  ];
  const PARAMS = {
    works_public: W_COMMON({ dur: 'SCC 1/1/3/3', def: 'SCC 1/1/3/7', bond: 'ITB 19-2', sign: 29, signU: 'd', signRef: 'ITB 41 (بضمنها مدة الإنذار)', perf: 28, perfU: 'd', perfRef: 'GCC 4/2', cert: 28, to: 28, compl: 84 }),
    works_medium: W_COMMON({ dur: 'SCC 1/1/3/2', def: 'SCC 1/1/3/5', bond: 'ITB 21-2', sign: 14, signU: 'w', signRef: 'ITB 3.32 (29 يوماً بضمنها الإنذار في GCC 1/5)', perf: 14, perfU: 'w', perfRef: 'ITB 1.33', cert: 30, to: 30, compl: 45 }),
    works_small: W_COMMON({ dur: 'SCC 1/1/3/2', def: 'SCC 1/1/3/5', bond: 'ITB 21-2', sign: 14, signU: 'w', signRef: 'ITB 3.32 (29 يوماً بضمنها الإنذار في GCC 1/5)', perf: 14, perfU: 'w', perfRef: 'ITB 1.33', cert: 30, to: 30, compl: 45 }),
    design_build: W_COMMON({ dur: 'SCC 1/1/3/3', def: 'SCC 1/1/3/7', bond: 'ITB 19-2', sign: 29, signU: 'd', signRef: 'ITB 42-2 (بضمنها الإنذار؛ و28 يوماً في GCC 1/6)', perf: 28, perfU: 'd', perfRef: 'GCC 4/2', cert: 28, to: 28, compl: 84 }),
    goods: [
      P('duration', 'مدة التجهيز (جدول التسليم)', 'd', '', 'القسم السادس — جدول المتطلبات', { field: 'duration', src: 'SCC' }),
      P('defects', 'مدة ضمان السلع', 'm', 12, 'GCC 28-3 (12 شهراً من التسليم أو 18 من الشحن)', { field: 'maintenanceMonths', src: 'SCC' }),
      P('penaltyPct', 'الحد الأعلى للغرامات التأخيرية (٪)', 'p', '', 'SCC 27-1', { field: 'penaltyPct', src: 'SCC' }),
      P('perfPct', 'ضمان حسن الأداء (٪ من مبلغ العقد)', 'p', 5, 'SCC 18-1', { src: 'SCC' }),
      P('validity', 'مدة نفاذية العطاء', 'd', '', 'BDS 20-1', { field: 'tender.validityDays', src: 'BDS' }),
      P('bondExtra', 'نفاذ ضمان العطاء بعد انتهاء نفاذية العطاء', 'd', 28, 'ITB 21-2(و)', { src: 'ITB' }),
      P('signDays', 'توقيع العقد من استلام كتاب القبول', 'd', 14, 'ITB 43-2 (29 يوماً بضمنها الإنذار)', { src: 'ITB' }),
      P('perfDays', 'تقديم ضمان حسن الأداء من التبليغ بالإحالة', 'd', 28, 'GCC 18-1 (29 بضمنها الإنذار في ITB 44-1)', { src: 'GCC' }),
      P('advancePct', 'الدفعة المقدمة (٪)', 'p', 10, 'SCC 16-1', { src: 'SCC' }),
      P('advanceDays', 'صرف الدفعة المقدمة من توقيع العقد', 'd', 30, 'SCC 16-1', { src: 'SCC' }),
      P('deliveryPct', 'الدفع عند التسلم وتسليم المستندات (٪)', 'p', 80, 'SCC 16-1', { src: 'SCC' }),
      P('acceptPct', 'الدفعة المتبقية عند القبول (٪)', 'p', 10, 'SCC 16-1', { src: 'SCC' }),
      P('acceptPay', 'دفع المتبقي من تاريخ شهادة القبول', 'd', 30, 'SCC 16-1', { src: 'SCC' }),
      P('payMax', 'الحد الأعلى لمدة الدفع من تقديم الفاتورة', 'd', 60, 'GCC 16', { src: 'GCC' }),
      P('repairDays', 'فترة الإصلاح أو التبديل أثناء الضمان', 'd', '', 'SCC 28-5', { src: 'SCC' }),
      P('replaceDays', 'استبدال السلع غير المطابقة من الإشعار', 'd', 30, 'GCC 35-1(ك)', { src: 'GCC' }),
      P('extNotice', 'إشعار ظروف التأخير لطلب التمديد', 'd', 15, 'GCC 34-1', { src: 'GCC' }),
      P('perfReturn', 'إعادة ضمان حسن الأداء بعد انتهاء التزامات المجهز (بما فيها الضمان)', 'd', 28, 'GCC 18-4', { src: 'GCC' }),
      P('penaltyUnit', 'وحدة الغرامة التأخيرية', 't', 'لكل يوم (SCC) — والشروط العامة: لكل أسبوع', 'GCC 27-1 / SCC 27-1', { src: 'SCC' })
    ],
    services: [
      P('duration', 'مدة تنفيذ الخدمات', 'd', '', 'SCC 2-3', { field: 'duration', src: 'SCC' }),
      P('penaltyPct', 'الحد الأعلى للغرامات التأخيرية (٪ من قيمة العقد النهائي)', 'p', '', 'SCC 3-7-1(ب)', { field: 'penaltyPct', src: 'SCC' }),
      P('perfPct', 'ضمان حسن الأداء (٪)', 'p', 5, 'SCC 1-9', { src: 'SCC' }),
      P('validity', 'مدة نفاذية العطاء', 'd', '', 'BDS 15-1', { field: 'tender.validityDays', src: 'BDS' }),
      P('bondExtra', 'نفاذ ضمان العطاء بعد انتهاء نفاذية العطاء', 'd', 28, 'ITB 16-2(و)', { src: 'ITB' }),
      P('signDays', 'توقيع العقد وإعادته مع ضمان حسن الأداء من استلام خطاب الإحالة', 'd', 14, 'ITB 33-3 (29 بضمنها الإنذار)', { src: 'ITB' }),
      P('perfDays', 'تقديم ضمان حسن الأداء من استلام كتاب الإحالة', 'd', 14, 'ITB 34-1', { src: 'ITB' }),
      P('commenceDays', 'المباشرة بالخدمة من نفاذ العقد', 'd', 30, 'GCC 2-2-2', { src: 'GCC' }),
      P('insuranceDays', 'تقديم بوليصة التأمين من نفاذ العقد', 'd', '', 'SCC 3-4-1(ج)', { src: 'SCC' }),
      P('payDays', 'صرف الدفعات المرحلية من استلام الطلب', 'w', 30, 'GCC 6-3-2', { src: 'GCC' }),
      P('finalPay', 'صرف الدفعة النهائية من استلام طلبها', 'w', 42, 'GCC 6-3-2', { src: 'GCC' }),
      P('perfValid', 'نفاذ ضمان حسن الأداء بعد موعد إكمال العقد', 'd', 28, 'GCC 1-9', { src: 'GCC' }),
      P('arbitration', 'اللجوء إلى التحكيم من إشعار عدم الرضا', 'd', 42, 'GCC 8-1', { src: 'GCC' }),
      P('termNotice', 'إنهاء مقدم الخدمة بعد إشعار خطي', 'd', 15, 'GCC 2-7-1', { src: 'GCC' }),
      P('advanceRecover', 'استرداد الدفعة المقدمة', 't', 'من الدفعة الشهرية الثانية إلى السادسة', 'GCC 6-3-3', { src: 'GCC' })
    ],
    consult_eval: [
      P('tw', 'وزن التقييم الفني (T)', 'p', 80, 'تقرير التقييم — الدمج', { src: 'RFP' }),
      P('fw', 'وزن التقييم المالي (F)', 'p', 20, 'تقرير التقييم — الدمج', { src: 'RFP' }),
      P('minTech', 'الحد الأدنى للدرجة الفنية للتأهل', 'p', 70, 'تقرير التقييم — التقييم الفني', { src: 'RFP' })
    ]
  };

  /* أحداث يسجلها القسم في الملف (c.sbdEv) لتُحسب منها مهل الشروط العامة */
  const EVENTS = {
    loa: 'التبلغ بالإحالة', sign: 'توقيع العقد', start: 'المباشرة', end: 'تاريخ الإنجاز التعاقدي', prelim: 'الاستلام الأولي (التسلم)', defEnd: 'نهاية فترة الصيانة/الضمان', final: 'الاستلام النهائي (شهادة الأداء)',
    toRequest: 'طلب المقاول شهادة الاستلام الأولي', interimStmt: 'تسلم المهندس كشف السلفة المرحلية', claimAware: 'علم المقاول بواقعة المطالبة', claimRecv: 'تسلم المهندس المطالبة المفصلة',
    dabRef: 'إحالة الخلاف إلى مجلس فض الخلافات', dabDec: 'تسلم قرار المجلس', finalStmt: 'تسلم كشف الحساب النهائي وخطاب الإطلاق', delivery: 'تسلم السلع ومستنداتها', acceptCert: 'شهادة قبول السلع',
    payReq: 'استلام طلب الدفعة', finalReq: 'استلام طلب الدفعة النهائية', dissat: 'إشعار عدم الرضا'
  };
  const USER_EVENTS = ['toRequest', 'interimStmt', 'claimAware', 'claimRecv', 'dabRef', 'dabDec', 'finalStmt', 'delivery', 'acceptCert', 'payReq', 'finalReq', 'dissat'];

  /* ---------------- مهل الوثيقة ----------------
     from: الحدث، p: البيانة التي تعطي المدة، st: الحالات التي تُحسب فيها (فارغ = كل ما بعد الإحالة)، met: حدث يُعد به منجزاً */
  const D = (key, title, from, p, action, extra) => Object.assign({ key, title, from, p, action }, extra || {});
  const EXEC = ['active', 'lagging', 'stopped'];
  const W_DL = [
    D('perfSubmit', 'تقديم ضمان حسن الأداء', 'loa', 'perfDays', 'استلام الضمان وتسجيله في محفظة الضمانات، وإلا يُعد الفائز ناكلاً وتُصادر تأميناته الأولية', { st: ['pending', 'active'], met: 'perf' }),
    D('noCommence', 'مهلة إصدار إشعار المباشرة (حق المقاول بالإنهاء)', 'loa', 'noCommence', 'إصدار إشعار المباشرة قبلها، وإلا جاز للمقاول طلب إنهاء العقد', { st: ['pending', 'active'], met: 'start' }),
    D('advance', 'دفع القسط الأول من الدفعة المقدمة', 'loa', 'advanceDays', 'صرف القسط الأول (أو خلال 21 يوماً من تسلم ضماني حسن الأداء والدفعة المقدمة)، إن نصت الشروط الخاصة على دفعة مقدمة', { st: ['pending', 'active'], need: 'advancePct', met: 'advance' }),
    D('program', 'تقديم منهاج العمل الزمني المفصل', 'start', 'programDays', 'استلام المنهاج من المقاول؛ وللمهندس الاعتراض عليه خلال 21 يوماً', { st: EXEC }),
    D('insurance', 'تقديم وثائق التأمين', 'start', 'insuranceDays', 'استلام تأييد التأمين والبوليصات', { st: EXEC }),
    D('interimCert', 'إصدار شهادة السلفة المرحلية', 'interimStmt', 'interimCert', 'تدقيق الكشف وإصدار الشهادة', { st: EXEC.concat(['prelim']) }),
    D('interimPay', 'دفع السلفة المرحلية', 'interimStmt', 'interimPay', 'صرف السلفة؛ والتأخير يُرتب فائدة على صاحب العمل', { st: EXEC.concat(['prelim']) }),
    D('toCert', 'إصدار شهادة الاستلام الأولي أو رفض الطلب مسبباً', 'toRequest', 'toCert', 'تشكيل لجنة الاستلام الأولي؛ وإن لم تُصدر ولم يُرفض الطلب تُعد الشهادة صادرة', { st: EXEC, met: 'prelim' }),
    D('claimNotice', 'إشعار المطالبة من المقاول', 'claimAware', 'claimNotice', 'بعدها يسقط حق المقاول في المطالبة', { st: EXEC.concat(['prelim']) }),
    D('claimDetail', 'المطالبة المفصلة', 'claimAware', 'claimDetail', 'استلام المطالبة المفصلة بأسانيدها', { st: EXEC.concat(['prelim']) }),
    D('claimReply', 'رد المهندس على المطالبة', 'claimRecv', 'claimReply', 'الرد بالموافقة أو الرفض مع الأسباب', { st: EXEC.concat(['prelim']) }),
    D('dabDecision', 'قرار مجلس فض الخلافات', 'dabRef', 'dabDecision', 'متابعة صدور القرار', {}),
    D('dabDissat', 'إشعار عدم الرضا بقرار المجلس', 'dabDec', 'dabDissat', 'بعدها يصبح القرار نهائياً ملزماً؛ والتحكيم بعد 56 يوماً من الإشعار', {}),
    D('complStmt', 'تقديم كشف سلفة الإكمال', 'prelim', 'complStmt', 'استلام الكشف من المقاول ومصادقته', { st: ['prelim'] }),
    D('perfCert', 'إصدار شهادة الاستلام النهائي (الأداء)', 'defEnd', 'perfCert', 'لجنة الاستلام النهائي بعد انقضاء آخر فترة صيانة', { st: ['prelim'], met: 'final' }),
    D('perfReturn', 'إعادة ضمان حسن الأداء', 'final', 'perfReturn', 'إطلاق خطاب حسن التنفيذ بعد التصفية', { st: ['final'], met: 'perfFree' }),
    D('ret2', 'إطلاق النصف الثاني من الاستقطاعات', 'final', 'ret2', 'إطلاق الأمانات (أو الخطاب المقابل لها)', { st: ['final'] }),
    D('draftFinal', 'تقديم مسودة كشف الحساب النهائي', 'final', 'draftFinal', 'استلام المسودة من المقاول', { st: ['final'] }),
    D('finalCert', 'إصدار شهادة الحساب النهائي', 'finalStmt', 'finalCert', 'إصدار الشهادة وصرف المستحق', { st: ['final'] })
  ];
  const DEADLINES = {
    works_public: W_DL, works_medium: W_DL, works_small: W_DL, design_build: W_DL,
    goods: [
      D('perfSubmit', 'تقديم ضمان حسن الأداء', 'loa', 'perfDays', 'استلام الضمان، وإلا يُعد الفائز ناكلاً', { st: ['pending', 'active'], met: 'perf' }),
      D('advance', 'صرف الدفعة المقدمة', 'sign', 'advanceDays', 'صرف الدفعة لقاء كفالة الدفعة المقدمة', { st: ['active'], need: 'advancePct', met: 'advance' }),
      D('acceptPay', 'صرف الدفعة المتبقية بعد القبول', 'acceptCert', 'acceptPay', 'صرف المتبقي بعد إنجاز الخدمات المتصلة', { st: ['active', 'prelim', 'final'] }),
      D('perfReturn', 'إعادة ضمان حسن الأداء', 'defEnd', 'perfReturn', 'إطلاق الضمان بعد انتهاء الضمان والتزامات المجهز', { st: ['prelim', 'final'], met: 'perfFree' })
    ],
    services: [
      D('perfSubmit', 'تقديم ضمان حسن الأداء', 'loa', 'perfDays', 'استلام الضمان مع العقد الموقع', { st: ['pending', 'active'], met: 'perf' }),
      D('commence', 'المباشرة بالخدمة', 'sign', 'commenceDays', 'إشعار المباشرة وتسليم مستلزمات صاحب العمل', { st: ['active'], met: 'start' }),
      D('insurance', 'تقديم بوليصة التأمين', 'sign', 'insuranceDays', 'استلام البوليصة', { st: ['active'] }),
      D('pay', 'صرف الدفعة المرحلية', 'payReq', 'payDays', 'صرف الدفعة', { st: EXEC.concat(['prelim']) }),
      D('finalPay', 'صرف الدفعة النهائية', 'finalReq', 'finalPay', 'صرف الدفعة النهائية', { st: ['prelim', 'final'] }),
      D('perfValid', 'نهاية مدة نفاذ ضمان حسن الأداء المطلوبة', 'end', 'perfValid', 'التحقق من أن الضمان نافذ حتى هذا التاريخ', { st: EXEC }),
      D('arbitration', 'أقرب موعد للجوء إلى التحكيم', 'dissat', 'arbitration', 'التسوية الودية قبلها', {})
    ],
    consult_eval: []
  };

  /* ---------------- القيم ---------------- */
  function getPath(o, p) { return p.split('.').reduce((a, k) => a == null ? a : a[k], o); }
  function setPath(o, p, v) { const ks = p.split('.'), last = ks.pop(); let cur = o; for (const k of ks) { if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {}; cur = cur[k]; } cur[last] = v; }
  function params(id) { return PARAMS[id] || []; }
  /* القيمة النافذة للبيانة: حقل الملف المرتبط، ثم ما أدخله القسم، ثم قيمة الوثيقة */
  function valueOf(c, id, key) {
    const p = params(id).find(x => x.key === key); if (!p) return '';
    const own = p.field ? getPath(c, p.field) : (c.sbdData || {})[key];
    return own !== undefined && own !== null && own !== '' ? own : p.def;
  }
  function values(c, id) { const o = {}; for (const p of params(id)) o[p.key] = valueOf(c, id, p.key); return o; }
  function setValue(c, id, key, v) {
    const p = params(id).find(x => x.key === key); if (!p) return;
    if (p.field) setPath(c, p.field, v);
    else { c.sbdData = c.sbdData || {}; if (v === '' || v == null) delete c.sbdData[key]; else c.sbdData[key] = v; }
  }
  const U = { d: 'يوماً', w: 'يوم عمل', m: 'شهراً', p: '٪', t: '' };
  function fmtVal(p, v) { return v === '' || v == null ? '—' : p.u === 't' ? String(v) : p.u === 'p' ? v + '٪' : v + ' ' + U[p.u]; }

  /* مهل الوثيقة للعقد. E: أحداث العقد محسوبة في core.js، add(date, n, unit): جمع المدة. done: c.sbdDone */
  /* المدة النافذة للمهلة: من التعليمات إن نظمتها، وإلا من الوثيقة (R: القواعد، fw: الإطار) */
  function dlSpan(c, id, key, R, fw) {
    const p = params(id).find(x => x.key === key); if (!p) return null;
    const e = effective(c, id, key, R, fw), short = DOCS[id].short;
    return { n: +e.v, u: e.u, txt: fmtVal({ u: e.u }, e.v), ref: e.by === 'ins' ? 'التعليمات (' + e.ref + ') — مقدمة على الوثيقة' : 'الوثيقة القياسية (' + short + ') — ' + p.ref, by: e.by };
  }
  function deadlines(c, E, add, T, R, fw) {
    const id = docOf(c); if (!id) return [];
    const st = c.status || 'pending', V = values(c, id), ev = Object.assign({}, E, c.sbdEv || {}), done = c.sbdDone || {}, out = [], F = fw || c.framework || '2025';
    for (const d of DEADLINES[id] || []) {
      if (d.st && !d.st.includes(st)) continue;
      if (d.need && !(+V[d.need] > 0)) continue;
      const from = ev[d.from], S = dlSpan(c, id, d.p, R, F);
      if (!from || !S || !(S.n > 0)) continue;
      const due = add(from, S.n, S.u);
      out.push({ id: c.id + ':sbd:' + d.key, sbdKey: d.key, subject: 'sbd', kind: 'sbd', title: d.title, start: from, due, by: S.by,
        metDate: done[d.key] || (d.met && ev[d.met]) || '', ref: S.ref + ' — ' + S.txt + ' من ' + (EVENTS[d.from] || d.from), action: d.action });
    }
    return out;
  }
  /* كل المهل المحتملة للوثيقة (حتى غير المحسوبة لغياب الحدث) لعرضها في تبويب الوثيقة */
  function deadlinePlan(c, E, add, R, fw) {
    const id = docOf(c); if (!id) return [];
    const V = values(c, id), ev = Object.assign({}, E, c.sbdEv || {}), done = c.sbdDone || {}, F = fw || c.framework || '2025';
    return (DEADLINES[id] || []).map(d => {
      const S = dlSpan(c, id, d.p, R, F), from = ev[d.from];
      return { key: d.key, title: d.title, from: d.from, fromLabel: EVENTS[d.from] || d.from, fromDate: from || '', user: USER_EVENTS.includes(d.from), period: S ? S.txt : '', ref: S ? S.ref : '', by: S ? S.by : '',
        due: from && S && S.n > 0 ? add(from, S.n, S.u) : '', done: done[d.key] || (d.met && ev[d.met]) || '', need: d.need && !(+V[d.need] > 0) ? d.need : '', st: d.st || [], action: d.action };
    });
  }

  /* ---------------- التعارض مع التعليمات (تُقدَّم التعليمات — إعمام 8035/2026) ----------------
     R: قواعد البرنامج، fw: الإطار الحاكم. يُعيد [{t, sbd, ins, ref}] */
  function conflicts(c, R, fw) {
    const id = docOf(c); if (!id || id === 'consult_eval') return [];
    const V = values(c, id), K = DOCS[id].kind, out = [], F = fw || '2025', add = (t, sbd, ins, ref) => out.push({ t, sbd, ins, ref });
    const sg = R && R.sign && R.sign[F];
    if (sg) { const pp = params(id).find(x => x.key === 'signDays'); add('مهلة توقيع العقد', fmtVal(pp, V.signDays) + ' — ' + pp.ref, sg.days + (sg.work ? ' يوم عمل' : ' يوماً') + ' من التبلغ بالإحالة', sg.ref); }
    if (+V.perfPct && +V.perfPct !== 5) add('ضمان حسن الأداء', V.perfPct + '٪ في الشروط الخاصة', '5٪ (لا تزيد على 5٪ في الخدمات)', F === '2025' ? 'م27 من تعليمات 1/2025 والضابطة 12' : 'م9 من تعليمات 2/2014');
    if (K === 'works') {
      add('صرف السلف المرحلية', 'الشهادة خلال ' + V.interimCert + ' يوماً والدفع خلال ' + V.interimPay + ' يوماً من الكشف', '40 يوم عمل (تدقيق المهندس المقيم 10 أيام)', F === '2025' ? 'الضابطة 8 م1' : 'الضوابط 16');
      add('تأخر الدفع', 'فائدة: ' + V.lateInterest + ' (GCC 14/8)', 'بطلب المتعاقد: مدة توقف قاطعة أو مدة تمديد', F === '2025' ? 'الضابطة 8 م8' : 'الضوابط 16 وم62 من الشروط المدنية');
      add('القبول النهائي', 'خلال ' + V.perfCert + ' يوماً من انتهاء آخر فترة صيانة (GCC 11/9)', ((R && R.finalAccept) || { days: 30 }).days + ' يوماً', F === '2025' ? 'م32–34 من تعليمات 1/2025' : 'تعليمات 2/2014');
      add('المطالبات والتمديد', 'إشعار خلال ' + V.claimNotice + ' يوماً وإلا سقط الحق (GCC 20/1)', 'طلب التمديد خلال 30 يوماً من نشوء السبب، ولا يُقبل بعد التسلم الأولي', F === '2025' ? 'م22 والضابطة 6' : 'الضوابط 6');
      add('فض النزاعات', 'مجلس فض الخلافات ثم التحكيم (GCC 20)', 'ودياً، ثم طرف محايد، ثم التحكيم المؤسسي، ثم القضاء العراقي', 'م35 من تعليمات 1/2025 وإعمام 5838/2026');
    }
    if (K === 'supply') {
      add('الدفع عند التسلم', V.deliveryPct + '٪ عند التسلم (SCC 16-1)', 'لا يزيد على 80٪ عند الاستلام', 'م31 من تعليمات 1/2025');
      add('وحدة الغرامة', 'الشروط العامة: لكل أسبوع؛ والشروط الخاصة: لكل يوم', 'غرامة يومية بالمعادلة، حدها 10–25٪', F === '2025' ? 'م28 من تعليمات 1/2025' : 'م9/رابعاً من تعليمات 2/2014');
    }
    if (K === 'services') add('صرف الدفعات', V.payDays + ' يوم عمل (GCC 6-3-2)', '40 يوم عمل ما لم يتفق العقد على خلافه', F === '2025' ? 'الضابطة 8 م1' : 'الضوابط 16 (30 يوم عمل للاستشارية)');
    return out;
  }


  /* ---------------- الإطار الحاكم هو المقياس ----------------
     تعليمات تنفيذ العقود وضوابطها أولاً؛ وما لا نص فيه فيها يُؤخذ من الوثيقة القياسية المحددة للعقد (إعمام 8035/2026: تُقدَّم التعليمات عند التعارض).
     لكل بيانة نظمتها التعليمات: mode = fix القيمة من التعليمات · dflt قيمة التعليمات ما لم يتفق العقد على خلافها · cap حد أعلى · range مدى · how تنظم الأسلوب وتبقى مدة الوثيقة.
     ما لم يرد هنا لا نص عليه في التعليمات: يحكمه نص الوثيقة القياسية وما أدخله القسم من ورقة البيانات والشروط الخاصة. */
  const G = (mode, v, u, ref, x) => ({ mode, v, u, ref, x: x || '' });
  function govRules(kind, fw, R) {
    R = R || {}; const F = fw === '2014' ? '2014' : '2025', is25 = F === '2025', o = {};
    const sg = (R.sign || {})[F] || (is25 ? { days: 30 } : { days: 14, work: true });
    const pen = R.penalty || { min: 10, max: 25 }, perf = (R.perfBond || {}).pct || 5, fa = (R.finalAccept || {}).days || 30, mm = (R.maintenance || {}).months || 12;
    o.signDays = G('fix', sg.days, sg.work ? 'w' : 'd', is25 ? 'م17 من تعليمات 1/2025' : 'تعليمات 2/2014', 'من التبلغ بالإحالة؛ والممتنع بعد إنذاره 15 يوماً ناكل');
    o.penaltyPct = G('range', [pen.min, pen.max], 'p', is25 ? 'م28 من تعليمات 1/2025' : 'م9/رابعاً من تعليمات 2/2014', 'تُثبَّت في وثائق المناقصة ضمن المدى');
    if (kind === 'services') o.perfPct = G('cap', perf, 'p', is25 ? 'م27 والضابطة 12' : 'م9 من تعليمات 2/2014', 'لا تزيد على 5٪، ولا تُطلب إن كانت المستحقات تُصرف بعد الإنجاز والاستلام');
    else o.perfPct = G('fix', perf, 'p', is25 ? 'م27 والضابطة 12' : 'م9 من تعليمات 2/2014');
    if (kind === 'works') {
      o.interimCert = G('dflt', 10, 'w', is25 ? 'الضابطة 8 م1' : 'الضوابط 16', 'تدقيق المهندس المقيم أو اللجنة المشرفة');
      o.interimPay = G('dflt', 40, 'w', is25 ? 'الضابطة 8 م1' : 'الضوابط 16', 'صرف السلفة المرحلية ما لم يتفق العقد على خلافه؛ وتأخرها بطلب المتعاقد: توقف أو تمديد (الضابطة 8 م8)');
      if (is25) { o.retentionPct = G('fix', 10, 'p', 'م31 من تعليمات 1/2025', 'من كل سلفة'); o.retentionCap = G('fix', 5, 'p', 'م31 من تعليمات 1/2025', 'يُطلق نصفها بعد الاستلام الأولي والنصف بعد النهائي'); }
      o.defects = G('dflt', mm, 'm', is25 ? 'م33 من تعليمات 1/2025' : 'تعليمات 2/2014', '365 يوماً ما لم يُنص على غيرها');
      o.perfCert = G('fix', fa, 'd', is25 ? 'م34 من تعليمات 1/2025' : 'تعليمات 2/2014', 'إصدار شهادة القبول النهائي');
      o.claimNotice = G('fix', 30, 'd', is25 ? 'م22 والضابطة 6' : 'الضوابط 6', 'طلب التمديد أو إشعار المطالبة بنفقات التوقف من نشوء السبب، ولا يُقبل بعد التسلم الأولي');
      o.perfReturn = G('how', '', '', is25 ? 'الضابطة 12' : 'م9 من تعليمات 2/2014', 'لا يُطلق إلا بعد القبول النهائي وتسوية الحسابات');
      o.advancePct = G('how', '', '', is25 ? 'الضابطة 8 م10' : 'م9 من تعليمات 2/2014', 'جوازية لقاء كفالة مصرفية غير مشروطة، وفي حدود تعليمات الموازنة');
      if (is25) { o.dabDecision = G('how', '', '', 'م35 من تعليمات 1/2025', 'ودياً، ثم طرف محايد، ثم التحكيم المؤسسي، ثم القضاء العراقي'); o.dabDissat = o.dabDecision; }
    }
    if (kind === 'supply') {
      if (is25) o.deliveryPct = G('cap', 80, 'p', 'م31 من تعليمات 1/2025', 'لا يزيد ما يُصرف عند الاستلام على 80٪');
      o.extNotice = G('fix', 15, 'd', is25 ? 'م22 والضابطة 6' : 'الضوابط 6', 'طلب التمديد في التجهيز من نشوء السبب');
      o.payMax = G('dflt', is25 ? 40 : 20, 'w', is25 ? 'الضابطة 8 م1' : 'الضوابط 16');
      o.penaltyUnit = G('fix', 'غرامة يومية بالمعادلة: المبلغ ÷ المدة × النسبة', 't', is25 ? 'م28 من تعليمات 1/2025' : 'م9/رابعاً من تعليمات 2/2014');
      o.perfReturn = G('how', '', '', is25 ? 'الضابطة 12' : 'م9 من تعليمات 2/2014', 'لا يُطلق إلا بعد القبول النهائي وتسوية الحسابات');
    }
    if (kind === 'services') {
      if (is25) { o.payDays = G('dflt', 40, 'w', 'الضابطة 8 م1', 'ما لم يتفق العقد على خلافه'); o.finalPay = o.payDays; o.arbitration = G('how', '', '', 'م35 من تعليمات 1/2025', 'ودياً، ثم طرف محايد، ثم التحكيم المؤسسي، ثم القضاء العراقي'); }
    }
    return o;
  }
  const ownOf = (c, p) => p.field ? getPath(c, p.field) : (c.sbdData || {})[p.key];
  const has = v => v !== undefined && v !== null && v !== '';
  /* القيمة النافذة للبيانة في العقد ومن أين جاءت: by = ins (التعليمات) | contract (ما أدخله القسم للعقد) | sbd (نص الوثيقة) */
  function effective(c, id, key, R, fw) {
    const p = params(id).find(x => x.key === key); if (!p) return { v: '', u: '', by: '' };
    const own = c ? ownOf(c, p) : undefined, base = has(own) ? own : p.def, g = govRules(DOCS[id].kind, fw || (c && c.framework) || '2025', R)[key];
    const mine = { v: base, u: p.u, by: has(own) ? 'contract' : 'sbd', ref: p.ref, x: '' };
    if (!g) return mine;
    if (g.mode === 'fix') return { v: g.v, u: g.u, by: 'ins', ref: g.ref, x: g.x, sbdV: base, differs: String(g.v) !== String(base) || g.u !== p.u };
    if (g.mode === 'dflt') return has(own) && !(String(own) === String(g.v) && p.u === g.u) ? Object.assign(mine, { x: 'اتفق العقد على خلاف التعليمات (' + g.ref + ': ' + fmtVal({ u: g.u }, g.v) + ')' }) : { v: g.v, u: g.u, by: 'ins', ref: g.ref, x: g.x, sbdV: base, differs: String(g.v) !== String(base) || g.u !== p.u };
    if (g.mode === 'cap') return has(base) && +base > g.v ? { v: g.v, u: g.u, by: 'ins', ref: g.ref, x: 'الوثيقة ' + fmtVal(p, base) + ' تتجاوز حد التعليمات: ' + g.x, sbdV: base, differs: true } : Object.assign(mine, { x: 'ضمن حد التعليمات ' + fmtVal({ u: g.u }, g.v) + ' (' + g.ref + ')' });
    if (g.mode === 'range') { const n = +base, bad = has(base) && (n < g.v[0] || n > g.v[1]); return Object.assign(mine, { bad, x: (bad ? 'خارج مدى التعليمات ' : 'ضمن مدى التعليمات ') + g.v[0] + '–' + g.v[1] + '٪ (' + g.ref + ')' + (has(base) ? '' : ': تُحدَّد للعقد') }); }
    return Object.assign(mine, { x: g.x + ' (' + g.ref + ')', how: true });
  }
  /* جدول الحكم لبيانات العقد: لكل بيانة قيمة الوثيقة والنافذ ومصدره */
  function govern(c, id, R, fw) {
    return params(id).map(p => { const e = effective(c, id, p.key, R, fw), own = c ? ownOf(c, p) : undefined;
      return { p, own, sbd: fmtVal(p, has(own) ? own : p.def), eff: fmtVal({ u: e.u }, e.v), by: e.by, ref: e.ref, x: e.x, bad: !!e.bad, differs: !!e.differs, how: !!e.how }; });
  }
  /* سلم الحكم للعقد: الإطار ثم الوثيقة */
  function hierarchy(c, fw) {
    const F = fw || c.framework || '2025', id = docOf(c), d = DOCS[id];
    return [F === '2014' ? 'تعليمات تنفيذ العقود الحكومية رقم (2) لسنة 2014 وضوابطها' : 'تعليمات تنفيذ العقود العامة رقم (1) لسنة 2025 والضوابط (1–20) الملحقة بها',
      d ? 'الوثيقة القياسية: ' + d.name + (docAuto(c) ? ' (المقترحة تلقائياً لصيغة العقد وقيمته)' : '') + ' — فيما لا نص فيه في التعليمات' + (d.precedence.length ? '، وبترتيب وثائقها: ' + d.precedence.join(' ← ') : '') : 'الوثيقة القياسية: غير محددة',
      'القانون المدني العراقي فيما لم يرد فيهما'];
  }

  /* من يصدر نموذج الوثيقة: employer جهة التعاقد (الترويسة إلزامية) · joint العقد بين الطرفين (بترويسة القسم، ويجوز رفعها) ·
     party يملؤه الطرف الثاني أو مصرفه (تعهد، ضمان، استمارة، جدول): لا يُطبع بترويسة القسم افتراضياً، ويجوز إبقاؤها */
  function formIssuer(name) {
    const n = String(name || '');
    if (/تقرير|التقييم|محضر|محاضر|طلب مقترحات|الغلاف|الدول المؤهلة/.test(n)) return 'employer';
    if (/ضمان|كفالة|استمارة|أستمارة|نموذج معلومات|معلومات|تخويل|جدول|جداول|المقترح الفني|مؤهلات|ملحق العطاء|الملحق \(|دولة المنشأ|تعهد|إقرار|اقرار/.test(n)) return 'party';
    if (/اتفاقية العقد|صيغة العقد|^\s*العقد|العقد \(/.test(n)) return 'joint';
    return 'employer';
  }
  const ISSUERS = { employer: 'من جهة التعاقد: بترويسة القسم (إلزامية)', joint: 'العقد: بترويسة القسم، ويجوز رفعها', party: 'يملؤه الطرف الثاني: بلا ترويسة القسم، ويجوز إبقاؤها' };

  /* ملاحظات على الوثائق نفسها (نقص أو تعارض داخلي) — تظهر في تبويب الوثيقة */
  const DOC_NOTES = {
    works_public: ['استرداد الدفعة المقدمة يبدأ عند 30٪ ويكتمل قبل 90٪ (GCC 14/2) بينما ينتهي نموذج ضمانها عند المصادقة على 80٪: يُراعى عند تحديد نفاذ الضمان.', 'ورقة بيانات العطاء (القسم الثاني) غير مرفقة في النسخة المزودة: تُملأ قيمها من الشروط الخاصة وإعلان المناقصة.',
      'تعارض داخلي في أولوية الوثائق: الشروط العامة 1/5 تقدم المخططات والجداول على المواصفات، واتفاقية العقد تقدم المواصفات على المخططات.',
      'مهلة ضمان حسن الأداء 28 يوماً في الشروط العامة 4/2 و29 يوماً بضمنها الإنذار في التعليمات 41.'],
    works_medium: ['توقيع العقد: 14 يوم عمل في التعليمات لمقدمي العطاء، و29 يوماً بضمنها الإنذار في الشروط العامة 1/5.', 'ضمان حسن الأداء: 14 يوم عمل في التعليمات و29 يوماً بضمنها الإنذار في الشروط العامة 4/2.'],
    works_small: ['توقيع العقد: 14 يوم عمل في التعليمات لمقدمي العطاء، و29 يوماً بضمنها الإنذار في الشروط العامة 1/5.', 'ضمان حسن الأداء: 14 يوم عمل في التعليمات و29 يوماً بضمنها الإنذار في الشروط العامة 4/2.'],
    design_build: ['ورقة بيانات العطاء غير مرفقة في النسخة المزودة.', 'أولوية الوثائق في نموذج اتفاقية العقد تختلف عن الشروط العامة 1/5.', 'توقيع العقد وضمان حسن الأداء: 29 يوماً بضمنها الإنذار في التعليمات (42-2 و43-1) و28 يوماً في الشروط العامة (1/6 و4/2).', 'المقاول مسؤول عن التصميم: تُراجع وثائق المقاول وتُعتمد قبل التنفيذ ضمن مهل متطلبات صاحب العمل.'],
    goods: ['الغرامة التأخيرية لكل أسبوع في الشروط العامة ولكل يوم في الشروط الخاصة: تُعتمد الشروط الخاصة.', 'ضمان حسن الأداء: 28 يوماً في الشروط العامة 18-1 و29 يوماً بضمنها الإنذار في التعليمات 44-1.'],
    services: ['جدول الفعاليات (القسم السابع) فارغ في النسخة المزودة: يُعد لكل عقد.', 'نماذج ضمان العطاء غير مرفقة في النسخة المزودة.'],
    consult_eval: ['النموذج تقرير تقييم فقط، ولا يتضمن شروط عقد الاستشارة: تُطبق شروط العقد المبرم والتعليمات.']
  };

  /* ---------------- تقييم المستشارين (الجودة والكلفة) ----------------
     offers: [{name, tech, price}] → الدرجة المالية = أقل سعر ÷ السعر × 100، والمجموع = الفنية × T + المالية × F */
  function qcbs(offers, tw, fw, minTech) {
    const T = (+tw || 80) / 100, F = (+fw || 20) / 100, min = +minTech || 0;
    const ok = offers.filter(o => +o.tech >= min && +o.price > 0), low = ok.length ? Math.min(...ok.map(o => +o.price)) : 0;
    const rows = offers.map(o => {
      const pass = +o.tech >= min && +o.price > 0, fin = pass && low ? Math.round(low / +o.price * 10000) / 100 : 0;
      return Object.assign({}, o, { pass, fin, total: pass ? Math.round((+o.tech * T + fin * F) * 100) / 100 : 0 });
    });
    const ranked = rows.filter(r => r.pass).sort((a, b) => b.total - a.total);
    ranked.forEach((r, i) => { r.rank = i + 1; });
    return { rows, winner: ranked[0] || null, low };
  }

  /* ---------------- ملء نماذج الوثيقة من بيانات العقد ----------------
     العناصر النائبة في نصوص الوثائق بين أقواس: [أدخل …] أو ]ادخل …[ أو (أدخل …). تُطابق بكلمات مفتاحية مع بيانات الملف. */
  const PH = /(?:[\[\]]\s*)?(?<![\u0621-\u064A])(?:أ|ا|إ)دخل[^\[\]\n]{0,160}[\[\]]|\(\s*(?:أ|ا|إ)دخل[^()\n]{0,160}\)/g;
  function fillMap(c, ctx) {
    const aw = c.award || {}, tn = c.tender || {}, K = ctx || {}, win = aw.winner || tn.winner || '';
    const wb = (c.bids || []).find(b => win && b.company === win), amount = +c.amount || (wb ? +wb.amount : 0);   // قبل التوقيع: مبلغ العطاء الفائز
    return [
      [/^عنوان/, ''],
      [/^رقم العقد/, c.contractNo || ''],
      [/رقم.*(المناقصة|العطاء التنافسي|الدعوة|الاعلان|الإعلان)|(المناقصة|العطاء).*رقم/, tn.no || K.tenderNo || ''],
      [/(اسم|أسم).*(المشروع|المناقصة|العقد)|تعريف (العقد|المشروع|الأشغال|السلع)|(اسم|أسم) ورقم العقد|وصف مختصر/, c.title || ''],
      [/جهة التعاقد|صاحب العمل|المشتري/, K.employer || 'محافظة الأنبار — ديوان المحافظة'],
      [/المقاول|مقدم العطاء|المجهز|مقدم الخدمة|الفائز/, c.contractor || K.contractor || win],
      [/^(العملة|عملة)/, 'دينار عراقي'],
      [/مبلغ|السعر الكلي|قيمة العقد|المبلغ رقما/, amount ? Math.round(amount).toLocaleString('en-US') : ''],
      [/مدة (الانجاز|الإنجاز|التنفيذ|الإكمال)/, c.duration ? c.duration + ' يوماً' : ''],
      [/العدد/, aw.no || ''],
      [/^(التأريخ|التاريخ)\s*$|اليوم\s*[،,]?\s*شهر/, K.today || '']
    ];
  }
  function fillText(text, c, ctx) {
    // في نماذج الضمانات «المبلغ» مبلغ الضمان لا مبلغ العقد: يُترك للمصرف أو القسم
    const G = /ضمان|كفالة/.test((ctx || {}).form || '') || /^[^\n]{0,80}(ضمان|كفالة)/.test(String(text || '')), map = fillMap(c, ctx).filter(([re]) => !(G && String(re).includes('مبلغ'))), K = ctx || {}; let filled = 0, blank = 0, dated = 0;   // التاريخ يُملأ أول مرة فقط: تاريخ الكتاب نفسه
    const put = inner => { inner = inner.replace(/^\s*(?:أ|ا|إ)دخل\s*:?\s*/, '').trim();
      for (const [re, v] of map) if (re.test(inner)) { if (v && !(v === K.today && dated++)) { filled++; return v; } break; }
      blank++; return '…………'; };
    // العناصر بين قوسين (والقوس الافتتاحي قد يسقط حين يتلاصق عنصران)
    const out = String(text || '').replace(PH, m => put(m.replace(/^[\[\]]/, '').slice(0, -1)));
    return { text: out, filled, blank };
  }

  /* تحويل نموذج مملوء إلى حقول كتاب المخاطبات: الترويسة (العدد، التاريخ، الى، م/) تأخذها نافذة المخاطبات من حقولها فلا تتكرر في المتن */
  function asLetter(text, name) {
    const L = String(text || '').split('\n').map(x => x.trim()), out = { to: '', subject: '', body: '' }; let i = 0;
    const head = x => !x || x === String(name || '').trim() || /^\{.*\}$/.test(x) || /^…+$/.test(x) || /^\d{4}\/\d{2}\/\d{2}$/.test(x) || /^(العدد|التأريخ|التاريخ)\s*:?\s*(…+)?$/.test(x);
    for (; i < Math.min(L.length, 12); i++) {
      const x = L[i];
      if (head(x)) continue;
      const to = /^(الى|إلى)\s*[:/]?\s*(.*)$/.exec(x); if (to && !out.to) { out.to = /^\(.*\)$|^…+$/.test(to[2].trim()) ? '' : to[2].trim(); continue; }
      const m = /^م\s*\/\s*(.*)$/.exec(x); if (m && !out.subject) { out.subject = m[1].trim(); continue; }
      break;
    }
    out.body = tidy(L.slice(i).join('\n')).replace(/\n{3,}/g, '\n\n').trim();
    return out;
  }

  /* تنظيف ما بقي من أقواس المصدر: أسطر تعليمات الملء بين قوسين تُحذف، والعنصر النائب الذي لا يبدأ بـ«أدخل» يصير نقاطاً، والقوس اليتيم يُحذف */
  function tidy(t) {
    return String(t || '').split('\n').filter(x => !/^\s*[\[\]][^\[\]]*(يملأ|يتعين على|التعليمات المدرجة|بحسب التعليمات|يكتب على)[^\[\]]*[\[\]]\s*$/.test(x))
      .map(x => x.replace(/[\[\]]\s*[^\[\]\n]{0,80}(اسم|أسم|رقم|تاريخ|تأريخ|مبلغ|عنوان)[^\[\]\n]{0,80}[\[\]]/g, m => /^[\[\]]\s*(ابرمت|وحيث|بين|والطرف)/.test(m) ? m : '…………')
        .replace(/^\s*[\[\]]\s*/, '').replace(/\s*[\[\]]\s*$/, '').replace(/\s[\[\]]\s/g, ' ')).join('\n');
  }
  /* نماذج هي كتب بطبيعتها؛ وما سواها يُطبع «نموذج وثيقة» */
  const isLetterForm = name => /إشعار|اشعار|خطاب (ال)?(أ|ا)حالة|كتاب (ال)?(أ|ا)حالة|الاعلان|الإعلان|دعوة/.test(String(name || ''));
  /* نموذج وثيقة: العنوان من اسم النموذج، والمتن دون سطر العنوان المكرر وتعليمات الطباعة بين {} */
  function asDocForm(text, name) {
    const title = String(name || '').replace(/^[\d.\-\s]+/, '').replace(/\s*\(نموذج استرشادي\)\s*/, '').trim();
    const L = String(text || '').split('\n'); let i = 0;
    while (i < L.length && i < 4 && (!L[i].trim() || /^\{.*\}$/.test(L[i].trim()) || /^نموذج استرشادي$/.test(L[i].trim()) || title.includes(L[i].trim().replace(/^[\d.\-\s]+/, '')) || L[i].trim().replace(/^[\d.\-\s]+/, '').includes(title))) i++;
    return { title, body: tidy(L.slice(i).join('\n')).replace(/\n{3,}/g, '\n\n').trim() };
  }

  return { tidy, asLetter, asDocForm, isLetterForm, DOCS, FROM_CONDITIONS, PARAMS, EVENTS, USER_EVENTS, DEADLINES, DOC_NOTES, U,
    suggest, docOf, docAuto, govRules, effective, govern, hierarchy, formIssuer, ISSUERS, sizeNote, params, valueOf, values, setValue, fmtVal, deadlines, deadlinePlan, conflicts, qcbs, fillText };
});
