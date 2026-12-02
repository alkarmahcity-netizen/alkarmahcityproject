'use strict';
/* تصدير الأجندة إلى Word (.docx) بنفس تصميم القالب: ترويسة كحلية، شريط ذهبي، جداول الجلسات وعمود الوقت */
const D = require('docx');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType, BorderStyle, Footer, PageNumber, VerticalAlign, TableLayoutType, HeightRule } = D;
const { sectionNum, itemQrLink } = require('./render');

const hasAr = s => /[؀-ۿ]/.test(String(s || ''));
const hex = c => String(c || '#000000').replace('#', '').toUpperCase();
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NOB = { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE };

function buildDocx(doc, xopt) {
  xopt = xopt || {};
  const lang = doc.lang === 'en' ? 'en' : 'ar', rtl = lang !== 'en';
  const st = doc.style || {}, sz = st.sizes || {}, C = st.colors || {}, k = (st.scale || 100) / 100;
  const L = o => (o && o[lang]) || '';
  const hp = v => Math.round(v * k * 2);                         // نقاط → أنصاف نقاط
  const lightGold = hex(C.gold) === 'B8902F' ? 'E3B94F' : hex(C.gold);
  const font = { ascii: st.enFont || 'Arial', hAnsi: st.enFont || 'Arial', cs: st.arFont || 'Arial', eastAsia: st.arFont || 'Arial' };
  const run = (text, o = {}) => new TextRun({ text: String(text), font, size: hp(o.size || sz.body), sizeComplexScript: hp(o.size || sz.body), bold: !!o.bold, boldComplexScript: !!o.bold, color: hex(o.color || C.text), rightToLeft: hasAr(text) || (rtl && !/[A-Za-z0-9]/.test(String(text))) });
  const para = (children, o = {}) => new Paragraph({ children, bidirectional: o.ltr ? false : rtl, alignment: o.center ? AlignmentType.CENTER : (o.ltr ? (rtl ? AlignmentType.RIGHT : AlignmentType.LEFT) : AlignmentType.LEFT),
    spacing: { before: o.before || 0, after: o.after == null ? 40 : o.after, line: rtl ? 228 : 252, lineRule: D.LineRuleType.AUTO }, keepNext: !!o.keepNext, keepLines: true, border: o.border });
  const cell = (children, o = {}) => new TableCell({ children, shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: hex(o.fill) } : undefined, verticalAlign: o.v || VerticalAlign.TOP,
    width: o.w ? { size: o.w, type: WidthType.DXA } : undefined, margins: { top: o.mt == null ? 130 : o.mt, bottom: o.mb == null ? 130 : o.mb, left: o.ml == null ? 160 : o.ml, right: o.mr == null ? 160 : o.mr },
    borders: o.borders || { top: NONE, left: NONE, right: NONE, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'DCDFE5' } } });
  const W = 9638;                                                  // عرض المتن بالـ twips (A4 بهامش 17 ملم)
  const table = (rows, widths) => new Table({ rows, width: { size: W, type: WidthType.DXA }, columnWidths: widths || [W], layout: TableLayoutType.FIXED, visuallyRightToLeft: rtl, borders: NOB });
  const gap = (pt) => new Paragraph({ children: [new TextRun({ text: '', size: 2 })], spacing: { before: 0, after: 0, line: Math.max(20, Math.round((pt || 1) * 20)), lineRule: D.LineRuleType.EXACT } });
  const out = [];

  /* الترويسة */
  const H = doc.header || {};
  const hdr = [];
  if (L(H.top)) hdr.push(para([run(L(H.top), { size: sz.top, bold: true, color: '#' + lightGold })], { center: true, after: 20 }));
  hdr.push(para([run(L(H.title), { size: sz.title, bold: true, color: '#FFFFFF' })], { center: true, after: 10 }));
  if (L(H.subtitle)) hdr.push(para([run(L(H.subtitle), { size: sz.subtitle, color: '#FFFFFF' })], { center: true, after: 0 }));
  out.push(table([new TableRow({ children: [cell(hdr, { fill: C.navy, mt: 300, mb: 240, borders: { top: NONE, bottom: NONE, left: NONE, right: NONE } })] })]));
  const band = (doc.band || []).filter(b => L(b));
  if (band.length) {
    const bw = Math.floor(W / band.length);
    out.push(table([new TableRow({ children: band.map((b, i) => {
      const ps = [para([run(L(b), { size: sz.band, bold: true, color: '#FFFFFF' })], { center: true, after: 0 })];
      if (rtl && st.showEnSections && b.en) ps.push(para([run(b.en, { size: sz.band * 0.72, color: '#FFFFFF' })], { center: true, after: 0 }));
      return cell(ps, { fill: C.gold, w: bw, mt: 110, mb: 110, borders: { top: NONE, bottom: NONE, left: NONE, right: NONE } });
    }) })], band.map(() => bw)));
  }
  if (L(doc.theme)) {
    out.push(para([run(L(doc.theme), { size: sz.theme, bold: true, color: C.navy })], { center: true, before: 260, after: 0 }));
    if (rtl && st.showEnSections && doc.theme.en) out.push(para([run(doc.theme.en, { size: sz.body, color: C.muted })], { center: true, after: 60 }));
  }

  /* مفتاح المسارات (ج) */
  const trackOf = b => b && b.track ? (doc.tracks || []).find(t => t.id === b.track) : null;
  if (st.trackLegend !== false) {
    const used = new Set(); for (const s of doc.sections || []) for (const b of s.blocks || []) if (b.track) used.add(b.track);
    const tr = (doc.tracks || []).filter(t => used.has(t.id) && L(t.name));
    if (tr.length) out.push(para(tr.flatMap((t, i) => [run((i ? '      ' : '') + '● ', { size: sz.body * 1.1, color: t.color }), run(L(t.name), { size: sz.body * 0.92 })]), { center: true, before: 120, after: 60 }));
  }
  /* البرنامج في لمحة (د) */
  if (doc.glance && doc.glance.agenda) {
    out.push(para([run(L(doc.glance.title) || (rtl ? 'البرنامج في لمحة' : 'Programme at a Glance'), { size: sz.section, bold: true, color: C.navy })], { center: true, before: 260, after: 120,
      border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: hex(C.gold), space: 4 } } }));
    const gw = Math.round(W * 0.22), rows = [];
    for (const s of doc.sections || []) {
      if (L(s.title)) rows.push(new TableRow({ cantSplit: true, children: [new TableCell({ columnSpan: 2, width: { size: W, type: WidthType.DXA }, margins: { top: 110, bottom: 30, left: 80, right: 80 },
        borders: { top: NONE, left: NONE, right: NONE, bottom: { style: BorderStyle.SINGLE, size: 6, color: hex(C.gold) } },
        children: [para([run(L(s.title), { size: sz.body * 0.95, bold: true, color: C.gold })], { after: 0, keepNext: true })] })] }));
      for (const b of s.blocks || []) {
        if (b.type === 'sector') continue;
        const tm = b.start ? b.start + (b.end ? ' – ' + b.end : '') : L(b.startText);
        const ttl = L(b.title) || L(b.kicker); if (!ttl && !tm) continue;
        const t = trackOf(b);
        const r = []; if (t) r.push(run('● ', { color: t.color, size: sz.body * 0.9 }));
        r.push(run(ttl, { bold: true, size: sz.body * 0.9 }));
        if (L(b.title) && L(b.kicker)) r.push(run('   ' + L(b.kicker), { color: C.muted, size: sz.body * 0.82 }));
        const o = { mt: 40, mb: 40, ml: 80, mr: 80, fill: b.hl ? C.timeBg : undefined };
        rows.push(new TableRow({ cantSplit: true, children: [cell([para([run(tm || ' ', { bold: true, color: C.navy, size: sz.body * 0.9 })], { after: 0, ltr: true })], Object.assign({ w: gw }, o)), cell([para(r, { after: 0 })], Object.assign({ w: W - gw }, o))] }));
      }
    }
    if (rows.length) out.push(new Table({ rows, width: { size: W, type: WidthType.DXA }, columnWidths: [gw, W - gw], layout: TableLayoutType.FIXED, visuallyRightToLeft: rtl, borders: NOB }));
    out.push(new Paragraph({ children: [new D.PageBreak()] }));
  }

  /* الأقسام */
  const entryPara = (e, g) => {
    const name = L(e.name), role = L(e.role); if (!name && !role) return null;
    const r = [run('▪  ', { size: sz.body * 0.8, color: C.gold })];
    if (e.t) r.push(run(e.t + '   ', { bold: true, color: C.gold }));
    if (name) r.push(run(name, { bold: e.strong !== false }));
    if (name && role) r.push(run('  —  ', { color: C.muted }));
    if (role) r.push(run(role, { color: C.muted }));
    return para(r, { after: 30 });
  };
  const itemRow = (b) => {
    const ps = [];
    let kick = L(b.kicker); const place = L(b.place);
    if (place && !rtl) kick = kick ? kick + '  ·  ' + place : place;
    const trk = trackOf(b);
    const kr = [];
    if (trk && L(trk.name)) kr.push(run('● ' + L(trk.name) + (kick ? '   ' : ''), { size: sz.kicker, bold: true, color: trk.color }));
    if (kick) kr.push(run(kick, { size: sz.kicker, bold: true, color: b.hl ? C.gold : C.teal }));
    if (kr.length) ps.push(para(kr, { after: 10 }));
    if (L(b.title)) ps.push(para([run(L(b.title), { size: sz.itemTitle, bold: true, color: C.navy })], { after: 30 }));
    if (rtl && st.showEnItems && b.title && b.title.en && b.title.en !== L(b.title)) ps.push(para([run(b.title.en, { color: C.teal })], { after: 30, ltr: true }));
    if (place && rtl) ps.push(para([run('المكان: ' + place, { color: C.muted })], { after: 30 }));
    if (L(b.desc)) ps.push(para([run(L(b.desc), { color: C.muted })], { after: 30 }));
    for (const g of b.groups || []) {
      const es = (g.entries || []).filter(e => L(e.name) || L(e.role)); if (!es.length) continue;
      if (g.kind === 'moderator' && rtl) {
        for (const e of es) { const r = [run((L(g.label) || 'يدير الجلسة') + ':  ', { bold: true, color: C.gold }), run(L(e.name), { bold: true })]; if (L(e.role)) r.push(run('  —  ', { color: C.muted }), run(L(e.role), { color: C.muted })); ps.push(para(r, { before: 60, after: 20 })); }
        continue;
      }
      if (L(g.label)) ps.push(para([run(L(g.label), { size: sz.kicker + 0.5, bold: true, color: C.gold })], { before: 80, after: 20, keepNext: true }));
      for (const e of es) { const p = entryPara(e, g); if (p) ps.push(p); }
    }
    if (!ps.length) ps.push(para([run('')]));
    const start = b.start || L(b.startText);
    const tm = [para([run(start || ' ', { size: sz.time, bold: true, color: b.hl ? '#FFFFFF' : C.navy })], { center: true, after: 0 })];
    if (b.end) tm.push(para([run(b.end, { size: sz.time * 0.78, color: b.hl ? '#FFFFFF' : C.muted })], { center: true, after: 0 }));
    const ql = itemQrLink(b);
    if (ql && xopt.itemQr && xopt.itemQr[ql]) {
      tm.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 0 }, children: [new D.ImageRun({ data: xopt.itemQr[ql], transformation: { width: 62, height: 62 } })] }));
      if (L(b.qr.label)) tm.push(para([run(L(b.qr.label), { size: 6, bold: true, color: b.hl ? '#FFFFFF' : C.navy })], { center: true, after: 0 }));
    }
    const tw = Math.round(W * 0.17);
    return new TableRow({ cantSplit: true, children: [cell(tm, { fill: b.hl ? C.gold : C.timeBg, w: tw, ml: 60, mr: 60 }), cell(ps, { w: W - tw, ml: 260, mr: 260 })] });
  };
  const banner = (ps) => table([new TableRow({ cantSplit: true, children: [cell(ps, { fill: C.navy, mt: 120, mb: 120, ml: 220, mr: 220, borders: { top: NONE, bottom: NONE, left: NONE, right: NONE } })] })]);
  let n = 0;
  for (const s of doc.sections || []) {
    const num = s.noNum ? '' : sectionNum(n++, lang);
    const enT = rtl && st.showEnSections && s.title && s.title.en ? s.title.en : '';
    if (s.style === 'banner') {
      out.push(gap(8));
      const ps = [para([run(num + '  ', { size: sz.sector + 1, bold: true, color: '#' + lightGold }), run(L(s.title), { size: sz.sector + 1, bold: true, color: '#FFFFFF' })], { after: 10, keepNext: true })];
      if (enT) ps.push(para([run(enT, { size: sz.body * 0.9, color: '#D8DEE8' })], { after: 10 }));
      if (L(s.hall)) ps.push(para([run(L(s.hall), { size: sz.kicker, bold: true, color: '#' + lightGold })], { after: 0 }));
      out.push(banner(ps));
    } else {
      out.push(para([run(num + '  ', { size: sz.section, bold: true, color: C.gold }), run(L(s.title), { size: sz.section, bold: true, color: C.navy })], { before: 320, after: enT ? 0 : 120, keepNext: true,
        border: enT ? undefined : { bottom: { style: BorderStyle.SINGLE, size: 14, color: hex(C.gold), space: 4 } } }));
      if (enT) out.push(para([run(enT, { size: sz.body, color: C.muted })], { after: 140, keepNext: true, border: { bottom: { style: BorderStyle.SINGLE, size: 14, color: hex(C.gold), space: 4 } } }));
      if (L(s.hall)) out.push(para([run(L(s.hall), { size: sz.kicker, bold: true, color: C.gold })], { after: 60, keepNext: true }));
    }
    let rows = [];
    const flush = () => { if (rows.length) { out.push(table(rows, [Math.round(W * 0.17), W - Math.round(W * 0.17)])); rows = []; } };
    for (const b of s.blocks || []) {
      if (b.type === 'sector') {
        flush(); out.push(gap(8));
        const sub = L(b.sub) || (rtl && st.showEnSections ? (b.sub && b.sub.en) || '' : '');
        const ps = [para([run(L(b.label) + '  ', { size: sz.kicker + 1, bold: true, color: '#' + lightGold }), run(L(b.title), { size: sz.sector, bold: true, color: '#FFFFFF' })], { after: 0, keepNext: true })];
        if (sub) ps.push(para([run(sub, { size: sz.body * 0.82, color: '#D8DEE8' })], { after: 0 }));
        if (L(b.hall)) ps.push(para([run(L(b.hall), { size: sz.kicker, bold: true, color: '#' + lightGold })], { after: 0 }));
        out.push(banner(ps));
      } else rows.push(itemRow(b));
    }
    flush();
  }
  if (xopt.qrPng) {
    const cap = ((doc.qr || {}).caption || {})[lang] || '';
    out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 300, after: 40 }, keepNext: true, children: [new D.ImageRun({ data: xopt.qrPng, transformation: { width: 105, height: 105 } })] }));
    if (cap) out.push(para([run(cap, { bold: true, color: C.navy })], { center: true }));
  }
  out.push(gap(1));

  const footer = st.footer === false ? undefined : { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, bidirectional: rtl, children: [
    run((L(doc.footer) ? L(doc.footer) + '   |   ' : '') + (rtl ? 'صفحة ' : 'Page '), { size: 7.5 / k, color: C.muted }),
    new TextRun({ children: [PageNumber.CURRENT], size: 20, sizeComplexScript: 20, color: hex(C.text), font })] })] }) };
  const d = new Document({
    creator: 'لوحة مشاريع IBS', title: L(H.title), description: doc.name || '',
    styles: { default: { document: { run: { font, size: hp(sz.body), sizeComplexScript: hp(sz.body) }, paragraph: { spacing: { after: 40 } } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 907, bottom: 1020, left: 964, right: 964, footer: 450 } }, bidi: rtl }, footers: footer, children: out }]
  });
  return Packer.toBuffer(d);
}
module.exports = { buildDocx };
