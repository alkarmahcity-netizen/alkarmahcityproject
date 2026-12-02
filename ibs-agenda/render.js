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
.hdr{position:relative;background:${c.navy};color:#fff;text-align:center;padding:${pt(16)} 12px ${pt(13)}}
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
.hqr{position:absolute;top:50%;transform:translateY(-50%);${rtl ? 'left' : 'right'}:10px;background:#fff;padding:3px;border-radius:4px;width:${pt(58)};text-align:center}
.hqr svg{display:block;width:100%;height:auto}.hqr small{display:block;color:${c.navy};font-size:${pt(5)};line-height:1.1;margin-top:1px}
.endqr{margin-top:${pt(16)};display:flex;align-items:center;gap:12px;justify-content:center;break-inside:avoid}
.endqr svg{width:26mm;height:26mm}.endqr span{color:${c.navy};font-weight:700;font-size:${pt(sz.body)}}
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
  const qr = opt.qrSvg && doc.qr && doc.qr.inAgenda && !opt.noHeaderQr ? `<div class="hqr">${opt.qrSvg}</div>` : '';
  let h = `<div class="hdr">${qr}${L(H.top, lang) ? `<div class="top" dir="ltr">${esc(L(H.top, lang))}</div>` : ''}<div class="title">${bdi(L(H.title, lang))}</div>${L(H.subtitle, lang) ? `<div class="sub">${bdi(L(H.subtitle, lang))}</div>` : ''}</div>`;
  const band = (doc.band || []).filter(b => L(b, lang) || (b && b.en));
  if (band.length) h += `<div class="band">${band.map(b => `<div>${bdi(L(b, lang))}${enSub(b)}</div>`).join('')}</div>`;
  if (L(doc.theme, lang)) h += `<div class="theme"><b>${bdi(L(doc.theme, lang))}</b>${(lang !== 'en' && st.showEnSections && doc.theme.en) ? `<small dir="ltr">${esc(doc.theme.en)}</small>` : ''}</div>`;
  let n = 0;
  (doc.sections || []).forEach(s => { h += sectionHTML(s, s.noNum ? -1 : n, lang, doc); if (!s.noNum) n++; });
  if (opt.qrSvg && doc.qr && doc.qr.atEnd && !opt.noHeaderQr) h += `<div class="endqr">${opt.qrSvg}<span>${bdi(L(doc.qr.caption, lang))}</span></div>`;
  if (!opt.print && st.footer !== false && L(doc.footer, lang)) h += `<div class="pgfoot">${bdi(L(doc.footer, lang))}  |  ${lang === 'en' ? 'Page' : 'صفحة'} 1…</div>`;
  return h;
}
function renderHTML(doc, opt) {
  opt = opt || {};
  const lang = doc.lang === 'en' ? 'en' : 'ar';
  return `<!doctype html><html lang="${lang}" dir="${lang === 'en' ? 'ltr' : 'rtl'}"><head><meta charset="utf-8"><title>${esc(L(doc.header && doc.header.title, lang))}</title><style>${css(doc, opt)}</style></head><body><div class="page">${bodyHTML(doc, opt)}</div></body></html>`;
}

/* ===== رابط Google Drive ===== */
// يحوّل رابط الملف في Drive إلى رابط تحميل مباشر (المجلدات تبقى كما هي)
function driveDirect(u) {
  u = String(u || '').trim(); let m;
  if ((m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/)) || (m = u.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([\w-]+)/))) return 'https://drive.google.com/uc?export=download&id=' + m[1];
  if ((m = u.match(/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([\w-]+)/))) return `https://docs.google.com/${m[1]}/d/${m[2]}/export?format=${m[1] === 'spreadsheets' ? 'xlsx' : 'pdf'}`;
  return u;
}
function qrLink(doc) { const q = doc.qr || {}; return q.url ? (q.direct ? driveDirect(q.url) : String(q.url).trim()) : ''; }

/* ===== البروشور ===== */
const PAGE = { A4: [210, 297], A5: [148, 210] };
function renderBrochure(doc, days, opt) {
  opt = opt || {};
  const lang = doc.lang === 'en' ? 'en' : 'ar', rtl = lang !== 'en';
  const B = doc.brochure || {}, Q = doc.qr || {};
  const size = PAGE[B.size] ? B.size : 'A4', [PW, PH] = PAGE[size];
  const st = JSON.parse(JSON.stringify(doc.style || {}));
  if (size === 'A5') st.scale = Math.round((st.scale || 100) * 0.74);
  const base = Object.assign({}, doc, { style: st });
  const c = st.colors || {}, k = (st.scale || 100) / 100, pt = v => (v * k).toFixed(2) + 'pt';
  const goldL = c.gold === '#B8902F' ? '#E3B94F' : c.gold;
  const navyRGB = (() => { const h = String(c.navy || '#0E2744').replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) || 0).join(','); })();
  const shade = Math.max(0, Math.min(100, B.shade == null ? 55 : B.shade)) / 100;
  const H = doc.header || {};
  const qr = opt.qrSvg || '', link = qrLink(doc), cap = L(Q.caption, lang);
  const mg = size === 'A5' ? '12mm 12mm 14mm' : '16mm 17mm 18mm';
  const bcss = `
@page{size:${size}}
${opt.part === 'cover' || opt.part === 'back' ? `html,body{background:${c.navy}!important}` : ''}
.bro{width:${opt.print ? 'auto' : PW + 'mm'};margin:${opt.print ? '0' : '12px auto'}}
.sheet{background:#fff;${opt.print ? '' : `padding:${mg};box-shadow:0 2px 14px rgba(0,0,0,.18);margin-bottom:14px;`}}
.cover,.back{page:cover;position:relative;width:${opt.print ? '100%' : PW + 'mm'};height:${opt.print ? (PH - 1) : PH}mm;overflow:hidden;color:#fff;background:${c.navy};break-after:page;page-break-after:always;${opt.print ? '' : 'box-shadow:0 2px 14px rgba(0,0,0,.18);margin-bottom:14px;'}}
.back{page:back;${opt.part ? '' : 'break-before:page;page-break-before:always;'}break-after:auto}
${opt.part === 'cover' ? '.cover{break-after:auto;page-break-after:auto}' : ''}
.cv-img{position:absolute;inset:0;background-size:cover;background-position:center}
.cv-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(${navyRGB},${(shade * 0.55).toFixed(2)}) 0%,rgba(${navyRGB},${(shade * 0.35).toFixed(2)}) 35%,rgba(${navyRGB},${Math.min(1, shade + 0.35).toFixed(2)}) 72%,rgba(${navyRGB},.97) 100%)}
.cv-lines{position:absolute;inset:0;opacity:.18;background:repeating-linear-gradient(135deg,transparent 0 22mm,${c.gold} 22mm 22.6mm)}
.cv-in{position:absolute;inset:0;display:flex;flex-direction:column;padding:${size === 'A5' ? '11mm 11mm 12mm' : '16mm 16mm 18mm'}}
.cv-top{display:flex;align-items:center;gap:6mm}
.cv-top img{max-height:${size === 'A5' ? 13 : 18}mm;max-width:55mm;object-fit:contain}
.cv-top .tp{color:${goldL};font-weight:700;font-size:${pt(11)};letter-spacing:.6px}
.cv-mid{margin-top:auto}
.cv-rule{width:26mm;height:1.6mm;background:${c.gold};margin-bottom:5mm}
.cv-title{font-size:${pt(36)};font-weight:700;line-height:1.15}
.cv-sub{font-size:${pt(17)};margin-top:2mm;opacity:.95}
.cv-tag{font-size:${pt(12)};margin-top:4mm;color:${goldL}}
.cv-band{display:flex;flex-wrap:wrap;gap:3mm;margin-top:7mm}
.cv-band div{background:${c.gold};padding:2mm 4mm;font-weight:700;font-size:${pt(11)};line-height:1.25}
.cv-band small{display:block;font-weight:400;font-size:${pt(8)};opacity:.95}
.cv-foot{display:flex;align-items:flex-end;justify-content:space-between;gap:6mm;margin-top:9mm}
.qrbox{background:#fff;border-radius:2.5mm;padding:2.2mm;width:${size === 'A5' ? 27 : 34}mm;color:${c.navy};text-align:center;flex:0 0 auto}
.qrbox svg{display:block;width:100%;height:auto}
.qrbox small{display:block;font-size:${pt(6.3)};line-height:1.2;margin-top:1mm;font-weight:700}
.cv-days{font-size:${pt(9.5)};opacity:.9;line-height:1.6}
.welcome{break-after:page;page-break-after:always}
.welcome h2{color:${c.navy};font-size:${pt(20)};margin:0 0 3mm;border-bottom:2px solid ${c.gold};padding-bottom:2mm}
.welcome .tx{font-size:${pt(11.5)};line-height:1.9;white-space:pre-line;color:${c.text}}
.day+.day{break-before:page;page-break-before:always}
.bk-in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16mm}
.bk-in .qrbox{width:${size === 'A5' ? 52 : 70}mm;padding:4mm}
.bk-in .qrbox small{font-size:${pt(9)}}
.bk-link{margin-top:5mm;font-family:Arial,sans-serif;font-size:${pt(8)};color:#c9d3e2;word-break:break-all;max-width:150mm}
.bk-ct{margin-top:10mm;font-size:${pt(11)};line-height:1.9;white-space:pre-line}
.bk-in img{max-height:22mm;max-width:70mm;object-fit:contain;margin-bottom:9mm}
.bk-tt{color:${goldL};font-weight:700;font-size:${pt(13)};margin-bottom:6mm}
.sp{background:rgba(255,255,255,.96);color:${c.navy};border-radius:2.5mm;padding:${size === 'A5' ? '2.2mm 3mm' : '3mm 4.5mm'};margin-top:${size === 'A5' ? 5 : 7}mm;border-top:1.2mm solid ${c.gold}}
.sp-tt{font-weight:700;font-size:${pt(8.5)};color:${c.gold};text-align:center;margin-bottom:1.6mm;letter-spacing:.3px}
.sp-g+.sp-g{margin-top:2mm;padding-top:1.8mm;border-top:.3mm solid #e2e6ec}
.sp-t{font-size:${pt(7)};font-weight:700;color:${c.navy};text-align:center;margin-bottom:1.3mm;opacity:.8}
.sp-row{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:${size === 'A5' ? '2.5mm 5mm' : '3mm 7mm'}}
.sp-i{display:flex;flex-direction:column;align-items:center;text-align:center;max-width:44mm}
.sp-i img{object-fit:contain;max-width:40mm;display:block}
.sp-i span{font-size:${pt(6.5)};line-height:1.25;margin-top:.8mm;color:${c.text}}
.sp-i.nologo span{font-size:${pt(9)};font-weight:700;color:${c.navy};margin:0}
.back .sp{width:100%;max-width:${PW - 40}mm;margin-top:10mm}
`;
  const coverImg = opt.coverUrl ? `<div class="cv-img" style="background-image:url('${opt.coverUrl}')"></div><div class="cv-shade"></div>` : '<div class="cv-lines"></div>';
  const band = (doc.band || []).filter(b => L(b, lang));
  const daysList = days.length > 1 ? `<div class="cv-days">${days.map(d => esc([L((d.band || [])[0], lang), L((d.band || [])[1], lang)].filter(Boolean).join(' — ') + (L(d.header && d.header.title, lang) && d !== days[0] ? ' · ' + L(d.header.title, lang) : ''))).join('<br>')}</div>` : '<div></div>';
  const qrBox = (show) => show && qr ? `<div class="qrbox">${qr}${cap ? `<small>${bdi(cap)}</small>` : ''}</div>` : '';
  const part = opt.part || 'all';
  const sps = (B.sponsors || []).filter(x => x.logo || (x.name && (x.name.ar || x.name.en)));
  const spHTML = () => {
    if (!sps.length) return '';
    const n = sps.length, base = n <= 3 ? 15 : n <= 6 ? 12 : n <= 10 ? 9.5 : 7.5, lh = (size === 'A5' ? base * 0.75 : base).toFixed(1);
    const groups = []; for (const x of sps) { const t = L(x.tier, lang) || ''; let g = groups.find(g => g.t === t); if (!g) groups.push(g = { t, items: [] }); g.items.push(x); }
    const url = n => (opt.imgUrl ? opt.imgUrl(n) : '') || '';
    return `<div class="sp">${L(B.spTitle, lang) ? `<div class="sp-tt">${bdi(L(B.spTitle, lang))}</div>` : ''}${groups.map(g => `<div class="sp-g">${g.t ? `<div class="sp-t">${bdi(g.t)}</div>` : ''}<div class="sp-row">${g.items.map(x => {
      const u = x.logo ? url(x.logo) : '', nm = L(x.name, lang) || (x.name && (x.name.en || x.name.ar)) || '';
      return u ? `<div class="sp-i"><img src="${u}" style="max-height:${lh}mm">${nm && B.spNames !== false ? `<span>${bdi(nm)}</span>` : ''}</div>` : `<div class="sp-i nologo"><span>${bdi(nm)}</span></div>`;
    }).join('')}</div></div>`).join('')}</div>`;
  };
  let h = '';
  if (part === 'all' || part === 'cover') h += `<section class="cover">${coverImg}<div class="cv-in">
    <div class="cv-top">${opt.logoUrl ? `<img src="${opt.logoUrl}">` : ''}${L(H.top, lang) ? `<span class="tp" dir="ltr">${esc(L(H.top, lang))}</span>` : ''}</div>
    <div class="cv-mid"><div class="cv-rule"></div><div class="cv-title">${bdi(L(B.title, lang) || L(H.title, lang))}</div>
      ${L(B.subtitle, lang) || L(H.subtitle, lang) ? `<div class="cv-sub">${bdi(L(B.subtitle, lang) || L(H.subtitle, lang))}</div>` : ''}
      ${L(B.tagline, lang) ? `<div class="cv-tag">${bdi(L(B.tagline, lang))}</div>` : ''}
      ${band.length ? `<div class="cv-band">${band.map(b => `<div>${bdi(L(b, lang))}${rtl && st.showEnSections && b.en ? `<small dir="ltr">${esc(b.en)}</small>` : ''}</div>`).join('')}</div>` : ''}</div>
    ${B.spCover !== false ? spHTML() : ''}
    <div class="cv-foot">${daysList}${qrBox(B.qrCover !== false)}</div></div></section>`;
  if (part === 'all' || part === 'inner') {
  if (L(B.welcome, lang)) h += `<div class="sheet welcome"><h2>${bdi(L(B.welcomeTitle, lang) || (rtl ? 'كلمة ترحيبية' : 'Welcome'))}</h2><div class="tx">${esc(L(B.welcome, lang))}</div></div>`;
  for (const d of days) {
    const dd = Object.assign({}, d, { lang, style: st });
    h += `<div class="sheet day">${bodyHTML(dd, { print: true, noHeaderQr: true })}</div>`;
  }
  }
  if ((part === 'all' || part === 'back') && B.back !== false) h += `<section class="back"><div class="bk-in">${opt.logoUrl ? `<img src="${opt.logoUrl}">` : ''}
    ${qr && B.qrBack !== false ? `<div class="bk-tt">${bdi(cap || (rtl ? 'امسح الرمز' : 'Scan me'))}</div><div class="qrbox">${qr}</div>${link ? `<div class="bk-link" dir="ltr">${esc(link)}</div>` : ''}` : `<div class="cv-title">${bdi(L(H.title, lang))}</div>`}
    ${L(B.contact, lang) ? `<div class="bk-ct">${esc(L(B.contact, lang))}</div>` : ''}${B.spBack ? spHTML() : ''}</div></section>`;
  return `<!doctype html><html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(L(H.title, lang))}</title><style>${css(base, opt).replace(/@page\{size:A4\}/, '')}${bcss}</style></head><body><div class="bro">${h}</div></body></html>`;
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
const api = { renderHTML, renderBrochure, footerTemplate, sectionNum, roman, driveDirect, qrLink, PAGE };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.IBSRender = api;
})(this);
