/* اللغة والدولة والعملة.
   - الواجهة مكتوبة بالعربية؛ في الوضع الإنجليزي تُترجم النصوص الظاهرة آلياً من القاموس (EN) عند رسمها:
     النص كاملاً أولاً، ثم القوالب ذات المتغيرات، ثم كل عبارة عربية متصلة على حدة. بيانات المستخدم (أسماء الفقرات…) لا تُترجم.
   - الدولة تحدد: العملة الافتراضية، أسماء الأشهر، بداية الأسبوع، أيام العطلة (للتظليل فقط؛ المدد بالأيام التقويمية). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.I18N = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MONTHS = {
    iq: ['كانون2', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين1', 'تشرين2', 'كانون1'],
    lev: ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'],
    eg: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
    mg: ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
    ma: ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو', 'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نونبر', 'دجنبر'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  };
  // weekStart و weekend بأرقام getUTCDay: الأحد 0 … السبت 6
  const C = (id, ar, en, cur, months, weekend, weekStart) => ({ id, ar, en, cur, months, weekend, weekStart });
  const COUNTRIES = [
    C('IQ', 'العراق', 'Iraq', 'IQD', 'iq', [5], 6),
    C('SY', 'سوريا', 'Syria', 'SYP', 'lev', [5, 6], 0),
    C('JO', 'الأردن', 'Jordan', 'JOD', 'lev', [5, 6], 0),
    C('LB', 'لبنان', 'Lebanon', 'LBP', 'lev', [0], 1),
    C('PS', 'فلسطين', 'Palestine', 'ILS', 'lev', [5], 6),
    C('SA', 'السعودية', 'Saudi Arabia', 'SAR', 'eg', [5, 6], 0),
    C('KW', 'الكويت', 'Kuwait', 'KWD', 'eg', [5, 6], 0),
    C('AE', 'الإمارات', 'United Arab Emirates', 'AED', 'eg', [6, 0], 1),
    C('QA', 'قطر', 'Qatar', 'QAR', 'eg', [5, 6], 0),
    C('BH', 'البحرين', 'Bahrain', 'BHD', 'eg', [5, 6], 0),
    C('OM', 'عُمان', 'Oman', 'OMR', 'eg', [5, 6], 0),
    C('YE', 'اليمن', 'Yemen', 'YER', 'eg', [5], 6),
    C('EG', 'مصر', 'Egypt', 'EGP', 'eg', [5, 6], 0),
    C('SD', 'السودان', 'Sudan', 'SDG', 'eg', [5, 6], 0),
    C('LY', 'ليبيا', 'Libya', 'LYD', 'eg', [5, 6], 0),
    C('TN', 'تونس', 'Tunisia', 'TND', 'mg', [6, 0], 1),
    C('DZ', 'الجزائر', 'Algeria', 'DZD', 'mg', [5, 6], 0),
    C('MA', 'المغرب', 'Morocco', 'MAD', 'ma', [6, 0], 1),
    C('MR', 'موريتانيا', 'Mauritania', 'MRU', 'eg', [6, 0], 1),
    C('TR', 'تركيا', 'Türkiye', 'TRY', 'eg', [6, 0], 1),
    C('IR', 'إيران', 'Iran', 'IRR', 'eg', [5], 6),
    C('US', 'الولايات المتحدة', 'United States', 'USD', 'eg', [6, 0], 0),
    C('GB', 'المملكة المتحدة', 'United Kingdom', 'GBP', 'eg', [6, 0], 1),
    C('EU', 'دولة أوروبية (يورو)', 'Europe (Euro)', 'EUR', 'eg', [6, 0], 1),
    C('XX', 'دولة أخرى', 'Other country', 'USD', 'eg', [6, 0], 1)
  ];
  // code, الاسم العربي, الرمز العربي, الاسم الإنجليزي, المنازل العشرية
  const K = (code, ar, arS, en, dec) => ({ code, ar, arS, en, dec });
  const CURRENCIES = [
    K('IQD', 'دينار عراقي', 'د.ع', 'Iraqi Dinar', 0), K('USD', 'دولار أمريكي', '$', 'US Dollar', 2), K('EUR', 'يورو', '€', 'Euro', 2),
    K('GBP', 'جنيه إسترليني', '£', 'Pound Sterling', 2), K('SAR', 'ريال سعودي', 'ر.س', 'Saudi Riyal', 2), K('AED', 'درهم إماراتي', 'د.إ', 'UAE Dirham', 2),
    K('KWD', 'دينار كويتي', 'د.ك', 'Kuwaiti Dinar', 3), K('QAR', 'ريال قطري', 'ر.ق', 'Qatari Riyal', 2), K('BHD', 'دينار بحريني', 'د.ب', 'Bahraini Dinar', 3),
    K('OMR', 'ريال عماني', 'ر.ع', 'Omani Rial', 3), K('JOD', 'دينار أردني', 'د.أ', 'Jordanian Dinar', 3), K('SYP', 'ليرة سورية', 'ل.س', 'Syrian Pound', 0),
    K('LBP', 'ليرة لبنانية', 'ل.ل', 'Lebanese Pound', 0), K('ILS', 'شيكل', '₪', 'Israeli Shekel', 2), K('EGP', 'جنيه مصري', 'ج.م', 'Egyptian Pound', 2),
    K('SDG', 'جنيه سوداني', 'ج.س', 'Sudanese Pound', 2), K('YER', 'ريال يمني', 'ر.ي', 'Yemeni Rial', 0), K('LYD', 'دينار ليبي', 'د.ل', 'Libyan Dinar', 3),
    K('TND', 'دينار تونسي', 'د.ت', 'Tunisian Dinar', 3), K('DZD', 'دينار جزائري', 'د.ج', 'Algerian Dinar', 2), K('MAD', 'درهم مغربي', 'د.م', 'Moroccan Dirham', 2),
    K('MRU', 'أوقية موريتانية', 'أ.م', 'Mauritanian Ouguiya', 2), K('TRY', 'ليرة تركية', '₺', 'Turkish Lira', 2), K('IRR', 'ريال إيراني', 'ر.إ', 'Iranian Rial', 0),
    K('CNY', 'يوان صيني', '¥', 'Chinese Yuan', 2)
  ];
  const country = id => COUNTRIES.find(c => c.id === id) || COUNTRIES[0];
  /* عملة المشروع: رمز من القائمة، أو OTHER برمز يكتبه المستخدم */
  function currency(p, lang) {
    const code = (p && p.currency) || country(p && p.country).cur;
    const k = CURRENCIES.find(c => c.code === code);
    if (!k) {
      const s = (p && p.currencySymbol) || '';
      return { code: 'OTHER', name: s, sym: s, dec: Math.max(0, Math.min(3, (p && p.currencyDec) | 0)) };
    }
    return { code: k.code, name: lang === 'en' ? k.en : k.ar, sym: lang === 'en' ? k.code : k.arS, dec: k.dec };
  }

  /* ---------- الترجمة ---------- */
  let lang = 'ar';
  let EN = {}, PATS = [], REV = new Map();
  const WORD = '[\\u0621-\\u064A\\u0670-\\u06D3\\u0640\\u064B-\\u065F]+';
  const RUN = new RegExp(WORD + '(?:[ \\u00A0]+' + WORD + ')*', 'g');
  const HAS_AR = /[؀-ۿ]/;
  const PUNCT = { '،': ',', '؛': ';', '؟': '?', '«': '"', '»': '"', '٪': '%' };
  function setDict(dict, pats) {
    EN = dict;
    // الأطول نصاً ثابتاً أولاً (الأكثر تحديداً)
    PATS = (pats || []).slice().sort((x, y) => y[0].replace(/\{\*\}/g, '').length - x[0].replace(/\{\*\}/g, '').length).map(([k, v]) => {
      const parts = k.split('{*}').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      return [new RegExp('^' + parts.join('(.+?)') + '$'), v];
    });
    REV = new Map();
    for (const [a, e] of Object.entries(EN)) { const k = String(e).toLowerCase().trim(); if (!REV.has(k)) REV.set(k, a); }
  }
  /* ترجمة نص (سطراً سطراً) */
  function tr(s) {
    if (lang !== 'en' || s == null) return s;
    s = String(s);
    if (!HAS_AR.test(s)) return s;
    return s.split('\n').map(trLine).join('\n');
  }
  function trLine(line) {
    if (!HAS_AR.test(line)) return line;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(line);
    const a = m[1], t = m[2].replace(/\s+/g, ' '), b = m[3];
    return a + trCore(t) + b;
  }
  function trCore(t) {
    if (Object.prototype.hasOwnProperty.call(EN, t)) return EN[t];
    for (const [re, v] of PATS) {
      const m = re.exec(t);
      if (m) return v.replace(/\{(\d)\}/g, (_, i) => trCore(m[+i]));
    }
    // عبارة عبارة؛ إن بقي فيه عربي فهو من بيانات المستخدم (اسم فقرة…) فيُترك كما هو
    const out = t.replace(RUN, r => (Object.prototype.hasOwnProperty.call(EN, r) ? EN[r] : r));
    if (HAS_AR.test(out.replace(/[،؛؟«»٪]/g, ''))) { miss(t); return t; }
    return out.replace(/[،؛؟«»٪]/g, c => PUNCT[c]);
  }
  /* ما لم يُترجم (للاختبار) */
  const MISSED = new Set();
  const miss = t => { if (MISSED.size < 2000) MISSED.add(t); };
  /* ترجمة بالإنجليزية أياً كانت لغة الواجهة */
  function en(s) { const o = lang; lang = 'en'; try { return tr(s); } finally { lang = o; } }
  /* الترجمة العكسية لعناوين أعمدة Excel وتسميات الحقول (إنجليزي ← عربي) */
  const back = s => (REV.get(String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase()) || s);

  /* ترجمة الصفحة: النصوص والسمات title/placeholder، ومراقبة ما يُرسم لاحقاً */
  const SKIP = 'script,style,textarea,input,[data-nt]';
  function trText(n) {
    const p = n.parentNode; if (!p || (p.closest && p.closest(SKIP))) return;
    const v = n.nodeValue;
    if (lang === 'en') {
      if (!HAS_AR.test(v)) return;
      const out = tr(v);
      if (out !== v) { n.__ar = v; n.__en = out; n.nodeValue = out; }
    } else if (n.__ar != null && v === n.__en) { n.nodeValue = n.__ar; n.__ar = null; }
  }
  const ATTRS = ['title', 'placeholder'];
  function trAttr(el, a) {
    if (el.closest && el.closest('[data-nt]')) return;
    const v = el.getAttribute(a); if (v == null) return;
    el.__arA = el.__arA || {};
    if (lang === 'en') {
      if (!HAS_AR.test(v)) return;
      const out = tr(v);
      if (out !== v) { el.__arA[a] = [v, out]; el.setAttribute(a, out); }
    } else if (el.__arA[a] && el.__arA[a][1] === v) { el.setAttribute(a, el.__arA[a][0]); delete el.__arA[a]; }
  }
  function walk(node) {
    if (node.nodeType === 3) return trText(node);
    if (node.nodeType !== 1) return;
    ATTRS.forEach(a => node.hasAttribute(a) && trAttr(node, a));
    const tw = node.ownerDocument.createTreeWalker(node, 5 /* عناصر + نصوص */);
    let n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) trText(n);
      else ATTRS.forEach(a => n.hasAttribute(a) && trAttr(n, a));
    }
  }
  let obs = null;
  function watch(doc) {
    if (obs) return;
    obs = new MutationObserver(list => {
      if (lang !== 'en') return;
      for (const m of list) {
        if (m.type === 'childList') m.addedNodes.forEach(walk);
        else if (m.type === 'characterData') trText(m.target);
        else if (m.type === 'attributes') trAttr(m.target, m.attributeName);
      }
    });
    obs.observe(doc.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function setLang(l, doc) {
    lang = l === 'en' ? 'en' : 'ar';
    if (doc) {
      doc.documentElement.lang = lang;
      doc.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
      walk(doc.documentElement);
    }
  }
  return {
    MONTHS, COUNTRIES, CURRENCIES, country, currency, setDict, setLang, tr, en, back, walk, watch, MISSED,
    get lang() { return lang; }, hasAr: s => HAS_AR.test(String(s || ''))
  };
}));
