'use strict';
/* نموذج عقد تنفيذ عمل (قسم العقود — ديوان محافظة الأنبار)، منقول بنصه من عقد موقَّع (عقد تنفيذ عمل رقم 41 لسنة 2026):
   أحد عشر بنداً، وكتلة التواقيع، و«(صفحة س من ص)». القيم تُملأ من ملف العقد ومن بيانات الشركة في الأطراف ومن قيم النموذج العامة،
   وما لم يُعرف يُترك نقاطاً ليُكتب باليد ولا يُخمَّن.
   المخرجات: كتل (blocks) تُرسم صفحاتٍ A4 في الواجهة، وملف Word (docx) يُبنى هنا دون مكتبات. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.ContractDoc = factory(root.Core);
})(typeof self !== 'undefined' ? self : this, function (C) {
  /* قيم النموذج العامة (تُعدَّل من تبويب «نموذج العقد» وتُحفظ في الإعدادات لكل العقود) */
  const DOC_DEFAULT = {
    firstParty: { org: 'محافظة الانبار', hon: 'المهندس', name: 'عمر مشعان دبوس', title: 'محافظ الانبار' },
    firstAccount: '١١٣٢٣ مصرف الرافدين / الانبار',
    website: 'www.anbar.gov.iq', email: 'cont@anbar.iq',
    penaltyPct: 20,            // معادلة الغرامة اليومية وسقف الغرامات في النموذج
    startWithin: 7, engReport: 7, extendReq: 30, stopReq: '',   // stopReq فارغ = حسب الإطار: 7 أيام (الضوابط 6/2014) و30 يوماً (الضابطة 6/2025) ratifyDays: 3, programDays: 7,
    taxPct: 3.3, prelimPct: 2.5, finalPct: 2.5, perfPct: 5, maintDays: 360,
    afforestAmount: 10000000,
    engFee: '٠,٠٠٥', stampFee: '٠,٠٠٣', judicialFee: 10000, schoolsFee: 1000, archiveFee: 250000,
    worksSize: 'المتوسطة',
    nationalLabour: 50,
    signOfficer: 'وهب محمد كناص', signOfficerTitle: 'مدير شعبة التعاقدات',   // يوقّع تحت التواقيع (فارغ = لا يظهر)
    contractsManager: { name: 'مصطفى نازك نواف', title: 'مدير قسم العقود' },
    signGapCm: 10              // المسافة بين المتن وتواقيع الطرفين (سم)
  };
  const deepMerge = (a, b) => { const o = Object.assign({}, a); for (const [k, v] of Object.entries(b || {})) o[k] = (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') ? deepMerge(a[k], v) : v; return o; };

  /* ---------- الأرقام بالعربية والتفقيط ---------- */
  const AR = s => String(s).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const grp = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const numAr = n => AR(grp(n));
  const pctAr = p => AR(String(p).replace('.', ','));
  const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const HUND = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  function below1000(n) {
    const h = Math.floor(n / 100), r = n % 100, out = [];
    if (h) out.push(HUND[h]);
    if (r) out.push(r < 20 ? ONES[r] : (r % 10 ? ONES[r % 10] + ' و' + TENS[Math.floor(r / 10)] : TENS[Math.floor(r / 10)]));
    return out.join(' و');
  }
  const SCALES = [null, ['ألف', 'ألفان', 'آلاف'], ['مليون', 'مليونان', 'ملايين'], ['مليار', 'ملياران', 'مليارات'], ['ترليون', 'ترليونان', 'ترليونات']];
  function words(n) {
    n = Math.floor(Math.abs(Number(n) || 0)); if (!n) return 'صفر';
    const parts = []; let k = 0;
    while (n > 0) {
      const g = n % 1000;
      if (g) {
        if (!k) parts.unshift(below1000(g));
        else { const [one, two, pl] = SCALES[k]; parts.unshift(g === 1 ? one : g === 2 ? two : g <= 10 ? below1000(g) + ' ' + pl : below1000(g) + ' ' + one); }
      }
      n = Math.floor(n / 1000); k++;
    }
    return parts.join(' و');
  }
  const dinars = n => words(n) + ' دينار';

  /* ---------- البيانات ---------- */
  const DOTS = '..............';
  const v = (x, blank) => (x == null || String(x).trim() === '') ? (blank || DOTS) : String(x).trim();
  const dAr = s => { const d = C.parseD(s); return d ? AR(d.getUTCFullYear() + '/' + (d.getUTCMonth() + 1) + '/' + d.getUTCDate()) : ''; };
  const BASIS_EVENT = { sign: 'توقيع العقد', ratify: 'تصديق العقد', site: 'تسليم الموقع', engineer: 'مباشرة المهندس المقيم' };
  const ROADS = /تبليط|طريق|طرق|شارع|شوارع|اسفلت|إسفلت|مقرنص/;
  /* رقم العقد «41/2026» ← الرقم والسنة */
  function noYear(c) {
    const m = /^\s*([^/\s]+)\s*\/\s*(\d{4})\s*$/.exec(String(c.contractNo || ''));
    const y = m ? m[2] : String((c.signDate || (c.award || {}).date || '').slice(0, 4) || new Date().getFullYear());
    return { no: m ? m[1] : String(c.contractNo || '').trim(), year: y };
  }
  const companyName = p => String(p && p.name || '').replace(/^\s*شركة\s+/, '').trim();
  const reg = p => (p && p.reg) || {};
  /* المدير المفوض وهاتفه كما يُكتبان في العقد (reg)، وإلا أول ما في سجل الشركة */
  const manager = p => (p && (reg(p).manager || (p.managers || [])[0] || String(p.manager || '').split('،')[0].trim())) || '';
  const phone = p => (p && (reg(p).phone || (p.phones || [])[0] || String(p.phone || '').split('،')[0].trim())) || '';

  /* ما ينقص لإكمال العقد (يُعرض فوق المعاينة، ويُترك مكانه نقاطاً) */
  function missing(c, p, partner) {
    const d = c.doc || {}, m = [];
    if (!c.contractNo) m.push('رقم العقد');
    if (!(c.award || {}).letterNo || !(c.award || {}).date) m.push('رقم كتاب الإحالة وتاريخه');
    if (!c.title) m.push('اسم المشروع');
    if (!C.num(c.amount)) m.push('مبلغ العقد');
    if (!C.num(c.duration)) m.push('مدة العقد');
    if (!c.funding) m.push('التخصيص');
    if (!p) m.push('الطرف الثاني (اختر الشركة في «البيانات»)');
    else {
      if (!manager(p)) m.push('المدير المفوض للشركة');
      const r = reg(p); for (const [k, l] of [['unifiedId', 'رقم البطاقة الموحدة'], ['classId', 'رقم هوية التصنيف'], ['address', 'عنوان الشركة'], ['account', 'رقم حساب الشركة']]) if (!r[k]) m.push(l);
    }
    if (d.partnerId && !partner) m.push('الشريك');
    return m;
  }

  /* ---------- الكتل: { t: 'title'|'party'|'h'|'sub'|'p'|'li'|'formula'|'bullets'|'sign', ... } ---------- */
  function blocks(c, ctx) {
    const o = ctx || {}, D = deepMerge(DOC_DEFAULT, o.doc || {}), d = Object.assign({}, c.doc || {}), p = o.party || null, pt = o.partner || null;
    const { no, year } = noYear(c);
    const pen = C.num(c.penaltyPct) || D.penaltyPct, perf = C.num((c.special || {}).perfPct) || D.perfPct;
    const maint = C.num(c.maintenanceMonths) ? Math.round(C.num(c.maintenanceMonths) * 30) : D.maintDays;
    const ev = BASIS_EVENT[c.startBasis] || 'تصديق العقد';
    const dur = C.num(c.duration), amt = C.num(c.amount);
    const method = (C.METHODS || {})[c.method] || '';
    const size = c.conditions === 'sbd_small' ? 'الصغيرة' : D.worksSize;
    const is25 = c.framework === '2025', fw = is25 ? { n: '(١)', y: '٢٠٢٥', inst: 'تعليمات تنفيذ العقود العامة', acc: '(١٦)', wd: '(١٧)', annex: 'الضابطة رقم' } : { n: '(٢)', y: '٢٠١٤', inst: 'تعليمات تنفيذ العقود الحكومية', acc: '(١٩)', wd: '(٢٣)', annex: 'الضوابط رقم' };
    const stopReq = C.num(D.stopReq) || (is25 ? 30 : 7);
    const B = [], h = (n, s) => B.push({ t: 'h', n, s }), li = (n, s, lvl) => B.push({ t: 'li', n: AR(n), s, lvl: lvl || 0 });
    const P1 = D.firstParty;

    B.push({ t: 'title', s: 'عقد تنفيذ عمل رقم ( ' + AR(v(no, '      ')) + ' ) لسنة ' + AR(year), side: method });
    B.push({ t: 'party', k: 'الطرف الأول:-', s: P1.org + ' / يمثلها ' + P1.hon + ' ' + P1.name + ' / ' + P1.title + '/ إضافة لوظيفته .' });
    let second = 'شركة ' + v(companyName(p)) + ' / يمثلها السيد ' + v(manager(p)) + ' المدير المفوض إضافة لوظيفته';
    if (pt) second += ' وشريكه شركة ' + v(companyName(pt)) + ' / يمثلها السيد ' + v(manager(pt)) + ' المدير المفوض / إضافة لوظيفته';
    B.push({ t: 'party', k: 'الطرف الثاني:-', s: second + ' .' });
    B.push({ t: 'party', k: '', s: 'إستناداً إلى كتاب الإحالة المرقم ' + AR(v((c.award || {}).letterNo)) + ' في ' + v(dAr((c.award || {}).date)) + '.' });
    B.push({ t: 'party', k: '', s: 'اتفق الطرفان المتعاقدان على ما يلي:-' });

    h('البند الأول:-', 'موضوع العقد .');
    li(1, 'يلتزم الطرف الثاني بتنفيذ مشروع (' + AR(v(c.title)) + ').');
    li(2, 'حسب جدول الكميات المسعر من قبل الطرف الثاني و الذي يعتبر جزء لا يتجزأ من العقد.');

    h('البند الثاني:-', 'مدة العقد .');
    li(1, 'مدة العقد الكلية (' + (dur ? AR(dur) : DOTS) + ' يوم) ' + (dur ? words(dur) : DOTS) + ' يوم تقويمي فقط يبدأ احتسابها من تاريخ المباشرة بالعمل على ان تلتزم الشركة بالمباشرة خلال مدة( ' + AR(d.startWithin || D.startWithin) + ' أيام من تاريخ ' + ev + ') وبخلاف ذلك تتحمل كافة التبعات القانونية والتي سيتطرق لها في بنود العقد .');
    li(2, 'تقوم دائرة المهندس المقيم بتقديم تقرير في حال تأخر استلام الموقع والمباشرة مع بيان الأسباب خلال مدة( ' + AR(d.engReport || D.engReport) + ' أيام من تاريخ ' + ev + ' ).');
    li(3, 'يلتزم الطرف الثاني بتنفيذ العمل ضمن الفترة المحددة في العقد وفي حالة تأخره في انجاز العمل ضمن المدة المشار اليها أعلاه ويتحمل كافة التبعات القانونية والمالية والتي سيتطرق لها في بنود العقد ادناه.');

    h('البند الثالث:-', 'مبلغ العقد وشروط الدفع .');
    B.push({ t: 'sub', n: 'أ-', s: 'مبلغ العقد :-' });
    li(1, 'مبلغ العقد الكلي: - (' + (amt ? numAr(amt) : DOTS) + ') ' + (amt ? dinars(amt) : DOTS) + ' .');
    li(2, 'العمل مذكور ضمن خطة المحافظة / ' + AR(v(c.funding)) + ' .');
    li(3, 'تفاصيل الأسعار موضحة في جدول الكميات المسعر من قبل الطرف الثاني و المشار إليه في البند الأول أعلاه.');
    B.push({ t: 'sub', n: 'ب-', s: 'شروط الدفع:-' });
    B.push({ t: 'p', s: 'يلتزم الطرف الأول بتسديد الطرف الثاني حسب السيولة المالية التي ترد من وزارة المالية على ان يتم حسم المبالغ المدونة في ادناه:-' });
    let k = 1;
    if (c.afforest) { const a = C.num(d.afforestAmount) || D.afforestAmount; li(k++, 'يتم استقطاع مبلغ (' + numAr(a) + ') ' + dinars(a) + ' من مبلغ العقد ويخصص الى وزارة الزراعة لغرض أنجاز مشاريع التشجير في المحافظة.'); }
    li(k++, '(' + pctAr(D.taxPct) + ' %) من قيمة العقد تدفع بعد جلب براءة الذمة من دوائر الضريبة المختصة.');
    li(k++, '(' + pctAr(D.prelimPct) + ' %) من قيمة العقد تدفع عند الاستلام الاولى وجلب براءة الذمة من الضريبة.');
    li(k++, '(' + pctAr(D.finalPct) + ' %) تدفع بعد انتهاء فترة الصيانة والبالغة (' + AR(maint) + ' يوم ) والتي تبدأ من تاريخ صدور شهادة الاستلام الأولي وحصول القبول النهائي وبعد انجاز كافة إعمال الصيانة من قبل الطرف الثاني وحسب تقرير يرفع من قبل الطرفين ومصدق من المهندس المشرف.');

    h('البند الرابع :.', 'الغرامات التأخيرية.');
    li(1, 'في حال عدم أنجاز الطرف الثاني العمل وفق المدة المتفق عليها يتحمل غرامات تاخيرية وفقاً للمعادلة ادناه لاحتساب غرامة اليوم الواحد:-');
    B.push({ t: 'formula', top: 'مبلغ العقد(مبلغ لعقد الأصلي + - أي تغير في المبلغ)', bottom: 'مدة العقد الكلية (مدة العقد الأصلية + -أي تغير في المدة).', mul: 'X  ( ' + AR(pen) + '%) = غرامة اليوم الواحد' });
    li(2, 'الحد الاعلى للغرامات التاخيرية ' + AR(pen) + '% من الكلفة الكلية للعقد.');
    li(3, 'في حال تجاوز الطرف الثاني للغرامات التاخيرية ( ' + AR(pen) + '%) فيحق للطرف الأول توجيه انذار رسمي واخذ احد الإجراءات الاتية :-');
    B.push({ t: 'li', n: 'أ-', lvl: 1, s: 'في حال كان المشروع في المراحل النهائية فيتم تأليف لجان اسراع لتنفيذ العمل على حسابه وحسب ' + fw.annex + ' ' + fw.acc + ' الملحقة ب' + fw.inst + ' رقم ' + fw.n.replace(/[()]/g, '') + ' لسنة ' + fw.y + ' .' });
    B.push({ t: 'li', n: 'ب-', lvl: 1, s: 'في حال كان المشروع ليس في المراحل النهائية او تحقق احد الاسباب المنصوص عليها في ' + fw.annex + ' ' + fw.wd.replace(/[()]/g, '') + ' الملحقة فيتم التعامل مع الحالة وحسب الإجراءات المشار اليها في ' + fw.annex + ' ' + fw.wd.replace(/[()]/g, '') + ' الملحقة ب' + fw.inst + ' رقم ' + fw.n.replace(/[()]/g, '') + ' لسنة ' + fw.y + '.' });
    li(4, 'يلتزم الطرف الثاني بتقديم طلب تحريري لتمديد مدة العقد للأسباب التي تتطلب التمديد خلال مدة (' + AR(D.extendReq) + ') وبعكسه يهمل أي طلب للتمديد يقدم بعد الفترة أعلاه.');
    li(5, 'يلتزم الطرف الثاني بتقديم طلب تحريري في حال تحقق أي سبب لايقاف العمل وخلال مدة ' + AR(stopReq) + (stopReq > 10 ? ' يوماً' : ' أيام') + ' من تاريخ نشوء السبب .');

    h('البند الخامس:', 'كفالة حسن الاداء.');
    li(1, 'يلتزم الطرف الثاني بتقديم كفالة حسن الاداء عند توقيع العقد وبنسبة ' + AR(perf) + ' % من قيمة العقد صادرة من أحد البنوك المحلية المعتمدة لدى الطرف الأول داخل ضمن المنصة الالكترونية للبنك المركزي و نافذة لمدة العقد وفترة الصيانة البالغة (' + AR(maint) + ' يوم) تطلق بعد قيام الطرف الثاني باكمال كافة التزاماته على أحسن وجه واستلام العمل استلاماً نهائياً.');
    li(2, 'يلتزم الطرف الثاني بتقديم وثيقة تأمين صادرة من احدى شركات التأمين المعتمدة رسمياً.');

    h('البند السادس:', 'التزامات الطرفين.');
    B.push({ t: 'sub', n: 'أ-', s: 'التزامات الطرف الأول:-' });
    B.push({ t: 'p', b: true, s: 'بالإضافة إلى ما ورد في البنود أعلاه من التزامات على الطرف الأول فانه يلتزم بما يلي:-' });
    li(1, 'تسديد مستحقات الطرف الثاني وفقا لشروط الدفع المبينة في البند الثالث اعلاه.');
    li(2, 'يلتزم بتقديم كافة التسهيلات الممكنة وفقا للقوانين النافذة التي تساعد الطرف الثاني بإنجاز العمل وتنفيذ التزاماته');
    li(3, 'الالتزام بتنفيذ بنود العقد وعدم تعديلها إلا بموافقة الطرف الثاني إذا اقتضت الضرورة لأغراض المصلحة العامة على ان لا يؤثر ذلك على حقوق الطرف الثاني حيث تجري تسوية تلك الحقوق طبقا لمبادئ العدالة وعدم إلحاق الضرر به.');
    B.push({ t: 'sub', n: 'ب-', s: 'التزامات الطرف الثاني:-' });
    B.push({ t: 'p', b: true, s: 'بالإضافة الى ما ورد في البنود اعلاه من التزامات للطرف الثاني فانه يلتزم بما يلي:-' });
    const roads = d.roads != null ? !!d.roads : ROADS.test(c.title || '');
    const ob = [
      'يلتزم بإنهاء جميع الاعمال المحددة والمطلوبة بموجب العقد وملحقاته ضمن فترة العقد.',
      'يلتزم الطرف الثاني بعدم المطالبة بمستحقاته المالية إلا بعد توفر السيولة المالية .',
      'يلتزم بعدم تظهير حقوقه او التزاماته بموجب العقد او احالة المقاولة الى طرف ثالث او بالباطن .',
      'يلتزم بالمحافظة على نظافة موقع العمل اثناء العمل وان يقوم برفع مخلفات العمل الناتجة عن التنفيذ في الموقع خلال او بعد انجاز العمل وفي حالة فشله بذلك يحق للطرف الاول تكليف طرف ثالث لإنجاز المطلوب وعلى حساب الطرف الثاني.',
      'يلتزم بحسن سير سلوك العاملين لحسابه في الموقع وعليه استبدال اي عامل لديه اذا طلب منه الطرف الاول او من يمثله في موقع العمل ودون ان يطلب المبررات لذلك.',
      'يلتزم بعدم الافضاء للغير بأية معلومات عن العقد او اعطاء اية مستندات او بيانات او صور بأية وسيلة الى جهة اخرى.',
      'توفير دائرة المهندس المقيم مع كافة مستلزماتها مع توفير وسيلة نقل .',
      roads ? 'يلتزم الطرف الثاني باستخدام الفارشات التخصصية التي تعمل بالتحسس الليزري لفرش طبقة الحصى الخابط النهائي وكذلك طبقات الإسفلت.' : null,
      'يلتزم بتوفير المعدات والمكائن ذات المواصفات العالمية من حيث الكفاءة.',
      'يلتزم بتقديم جدول تقدم العمل خلال (' + AR(C.num((c.special || {}).programDays) || D.programDays) + ') ايام من تاريخ توقيع العقد الى الطرف الاول لغرض المصادقة علية.',
      'يلتزم الطرف الثاني بتجهيز المواد الانشائية من المقالع المجازة حصراً.',
      'يلتزم الطرف الثاني بتجديد خطاب الضمان عند انتهاء مدته لحين انتهاء فترة الصيانة المحددة بالعقد واستلام العمل بشكل نهائي.',
      'يلتزم الطرف الثاني بتشغيل ما لا يقل عن ' + AR(D.nationalLabour) + ' % من (عمال وموظفين) من العمالة الوطنية عن طريق مراكز التشغيل في بغداد والمحافظات الا في حالة اعتذار المركز عن توفير الأعداد والاختصاصات المطلوبة وبكتاب رسمي مباشر وخلال مده ٣٠ يوم من تاريخ استلام المركز الطلب.',
      'يلتزم الطرف الثاني بفترة صيانة لمدة (' + AR(maint) + ' يوم)تبدأ من تاريخ الاستلام الاولي بموجب محضر رسمي بين الطرفين يلتزم بموجبها الطرف الثاني بإنجاز اي ملاحظات يبديها الطرف الاول خلال هذه الفترة.',
      'يلتزم الطرف الثاني بتصديق العقد ودفع الرسوم خلال ' + (D.ratifyDays === 3 ? 'ثلاثة' : AR(D.ratifyDays)) + ' أيام من تاريخ توقيع الطرف الأول .'
    ].concat((d.extraObligations || '').split('\n').map(s => s.trim()).filter(Boolean)).filter(Boolean);
    ob.forEach((s, i) => li(i + 1, s));
    B.push({ t: 'p', b: true, s: 'يلتزم بوضع كافة علامات الدلالة القياسية والصور التوضيحية للمشروع والمتضمنة المعلومات التالية.' });
    B.push({ t: 'bullets', items: ['اسم المشروع', 'اسم الجهة المنفذة', 'المهندس المقيم', 'المكتب الاستشاري', 'مدة التنفيذ', 'تاريخ المباشرة', 'كلفة العمل'] });

    h('البند السابع:', 'الضرائب والرسوم.');
    li(1, 'يلتزم الطرف الثاني بدفع نسبة الرسم الهندسي البالغ( ' + D.engFee + ') من قيمة العقد.');
    li(2, 'يلتزم الطرف الثاني بدفع رسم الطابع البالغ( ' + D.stampFee + ') من قيمة العقد.');
    li(3, 'يلتزم الطرف الثاني بتسديد الرسم العدلي البالغ (' + numAr(D.judicialFee) + ') ' + words(D.judicialFee) + ' دينار.');
    li(4, 'يلتزم الطرف الثاني بتسديد رسم طابع الحملة الوطنية لبناء المدارس ورياض الأطفال البالغ ( ' + numAr(D.schoolsFee) + ' ) ' + words(D.schoolsFee) + ' دينار .');
    li(5, 'يلتزم الطرف الثاني بتحمل كافة الرسوم والمصاريف الناتجة عن تنفيذ العقد المذكورة منها أعلاه والتي لم تذكر.');
    li(6, 'يلتزم الطرف الثاني بدفع رسوم ارشفة العقد الالكترونية و البالغة ' + numAr(D.archiveFee) + ' .');
    li(7, 'أي رسوم أخرى تفرض لاحقاً بموجب القوانين العراقية .');

    h('البند الثامن :', 'القوة القاهرة');
    li(1, 'في حالة تعرض أحد الطرفين او كليهما للظروف القاهرة المنصوص عليها في الشروط العامة والتي تقع خارج أرادة الطرفين فان العقد (يتوقف وقتيا) يلزم طرفي العقد بتنفيذ التزاماتهما حال زوال تلك الظروف وتعتبر مدة التوقف مدة إضافية للعقد مع ملاحظة عدم اعتبار الظروف الحالية التي يمر بها القطر والمحافظة ظرفا استثنائيا .');
    li(2, 'إذا استمرت تلك الظروف لمدة تزيد عن (٩٠يوم) يمكن لطرفي العقد الاتفاق على الاستمرار بتنفيذه او فسخه تلقائيا ومن ثم تتم اجراءات التسوية الرضائية التي تضمن حقوقه والتزامات كل منهما وفقا لشروطه.');

    h('البند التاسع :', 'الخلافات.');
    B.push({ t: 'p', s: 'في حالة حصول خلاف بين طرفي العقد يتم تسويته بالطرق التالي:' });
    li(1, 'بالتوافق (وديا) ويكون من خلال تشكيل لجنة مشتركة بين طرفي النزاع المتمثلين بجهة التعاقد والمتعاقد معها وفق احكام القانون والتعليمات المعنية وبنود العقد ويعد محضر بذلك الاتفاق بين الطرفين يصادق علية من قبل رئيس جهة التعاقد.');
    li(2, 'في حاله عدم التوصل لاتفاق ودي يكون اللجوء الى التحكيم الدولي ويكون وفق ما يلي :');
    B.push({ t: 'li', n: 'أ-', lvl: 1, s: 'القانون العراقي هو القانون الواجب التطبيق .' });
    B.push({ t: 'li', n: 'ب-', lvl: 1, s: 'تكون اللغة العربية هي لغة التحكيم .' });
    B.push({ t: 'li', n: 'ت-', lvl: 1, s: 'يكون ( المركز العراقي للتحكيم الدولي ) هو مكان التحكيم .' });
    li(3, 'في حالة عدم الاتفاق على تسوية الخلاف بالطريقتين (١_٢) يحق لأي من الطرفين اللجوء الى المحاكم المختصة ويكون القانون العراقي هو القانون واجب التطبيق وتكون محاكم مدينة الرمادي صاحبة الولاية .');
    li(4, 'لا يحق لطرفي العقد فسخ العقد بإرادته المنفردة بدون الرجوع الى الطرف الثاني كما يحق للطرف الأول فسخ العقد في الحالات التالية :-');
    B.push({ t: 'li', n: 'أ-', lvl: 1, s: 'عنده استحالة تنفيذ المشروع على ان لا تعود أسبابه الى الطرف الثاني .' });
    B.push({ t: 'li', n: 'ب-', lvl: 1, s: 'المصلحة العامة .' });

    h('البند العاشر:', 'أحكام عامة.');
    li(1, 'يتعهد اطراف العقد بتنفيذه وفق القوانين و التعليمات العراقية .');
    li(2, 'يخضع تنفيذ العقد للشروط الوثيقة القياسية للأشغال (' + size + ')الصادرة من وزارة التخطيط و' + fw.inst + ' المرقمة ' + fw.n + ' لسنة ' + fw.y + ' والقانون المدني العراقي رقم (٤٠) لسنة ١٩٥١ وتعتبر جزء لا يتجزأ من العقد في كل ما لم يرد به نص.');
    li(3, 'يخضع الطرف الثاني للاستقطاعات الصادرة حاليا او التي تصدر لاحقا بموجب التعليمات والقوانين النافذة طيلة فترة نفاذية العقد وفترة الصيانة.');
    li(4, 'يعتبر الاخلال باي بند من بنود العقد اخلال بجميع بنوده.');
    li(5, 'يتم تحصيل المبالغ المترتبة بذمة الطرف الثاني جراء تنفيذ العقد وفقا لقانون تحصيل الديون الحكومية المرقم (٥٦) لسنة ١٩٧٧ المعدل او اي قانون يحل محلة.');
    li(6, 'تعتبر المراسلات الجارية بين الطرفين بعد ابرام العقد إذا حصلت موافقة الطرفين عليها جزء لا يتجزأ من العقد.');
    li(7, 'يعتبر العنوان المدون في هذا العقد والبريد الالكتروني للطرف الثاني عنوانا دائما ترسل عليه جميع المكاتبات و الإخطارات والانذارات المتعلقة بهذا العقد وعلية اخبار الطرف الاول تحريريا وبشكل رسمي او في لوحة الإعلانات في مبنى ديوان المحافظة/ قسم العقود او القسم القانوني باي تغيير في هذا العنوان وكذلك عند تغيير الشخص الذي يمثله.');
    li(8, 'تعتبر النسخة الاصلية من هذا العقد الموقعة بين الطرفين باللغة العربية المحفوظة لدى الطرف الاول هي المعول عليها عند الاختلاف مع النسخ الأخرى.');
    li(9, 'رقم حساب الطرف الأول (' + D.firstAccount + ') ورقم حساب الطرف الثاني (' + AR(v(reg(p).account)) + (reg(p).bank ? ' ' + reg(p).bank : '') + ')');
    li(10, 'الموقع الالكتروني لديوان محافظة الانبار (' + D.website + ') وايميل قسم العقود (' + D.email + ').');

    h('البند الحادي عشر :', 'سريان العقد.');
    li(1, 'يدخل العقد حيز التنفيذ من تاريخ المصادقة عليه.');
    li(2, 'تم توقيع العقد في ديوان محافظة الانبار بتاريخ ' + (c.signDate ? dAr(c.signDate) : '  /  /' + AR(year)) + '.');

    /* التواقيع: الطرف الثاني (يمين) والطرف الأول (يسار)، ثم الشريك */
    const card = (x, agent) => {
      const r = reg(x), L = ['شركة / ' + v(companyName(x)), 'المدير المفوض/ ' + v(manager(x)), 'رقم البطاقة الموحدة / ' + AR(v(r.unifiedId)), 'رقم هوية التصنيف ' + AR(v(r.classId))];
      if (r.classIssueA) L.push('تاريخ الإصدار (أ) ' + dAr(r.classIssueA)); if (r.classIssueK) L.push('تاريخ الإصدار (ك) ' + dAr(r.classIssueK));
      if (!r.classIssueA && !r.classIssueK) L.push('تاريخ الإصدار ' + DOTS);
      L.push('جهة الإصدار/ ' + v(r.issuer, 'وزارة التخطيط'), 'عنوان الشركة / ' + v(r.address), 'عنوان المدير المفوض/ ' + v(r.managerAddress), 'ت/' + AR(v(phone(x))));
      if (agent && agent.name) L.push('وكيله / ' + agent.name + ' بموجب الوكالة', 'المرقمة / ' + AR(v(agent.poaNo)) + ' في ' + v(dAr(agent.poaDate)));
      return L;
    };
    B.push({ t: 'sign', gap: C.num(D.signGapCm), left: { head: 'الطرف الأول', lines: [P1.hon, P1.name, P1.title, c.signDate ? dAr(c.signDate) : '  /  /' + AR(year)] }, right: { head: 'الطرف الثاني', lines: card(p, d.agent) } });
    if (pt) {
      const pp = d.partnership || {};
      B.push({ t: 'p', s: 'وشريكه بموجب عقد المشاركة :-' });
      B.push({ t: 'p', s: 'العدد العمومي /' + AR(v(pp.general)) + ' / السجل /' + AR(v(pp.record)) + ' في ' + v(dAr(pp.date)) + ' الصادر من دائرة ' + v(pp.notary) + ' .' });
      B.push({ t: 'sign', left: { head: '', lines: D.signOfficer ? ['', D.signOfficer, D.signOfficerTitle] : [] }, right: { head: '', lines: card(pt, d.partnerAgent) } });
    } else if (D.signOfficer) B.push({ t: 'sign', left: { head: '', lines: [D.signOfficer, D.signOfficerTitle] }, right: { head: '', lines: [] } });
    return o.raw ? B : applyClauses(B, d.cl);
  }

  /* ---------- بنود العقد: حذف بند أو فقرة، تعديل نص فقرة، إضافة فقرة أو بند جديد، ثم إعادة الترقيم ----------
     c.doc.cl = { off: ['g5', 'g6:3'], txt: { 'g2:1': 'نص' }, more: { g6: ['فقرة'] }, add: [{ id, after: 'g10'|'start'|'end', title, items: [] }] }
     المفاتيح ثابتة بترتيب النموذج: g<رقم البند الأصلي>:<رقم الفقرة فيه> */
  const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر',
    'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون', 'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون'];
  const ordOf = i => ORD[i] || AR(i + 1);
  const ORD_RX = new RegExp('البند\\s+(' + ORD.slice().sort((a, b) => b.length - a.length).join('|') + ')', 'g');
  const isChild = b => (b.t === 'li' && b.lvl) || b.t === 'formula';
  function clauseParts(B) {
    const pre = [], cl = [], post = []; let cur = null, it = null;
    for (const b of B) {
      if (b.t === 'sign' || post.length) { post.push(b); continue; }
      if (b.t === 'h') { cur = { key: 'g' + (cl.length + 1), h: b, items: [] }; cl.push(cur); it = null; continue; }
      if (!cur) { pre.push(b); continue; }
      if (isChild(b) && it) it.blocks.push(b); else { it = { key: cur.key + ':' + (cur.items.length + 1), blocks: [b] }; cur.items.push(it); }
    }
    return { pre, cl, post };
  }
  const itemText = b => b.t === 'bullets' ? b.items.join('، ') : b.t === 'sub' ? b.n + ' ' + b.s : b.s || '';
  const clean = s => String(s || '').trim();
  function clauseSeq(P, o) {
    const add = (o.add || []).filter(a => a && a.id), known = new Set(P.cl.map(c => c.key)), seq = [];
    const mk = a => ({ key: a.id, added: true, title: clean(a.title), items: (a.items || []).map(clean).filter(Boolean).map((s, i) => ({ key: a.id + ':' + (i + 1), blocks: [{ t: 'li', n: '', s }] })) });
    const after = k => add.filter(a => (a.after || 'end') === k).forEach(a => seq.push(mk(a)));
    after('start'); P.cl.forEach(c => { seq.push(c); after(c.key); });
    add.filter(a => a.after !== 'start' && a.after !== 'end' && !known.has(a.after)).forEach(a => seq.push(mk(a))); after('end');
    return seq;
  }
  function applyClauses(B, o) {
    o = o || {}; const off = new Set(o.off || []), txt = o.txt || {}, more = o.more || {};
    if (!off.size && !Object.keys(txt).length && !Object.values(more).some(a => a && a.length) && !(o.add || []).length) return B;
    const P = clauseParts(B), keep = clauseSeq(P, o).filter(c => !off.has(c.key)), map = {}, out = P.pre.slice();
    keep.forEach((c, i) => { if (!c.added) { const m = /^البند\s+(.+?)\s*[:.\-]/.exec(c.h.n); if (m) map[m[1].trim()] = ordOf(i); } });
    const ref = s => String(s).replace(ORD_RX, (m, w) => map[w] && map[w] !== w ? 'البند ' + map[w] : m);
    keep.forEach((c, i) => {
      const suf = c.added ? ':-' : (/(\s*[:.\-]+[.\-]*)\s*$/.exec(c.h.n) || [, ':-'])[1];
      out.push({ t: 'h', n: 'البند ' + ordOf(i) + suf, s: c.added ? c.title : c.h.s, key: c.key });
      const items = c.items.filter(it => !off.has(it.key)).map(it => {
        const bl = it.blocks.map(b => Object.assign({}, b)), t = txt[it.key];
        if (t != null && clean(t) !== '' && bl[0].t !== 'bullets' && bl[0].t !== 'formula') bl[0].s = clean(t);
        return bl;
      });
      (more[c.key] || []).map(clean).filter(Boolean).forEach(s => items.push([{ t: 'li', n: '', s }]));
      let k = 1;
      items.forEach(bl => bl.forEach(b => {
        if (b.t === 'sub') k = 1;
        if (b.t === 'li' && !b.lvl) b.n = AR(k++);
        if (b.s && (b.t === 'li' || b.t === 'p')) b.s = ref(b.s);
        out.push(b);
      }));
    });
    return out.concat(P.post);
  }
  /* هيكل البنود للمحرر: البنود المولَّدة والمضافة بفقراتها ونصوصها (قبل الحذف) */
  function clauseOutline(c, ctx) {
    const o = (c.doc || {}).cl || {}, P = clauseParts(blocks(c, Object.assign({}, ctx, { raw: true }))), off = new Set(o.off || []), txt = o.txt || {};
    return clauseSeq(P, o).map(cl => ({
      key: cl.key, added: !!cl.added, n: cl.added ? '' : cl.h.n, title: cl.added ? cl.title : cl.h.s, off: off.has(cl.key),
      items: cl.items.map(it => ({ key: it.key, text: cl.added ? it.blocks[0].s : itemText(it.blocks[0]), kids: it.blocks.length - 1, off: off.has(it.key),
        edited: txt[it.key] != null && clean(txt[it.key]) !== '', editable: !cl.added && !['bullets', 'formula'].includes(it.blocks[0].t), now: txt[it.key] })),
      more: cl.added ? [] : (o.more || {})[cl.key] || []
    }));
  }
  /* بنود جاهزة من نماذج عقود ديوان المحافظة (عقد البناية - إطار ٢٠٢٥): تُضاف ثم تُعدَّل نصوصها */
  const CLAUSE_LIB = [
    { id: 'maint', title: 'فترة الصيانة.', items: [
      'فترة صيانة المشروع (٣٦٥) ثلاثمائة وخمسة وستون يوماً تقويمياً تبدأ من تاريخ الاستلام الأولي للمشروع المثبت أصولياً. ويلتزم الطرف الثاني بإزالة العيوب وإكمال النواقص خلال هذه الفترة وفق إجراءات المادة (٣٣) من تعليمات تنفيذ العقود الحكومية العامة رقم (١) لسنة ٢٠٢٥ وصولاً إلى إصدار شهادة القبول النهائي وفق المادة (٣٤) منها.',
      'تتخذ جهة التعاقد إجراءات إصدار شهادة التسلم الأولي عند إنجاز الأعمال بصورة أساسية وفق المادة (٣٢) وتصدر شهادة القبول النهائي بعد استكمال أعمال الصيانة والالتزامات التي تستلزمها المادة (٣٤). وتسري آثار الشهادة والاستثناءات المنصوص عليها في المادة (٣٤-خامساً) بما فيها الاحتيال أو الغش أو الإخفاء المتعمد والعيوب التي لا يمكن كشفها بالفحص المعقول والأخطاء الحسابية.'] },
    { id: 'admin', title: 'التحميلات الإدارية.', items: [
      'يتحمل الطرف الثاني التحميلات الإدارية إذا قام الطرف الأول بتنفيذ أي التزام ثابت بذمة الطرف الثاني بموجب هذا العقد وعلى حسابه وبنسبة (٢٠%) من كلفة تنفيذ ذلك الالتزام دون الإخلال بمسؤولية الطرف الثاني وذلك بحسب الضابط رقم (١٦) الملحق بتعليمات تنفيذ العقود الحكومية العامة رقم (١) لسنة ٢٠٢٥ وبعد توثيق الإجراءات والكلفة.'] },
    { id: 'force', title: 'القوة القاهرة.', items: [
      'تُطبق أحكام القوة القاهرة الواردة في الشروط العامة للعقد المعتمدة في الوثيقة القياسية. ولا تُعد الظروف العامة السائدة في البلد بحد ذاتها قوة قاهرة إلا عند تحقق شروطها وأثرها الفعلي في تنفيذ الالتزام محل البحث.'] },
    { id: 'taxes', title: 'الضرائب والرسوم.', items: [
      'يخضع هذا العقد للرسوم والضرائب المفروضة عليه وأية رسوم أخرى تفرض لاحقاً بموجب التشريعات العراقية النافذة على أن تُستوفى ضمن الحدود والآليات المقررة.'] },
    { id: 'effect', title: 'نفاذية العقد.', items: [
      'تم تحرير هذا العقد وتوقيعه من قبل طرفيه في ديوان محافظة الأنبار بتاريخ (     /     /     ) بعد استيفاء الرسوم القانونية المقررة وجرت المصادقة القانونية عليه أصولياً في التاريخ ذاته من قبل التشكيل القانوني في ديوان محافظة الانبار المخوّل بصلاحية الكاتب العدل وفقاً للتشريعات والتعليمات والضوابط النافذة ويُعد هذا العقد نافذاً بجميع بنوده وأحكامه اعتباراً من التاريخ المشار إليه أعلاه على أن يبدأ احتساب مدة تنفيذ الأعمال من تاريخ المباشرة المثبت أصولياً وفقاً لأحكام البند الثاني من هذا العقد.'] }
  ];

  /* ---------- HTML (المعاينة والطباعة) ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function blockHtml(b) {
    switch (b.t) {
      case 'title': return '<div class="cd-title"><span>' + esc(b.s) + '</span><span class="cd-side">' + esc(b.side) + '</span></div>';
      case 'party': return '<p class="cd-party">' + (b.k ? '<b>' + esc(b.k) + '</b> ' : '') + esc(b.s) + '</p>';
      case 'h': return '<h3 class="cd-h"><span>' + esc(b.n) + '</span> ' + esc(b.s) + '</h3>';
      case 'sub': return '<h4 class="cd-sub">' + esc(b.n) + ' <u>' + esc(b.s) + '</u></h4>';
      case 'p': return '<p class="cd-p' + (b.b ? ' b' : '') + '">' + esc(b.s) + '</p>';
      case 'li': return '<p class="cd-li l' + (b.lvl || 0) + '"><span class="n">' + esc(b.n) + (/-$/.test(b.n) ? '' : '-') + '</span>' + esc(b.s) + '</p>';
      case 'formula': return '<div class="cd-formula"><div class="fr"><div>' + esc(b.top) + '</div><div class="bar">' + esc(b.bottom) + '</div></div><div class="mul">' + esc(b.mul) + '</div></div>';
      case 'bullets': return '<ul class="cd-bul">' + b.items.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
      case 'sign': return '<div class="cd-sign"' + (b.gap ? ' style="margin-block-start:' + b.gap + 'cm"' : '') + '><div class="r">' + (b.right.head ? '<b>' + esc(b.right.head) + '</b>' : '') + b.right.lines.map(x => '<div>' + esc(x) + '</div>').join('') + '</div><div class="l">' + (b.left.head ? '<b>' + esc(b.left.head) + '</b>' : '') + b.left.lines.map((x, i) => '<div class="' + (i < 3 ? 'big' : '') + '">' + esc(x) + '</div>').join('') + '</div></div>';
    }
    return '';
  }

  /* ---------- Word (docx) دون مكتبات: ملف zip مخزَّن (بلا ضغط) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const utf8 = s => (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s) : Uint8Array.from(Buffer.from(s, 'utf8')));
  function zip(files) {
    const parts = [], cen = []; let off = 0;
    for (const [name, text] of files) {
      const nb = utf8(name), data = typeof text === 'string' ? utf8(text) : text, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
      parts.push(new Uint8Array(h.buffer), nb, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + data.length;
    }
    const csize = cen.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    const all = parts.concat(cen, [new Uint8Array(e.buffer)]), out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of all) { out.set(x, p); p += x.length; }
    return out;
  }
  const X = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const FONT = 'Simplified Arabic', HFONT = 'PT Bold Heading';
  const run = (t, o) => { o = o || {}; const f = o.font || FONT; return '<w:r><w:rPr><w:rFonts w:ascii="' + f + '" w:hAnsi="' + f + '" w:cs="' + f + '"/>' + (o.b ? '<w:b/><w:bCs/>' : '') + (o.u ? '<w:u w:val="single"/>' : '') + '<w:sz w:val="' + (o.sz || 26) + '"/><w:szCs w:val="' + (o.sz || 26) + '"/><w:rtl/></w:rPr><w:t xml:space="preserve">' + X(t) + '</w:t></w:r>'; };
  const para = (runs, o) => { o = o || {}; return '<w:p><w:pPr><w:bidi/>' + (o.keep ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 40 : o.after) + '" w:line="' + (o.line || 300) + '" w:lineRule="auto"/>' + (o.ind ? '<w:ind w:right="' + o.ind + '" w:hanging="' + (o.hang || 0) + '"/>' : '') + '<w:jc w:val="' + (o.jc || 'both') + '"/></w:pPr>' + runs + '</w:p>'; };
  const cell = (w, inner) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/></w:tcPr>' + inner + '</w:tc>';
  function blockDocx(b) {
    switch (b.t) {
      case 'title': return '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="9600" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="6600"/><w:gridCol w:w="3000"/></w:tblGrid><w:tr>' +
        cell(6600, para(run(b.s, { font: HFONT, sz: 30 }), { jc: 'center' })) + cell(3000, para(run(b.side, { font: HFONT, sz: 28 }), { jc: 'left' })) + '</w:tr></w:tbl>';
      case 'party': return para((b.k ? run(b.k + ' ', { font: HFONT, sz: 28, u: true }) : '') + run(b.s, { font: HFONT, sz: 26 }), { after: 60 });
      case 'h': return para(run(b.n + ' ', { font: HFONT, sz: 28 }) + run(b.s, { font: HFONT, sz: 28, u: true }), { before: 140, keep: true });
      case 'sub': return para(run(b.n + ' ', { font: HFONT, sz: 26 }) + run(b.s, { font: HFONT, sz: 26, u: true }), { ind: 300, keep: true });
      case 'p': return para(run(b.s, { b: !!b.b }));
      case 'li': return para(run(b.n + (/-$/.test(b.n) ? ' ' : '- '), { b: true }) + run(b.s), { ind: b.lvl ? 900 : 400, hang: 360 });
      case 'formula': return para(run(b.top, { sz: 22 }), { jc: 'center', after: 0 }) + para(run('ــــــــــــــــــــــــــــــــــــــــــــــــ   ' + b.mul, { sz: 22 }), { jc: 'center', after: 0 }) + para(run(b.bottom, { sz: 22 }), { jc: 'center' });
      case 'bullets': return b.items.map(x => para(run('•  ' + x, { b: true }), { ind: 1800, after: 0 })).join('');
      case 'sign': return (b.gap ? '<w:p><w:pPr><w:spacing w:before="' + Math.round(b.gap * 567) + '" w:after="0"/></w:pPr></w:p>' : '') + '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="9600" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="5200"/><w:gridCol w:w="4400"/></w:tblGrid><w:tr>' +
        cell(5200, (b.right.head ? para(run(b.right.head, { font: HFONT, sz: 30, u: true }), { jc: 'center' }) : '') + (b.right.lines.map(x => para(run(x, { b: true, sz: 24 }), { jc: 'center', after: 0 })).join('') || para(''))) +
        cell(4400, (b.left.head ? para(run(b.left.head, { font: HFONT, sz: 30, u: true }), { jc: 'center', before: 400 }) : '') + (b.left.lines.map((x, i) => para(run(x, { font: i < 3 ? HFONT : FONT, sz: i < 3 ? 30 : 24, b: i >= 3 }), { jc: 'center', after: 60 })).join('') || para(''))) + '</w:tr></w:tbl>';
    }
    return '';
  }
  function docx(B) {
    const body = B.map(blockDocx).join('');
    const sect = '<w:sectPr><w:footerReference w:type="default" r:id="rIdF"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/>' +
      '<w:pgBorders w:offsetFrom="page"><w:top w:val="double" w:sz="12" w:space="24" w:color="333333"/><w:left w:val="double" w:sz="12" w:space="24" w:color="333333"/><w:bottom w:val="double" w:sz="12" w:space="24" w:color="333333"/><w:right w:val="double" w:sz="12" w:space="24" w:color="333333"/></w:pgBorders><w:bidi/></w:sectPr>';
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    const fld = c => '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ' + c + ' </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>';
    const footer = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr>' + run('(صفحة ', { b: true, sz: 22 }) + fld('PAGE \\* ArabicDash') + run(' من ', { b: true, sz: 22 }) + fld('NUMPAGES') + run(')', { b: true, sz: 22 }) + '</w:p></w:ftr>';
    return zip([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
      ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>'],
      ['word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + body + sect + '</w:body></w:document>'],
      ['word/footer1.xml', footer]
    ]);
  }

  /* ---------- كتب قسم العقود وأوامره الإدارية (من كتب صادرة من القسم): تُفتح في نافذة المخاطبات بترويسة القسم ----------
     f: حقول النافذة (أرقام الكتب وتواريخها)، وما لم يُكتب يبقى نقاطاً. التوقيع افتراضاً للمحافظ (الطرف الأول) ويُغيَّر في النافذة. */
  const METHOD_PHRASE = { open: 'المناقصة العامة', limited: 'المناقصة المحدودة', direct_inv: 'الدعوة المباشرة', direct: 'التعاقد المباشر' };
  /* «الفيحاء للمقاولات العامة» ← «(الفيحاء) للمقاولات العامة» كما تُكتب في كتب القسم */
  function coParen(x) {
    const n = companyName(x); if (!n) return '( ' + DOTS + ' )';
    const m = /^(.+?)\s+(لل\S+.*)$/.exec(n); return m ? '(' + m[1] + ') ' + m[2] : '(' + n + ')';
  }
  const ref = (no, date) => AR(v(no)) + ' في ' + v(dAr(date));
  const ctRef = c => '(' + AR(v(noYear(c).no)) + (c.signDate ? ' في ' + dAr(c.signDate) : '') + ')';
  const signOf = (D, f) => ({ hon: f.signHon != null ? f.signHon : D.firstParty.hon, name: f.signName || D.firstParty.name, title: f.signTitle || D.firstParty.title });
  const ccL = a => a.filter(Boolean);
  const CC_OK = ' / للتفضل بالاطلاع ... مع التقدير.';
  /* إعلان مناقصة عامة (من إعلان صادر من القسم: رقم ٣٢ لسنة ٢٠٢٦ / تجهيز). صيغة الإعلان تتبع صيغة العقد:
     التجهيز بنصه، والأشغال والخدمات بالألفاظ المقابلة (تنفيذ/المقاول، الخدمات/مقدم الخدمة) */
  const TENDER_KIND = {
    supply: { noun: 'تجهيز', title: 'تجهيز', intro: 'لتجهيز المواد المبينة تفاصيلها', doc: 'الوثيقة القياسية الخاصة بتجهيز السلع', durCol: 'مدة التجهيز', nature: 'التجهيز', cap: 'للتجهيز والنقل والتداول الآمن للمواد', tech: 'المواد المطلوب تجهيزها', run: 'يتم التجهيز وفق البرنامج الزمني المعتمد' },
    works: { noun: 'تنفيذ', title: 'تنفيذ', intro: 'لتنفيذ المشروع المبين تفاصيله', doc: 'الوثيقة القياسية لتنفيذ الأشغال', durCol: 'مدة التنفيذ', nature: 'الأعمال', cap: 'لتنفيذ الأعمال', tech: 'الأعمال المطلوب تنفيذها', run: 'يتم التنفيذ وفق المنهاج الزمني المعتمد' },
    services: { noun: 'خدمات', title: 'خدمات', intro: 'لتقديم الخدمات المبينة تفاصيلها', doc: 'الوثيقة القياسية الخاصة بالخدمات', durCol: 'مدة العقد', nature: 'الخدمات', cap: 'لتقديم الخدمات', tech: 'الخدمات المطلوبة', run: 'تُقدَّم الخدمات وفق البرنامج الزمني المعتمد' }
  };
  const kindKey = c => c.type === 'supply' ? 'supply' : (c.type === 'works' || !c.type) ? 'works' : 'services';
  const TECH_DEFAULT = {
    supply: ['بيان تفصيلي بالمواد المعروضة ومواصفاتها الفنية وكمياتها ومناشئها وأسماء الشركات المصنعة بما يتوافق مع جدول الكميات والمواصفات الفنية المعتمدة.',
      'تقديم الكتالوغات والنشرات الفنية وشهادات التحليل والمطابقة الصادرة عن الشركات المصنعة أو الجهات المختصة بما يؤيد مطابقة المواد للمواصفات القياسية المطلوبة.',
      'تقديم برنامج زمني للتجهيز يوضح مراحل توريد المواد وتسليمها ضمن المدة التعاقدية.',
      'بيان الإمكانات الفنية والتخصصية واللوجستية اللازمة لتنفيذ أعمال التجهيز والنقل والتحميل والتفريغ وفق متطلبات السلامة المهنية والبيئية والتشريعات النافذة.',
      'تقديم نشرات بيانات السلامة للمواد مع بيان مدة صلاحيتها وظروف خزنها ونقلها.',
      'تقديم جدول مطابقة فنية لكافة فقرات جدول الكميات مع بيان أي انحراف أو اختلاف عن المواصفات المطلوبة بصورة صريحة.',
      'تقديم تعهد بالالتزام بتقديم شهادات الجودة والتحليل والفحص لكل دفعة مجهزة عند التسليم بما يثبت مطابقتها للمواصفات الفنية المعتمدة.'],
    works: ['تقديم منهاج عمل (برنامج زمني) لتنفيذ الأعمال ضمن المدة التعاقدية.',
      'بيان الملاك الهندسي والفني المخصص للمشروع معززاً بالشهادات والخبرات.',
      'بيان الآليات والمعدات المخصصة للمشروع معززاً بما يثبت الملكية أو الاستئجار.',
      'بيان طريقة تنفيذ الأعمال وخطة السلامة المهنية والبيئية.',
      'تقديم جدول مطابقة فنية لكافة فقرات جدول الكميات مع بيان أي انحراف أو اختلاف عن المواصفات المطلوبة بصورة صريحة.'],
    services: ['بيان تفصيلي بالخدمات المعروضة وطريقة تقديمها بما يتوافق مع جدول الكميات والمواصفات الفنية المعتمدة.',
      'بيان الملاك والإمكانات الفنية واللوجستية المخصصة لتقديم الخدمات.',
      'تقديم برنامج زمني لتقديم الخدمات ضمن المدة التعاقدية.',
      'تقديم جدول مطابقة فنية لكافة فقرات جدول الكميات مع بيان أي انحراف أو اختلاف عن المواصفات المطلوبة بصورة صريحة.']
  };
  const EXTRA_DEFAULT = (k, c) => k === 'supply' ? [
    'يلتزم المجهز بتقديم شهادة المنشأ والقائمة التجارية للمواد المستوردة مصادقاً عليهما أصولياً وفق التشريعات النافذة فضلاً عن شهادات الجودة والفحص والتحليل المطلوبة.',
    'تخضع المواد المجهزة للفحوصات الفنية والمختبرية وفق المواصفات المعتمدة في جدول الكميات ولا تعد مستلمة نهائياً إلا بعد ثبوت مطابقتها واستكمال إجراءات الاستلام الأصولية.',
    'يلتزم المجهز باستبدال المواد المرفوضة أو غير المطابقة للمواصفات الفنية وعلى نفقته الخاصة وفق شروط العقد.',
    'يلتزم المجهز بتسليم المواد إلى ' + (c.beneficiary ? 'مخازن ' + c.beneficiary : 'المخازن') + ' أو المواقع المحددة في وثائق المناقصة وتكون الأسعار شاملة أجور النقل والتحميل والتفريغ والفحوصات والصيانة المطلوبة بحسب كل فقرة.',
    'يلتزم المجهز بمتطلبات السلامة المهنية والبيئية أثناء النقل والتداول والتجهيز والتسليم وتوفير العبوات المناسبة المثبت عليها بيانات المنشأ والتحذيرات وتواريخ الإنتاج والصلاحية بحسب طبيعة المادة.'] : [];
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الاربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const dayDate = s => { const d = C.parseD(s); return d ? 'يوم (' + DAYS[d.getUTCDay()] + ') الموافق ' + dAr(s) : 'يوم ( ' + DOTS + ' ) الموافق ' + DOTS; };
  const tenderDefaults = c => { const k = kindKey(c), T = c.tender || {}, TI = C.tenderInfo ? C.tenderInfo(c) : {}; return { tenderNo: T.no || (c.award || {}).tenderNo || '', estimate: T.estimate || '', closeDate: T.closeDate || '', year: String(new Date().getFullYear()), finPct: '60', simPct: '30', bidPct: '1', confPlace: 'قاعة دار الضيافة', docsPrice: '250000', validity: '120', framework: c.framework || '2025', similar: c.title || '',
    ...(TI.bondPct ? { bidPct: String(Math.round(TI.bondPct * 100) / 100) } : {}), ...(T.validityDays ? { validity: String(T.validityDays) } : {}),
    tech: TECH_DEFAULT[k].join('\n'), extra: EXTRA_DEFAULT(k, c).join('\n'), attach: 'جدول كميات.\n' + TENDER_KIND[k].doc + '.\nقرص CD.' }; };
  const nl = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
  function tenderLetter(c, D, f) {
    const kk = kindKey(c), K = TENDER_KIND[kk];
    const est = C.num(f.estimate) || C.num(c.amount), pct = (x, d) => est ? Math.round(est * (x === '' || x == null ? d : C.num(x)) / 100) : 0;
    const fw = String(f.framework || c.framework || '2025') === '2014' ? ['٢', '٢٠١٤'] : ['١', '٢٠٢٥'];
    const year = AR(f.year || String(new Date().getFullYear())), dur = C.num(c.duration);
    const price = C.num(f.docsPrice) || D.archiveFee, perf = C.num((c.special || {}).perfPct) || D.perfPct;
    const U = t => '{_:' + t + '}';
    const legalB = f.legalB || (kk === 'works'
      ? 'تقديم هوية تصنيف شركات المقاولات نافذة صادرة من وزارة التخطيط بالدرجة والاختصاص المحددين في وثائق المناقصة وأوليات تأسيس الشركة مصدقة أصولياً لعام ' + year + ' وكتاب عدم ممانعة من الاشتراك في المناقصة أو هوية ضريبية نافذة صادرة من الهيئة العامة للضرائب.'
      : 'تقديم هوية غرفة التجارة نافذة المفعول وأوليات تأسيس الشركة مصدقة أصولياً لعام ' + year + ' على أن يكون نشاطها متوافقاً مع طبيعة ' + K.nature + ' وكتاب عدم ممانعة من الاشتراك في المناقصة أو هوية ضريبية نافذة صادرة من الهيئة العامة للضرائب والإجازات والموافقات اللازمة بحسب التشريعات النافذة.');
    const legal = ['التأمينات الأولية: تقديم صك مصدق أو خطاب ضمان مصرفي بالمبلغ المؤشر إزاء المشروع معنون إلى ديوان محافظة الأنبار – قسم الشؤون المالية نافذ للمدة المحددة في وثائق المناقصة بما يتوافق مع نفاذية العطاء والتعليمات النافذة.',
      legalB,
      'في حالة اشتراك أكثر من مناقص في تقديم عطاء واحد تكون مسؤوليتهم تضامنية تكافلية ويقدم اتفاق أولي على الشراكة موقع من أطرافها معزز بتعهد بعدم التنازل أو الانسحاب في حال رسو المناقصة عليهم ويقدم عقد المشاركة مصادقاً عليه أصولياً وفق المدد والإجراءات المحددة في الوثيقة القياسية والتعليمات النافذة.',
      'لا يجوز لمقدم العطاء الاشتراك بأكثر من عطاء في المناقصة الواحدة وتطبق أحكام تضارب المصالح وفق التعليمات والوثيقة القياسية.',
      'لا يجوز تكرار اسم الشريك نفسه في العطاءات المقدمة وتستبعد جميع تلك العطاءات.',
      'لا يجوز لمنتسبي دوائر الدولة والقطاع العام الاشتراك في المناقصات بصورة مباشرة أو غير مباشرة.',
      'يتم تثبيت توقيع المدير المفوض وعبارة طبق الأصل على كافة الوثائق المصورة المرفقة مع العطاء.',
      'على مقدم العطاء تثبيت عنوانه بشكل كامل مع ذكر وسيلة تواصل (بريد إلكتروني ورقم هاتف) وإشعار قسم العقود في حال حصول أي تغيير على العنوان خلال (٧ أيام).'];
    const instr = [
      'نسخ العطاء الواجب تقديمها: نسخة أصلية + نسخة مصورة طبق الأصل تتضمن كافة محتويات النسخة الأصلية مثبتاً عليها ختم الشركة وتوقيع المدير المفوض.',
      'فترة نفاذية العطاء: - تكون العطاءات نافذة لمدة (' + AR(C.num(f.validity) || 120) + ' يوم) من تاريخ غلق المناقصة.',
      'ثمن شراء وثائق المناقصة: (' + numAr(price) + ') ' + words(price) + ' دينار ويلتزم مقدم العطاء بتقديم وصل شراء المناقصة الأصلي ضمن أوليات العطاء أو وصل الشراء الإلكتروني في حال شراء الوثائق من المنصة.',
      'يتحمل من ترسو عليه المناقصة أجور النشر والاعلان لأخر الإعلان في الصحف الوطنية والمنصة الالكترونية واجور ارشفة العقد الكترونياً.',
      'سيتم نشر كتاب الإحالة على المنصة الموحدة للإعلانات والمناقصات ومن خلال الموقع الالكتروني www.ITP.IQ ويعتبر هذا الموقع مكان للإعلام والتبليغ لكافة مقدمي العطاءات وتسري مدة الاعتراض على قرارات الإحالة من اليوم التالي للنشر.',
      'يتحمل من تحال له المناقصة كافة الضرائب والرسوم المفروضة بموجب القوانين النافذة.',
      'تراعى القيود المتعلقة بالعقود القائمة والتلكؤ والمنع من التعاقد وفق التعليمات والضوابط النافذة والاستثناءات المقررة فيها.',
      'الدائرة غير ملزمة بقبول أوطأ العطاءات غير المستجيبة للشروط والمعايير المعتمدة وتتم الإحالة وفق التعليمات النافذة.',
      'لا يجوز لمقدم العطاء شطب او حك أي بند من بنود وثائق المناقصة او اجراء أي تعديل عليها.',
      'يلتزم مقدم العطاء بتثبيت الأسعار في جدول الكميات رقماً وكتابةً وتعالج الأخطاء الحسابية والاختلافات وفق ' + K.doc + '.',
      'يلتزم مقدم العطاء بتسعير كافة الفقرات الواردة في جدول الكميات وتعالج الفقرات غير المسعرة وفق ' + K.doc + ' وورقة بيانات العطاء.',
      'تصادر التأمينات الأولية في الحالات المنصوص عليها في تعليمات تنفيذ العقود العامة رقم (' + fw[0] + ') لسنة ' + fw[1] + ' والضوابط الملحقة بها وتتخذ بحق مقدم العطاء الإجراءات القانونية المقررة أصولياً.',
      'تلزم الشركة التي تحال إليها المناقصة بتقديم خطاب ضمان حسن التنفيذ بنسبة (' + AR(perf) + '٪) من مبلغ الإحالة ووثائق التأمين المحددة في شروط العقد مع الرسوم المقررة قانوناً.'
    ].concat(nl(f.extra != null ? f.extra : EXTRA_DEFAULT(kk, c).join('\n')), [
      K.run + ' خلال مدة العقد البالغة (' + (dur ? AR(dur) : DOTS) + ') يوماً تقويمياً.',
      'لديوان المحافظة صلاحية إلغاء المناقصة وفق الحالات والإجراءات المنصوص عليها في التعليمات والضوابط النافذة وتعالج حقوق مقدمي العطاءات والتأمينات الأولية وثمن الوثائق وفق الأحكام النافذة.',
      'للاستفسار أكثر بالإمكان التواصل عن الطريق البريد الالكتروني الخاص بقسم العقود ' + D.email + '.'
    ]);
    const tech = nl(f.tech != null && f.tech !== '' ? f.tech : TECH_DEFAULT[kk].join('\n'));
    const ab = ['أ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س'];
    const body = [
      'يعلن ديوان محافظة الانبار- قسم العقود عن مناقصة عامة ' + K.intro + ' أدناه ويلتزم مقدم العطاء بالاطلاع على كافة بنود الإعلان و' + K.doc + ' وجدول الكميات والمواصفات الفنية وتلبية كافة المتطلبات الموضوعة.',
      '[[جدول 1]]',
      '١- أن الإعلان نشر في صحيفتين رسميتين وعلى لوحة الإعلانات التابعة لقسم العقود وعلى المنصة الالكترونية الموحدة للإعلانات والمناقصات التي أطلقتها وزارة التخطيط وعلى الموقع الالكتروني لديوان محافظة الانبار (www.anbar.iq) وبإمكان مقدمي العطاءات الراغبين في شراء وثائق المناقصة مراجعة ديوان المحافظة – قسم العقود – شعبة المناقصات لغرض شراء وثائق العطاء ورقياً وكما بالإمكان شراؤها الكترونياً عبر المنصة الالكترونية من خلال زيارة الرابط الالكتروني للمنصة www.ITP.IQ .',
      '٢- تاريخ انعقاد المؤتمر الخاص بالإجابة عن استفسارات المشتركين في المناقصة في ديوان محافظة الأنبار – ' + v(f.confPlace, 'قاعة دار الضيافة') + ' ' + dayDate(f.confDate) + '.',
      '٣- تاريخ الغلق: آخر يوم لتقديم العطاءات يكون نهاية الدوام الرسمي من ' + dayDate(f.closeDate) + '. وفي حال صادف موعد التقديم عطلة رسمية يمدد الموعد إلى أول يوم دوام رسمي يليه علماً أن مكان تسليم العطاءات هو (مبنى ديوان محافظة الأنبار – قسم العقود) وسيتم الفتح العلني للعطاءات في اليوم التالي الساعة التاسعة صباحاً وفق الموعد المحدد في وثائق المناقصة.',
      '٤- الإعلان ضمن تخصيصات ' + AR(v(c.funding)) + '.',
      U('متطلبات التأهيل القانونية:') + ' -'
    ].concat(legal.map((x, i) => ab[i] + '- ' + x), [
      U('معايير التأهيل:') + ' -',
      'أ- ' + U('الكفاءة المالية:') + ' - تلبية المبلغ المشار اليه في القائمة والمثبت إزاء المشروع وذلك عن طريق تقديم ما يثبت القدرة المالية لمقدم العطاء والتي تصدر بكتاب تأييد من مصرف معتمد وفق ضوابط البنك المركزي العراقي (مسجل داخل المنصة ويحتوي على نموذج السند الرقمي) ويكون معنون الى ديوان محافظة الانبار – قسم العقود وبإسم المشروع حصراً.',
      'ب- ' + U('الأعمال المماثلة (الخبرة التخصصية):') + ' عقد ' + K.noun + ' مماثل واحد منجز خلال السنوات العشر السابقة لتاريخ غلق المناقصة وبمبلغ لا يقل عن المبلغ المؤشر إزاء المشروع ومماثل من حيث النوع والحجم والتعقيد في مجال ' + v(f.similar || c.title) + ' معززاً بالمستندات الأصولية المؤيدة للإنجاز وحسن التنفيذ ولا يسمح بجمع أكثر من عقد مماثل لتحقيق هذا المعيار.',
      'ت- ' + U('الإمكانات الفنية والتخصصية:') + ' تقديم ما يؤيد توفر الإمكانات الفنية والبشرية واللوجستية اللازمة ' + K.cap + ' وفق متطلبات جدول الكميات والمواصفات الفنية والوثيقة القياسية.',
      'ث- ' + U('العرض الفني:') + ' -',
      'يلتزم مقدم العطاء بتقديم عرض فني متكامل يتناسب مع طبيعة ' + K.tech + ' ويتضمن ما يأتي: -'
    ], tech.map((x, i) => AR(i + 1) + '- ' + x), [
      U('معايير المفاضلة:') + ' عند تساوي أسعار العطاءات المستجيبة لكافة الشروط والمعايير أو تقاربها لغاية (١٪) من الكلفة التخمينية تتم المفاضلة بينها وفق المزايا والمبادرات الإضافية المحددة مسبقاً في وثائق المناقصة ومنها مدة الضمان الإضافية وخدمات الفحص والصيانة الإضافية وقطع الغيار والدعم الفني والتدريب على السلامة وأية مزايا ذات صلة مباشرة بموضوع العقد على أن تكون قابلة للتقييم والتحويل إلى قيمة مالية وفق آلية محددة مسبقاً وتعد المزايا المعتمدة جزءاً من التزامات المتعاقد.',
      U('تعليمات لمقدمي العطاء:') + ' -'
    ], instr.map((x, i) => AR(i + 1) + '- ' + x)).join('\n');
    const m = n => n ? numAr(n) : DOTS;
    const table = { cols: ['اسم المشروع', 'الكلفة التخمينية', K.durCol, 'الكفاءة المالية', 'الخبرة التخصصية (الأعمال المماثلة)', 'التأمينات الأولية'],
      rows: [[v(c.title), m(est), dur ? AR(dur) + ' يوم تقويمي' : DOTS, m(pct(f.finPct, 60)), m(pct(f.simPct, 30)), m(pct(f.bidPct, 1))]], serial: false };
    const CCO = ' / للتفضل بالاطلاع ... مع التقدير.', CCL = ' / لاتخاذ ما يلزم ... مع التقدير.';
    return { type: 'letter', to: '', noTo: true, subject: 'إعلان مناقصة عامة رقم (' + AR(v(f.tenderNo)) + ') لسنة ' + year + '/ ' + K.title, body, closing: '', tables: [table],
      attach: nl(f.attach != null && f.attach !== '' ? f.attach : 'جدول كميات.\n' + K.doc + '.\nقرص CD.').join('\n'),
      cc: ['وزارة التخطيط / دائرة العقود الحكومية العامة / قسم المناقصات والعقود' + CCO, 'مكتب السيد المحافظ' + CCO, 'مكتب السيد النائب الفني' + CCO, 'مكتب السيد النائب الاداري' + CCO,
        'لجنة استلام وفتح العطاءات' + CCL, 'لجنة التحليل والإحالة' + CCL, 'قسم تكنولوجيا المعلومات / لنشر الإعلان على الموقع الالكتروني لديوان المحافظة ... مع التقدير.',
        'قسم الاعلام والاتصال الحكومي / لنشر الإعلان في صحيفتين رسميتين معتمدة ... مع التقدير.', 'شعبة المنصة الالكترونية / للنشر على المنصة الالكترونية للإعلانات والمناقصات.', 'شعبة المناقصات / للحفظ.'] };
  }
  const MEMBERS_HINT = 'سطر لكل عضو: الاسم / العنوان الوظيفي — الرئيس أولاً';
  const CITE_OPTS = { auto: 'حسب إطار العقد (تلقائي)', none: 'بلا سند' };
  const FORMS = {
    tender: { label: 'إعلان مناقصة عامة', type: 'letter', fields: [['tenderNo', 'رقم المناقصة'], ['year', 'السنة'], ['estimate', 'الكلفة التخمينية (فارغ = مبلغ العقد)', 'number'], ['finPct', 'الكفاءة المالية ٪ من الكلفة', 'number'], ['simPct', 'الأعمال المماثلة ٪ من الكلفة', 'number'], ['bidPct', 'التأمينات الأولية ٪ من الكلفة', 'number'],
      ['confDate', 'تاريخ مؤتمر الاستفسارات', 'date'], ['confPlace', 'مكانه في ديوان المحافظة'], ['closeDate', 'تاريخ الغلق', 'date'], ['docsPrice', 'ثمن وثائق المناقصة (د.ع)', 'number'], ['validity', 'نفاذية العطاء (يوم)', 'number'], ['framework', 'تعليمات تنفيذ العقود (2014 أو 2025)'],
      ['similar', 'مجال الأعمال المماثلة'], ['legalB', 'متطلب التأهيل القانوني (ب) — فارغ = حسب صيغة العقد', 'textarea'], ['tech', 'العرض الفني (سطر لكل بند)', 'textarea'], ['extra', 'تعليمات خاصة بصيغة العقد بعد البند ١٣ (سطر لكل بند)', 'textarea'], ['attach', 'المرفقات (سطر لكل مرفق)', 'textarea']] },
    referral: { label: 'كتاب إحالة', type: 'letter', fields: [['committeeNo', 'رقم الأمر الإداري للجنة مراجعة ومصادقة قرارات الإحالة'], ['committeeDate', 'تاريخه', 'date'], ['site', 'موقع المشروع'], ['dept', 'القسم المعني بالأوليات في «صورة عنه الى»']] },
    urge: { label: 'كتاب حث', type: 'letter', fields: [['dept', 'الجهة المصدرة (الترويسة)', 'select', { legal: 'قسم الشؤون القانونية', eng: 'قسم الشؤون الهندسية', ct: 'قسم العقود' }], ['cite', 'السند القانوني في المتن', 'select', CITE_OPTS], ['area', 'قضاء لجنة المتابعة (مثال: الكرمة والنواحي التابعة لها)'], ['source', 'الكتاب أو المطالعة المستند إليها (فارغ = مطالعة لجنة المتابعة)'], ['sourceDate', 'تاريخها', 'date']] },
    warn: { label: 'كتاب إنذار', type: 'letter', fields: [['dept', 'الجهة المصدرة (الترويسة)', 'select', { legal: 'قسم الشؤون القانونية', eng: 'قسم الشؤون الهندسية', ct: 'قسم العقود' }], ['level', 'الإنذار', 'select', { '1': 'إنذار (أول)', '2': 'إنذار ثاني', final: 'إنذار نهائي' }], ['cite', 'السند القانوني في المتن', 'select', CITE_OPTS], ['days', 'مدة بيان الموقف (يوم)', 'number'],
      ['reason', 'سبب الإنذار (فارغ = التأخير وتدني نسبة الإنجاز)'], ['prev1No', 'رقم الإنذار السابق'], ['prev1Date', 'تاريخه', 'date'], ['prev2No', 'رقم الإنذار الثاني'], ['prev2Date', 'تاريخه', 'date'],
      ['consequence', 'ما يترتب على عدم الالتزام (فارغ = حسب الإنذار)'], ['district', 'القضاء (قائممقامية)'], ['committee', 'لجنة المتابعة لمشاريع (مثال: قضاء (الفلوجة – الكرمة – الصقلاوية))'], ['memoDate', 'تاريخ مذكرة لجنة المتابعة', 'date']] },
    committees: { label: 'أمر تشكيل لجنتي الفتح والتحليل', type: 'order', fields: [['tenderNo', 'رقم المناقصة'], ['no', 'رقم الأمر (يُستعمل في المحاضر)'], ['date', 'تاريخ الأمر', 'date'], ['openMembers', 'لجنة الفتح — ' + MEMBERS_HINT, 'textarea'], ['anaMembers', 'لجنة التحليل — ' + MEMBERS_HINT, 'textarea']] },
    openMin: { label: 'محضر لجنة فتح العطاءات', type: 'memo', fields: [['tenderNo', 'رقم المناقصة'], ['openDate', 'تاريخ الفتح (فارغ = من ملف المناقصة)', 'date'], ['hour', 'الساعة'], ['orderNo', 'رقم أمر تشكيل اللجنة (فارغ = من نموذج التشكيل)'], ['orderDate', 'تاريخه', 'date'], ['members', 'الأعضاء (فارغ = من نموذج التشكيل) — ' + MEMBERS_HINT, 'textarea'], ['notes', 'ملاحظات اللجنة', 'textarea']] },
    analysis: { label: 'محضر لجنة تحليل العطاءات', type: 'memo', fields: [['tenderNo', 'رقم المناقصة'], ['meetDate', 'تاريخ اجتماع اللجنة', 'date'], ['orderNo', 'رقم أمر تشكيل اللجنة (فارغ = من نموذج التشكيل)'], ['orderDate', 'تاريخه', 'date'], ['members', 'الأعضاء (فارغ = من نموذج التشكيل) — ' + MEMBERS_HINT, 'textarea'], ['recommendation', 'التوصية (فارغ = الإحالة على المرشح الأول)', 'textarea'], ['notes', 'ملاحظات', 'textarea']] },
    central: { label: 'طلب المصادقة على قرار الإحالة', type: 'letter', fields: [['tenderNo', 'رقم المناقصة'], ['analysisNo', 'رقم محضر التحليل (فارغ = من المرحلة)'], ['analysisDate', 'تاريخه', 'date']] },
    signWarn: { label: 'إنذار الفائز بتوقيع العقد', type: 'letter', fields: [['awardNo', 'رقم كتاب الإحالة (فارغ = من البيانات)'], ['awardDate', 'تاريخه', 'date'], ['days', 'المدة (يوم)', 'number']] },
    bidReturn: { label: 'إعادة التأمينات الأولية', type: 'letter', fields: [['tenderNo', 'رقم المناقصة'], ['scope', 'الشركات', 'select', { auto: 'حسب المرحلة (غير الثلاثة الأوائل، أو الجميع بعد التوقيع)', others: 'كل غير الفائز', all: 'الجميع (إلغاء المناقصة)' }]] },
    terminate: { label: 'أمر فسخ رضائي', type: 'order', fields: [['reqNo', 'رقم كتاب الشركة (طلب الفسخ)'], ['reqDate', 'تاريخه', 'date'], ['reason', 'سبب إنهاء العلاقة التعاقدية'], ['beneficiaryCc', 'الجهة المستفيدة في «صورة عنه الى»']] },
    unwithdraw: { label: 'أمر إلغاء سحب العمل', type: 'order', fields: [['approval', 'الجهة الموافقة'], ['approvalNo', 'رقم كتاب الموافقة'], ['approvalDate', 'تاريخه', 'date'], ['nth', 'سحب العمل (للمرة ...)'], ['withdrawNo', 'رقم أمر سحب العمل'], ['withdrawDate', 'تاريخه', 'date'], ['amendRef', 'ملاحق العقد (مثال: وملحقه رقم ١ في ٢٠١٨/١١/١٢)'], ['pledgeNo', 'رقم التعهد القانوني (إن وُجد)'], ['pledgeDate', 'تاريخه', 'date']] }
  };
  /* نماذج مراحل المناقصة: تشكيل اللجان، محضر الفتح، محضر التحليل، المصادقة على الإحالة، إنذار التوقيع، إعادة التأمينات الأولية */
  const FW_OF = c => c.framework || (C.Law ? C.Law.frameworkOf(C.todayISO()) : '2025') || '2025';
  const INST = fw => fw === '2014' ? 'تعليمات تنفيذ العقود الحكومية رقم (٢) لسنة ٢٠١٤' : 'تعليمات تنفيذ العقود العامة رقم (١) لسنة ٢٠٢٥';
  const members = t => nl(t).map(x => { const [n, ti] = x.split('/').map(y => y.trim()); return { name: n || '', title: ti || '' }; });
  const memberLines = L => L.length ? L.map((m, i) => AR(i + 1) + '- ' + m.name + (m.title ? ' / ' + m.title : '') + (i === 0 ? ' — رئيساً' : ' — عضواً')).join('\n') : DOTS;
  const committeeSigners = L => ({ sign: L[0] ? { hon: '', name: L[0].name, title: 'رئيس اللجنة' } : null, signers: L.slice(1).reverse().map(m => ({ hon: '', name: m.name, title: 'عضواً' })) });
  const tn = c => c.tender || {}, bidsOf = c => (c.bids || []).slice().sort((a, b) => (C.num(a.rank) || 99) - (C.num(b.rank) || 99));
  const money = n => C.num(n) ? numAr(C.num(n)) : DOTS;
  const tenderRef = (c, f) => 'المناقصة العامة المرقمة (' + AR(v(f.tenderNo || tn(c).no)) + ')';
  const winnerOf = c => (bidsOf(c).find(b => C.num(b.rank) === 1) || {});
  const STAGE_FORMS = [['الإعلان', ['tender', 'committees']], ['الفتح والتحليل', ['openMin', 'analysis']], ['لجنة المصادقة على الإحالة', ['central']], ['الإحالة', ['referral', 'bidReturn']], ['التوقيع', ['signWarn']], ['التنفيذ', ['urge', 'warn', 'terminate', 'unwithdraw']]];
  function stageLetter(kind, c, f, sign, co) {
    const fw = FW_OF(c), T = tn(c), title = '( ' + v(c.title) + ' )', saved = ((c.doc || {}).forms || {}).committees || {};
    if (kind === 'committees') {
      const O = members(f.openMembers), A = members(f.anaMembers);
      const body = 'استناداً إلى أحكام ' + INST(fw) + ' والضوابط الملحقة بها، ولغرض استلام وفتح وتحليل العطاءات المقدمة لل' + tenderRef(c, f).slice(2) + ' الخاصة بمشروع ' + title + ' قررنا ما يأتي :-\n' +
        '١- تشكيل لجنة استلام وفتح العطاءات من السادة المدرجة أسماؤهم أدناه :-\n' + memberLines(O) + '\n' +
        '٢- تشكيل لجنة تحليل العطاءات من السادة المدرجة أسماؤهم أدناه :-\n' + memberLines(A) + '\n' +
        '٣- تتولى لجنة الفتح فتح العطاءات علناً في الموعد المحدد بحضور مقدميها أو ممثليهم، وتنظيم محضر يُثبت فيه أسماء مقدمي العطاءات ومبالغها والتأمينات الأولية المقدمة ونفاذها، وتسليمها إلى لجنة التحليل.\n' +
        '٤- تتولى لجنة التحليل تدقيق العطاءات وتحليلها ومقارنتها بالكلفة التخمينية وفق معايير التأهيل المعلنة، ورفع توصيتها بالإحالة إلى رئيس جهة التعاقد ضمن مدة نفاذية العطاءات.\n' +
        '٥- يُنفذ الأمر من تاريخ صدوره.';
      return { type: 'order', subject: 'تشكيل لجنتي فتح وتحليل العطاءات — ' + v(c.title), body, closing: '', sign,
        cc: ccL(['مكتب السيد المحافظ' + CC_OK, 'مكتب السيد النائب الفني' + CC_OK, 'قسم الشؤون المالية' + CC_OK, 'قسم الشؤون القانونية' + CC_OK, 'قسم الشؤون الهندسية' + CC_OK, 'قسم التدقيق والرقابة الداخلية' + CC_OK, 'أعضاء اللجنتين / للعمل بموجبه.', 'شعبة المناقصات / للحفظ.']) };
    }
    if (kind === 'openMin') {
      const L = members(f.members || saved.openMembers), B = bidsOf(c), S = committeeSigners(L);
      const rows = B.map(b => [v(b.company), money(b.amount), money(b.bondAmount), v([C.GUARANTEE_FORMS[b.bondForm] || '', b.bondBank || ''].filter(Boolean).join(' / ')), b.bondExpiry ? dAr(b.bondExpiry) : DOTS, v(b.note, ' ')]);
      const body = 'اجتمعت اللجنة المشكلة بالأمر الإداري المرقم ' + ref(f.orderNo || saved.no, f.orderDate || saved.date) + ' ' + dayDate(f.openDate || T.openDate) + ' في الساعة ' + v(f.hour, 'التاسعة صباحاً') +
        ' وبحضور مقدمي العطاءات أو ممثليهم، وتم فتح صندوق العطاءات الخاصة ب' + tenderRef(c, f) + ' لمشروع ' + title + ' والمغلقة بتاريخ ' + v(dAr(T.closeDate)) + '، وتبيّن ورود (' + AR(B.length || DOTS) + ') عطاءً وكما مبين في الجدول أدناه :-\n[[جدول 1]]\n' +
        'وقد قرئت أسعار العطاءات علناً ووقّعت اللجنة على أصل كل عطاء وجدول كمياته، وتقرر إحالة العطاءات إلى لجنة تحليل العطاءات لإجراء التدقيق والتحليل.' + (f.notes ? '\n' + f.notes : '');
      return { type: 'memo', to: 'لجنة تحليل العطاءات', subject: 'محضر لجنة فتح العطاءات — ' + tenderRef(c, f), body, closing: 'للتفضل بالاطلاع واتخاذ ما يلزم ... مع التقدير', sign: S.sign || sign, signers: S.signers,
        tables: [{ cols: ['اسم مقدم العطاء', 'مبلغ العطاء (د.ع)', 'التأمينات الأولية (د.ع)', 'شكلها والمصرف', 'نافذة لغاية', 'ملاحظات'], rows: rows.length ? rows : [[DOTS, DOTS, DOTS, DOTS, DOTS, ' ']], serial: true }] };
    }
    if (kind === 'analysis') {
      const L = members(f.members || saved.anaMembers), B = bidsOf(c), S = committeeSigners(L), est = C.num(T.estimate), W = winnerOf(c);
      const dev = b => est && C.num(b.amount) ? AR(((C.num(b.amount) - est) / est * 100).toFixed(2)) + '٪' : DOTS;
      const rows = B.map(b => [v(b.company), money(b.amount), dev(b), C.bidBondIssues && C.bidBondIssues(c, b).length ? 'غير مطابقة: ' + AR(C.bidBondIssues(c, b).join('، ')) : 'مطابقة', b.excluded ? 'غير مستجيب' + (b.note ? ': ' + b.note : '') : 'مستجيب', b.rank ? AR(b.rank) : '—']);
      const rec = f.recommendation || (W.company ? 'توصي اللجنة بإحالة المناقصة على شركة (' + W.company + ') بمبلغ (' + money(W.amount) + ') ' + (C.num(W.amount) ? words(C.num(W.amount)) + ' دينار عراقي' : '') + ' كونه أوطأ العطاءات المستجيبة للشروط والمعايير المعلنة' + (B.filter(b => !b.excluded).length >= 3 ? '، وتُعتمد الشركتان التاليتان بالتسلسل مرشحتين ثانية وثالثة ضمن مدة نفاذية العطاءات.' : '.') : 'توصي اللجنة بإحالة المناقصة على ' + DOTS);
      const body = 'استناداً إلى الأمر الإداري المرقم ' + ref(f.orderNo || saved.no, f.orderDate || saved.date) + ' اجتمعت اللجنة بتاريخ ' + v(dAr(f.meetDate)) + ' لتدقيق وتحليل العطاءات المقدمة لل' + tenderRef(c, f).slice(2) + ' الخاصة بمشروع ' + title +
        ' والبالغ عددها (' + AR(B.length || DOTS) + ') عطاءً بكلفة تخمينية (' + money(est) + ') دينار، وبعد التدقيق الحسابي ومطابقة التأمينات الأولية ومتطلبات التأهيل القانونية والمالية والفنية وجدت اللجنة ما يأتي :-\n[[جدول 1]]\n' + rec + (f.notes ? '\n' + f.notes : '');
      return { type: 'memo', to: 'السيد محافظ الأنبار المحترم', subject: 'محضر لجنة تحليل العطاءات — ' + tenderRef(c, f), body, closing: 'للتفضل بالاطلاع والمصادقة ... مع التقدير', sign: S.sign || sign, signers: S.signers,
        tables: [{ cols: ['اسم مقدم العطاء', 'مبلغ العطاء (د.ع)', 'الانحراف عن الكلفة التخمينية', 'التأمينات الأولية', 'الاستجابة', 'التسلسل'], rows: rows.length ? rows : [[DOTS, DOTS, DOTS, DOTS, DOTS, DOTS]], serial: true }] };
    }
    if (kind === 'central') {
      const W = winnerOf(c), art = fw === '2014' ? 'المادة (٥) من ' + INST(fw) : 'المادة (١٦) من ' + INST(fw);
      const body = 'استناداً إلى أحكام ' + art + '، نرفق لكم طياً أوليات ' + tenderRef(c, f) + ' الخاصة بمشروع ' + title + ' بكلفة تخمينية (' + money(T.estimate) + ') دينار، ومحضر لجنة تحليل العطاءات المرقم ' + ref(f.analysisNo || T.analysisNo, f.analysisDate || T.analysisDate) +
        ' المتضمن التوصية بإحالة المشروع على شركة (' + v(W.company || T.winner) + ') بمبلغ (' + money(W.amount) + ') دينار، علماً أن نفاذية العطاءات تنتهي بتاريخ ' + v(dAr(C.tenderInfo ? C.tenderInfo(c).validityEnd : '')) + '.\nللتفضل بالاطلاع ومراجعة قرار الإحالة والمصادقة عليه ... مع التقدير.';
      return { type: 'letter', to: 'لجنة مراجعة ومصادقة قرارات الإحالة', subject: 'مصادقة قرار إحالة', body, closing: '', sign, attach: 'إعلان المناقصة.\nمحضر لجنة فتح العطاءات.\nمحضر لجنة تحليل العطاءات وجدول المقارنة.\nالكلفة التخمينية.',
        cc: ccL(['مكتب السيد المحافظ' + CC_OK, 'مكتب السيد النائب الفني' + CC_OK, 'شعبة المناقصات / اضبارة المناقصة.']) };
    }
    if (kind === 'signWarn') {
      const aw = c.award || {}, perf = C.num((c.special || {}).perfPct) || 5;
      const cit = fw === '2014' ? INST(fw) + ' والضوابط الملحقة بها' : 'المادة (٢٩) من ' + INST(fw) + ' والضابطة رقم (١٢) الملحقة بها';
      const body = 'إشارة إلى كتابنا المرقم ' + ref(f.awardNo || aw.letterNo, f.awardDate || aw.date) + ' المتضمن إحالة مشروع ' + title + ' بعهدتكم، ولعدم مراجعتكم لتوقيع العقد خلال المدة المحددة، واستناداً إلى أحكام ' + cit +
        '، ننذركم بضرورة مراجعة قسم العقود لتوقيع العقد مستصحبين معكم خطاب ضمان حسن التنفيذ بنسبة (' + AR(perf) + '٪) من مبلغ الإحالة خلال مدة (' + AR(C.num(f.days) || 15) + ') يوماً من تاريخ تبلغكم بهذا الإنذار، وبخلافه تُعدّون ناكلين وتُصادر تأميناتكم الأولية دون حاجة إلى حكم قضائي، ويُفاتح المرشح الثاني، وتُتخذ بحقكم الإجراءات القانونية المقررة.';
      return { type: 'letter', to: co, subject: 'إنذار بتوقيع العقد', body, closing: '', sign,
        cc: ccL(['مكتب السيد المحافظ' + CC_OK, 'مكتب السيد النائب الفني' + CC_OK, 'قسم الشؤون القانونية' + CC_OK, 'قسم الشؤون المالية' + CC_OK, 'شعبة التعاقدات / اضبارة المشروع.']) };
    }
    if (kind === 'bidReturn') {
      const signed = !!c.signDate, B = bidsOf(c).filter(b => !b.returnDate && (b.bondAmount || b.bondExpiry) && (f.scope === 'all' || (f.scope === 'others' ? C.num(b.rank) !== 1 : signed || C.num(b.rank) > 3 || b.excluded || !b.rank)));
      const why = f.scope === 'all' ? 'لإلغاء المناقصة' : signed ? 'لتوقيع العقد مع الشركة الفائزة بتاريخ ' + dAr(c.signDate) : 'لعدم كونها ضمن المرشحين الثلاثة الأوائل بعد المصادقة على توصية لجنة التحليل';
      const cit = fw === '2014' ? INST(fw) + ' والضوابط الملحقة بها' : 'الضابطة رقم (١٢) الملحقة ب' + INST(fw);
      const body = 'استناداً إلى أحكام ' + cit + '، يرجى إعادة التأمينات الأولية المقدمة ضمن ' + tenderRef(c, f) + ' لمشروع ' + title + ' إلى الشركات المدرجة في الجدول أدناه ' + why + ' :-\n[[جدول 1]]';
      return { type: 'letter', to: 'قسم الشؤون المالية', subject: 'إعادة تأمينات أولية', body, closing: 'للتفضل بالاطلاع واتخاذ ما يلزم ... مع التقدير', sign,
        tables: [{ cols: ['اسم الشركة', 'مبلغ التأمينات (د.ع)', 'شكلها والمصرف', 'نافذة لغاية'], rows: B.length ? B.map(b => [v(b.company), money(b.bondAmount), v([C.GUARANTEE_FORMS[b.bondForm] || '', b.bondBank || ''].filter(Boolean).join(' / ')), b.bondExpiry ? dAr(b.bondExpiry) : DOTS]) : [[DOTS, DOTS, DOTS, DOTS]], serial: true }],
        cc: ccL(['شعبة المناقصات / اضبارة المناقصة.']) };
    }
    return null;
  }
  /* السند في متن الحث والإنذار: من المرجع القانوني (law.js) حسب إطار العقد — الضوابط 18 للتلكؤ، وضوابط سحب العمل للإنذار النهائي، والمادة 177 مدني (الإعذار) */
  const citeOf = (topic, c, f) => f.cite === 'none' || !C.Law ? '' : C.Law.basis(topic, c.framework || C.suggestFramework(c) || '2025', { civil: topic === 'withdrawal' });
  const FORM_DEFAULTS = c => ({ warn: { dept: 'legal', level: '1', days: '14', signHon: '', signName: 'جاسم محمد عسل', signTitle: 'نائب محافظ الأنبار للشؤون الفنية' }, urge: { dept: 'eng', signHon: '', signName: 'جاسم محمد عسل', signTitle: 'نائب المحافظ للشؤون الفنية' }, tender: tenderDefaults(c), referral: { site: (c.doc || {}).site || '', committeeNo: (c.doc || {}).committeeOrder || '' }, terminate: { reason: 'لعدم إمكانية المباشرة الفعلية', beneficiaryCc: c.beneficiary || '' }, unwithdraw: { approval: 'مجلس الوزراء / المجلس الوزاري للاقتصاد', nth: 'الثانية' } });
  function formLetter(kind, c, ctx, f) {
    const o = ctx || {}, D = deepMerge(DOC_DEFAULT, o.doc || {}), p = o.party, pt = o.partner;
    f = Object.assign({}, FORM_DEFAULTS(c)[kind], f || {});
    const sign = signOf(D, f), co = 'شركة ' + coParen(p), title = '( ' + v(c.title) + ' )';
    if (kind === 'tender') return Object.assign(tenderLetter(c, D, f), { sign });
    const st = stageLetter(kind, c, f, sign, p || (c.tender && c.tender.winner) ? (p ? co : 'شركة (' + c.tender.winner + ')') : co); if (st) return st;
    if (kind === 'urge') {
      const area = String(f.area || '').trim();
      const src = f.source || ('مطالعة لجنة المتابعة لمشاريع ' + (area ? 'قضاء (' + area + ')' : '( ' + DOTS + ' )'));
      const cit = citeOf('lagging', c, f);
      const body = 'بناءً على ما جاء ب' + src + ' المؤرخة في ' + v(dAr(f.sourceDate)) + ' حول مشروع ' + title + ' والمحال بعهدتكم. وبالنظر لتلكؤكم في إنجاز العمل لذا' + (cit ? ' واستناداً إلى أحكام ' + cit : '') + ' نحثكم على تكثيف الجهود وانجاز المشروع ضمن المدة التعاقدية وبعكسه سوف يتم اتخاذ جميع الإجراءات القانونية بحقكم.';
      return { type: 'letter', to: co + (pt ? ' وشريكه شركة ' + coParen(pt) : ''), subject: 'حث', body, closing: '', sign,
        cc: ['مكتب السيد المحافظ المحترم للتفضل بالاطلاع ... مع التقدير.', 'مكتب السيد نائب المحافظ للشؤون الفنية / للتفضل بالاطلاع ... مع التقدير.', 'مكتب السيد معاون المحافظ للشؤون الفنية / للتفضل بالاطلاع ... مع التقدير.',
          'قسم الشؤون القانونية / للتفضل بالاطلاع ... مع التقدير.', 'لجنة المتابعة لمشاريع ( ' + (area || '          ') + ' ) / لاتخاذ ما يلزم ... لطفاً.',
          f.dept === 'ct' ? 'شعبة التعاقدات / إضبارة ' + co + ' .' : 'الاضبارة.'].filter(Boolean), dept: f.dept || 'eng' };
    }
    if (kind === 'warn') {
      const dept = f.dept || 'legal', lv = f.level || '1', ny = noYear(c), cno = AR(v(ny.no)) + ' لسنة ' + AR(ny.year);
      const reason = f.reason || (lv === '1' ? 'لوجود تأخير في انجاز العمل وتدني نسبة الإنجاز' : 'ولوجود تأخير في تنفيذ فقرات العمل وتدني نسبة الإنجاز');
      const prev = [[f.prev1No, f.prev1Date], [f.prev2No, f.prev2Date]].filter(x => x[0]);
      const prevTxt = prev.length ? ' وإلحاقاً ' + (prev.length > 1 ? 'بإنذارينا المرقمين ' : 'بإنذارنا المرقم ') + prev.map(x => ref(x[0], x[1])).join(' و') + '.' : '';
      const conseq = f.consequence || (lv === 'final' ? 'سيتم سحب العمل منكم واتخاذ الإجراءات القانونية بحقكم وفق بنود العقد والتعليمات النافذة' : 'سيتم اتخاذ الإجراءات القانونية بحقكم');
      const body = 'بالنظر لعدم ايفائكم بالتزاماتكم التعاقدية في تنفيذ مشروع ' + title + ' المحال بعهدتكم بموجب العقد المرقم ' + cno + ' ' + reason + '.' + prevTxt +
        ' عليه' + (citeOf(lv === 'final' ? 'withdrawal' : 'lagging', c, f) ? ' واستناداً إلى أحكام ' + citeOf(lv === 'final' ? 'withdrawal' : 'lagging', c, f) : '') + ' ننذركم' + (lv === 'final' ? ' إنذاراً نهائياً' : '') + ' بضرورة تكثيف الجهود وإنجاز المشروع وفق بنود العقد وبيان موقفكم خلال مدة (' + AR(C.num(f.days) || 14) + ') يوم وبخلافه ' + conseq + '.';
      const memo = f.committee ? 'قسم الشؤون الهندسية / لجنة المتابعة لمشاريع ' + f.committee + (f.memoDate ? ' مذكرتكم بتاريخ ' + dAr(f.memoDate) : '') + ' للتفضل بالاطلاع واتخاذ ما يلزم ... مع التقدير.' : 'قسم الشؤون الهندسية / للتفضل بالاطلاع واتخاذ ما يلزم ... مع التقدير.';
      return { type: 'letter', to: co + (pt ? ' وشريكه شركة ' + coParen(pt) : ''), subject: { '1': 'إنذار', '2': 'إنذار ثاني', final: 'إنذار نهائي' }[lv] || 'إنذار', body, closing: '', sign,
        cc: ccL(['مكتب المحافظ / للتفضل بالاطلاع ... مع التقدير.', 'مكتب النائب الفني / للتفضل بالاطلاع ... مع التقدير.',
          f.district ? 'قائممقامية قضاء ' + f.district + ' / للتفضل بالاطلاع واتخاذ ما يلزم ... مع التقدير.' : '', memo,
          dept === 'legal' ? 'قسم العقود / للتفضل بالاطلاع والعلم ... مع التقدير.' : 'قسم الشؤون القانونية / للتفضل بالاطلاع والعلم ... مع التقدير.', 'قسم الشؤون المالية / للتفضل بالاطلاع والعلم ... مع التقدير.',
          (dept === 'legal' ? 'القانونية' : 'شعبة التعاقدات') + ' / إضبارة ' + co + ' / العقد المرقم (' + cno + ') .']), dept };
    }
    if (kind === 'referral') {
      const amt = C.num(c.amount), dur = C.num(c.duration), maint = C.num(c.maintenanceMonths) ? Math.round(C.num(c.maintenanceMonths) * 30) : D.maintDays;
      const perf = C.num((c.special || {}).perfPct) || D.perfPct;
      const body = 'بناءً على ما جاء بقرار لجنة مراجعة ومصادقة قرارات الإحالة المشكلة بالأمر الإداري المرقم ' + ref(f.committeeNo, f.committeeDate) + ' تم إحالة تنفيذ مشروع ' + title + ' بأسلوب ' + v(METHOD_PHRASE[c.method]) + ' ووفق التفاصيل ادناه :-\n' +
        '١- مبلغ الإحالة / (' + (amt ? numAr(amt) : DOTS) + ') ' + (amt ? words(amt) : DOTS) + ' دينار عراقي .\n' +
        '٢- مدة المقاولة / ' + (dur ? AR(dur) : DOTS) + ' يوم تقويمي .\n' +
        '٣- مدة الصيانة / ' + AR(maint) + ' يوم تقويمي .\n' +
        '٤- التخصيص / ' + AR(v(c.funding)) + ' .\n' +
        '٥- موقع المشروع / ' + v(f.site) + ' .\n' +
        '٦- تكون المراجعة خلال مدة (١٤) يوم من تاريخ صدور هذا الكتاب و التبلغ به لتوقيع العقد مستصحبين معكم خطاب ضمان صادر من احد المصارف المعتمدة ومدرج ضمن المنصة الالكترونية للبنك المركزي بقيمة (' + AR(perf) + '% من مبلغ الاحالة) وبمدة ( المقاولة + الصيانة ) مع جلب وثيقة التامين من إحدى الشركات المعتمدة مع تقديم ما يثبت تسجيل الشركة ضمن المنصة الالكترونية للإعلانات والمناقصات مع الالتزام بدفع مستحقات أرشفة العقد الكترونياً والبالغة (' + numAr(D.archiveFee) + ' ' + words(D.archiveFee) + ' دينار) إضافة الى الرسوم الأخرى التي تترتب على العقد وبخلاف ذلك تتحمل الشركة كافة التبعات القانونية .';
      return { type: 'letter', to: co + (pt ? ' وشريكه شركة ' + coParen(pt) : ''), subject: 'إحالة', body, closing: 'مع التقدير', sign,
        cc: ccL(['مكتب السيد المحافظ' + CC_OK, 'مكتب النائب الفني' + CC_OK, 'مكتب المعاون الفني' + CC_OK,
          'قسم ( ' + (f.dept || '          ') + ' ) / للتفضل بالاطلاع ونرفق طياً كافة الأوليات لاتخاذ ما يلزم ... مع التقدير.',
          'البنك المركزي العراقي' + CC_OK, 'الهيئة العامة للضرائب' + CC_OK, 'مديرية احصاء الانبار' + CC_OK, 'دائرة التقاعد والضمان الاجتماعي للعمال' + CC_OK, 'دائرة العمل والتدريب المهني' + CC_OK,
          'شعبة التعاقدات / اضبارة المشروع / مع الأوليات.']) };
    }
    if (kind === 'terminate') {
      const perf = C.num((c.special || {}).perfPct) || D.perfPct;
      const body = 'بناءً على الأسباب الواردة بمضمون كتاب ' + co + ' المرقم ' + ref(f.reqNo, f.reqDate) + ' ولموافقة الطرفين على إنهاء العلاقة التعاقدية ' + v(f.reason) + ' بتنفيذ مشروع ' + title + ' .\n' +
        'تقرر ما يلي :-\n' +
        '١- الموافقة على الفسخ الرضائي للعقد المرقم ' + ctRef(c) + ' والمبرم مع ' + co + ' لتنفيذ مشروع ' + title + ' .\n' +
        '٢- لا يترتب على ما ورد في الفقرة أعلاه أي التزام مالي (تعويض) لصالح الشركة بموجب تعهد قانوني يقدم من قبل المدير المفوض أو وكيله قبل إبرام ملحق العقد الخاص بالفسخ .\n' +
        '٣- إعادة (خطاب الضمان حسن التنفيذ ' + AR(perf) + '%) في حال عدم وجود ذمة مالية على الشركة للمحافظة أو أي جهة حكومية أخرى .\n' +
        '٤- إصدار ملحق عقد بالمتغيرات .\n' +
        '٥- يعتبر هذا الأمر نافذاً من تاريخ صدوره .';
      return { type: 'order', subject: '', body, closing: '', sign,
        cc: ccL([f.beneficiaryCc ? f.beneficiaryCc + CC_OK : '', 'مكتب السيد المحافظ' + CC_OK, 'مكتب السيد النائب الفني' + CC_OK, 'مكتب السيد النائب الاداري' + CC_OK, 'مكتب السيد المعاون الفني' + CC_OK,
          'قسم الشؤون المالية / للتفضل بالاطلاع وتنفيذ الفقرة (٢) أعلاه ... مع التقدير.', 'مديرية التخطيط والمتابعة' + CC_OK, 'قسم الشؤون القانونية' + CC_OK, 'قسم الشؤون الهندسية' + CC_OK, 'قسم التدقيق والرقابة الداخلية' + CC_OK,
          co + ' / كتابكم أعلاه / للعلم والمتابعة ... مع التقدير.', 'شعبة التعاقدات / لتنفيذ الفقرة (٣) أعلاه.']) };
    }
    if (kind === 'unwithdraw') {
      const cref = '(' + AR(v(noYear(c).no)) + (c.signDate ? ' في ' + dAr(c.signDate) : '') + (f.amendRef ? ' ' + AR(f.amendRef) : '') + ')';
      const body = 'بناءً على موافقة ' + v(f.approval) + ' بموجب كتابهم ذي العدد ' + ref(f.approvalNo, f.approvalDate) + ' ولمقتضيات مصلحة العمل قررنا ما يلي :-\n' +
        '- إلغاء أمر سحب العمل' + (f.nth ? ' للمرة ' + f.nth : '') + ' الصادر بحق ' + co + ' بموجب الأمر الإداري المرقم ' + ref(f.withdrawNo, f.withdrawDate) + ' عن تنفيذ مشروع ' + title + ' بموجب العقد المرقم ' + cref + ' .\n' +
        '- إعادة العمل إلى الشركة واعتبار العقد المرقم ' + cref + ' ساري المفعول بكافة بنوده .\n' +
        '- إلزام الشركة بتقديم جدول تقدم عمل جديد لتنفيذ الأعمال المتبقية لغرض المصادقة عليه من قبل قسم الشؤون الهندسية' + (f.pledgeNo ? ' مع مراعاة ما ورد في مضمون التعهد القانوني الصادر بالعدد ' + ref(f.pledgeNo, f.pledgeDate) : '') + ' .\n' +
        '- إصدار ملحق عقد بالمتغيرات .\n' +
        '- ينفذ الأمر اعتباراً من تاريخ صدوره .';
      return { type: 'order', subject: '', body, closing: '', sign,
        cc: ccL(['مكتب السيد المحافظ' + CC_OK, 'مكتب السيد النائب الفني' + CC_OK, 'مكتب السيد المعاون الفني' + CC_OK, 'قسم الشؤون المالية' + CC_OK, 'قسم الشؤون القانونية' + CC_OK, 'قسم الشؤون الهندسية' + CC_OK, 'قسم التدقيق والرقابة الداخلية' + CC_OK, 'شعبة الادارة / للحفظ.']) };
    }
    throw new Error('نموذج غير معروف: ' + kind);
  }
  const referralLetter = (c, ctx, f) => formLetter('referral', c, ctx, f);

  return { clauseOutline, applyClauses, CLAUSE_LIB, ORD, manager, phone, DOC_DEFAULT, deepMerge, words, dinars, numAr, AR, blocks, blockHtml, missing, docx, zip, crc32, referralLetter, formLetter, FORMS, FORM_DEFAULTS, STAGE_FORMS, coParen, noYear, BASIS_EVENT };
});
