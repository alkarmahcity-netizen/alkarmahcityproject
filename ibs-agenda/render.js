/* يولّد صفحة HTML للأجندة (تُستعمل للمعاينة الحية ولتصدير PDF) — نفس تصميم قوالب IBS III */
(function (root) {
'use strict';
const AR_ORD = ['أولاً', 'ثانياً', 'ثالثاً', 'رابعاً', 'خامساً', 'سادساً', 'سابعاً', 'ثامناً', 'تاسعاً', 'عاشراً', 'حادي عشر', 'ثاني عشر', 'ثالث عشر', 'رابع عشر', 'خامس عشر'];
function roman(n) { const m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, r] of m) while (n >= v) { s += r; n -= v; } return s; }
function sectionNum(i, lang) { return lang === 'en' ? roman(i + 1) + '.' : (AR_ORD[i] || String(i + 1)); }
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isLatin = s => !/[؀-ۿ]/.test(String(s || ''));
// نص بلغة الإخراج؛ الإنكليزية تُعرض دائماً باتجاه ltr داخل الصفحة العربية
function L(o, lang) { return (o && o[lang]) || ''; }
function span(text, cls) {
  if (!text) return '';
  const ltr = isLatin(text);
  return `<span class="${cls || ''}"${ltr ? ' dir="ltr"' : ''}>${esc(text)}</span>`;
}
function bdi(text) { return text ? `<bdi${isLatin(text) ? ' dir="ltr"' : ''}>${esc(text)}</bdi>` : ''; }

function css(doc, opt) {
  const st = doc.style || {}, sz = st.sizes || {}, c = st.colors || {};
  const k = (st.scale || 100) / 100;
  const pt = v => (v * k).toFixed(2) + 'pt';
  const q = f => `'${String(f || '').replace(/'/g, '')}'`;
  const rtl = doc.lang !== 'en';
  const arF = q(st.arFont || 'Noto Naskh Arabic'), enF = q(st.enFont || 'Arial');
  // العربية: الخط العربي أولاً (حروفه اللاتينية تُؤخذ من الخط اللاتيني إن لم يحوِها)، الإنكليزية: الخط اللاتيني أولاً
  // «IBS-AR»: الخط العربي المختار مقصوراً على الحروف العربية، فالحروف اللاتينية والأرقام تأتي من الخط اللاتيني كما في القوالب
  const AR_RANGE = 'U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200F,U+25AA';
  const faces = (opt.fontFaces || []).map(f => `@font-face{font-family:${q(f.family)};src:url('${f.url}');font-weight:${f.weight || 400};font-style:normal;font-display:block}`);
  const own = (opt.fontFaces || []).filter(f => f.family === st.arFont);
  const nm = String(st.arFont || '').replace(/'/g, '');
  if (own.length) for (const f of own) faces.push(`@font-face{font-family:'IBS-AR';src:url('${f.url}');font-weight:${f.weight || 400};unicode-range:${AR_RANGE};font-display:block}`);
  else faces.push(`@font-face{font-family:'IBS-AR';src:local('${nm}');font-weight:400;unicode-range:${AR_RANGE}}`,
    `@font-face{font-family:'IBS-AR';src:local('${nm} Bold'),local('${nm.replace(/ /g, '')}-Bold'),local('${nm}');font-weight:700;unicode-range:${AR_RANGE}}`);
  const family = rtl ? `'IBS-AR', ${enF}, ${arF}, Tahoma, sans-serif` : `${enF}, 'IBS-AR', ${arF}, Arial, sans-serif`;
  const facesCss = faces.join('\n');
  return `${facesCss}
@page{size:A4}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:${opt.print ? '#fff' : '#e9edf3'}}
body{font-family:${family};color:${c.text};-webkit-print-color-adjust:exact;print-color-adjust:exact;line-height:1.45}
[dir=ltr],.en{font-family:${enF}, Arial, sans-serif}
.page{width:210mm;margin:${opt.print ? '0' : '12px auto'};background:#fff;padding:${opt.print ? '0 2mm' : '16mm 17mm 18mm'};${opt.print ? '' : 'box-shadow:0 2px 14px rgba(0,0,0,.18);'}}
.hdr{background:${c.navy};color:#fff;text-align:center;padding:${pt(16)} 12px ${pt(13)}}
.hdr .top{color:${c.gold === '#B8902F' ? '#E3B94F' : c.gold};font-weight:700;font-size:${pt(sz.top)};letter-spacing:.3px;font-family:${enF}, Arial, sans-serif}
.hdr .title{font-weight:700;font-size:${pt(sz.title)};line-height:1.25;margin-top:2px}
.hdr .sub{font-size:${pt(sz.subtitle)};opacity:.95}
.band{display:flex;background:${c.gold};color:#fff;padding:${pt(7)} ${pt(14)}}
.band>div{flex:1;text-align:center;font-weight:700;font-size:${pt(sz.band)};line-height:1.25}
.band>div:first-child{text-align:${rtl ? 'right' : 'left'}}.band>div:last-child{text-align:${rtl ? 'left' : 'right'}}
.band small{display:block;font-weight:400;font-size:${pt(sz.band * 0.72)};opacity:.95}
.theme{text-align:center;margin:${pt(14)} 0 ${pt(4)}}
.theme b{display:block;color:${c.navy};font-size:${pt(sz.theme)}}
.theme small{color:${c.muted};font-size:${pt(sz.body)}}
.sec{margin-top:${pt(16)};border-bottom:2px solid ${c.gold};padding-bottom:${pt(5)};margin-bottom:${pt(9)};break-after:avoid;page-break-after:avoid}
.sec .num{color:${c.gold};font-weight:700;font-size:${pt(sz.section)};margin-${rtl ? 'left' : 'right'}:6px}
.sec .t{color:${c.navy};font-weight:700;font-size:${pt(sz.section)}}
.sec small{display:block;color:${c.muted};font-size:${pt(sz.body * 0.98)};line-height:1.2}
.secb{margin-top:${pt(10)};background:${c.navy};color:#fff;padding:${pt(8)} ${pt(12)};break-after:avoid;page-break-after:avoid}
.secb .num{color:${c.gold === '#B8902F' ? '#E3B94F' : c.gold};font-weight:700;font-size:${pt(sz.sector + 1)};margin-${rtl ? 'left' : 'right'}:6px}
.secb .t{font-weight:700;font-size:${pt(sz.sector + 1)}}
.secb small{display:block;opacity:.85;font-size:${pt(sz.body * 0.9)}}
.hall{display:block;color:${c.gold === '#B8902F' ? '#E3B94F' : c.gold};font-weight:700;font-size:${pt(sz.kicker)};margin-top:2px}
.sector{background:${c.navy};color:#fff;padding:${pt(7)} ${pt(12)};margin-top:${pt(8)};break-after:avoid;page-break-after:avoid}
.sector .lb{color:${c.gold === '#B8902F' ? '#E3B94F' : c.gold};font-weight:700;font-size:${pt(sz.kicker + 1)};margin-${rtl ? 'left' : 'right'}:6px;font-family:${enF}, 'IBS-AR', ${arF}, sans-serif}
.sector .t{font-weight:700;font-size:${pt(sz.sector)}}
.sector small{display:block;opacity:.85;font-size:${pt(sz.body * 0.82)};margin-top:1px}
.keep{break-inside:avoid;page-break-inside:avoid}
.row{display:flex;border-bottom:1px solid #dcdfe5;break-inside:avoid;page-break-inside:avoid}
.tm{flex:0 0 17%;background:${c.timeBg};text-align:center;padding:${pt(9)} 4px;font-family:${enF}, Arial, sans-serif}
.tm b{display:block;font-size:${pt(sz.time)};color:${c.navy};line-height:1.15}
.tm span{display:block;font-size:${pt(sz.time * 0.78)};color:${c.muted}}
.tm.tx b{font-family:'IBS-AR', ${arF}, sans-serif}
.row.hl .tm{background:${c.gold}}.row.hl .tm b,.row.hl .tm span{color:#fff}
.ct{flex:1;padding:${pt(9)} ${pt(14)} ${pt(9)}}
.kick{font-size:${pt(sz.kicker)};font-weight:700;color:${c.teal}}
.row.hl .kick{color:${c.gold}}
.it{font-size:${pt(sz.itemTitle)};font-weight:700;color:${c.navy};line-height:1.35}
.it2{font-size:${pt(sz.body)};color:${c.teal};margin-top:3px}
.desc{font-size:${pt(sz.body)};color:${c.muted};margin-top:3px}
.gl{font-size:${pt(sz.kicker + 0.5)};font-weight:700;color:${c.gold};margin-top:${pt(6)}}
ul{list-style:none;margin:${pt(2)} 0 0;padding:0}
li{font-size:${pt(sz.body)};margin:${pt(2.5)} 0;line-height:1.4}
li:before{content:'▪';color:${c.gold};font-size:.8em;margin-${rtl ? 'left' : 'right'}:5px}
li .nm{font-weight:700;color:${c.text}}li.plain .nm{font-weight:400}
li .rl{color:${c.muted}}li .dash{color:${c.muted};margin:0 6px}
li .tt{color:${c.gold};font-weight:700;margin-${rtl ? 'left' : 'right'}:8px;font-family:${enF}, Arial, sans-serif}
.mod{font-size:${pt(sz.body)};margin-top:${pt(5)}}
.mod .lbl{color:${c.gold};font-weight:700;margin-${rtl ? 'left' : 'right'}:5px}
.mod .nm{font-weight:700}.mod .rl{color:${c.muted}}.mod .dash{color:${c.muted};margin:0 6px}
.pgfoot{text-align:center;color:${c.muted};font-size:${pt(8)};margin-top:${pt(18)};border-top:1px solid #e4e6ea;padding-top:6px}
`;
}

function entryHTML(e, lang, opt) {
  const name = L(e.name, lang), role = L(e.role, lang);
  if (!name && !role) return '';
  const t = e.t ? `<span class="tt" dir="ltr">${esc(e.t)}</span>` : '';
  return `<li class="${e.strong === false ? 'plain' : ''}">${t}${name ? `<span class="nm">${bdi(name)}</span>` : ''}${name && role ? '<span class="dash">—</span>' : ''}${role ? `<span class="rl">${bdi(role)}</span>` : ''}</li>`;
}
function groupHTML(g, lang, opt) {
  const items = (g.entries || []).map(e => entryHTML(e, lang, opt)).filter(Boolean);
  if (!items.length) return '';
  const label = L(g.label, lang);
  if (g.kind === 'moderator' && lang !== 'en') {
    // العربية: «يدير الجلسة: الاسم — الصفة» في سطر واحد كما في القالب
    return (g.entries || []).map(e => { const n = L(e.name, lang), r = L(e.role, lang); if (!n && !r) return ''; return `<div class="mod"><span class="lbl">${esc(label || 'يدير الجلسة')}:</span><span class="nm">${bdi(n)}</span>${n && r ? '<span class="dash">—</span>' : ''}${r ? `<span class="rl">${bdi(r)}</span>` : ''}</div>`; }).join('');
  }
  return `${label ? `<div class="gl">${bdi(label)}</div>` : ''}<ul>${items.join('')}</ul>`;
}
function itemHTML(b, lang, doc) {
  const st = doc.style || {};
  const start = b.start || L(b.startText, lang);
  const isTx = !b.start && L(b.startText, lang);
  let kick = L(b.kicker, lang);
  const place = L(b.place, lang);
  if (place && lang === 'en') kick = kick ? kick + '  ·  ' + place : place;
  const title = L(b.title, lang), desc = L(b.desc, lang);
  const en2 = lang !== 'en' && st.showEnItems && b.title && b.title.en && b.title.en !== title ? b.title.en : '';
  let body = '';
  if (kick) body += `<div class="kick">${bdi(kick)}</div>`;
  if (title) body += `<div class="it">${bdi(title)}</div>`;
  if (en2) body += `<div class="it2" dir="ltr" style="text-align:${lang === 'en' ? 'left' : 'right'}">${esc(en2)}</div>`;
  if (place && lang !== 'en') body += `<div class="desc">${lang === 'ar' ? 'المكان: ' : ''}${bdi(place)}</div>`;
  if (desc) body += `<div class="desc">${bdi(desc)}</div>`;
  for (const g of (b.groups || [])) body += groupHTML(g, lang);
  return `<div class="row${b.hl ? ' hl' : ''}"><div class="tm${isTx ? ' tx' : ''}">${start ? `<b>${esc(start)}</b>` : ''}${b.end ? `<span>${esc(b.end)}</span>` : ''}</div><div class="ct">${body}</div></div>`;
}
function sectorHTML(b, lang, doc) {
  const st = doc.style || {};
  const lb = L(b.label, lang), t = L(b.title, lang);
  const sub = L(b.sub, lang) || (lang !== 'en' && st.showEnSections ? (b.sub && b.sub.en) || '' : '');
  const hall = L(b.hall, lang);
  return `<div class="sector">${lb ? `<span class="lb">${bdi(lb)}</span>` : ''}<span class="t">${bdi(t)}</span>${sub ? `<small dir="${isLatin(sub) ? 'ltr' : 'rtl'}" style="text-align:${lang === 'en' ? 'left' : 'right'}">${esc(sub)}</small>` : ''}${hall ? `<span class="hall">${bdi(hall)}</span>` : ''}</div>`;
}
function sectionHTML(s, i, lang, doc) {
  const st = doc.style || {};
  const t = L(s.title, lang);
  const en = lang !== 'en' && st.showEnSections && s.title && s.title.en ? s.title.en : '';
  const hall = L(s.hall, lang);
  const num = s.noNum ? '' : sectionNum(i, lang);
  let h;
  if (s.style === 'banner') h = `<div class="secb"><span class="num">${esc(num)}</span><span class="t">${bdi(t)}</span>${en ? `<small dir="ltr" style="text-align:right">${esc(en)}</small>` : ''}${hall ? `<span class="hall">${bdi(hall)}</span>` : ''}</div>`;
  else h = `<div class="sec"><span class="num">${esc(num)}</span><span class="t">${bdi(t)}</span>${en ? `<small dir="ltr" style="text-align:right">${esc(en)}</small>` : ''}${hall ? `<span class="hall" style="color:${(st.colors || {}).gold}">${bdi(hall)}</span>` : ''}</div>`;
  // العنوان وأول جلسة بعده (وكذلك شريط القطاع وجلسته الأولى) لا يفترقان بين صفحتين
  const bl = s.blocks || [];
  let out = '', pend = h;
  for (const b of bl) {
    const x = b.type === 'sector' ? sectorHTML(b, lang, doc) : itemHTML(b, lang, doc);
    if (b.type === 'sector') { pend += x; continue; }
    out += pend ? `<div class="keep">${pend}${x}</div>` : x; pend = '';
  }
  return out + (pend ? `<div class="keep">${pend}</div>` : '');
}
function bodyHTML(doc, opt) {
  const lang = doc.lang === 'en' ? 'en' : 'ar';
  const st = doc.style || {};
  const H = doc.header || {};
  const enSub = (o) => (lang !== 'en' && st.showEnSections && o && o.en) ? `<small dir="ltr">${esc(o.en)}</small>` : '';
  let h = `<div class="hdr">${L(H.top, lang) ? `<div class="top" dir="ltr">${esc(L(H.top, lang))}</div>` : ''}<div class="title">${bdi(L(H.title, lang))}</div>${L(H.subtitle, lang) ? `<div class="sub">${bdi(L(H.subtitle, lang))}</div>` : ''}</div>`;
  const band = (doc.band || []).filter(b => L(b, lang) || (b && b.en));
  if (band.length) h += `<div class="band">${band.map(b => `<div>${bdi(L(b, lang))}${enSub(b)}</div>`).join('')}</div>`;
  if (L(doc.theme, lang)) h += `<div class="theme"><b>${bdi(L(doc.theme, lang))}</b>${(lang !== 'en' && st.showEnSections && doc.theme.en) ? `<small dir="ltr">${esc(doc.theme.en)}</small>` : ''}</div>`;
  let n = 0;
  (doc.sections || []).forEach(s => { h += sectionHTML(s, s.noNum ? -1 : n, lang, doc); if (!s.noNum) n++; });
  if (!opt.print && st.footer !== false && L(doc.footer, lang)) h += `<div class="pgfoot">${bdi(L(doc.footer, lang))}  |  ${lang === 'en' ? 'Page' : 'صفحة'} 1…</div>`;
  return h;
}
function renderHTML(doc, opt) {
  opt = opt || {};
  const lang = doc.lang === 'en' ? 'en' : 'ar';
  return `<!doctype html><html lang="${lang}" dir="${lang === 'en' ? 'ltr' : 'rtl'}"><head><meta charset="utf-8"><title>${esc(L(doc.header && doc.header.title, lang))}</title><style>${css(doc, opt)}</style></head><body><div class="page">${bodyHTML(doc, opt)}</div></body></html>`;
}
// تذييل الصفحات (رقم الصفحة) لتصدير PDF
function footerTemplate(doc) {
  const lang = doc.lang === 'en' ? 'en' : 'ar', st = doc.style || {};
  if (st.footer === false) return '<div></div>';
  const txt = esc(L(doc.footer, lang));
  const f = `'${String(lang === 'en' ? st.enFont : st.arFont).replace(/'/g, '')}', Tahoma, Arial, sans-serif`;
  const pg = lang === 'en' ? 'Page' : 'صفحة';
  return `<div dir="${lang === 'en' ? 'ltr' : 'rtl'}" style="width:100%;text-align:center;font-size:7.5pt;color:#6B7280;font-family:${f};padding:0 15mm">${txt ? txt + '&nbsp;&nbsp;|&nbsp;&nbsp;' : ''}${pg} <span class="pageNumber" style="font-size:10pt;color:#14243B"></span></div>`;
}
const api = { renderHTML, footerTemplate, sectionNum, roman };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.IBSRender = api;
})(this);
