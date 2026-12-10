/* العطل الرسمية المقترحة لكل دولة وسنة.
   الهجرية تُحسب بتقويم أم القرى (Intl islamic-umalqura) وقد تختلف يوماً عن الإعلان الرسمي بحسب رؤية الهلال،
   لذا تُضاف قائمةً قابلة للتعديل والحذف. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Holidays = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DAY = 86400000;
  const iso = d => new Date(d * DAY).toISOString().slice(0, 10);
  const day = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
  // [شهر هجري، أول يوم، آخر يوم، عربي، إنجليزي]
  const H = {
    newYear: [1, 1, 1, 'رأس السنة الهجرية', 'Islamic New Year'],
    ashura: [1, 10, 10, 'عاشوراء', 'Ashura'],
    mawlid: [3, 12, 12, 'المولد النبوي الشريف', "Prophet's Birthday"],
    fitr3: [10, 1, 3, 'عيد الفطر', 'Eid al-Fitr'],
    fitr4: [10, 1, 4, 'عيد الفطر', 'Eid al-Fitr'],
    arafah: [12, 9, 9, 'يوم عرفة', 'Arafat Day'],
    adha3: [12, 10, 12, 'عيد الأضحى', 'Eid al-Adha'],
    adha4: [12, 10, 13, 'عيد الأضحى', 'Eid al-Adha'],
    ghadir: [12, 18, 18, 'عيد الغدير', 'Eid al-Ghadir']
  };
  // [شهر، يوم، عربي، إنجليزي]
  const G = {
    newYear: [1, 1, 'رأس السنة الميلادية', "New Year's Day"], labour: [5, 1, 'عيد العمال', 'Labour Day'], christmas: [12, 25, 'عيد الميلاد المجيد', 'Christmas Day']
  };
  const SETS = {
    IQ: { h: ['newYear', 'ashura', 'mawlid', 'fitr3', 'adha4', 'ghadir'], g: [G.newYear, [1, 6, 'عيد الجيش', 'Army Day'], [3, 21, 'عيد نوروز', 'Nowruz'], G.labour, [7, 14, 'ذكرى ثورة 14 تموز', '14 July Revolution Day'], [10, 3, 'اليوم الوطني', 'National Day'], [12, 10, 'يوم النصر', 'Victory Day'], G.christmas] },
    SA: { h: ['fitr4', 'arafah', 'adha3'], g: [[2, 22, 'يوم التأسيس', 'Founding Day'], [9, 23, 'اليوم الوطني', 'National Day']] },
    AE: { h: ['newYear', 'mawlid', 'fitr3', 'arafah', 'adha3'], g: [G.newYear, [12, 2, 'العيد الوطني', 'National Day'], [12, 3, 'العيد الوطني', 'National Day']] },
    KW: { h: ['newYear', 'mawlid', 'fitr3', 'arafah', 'adha3'], g: [G.newYear, [2, 25, 'العيد الوطني', 'National Day'], [2, 26, 'يوم التحرير', 'Liberation Day']] },
    QA: { h: ['fitr3', 'arafah', 'adha3'], g: [[12, 18, 'اليوم الوطني', 'National Day']] },
    BH: { h: ['newYear', 'ashura', 'mawlid', 'fitr3', 'arafah', 'adha3'], g: [G.newYear, G.labour, [12, 16, 'العيد الوطني', 'National Day'], [12, 17, 'العيد الوطني', 'National Day']] },
    EG: { h: ['newYear', 'mawlid', 'fitr3', 'arafah', 'adha3'], g: [[1, 7, 'عيد الميلاد المجيد', 'Coptic Christmas'], [1, 25, 'عيد ثورة 25 يناير', 'Revolution Day (25 Jan)'], [4, 25, 'عيد تحرير سيناء', 'Sinai Liberation Day'], G.labour, [6, 30, 'ذكرى 30 يونيو', '30 June Revolution'], [7, 23, 'عيد ثورة 23 يوليو', 'Revolution Day (23 Jul)'], [10, 6, 'عيد القوات المسلحة', 'Armed Forces Day']] },
    JO: { h: ['newYear', 'mawlid', 'fitr3', 'arafah', 'adha3'], g: [G.newYear, G.labour, [5, 25, 'عيد الاستقلال', 'Independence Day'], G.christmas] },
    MUSLIM: { h: ['newYear', 'mawlid', 'fitr3', 'arafah', 'adha3'], g: [G.newYear, G.labour] },
    WEST: { h: [], g: [G.newYear, G.christmas] }
  };
  const WEST = new Set(['US', 'GB', 'EU', 'XX']);
  const fmt = (() => { try { return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric' }); } catch (_) { return null; } })();
  function hijri(d) {
    const p = fmt.formatToParts(new Date(d * DAY));
    return { m: +p.find(x => x.type === 'month').value, d: +p.find(x => x.type === 'day').value };
  }
  /* العطل المقترحة لسنة ميلادية: [{date, to?, name}] */
  function forYear(country, year, lang) {
    const set = SETS[country] || (WEST.has(country) ? SETS.WEST : SETS.MUSLIM);
    const en = lang === 'en';
    const out = [];
    for (const [m, d, ar, e] of set.g) out.push({ a: day(year, m, d), b: day(year, m, d), name: en ? e : ar });
    if (fmt && set.h.length) {
      const a = day(year, 1, 1), b = day(year, 12, 31);
      for (const k of set.h) {
        const [hm, d1, d2, ar, e] = H[k];
        let s = null;
        for (let x = a; x <= b + 1; x++) {
          const h = x <= b ? hijri(x) : { m: -1, d: -1 };
          const inside = h.m === hm && h.d >= d1 && h.d <= d2;
          if (inside && s == null) s = x;
          if (!inside && s != null) { out.push({ a: s, b: x - 1, name: en ? e : ar }); s = null; }
        }
      }
    }
    // دمج الأيام المتتالية بالاسم نفسه
    out.sort((x, y) => x.a - y.a);
    const res = [];
    for (const o of out) { const l = res[res.length - 1]; if (l && l.name === o.name && o.a <= l.b + 1) l.b = Math.max(l.b, o.b); else res.push({ ...o }); }
    return res.map(o => (o.b > o.a ? { date: iso(o.a), to: iso(o.b), name: o.name } : { date: iso(o.a), name: o.name }));
  }
  return { forYear };
}));
