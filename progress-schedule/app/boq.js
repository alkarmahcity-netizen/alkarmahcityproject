/* استيراد جدول الكميات (BOQ) من Excel: يتعرّف على أعمدة التسلسل والوصف والوحدة والكمية وسعر الوحدة والمبلغ
   (حتى لو كان العنوان على سطرين مثل «سعر الوحدة / رقماً – كتابةً» أو «المبلغ / دينار – فلس»)،
   ويحوّل عناوين الأبواب الى مجموعات، ويتجاهل أسطر المجموع والمنقول وأوراق الخلاصة.
   الناتج: { items:[{level, name, unit, qty, rate, amount}], total, sheets:[أسماء الأوراق المستعملة], skipped } */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BOQ = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const txt = v => (v && typeof v === 'object' ? '' : String(v == null ? '' : v)).replace(/\s+/g, ' ').trim();
  const nrm = s => txt(s).toLowerCase().replace(/[ً-ٟـ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    let s = txt(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/٫/g, '.').replace(/[٬,\s]/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
    return +s;
  }
  const isNum = v => !isNaN(num(v));

  const WORDS = /(كتابه|كتابتا|كتابتاً|بالحروف|in words|words)/;
  const K = {
    code: /^(ت|ت\.|تسلسل|التسلسل|ت البند|رقم البند|رقم الفقره|البند رقم|رقم|الرقم|no\.?|item|item no\.?|ref\.?|s\.? ?no\.?|sr\.? ?no\.?|#)( .*)?$/,
    name: /(وصف|الوصف|تفاصيل|نوع العمل|الاعمال|البند|البنود|الفقره|الفقرات|الماده|description|particulars|work item|items? of work|activity|activities|task)/,
    unit: /^(الوحده|وحده|وحده القياس|unit|uom|u\.o\.m)/,
    qty: /(الكميه|الكميات|كميه|العدد|quantity|qty)/,
    amount: /(المبلغ|مبلغ|الكلفه|الكلفة|القيمه|الكلي|الاجمالي|amount|total|value|cost)/,
    rate: /(سعر|السعر|الفئه|rate|price)/
  };
  const TOTAL = /^(ال)?(مجموع|المجموع|اجمالي|الاجمالي|المبلغ الكلي|الكلفه الكليه|منقول|المنقول|مدور|المدور|ما قبله|total|sub ?-?total|grand total|carried|brought|c\/f|b\/f)/;
  const HEADING = /^(الباب|باب|القسم|قسم|الفصل|فصل|الجزء|اولا|ثانيا|ثالثا|رابعا|خامسا|سادسا|سابعا|ثامنا|تاسعا|عاشرا|اعمال|الاعمال|part|section|bill|division|chapter)\b/;
  const SUMMARY_SHEET = /(خلاصه|الخلاصه|ملخص|الملخص|summary|cover|غلاف)/;

  // خريطة الأعمدة من سطر العنوان (مدموجاً مع السطر الذي تحته إن كان عنواناً فرعياً)
  function headerAt(rows, i) {
    const r0 = rows[i] || [], r1 = rows[i + 1] || [];
    const SUBW = /(رقما|رقماً|كتابه|كتابة|دينار|فلس|figures|words|iqd|usd|\$)/i;
    const sub = r1.some(c => txt(c)) && !r1.some(c => isNum(c) && num(c) > 50) && r1.every(c => !txt(c) || isNum(c) || txt(c).length < 25) &&
      (r1.some(c => SUBW.test(txt(c))) || r1.some((c, j) => txt(c) && !isNum(c) && !txt(r0[j])));
    const n = Math.max(r0.length, sub ? r1.length : 0);
    const map = {};
    let last = '';
    for (let j = 0; j < n; j++) {
      let top = nrm(r0[j]);
      if (!top && sub && nrm(r1[j])) top = last;     // خلية مدموجة: العنوان في العمود الأول منها
      else if (top) last = top;
      const s = (top + ' ' + (sub ? nrm(r1[j]) : '')).trim();
      if (!s || WORDS.test(s) || /(فلس|fils)/.test(s)) continue;
      const set = k => { if (map[k] == null) map[k] = j; };
      if (K.code.test(nrm(r0[j]) || s) && !K.name.test(s.replace(/^(رقم البند|البند رقم)/, ''))) set('code');
      else if (K.qty.test(s)) set('qty');
      else if (K.rate.test(s) && !/(الكلي|الاجمالي|total)/.test(s)) set('rate');
      else if (K.amount.test(s)) set('amount');
      else if (K.unit.test(s)) set('unit');
      else if (K.name.test(s)) set('name');
    }
    return { map, rows: sub ? 2 : 1 };
  }

  function parseSheet(rows, sheetName) {
    let hi = -1, H = null;
    for (let i = 0; i < Math.min(rows.length, 40); i++) {
      const h = headerAt(rows, i);
      if (h.map.name != null && (h.map.qty != null || h.map.amount != null || h.map.rate != null)) { hi = i; H = h; break; }
    }
    if (hi < 0) return null;
    const m = H.map, out = [];
    let lastItem = null, pre = '', sinceItem = 0;
    for (let i = hi + H.rows; i < rows.length; i++) {
      const r = rows[i] || [];
      const g = k => (m[k] == null ? '' : r[m[k]]);
      let name = txt(g('name'));
      const code = txt(g('code'));
      const q = num(g('qty')), p = num(g('rate')), a = num(g('amount'));
      const has = v => !isNaN(v) && v !== 0;
      if (!name) { if (code && !isNum(code) && !has(q) && !has(a)) name = code; else continue; }  // سطر ترقيم الأعمدة أو مجموع بلا وصف
      if (TOTAL.test(nrm(name)) || isNum(name)) continue;
      if (K.name.test(nrm(name)) && (K.qty.test(nrm(g('qty'))) || K.unit.test(nrm(g('unit'))) || K.amount.test(nrm(g('amount'))))) continue;   // عنوان الجدول مكرر في صفحة لاحقة
      if (has(q) || has(a) || has(p)) {
        if (pre && name.length <= 40) name = pre + ' — ' + name;
        const qty = has(q) ? q : '', rate = has(p) ? p : '';
        const amount = has(a) ? a : (qty !== '' && rate !== '' ? Math.round(qty * rate * 1000) / 1000 : '');
        lastItem = { level: 1, code, name, unit: txt(g('unit')), qty, rate, amount };
        out.push(lastItem); sinceItem = 0;
        continue;
      }
      // سطر بلا أرقام: عنوان باب، أو تكملة لوصف الفقرة السابقة، أو وصف عام للفقرات التالية
      const long = name.length > 50, head = HEADING.test(nrm(name));
      const cont = lastItem && sinceItem === 0 && !code && !head && (long || /^(و|مع|على|حسب|بما|ب|ل|including|incl|with|as per|and|to|in)\b|^و/i.test(nrm(name)));
      if (cont) {
        lastItem.name = (lastItem.name + ' ' + name).slice(0, 400);
      } else if (!long || code || head) {
        const prev = out[out.length - 1];
        if (prev && prev.heading) prev.name = (prev.name + ' — ' + name).slice(0, 200);   // عنوانان متتاليان: باب ثم قسم
        else out.push({ level: 0, code, name, heading: true });
        lastItem = null; pre = ''; sinceItem++;
      } else {
        pre = name.slice(0, 200); sinceItem++;
      }
    }
    // العنوان الذي لا تتبعه فقرات يُحذف
    const res = out.filter((x, k) => !x.heading || (out[k + 1] && !out[k + 1].heading));
    if (!res.some(x => !x.heading)) return null;
    // فقرات بلا باب في الأعلى: مستوى 0
    let inGroup = false;
    res.forEach(x => { if (x.heading) inGroup = true; else if (!inGroup) x.level = 0; });
    return { name: sheetName, items: res };
  }

  function parse(sheets) {
    let used = (sheets || []).map(s => parseSheet(s.rows || [], s.name)).filter(Boolean);
    const skipped = [];
    if (used.length > 1) {
      const keep = used.filter(s => !SUMMARY_SHEET.test(nrm(s.name)));
      used.filter(s => SUMMARY_SHEET.test(nrm(s.name))).forEach(s => skipped.push(s.name));
      if (keep.length) used = keep;
    }
    let items = [];
    if (used.length > 1) {
      for (const s of used) {
        items.push({ level: 0, name: s.name, heading: true });
        s.items.forEach(x => items.push(Object.assign({}, x, { level: x.level + 1 })));
      }
    } else if (used.length) items = used[0].items;
    const total = items.reduce((t, x) => t + (x.heading ? 0 : (+x.amount || 0)), 0);
    return { items, total, sheets: used.map(s => s.name), skipped };
  }
  return { parse, parseSheet, num };
}));
