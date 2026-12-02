'use strict';
/* واجهة «لوحة مشاريع IBS»: لوحة الأجندات + المحرر ثنائي اللغة + الخطوط والتنسيق + التصدير */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const api = window.ibs;
const TPL = window.IBSTemplates, R = window.IBSRender;
const el = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
};
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let settings = {}, faces = [], doc = null, sysFonts = null, info = {}, qrSvg = '', qrFor = '', pvMode = 'agenda', incDocs = {}, qrMap = {}, qrMapFor = '';
const opened = new WeakSet();          // البطاقات المفتوحة في المحرر

function toast(msg, ms, actions) {
  const t = $('#toast'); t.innerHTML = esc(msg); t.hidden = false;
  for (const a of actions || []) { const x = el('a', { text: a.label, onclick: () => { a.fn(); t.hidden = true; } }); t.append(x); }
  clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, ms || 3500);
}
function modal(build) {
  const m = $('#modal'), b = $('#modalBody'); b.innerHTML = '';
  const close = () => { m.hidden = true; };
  build(b, close); m.hidden = false;
  m.onclick = e => { if (e.target === m) close(); };
  return close;
}

/* ===== حجم خط الواجهة ===== */
function applyUiZoom() { const z = settings.uiZoom || 100; document.documentElement.style.setProperty('--fs', (14 * z / 100) + 'px'); $('#uiZoomVal').textContent = z + '%'; }
$('#uiPlus').onclick = () => { settings.uiZoom = Math.min(170, (settings.uiZoom || 100) + 10); applyUiZoom(); api.setSettings({ uiZoom: settings.uiZoom }); };
$('#uiMinus').onclick = () => { settings.uiZoom = Math.max(70, (settings.uiZoom || 100) - 10); applyUiZoom(); api.setSettings({ uiZoom: settings.uiZoom }); };
$('#btnData').onclick = () => api.openData();

/* ===== لوحة المشاريع ===== */
async function showBoard() {
  doc = null; $('#editor').hidden = true; $('#board').hidden = false;
  const list = await api.list(); const q = $('#search').value.trim();
  const C = $('#cards'); C.innerHTML = '';
  const shown = list.filter(p => !q || JSON.stringify([p.name, p.header, p.band]).includes(q));
  $('#empty').hidden = list.length > 0;
  for (const p of shown) {
    const L = o => (o && (o.ar || o.en)) || '';
    const band = (p.band || []).map(L).filter(Boolean);
    const card = el('div', { class: 'pcard', ondblclick: () => openDoc(p.id) },
      el('div', { class: 'ph' }, el('small', { text: (p.header && (p.header.top.en || p.header.top.ar)) || '' }), el('b', { text: L(p.header && p.header.title) || 'بلا عنوان' })),
      band.length ? el('div', { class: 'pb' }, band.map(b => el('span', { text: b }))) : null,
      el('div', { class: 'pm' }, el('div', { class: 'nm', text: p.name || '' }),
        el('span', { class: 'chip', text: p.sections + ' أقسام' }), el('span', { class: 'chip', text: p.sessions + ' جلسة' }), el('span', { class: 'chip', text: p.people + ' متحدث/مشارك' }),
        el('div', { style: { marginTop: '6px', fontSize: '.85em' }, text: 'آخر تعديل: ' + new Date(p.updated || 0).toLocaleString('ar-IQ') })),
      el('div', { class: 'pa' },
        el('button', { class: 'primary sm', text: 'فتح', onclick: e => { e.stopPropagation(); openDoc(p.id); } }),
        el('button', { class: 'sm', text: 'نسخ مكرر', title: 'إنشاء أجندة جديدة من هذه (لتغيير المتغيرات فقط)', onclick: async e => { e.stopPropagation(); await api.duplicate(p.id); showBoard(); } }),
        el('button', { class: 'sm', text: '⬇ PDF', onclick: async e => { e.stopPropagation(); exportAs('pdf', await api.get(p.id)); } }),
        el('button', { class: 'sm', text: '⬇ Word', onclick: async e => { e.stopPropagation(); exportAs('docx', await api.get(p.id)); } }),
        el('span', { class: 'spacer' }),
        el('button', { class: 'sm danger ghost', text: 'حذف', onclick: e => { e.stopPropagation(); confirmBox(`حذف «${p.name}»؟ (تُنقل إلى مجلد المحذوفات ويمكن استرجاعها)`, async () => { await api.remove(p.id); showBoard(); }); } })));
    card.addEventListener('click', () => openDoc(p.id));
    C.append(card);
  }
}
function confirmBox(msg, yes) {
  modal((b, close) => { b.append(el('h2', { text: 'تأكيد' }), el('div', { text: msg }), el('div', { class: 'mfoot' }, el('button', { text: 'إلغاء', onclick: close }), el('button', { class: 'primary', text: 'نعم', onclick: () => { close(); yes(); } }))); });
}
$('#search').oninput = () => showBoard();
$('#btnNew').onclick = async () => {
  const tpls = await api.templates();
  modal((b, close) => {
    b.append(el('h2', { text: 'أجندة جديدة — اختر القالب' }));
    for (const t of tpls) b.append(el('button', { class: 'tpl', onclick: async () => {
      close(); const id = await api.create(t.id);
      if (settings.defaultStyle) { const d = await api.get(id); d.style = Object.assign(d.style || {}, clone(settings.defaultStyle), { showEnItems: d.style.showEnItems }); await api.save(d); }
      openDoc(id);
    } }, el('b', { text: t.name }), el('small', { text: t.id === 'blank' ? 'ابدأ من الصفر بنفس التصميم' : 'نفس القالب ببياناته — غيّر المتغيرات فقط (الأسماء، الأوقات، العناوين…)' })));
    b.append(el('div', { class: 'mfoot' }, el('button', { text: 'إلغاء', onclick: close })));
  });
};
$('#btnImport').onclick = async () => { const ids = await api.importJson(); if (ids.length) { toast('تم استيراد ' + ids.length + ' أجندة'); showBoard(); } };

/* ===== المحرر ===== */
let hist = [], hpos = -1, saveT = null, pvT = null, lastSaved = '';
async function openDoc(id) {
  const d = await api.get(id); if (!d) return toast('تعذّر فتح الأجندة');
  doc = d; incDocs = {}; doc.style = Object.assign(clone(TPL.STYLE_DEFAULT), doc.style || {});
  doc.style.sizes = Object.assign(clone(TPL.STYLE_DEFAULT.sizes), doc.style.sizes || {});
  doc.style.colors = Object.assign(clone(TPL.STYLE_DEFAULT.colors), doc.style.colors || {});
  hist = [JSON.stringify(doc)]; hpos = 0; lastSaved = hist[0];
  $('#board').hidden = true; $('#editor').hidden = false;
  $('#docName').value = doc.name || '';
  ensureBro(); setLangSeg(); buildContent(); buildStyle(); buildBro(); await refreshQr(); await loadIncluded(); preview(true); setSave('محفوظ ✓');
}
$('#btnBack').onclick = async () => { await saveNow(); showBoard(); };
$('#docName').oninput = e => { doc.name = e.target.value; changed(); };
function setLangSeg() { $$('#langSeg button').forEach(b => b.classList.toggle('on', b.dataset.lang === (doc.lang || 'ar'))); }
$$('#langSeg button').forEach(b => b.onclick = () => { doc.lang = b.dataset.lang; setLangSeg(); changed(true); });
$$('.tabs button').forEach(b => b.onclick = () => { $$('.tabs button').forEach(x => x.classList.toggle('on', x === b)); for (const t of ['content', 'style', 'bro']) $('#tab-' + t).hidden = b.dataset.tab !== t; if (b.dataset.tab === 'bro') { buildBro(); setPv('brochure'); } });

function setSave(s) { $('#saveState').textContent = s; }
function changed(structural) {
  setSave('… غير محفوظ');
  clearTimeout(saveT); saveT = setTimeout(saveNow, 700);
  clearTimeout(pvT); pvT = setTimeout(() => refreshQr().then(preview), structural ? 0 : 260);
  if (structural) snapshot(); else { clearTimeout(changed._h); changed._h = setTimeout(snapshot, 900); }
}
function snapshot() {
  const s = JSON.stringify(doc); if (s === hist[hpos]) return;
  hist = hist.slice(0, hpos + 1); hist.push(s); if (hist.length > 150) hist.shift(); hpos = hist.length - 1;
}
async function saveNow() {
  clearTimeout(saveT); if (!doc) return;
  const s = JSON.stringify(doc); if (s === lastSaved) { setSave('محفوظ ✓'); return; }
  await api.save(doc); lastSaved = JSON.stringify(doc); setSave('محفوظ ✓');
}
function restore(i) {
  if (i < 0 || i >= hist.length) return; hpos = i;
  const keepId = doc.id; doc = JSON.parse(hist[i]); doc.id = keepId;
  ensureBro(); $('#docName').value = doc.name || ''; setLangSeg(); buildContent(); buildStyle(); buildBro(); refreshQr().then(preview); clearTimeout(saveT); saveT = setTimeout(saveNow, 500); setSave('… غير محفوظ');
}
$('#btnUndo').onclick = () => { snapshot(); restore(hpos - 1); };
$('#btnRedo').onclick = () => restore(hpos + 1);
document.addEventListener('keydown', e => {
  if (!doc || !e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if (k === 's') { e.preventDefault(); saveNow(); }
  else if ((k === 'z' || k === 'y') && !e.target.matches('input,textarea')) {   // داخل الحقل: تراجع الكتابة المعتاد
    e.preventDefault(); if (k === 'z') { snapshot(); restore(hpos - 1); } else restore(hpos + 1);
  }
});

/* ----- المعاينة ----- */
function preview() {
  if (!doc) return;
  const f = $('#pv'); const z = +$('#pvZoom').value / 100;
  let y = 0; try { y = f.contentWindow.scrollY; } catch (_) {}
  const iu = n => n ? info.imagesUrl + encodeURIComponent(n) : '';
  const html = (pvMode === 'brochure'
    ? R.renderBrochure(doc, broDays(), { fontFaces: faces, qrSvg, coverUrl: iu(doc.brochure.cover), logoUrl: iu(doc.brochure.logo), imgUrl: iu, qrMap })
    : R.renderHTML(doc, { fontFaces: faces, qrSvg, qrMap, imgUrl: iu })).replace('</style>', `body{zoom:${z}}</style>`);
  f.onload = () => { try { f.contentWindow.scrollTo(0, y); } catch (_) {} };
  f.srcdoc = html;
}
function setPv(m) { pvMode = m; $$('#pvSeg button').forEach(b => b.classList.toggle('on', b.dataset.pv === m)); preview(); }
$$('#pvSeg button').forEach(b => b.onclick = () => setPv(b.dataset.pv));
const broDays = () => [doc, ...((doc.brochure.include || []).filter(id => id !== doc.id).map(id => incDocs[id]).filter(Boolean))];
async function refreshQr() {
  const days = broDays(), links = R.itemQrLinks(days), mk = links.join('|') + '|' + doc.style.colors.navy;
  if (mk !== qrMapFor) { qrMapFor = mk; qrMap = links.length ? await api.qrMany(JSON.parse(JSON.stringify(days)), doc.style.colors.navy) : {}; }
  const l = R.qrLink(doc); const key = l + '|' + doc.style.colors.navy;
  if (key === qrFor) return; qrFor = key; qrSvg = l ? await api.qrSvg(doc) : '';
  const p = $('#qrPrev'); if (p) p.innerHTML = qrSvg || 'أدخل الرابط ليظهر الرمز';
}
async function loadIncluded() { for (const id of doc.brochure.include || []) if (!incDocs[id] && id !== doc.id) incDocs[id] = await api.get(id); }
$('#pvZoom').oninput = e => { $('#pvZoomVal').textContent = e.target.value + '%'; settings.pvZoom = +e.target.value; api.setSettings({ pvZoom: settings.pvZoom }); preview(); };

/* ----- حقول ثنائية اللغة ----- */
function autosize(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
function ta(obj, key, cls, ph) {
  const t = el('textarea', { class: cls || '', rows: 1, placeholder: ph || '', dir: cls === 'en' ? 'ltr' : 'rtl' });
  t.value = obj[key] || '';
  t.addEventListener('input', () => { obj[key] = t.value; autosize(t); changed(); if (t._onch) t._onch(); });
  requestAnimationFrame(() => autosize(t));
  return t;
}
function bi(o, label, opt) {
  opt = opt || {};
  if (!o) return el('div');
  const a = ta(o, 'ar', 'ar', opt.phAr || 'بالعربية'), e = ta(o, 'en', 'en', opt.phEn || 'In English');
  if (opt.onch) a._onch = e._onch = opt.onch;
  const tr = async (from, to) => {
    const src = o[from]; if (!src || !src.trim()) return toast('اكتب النص ' + (from === 'ar' ? 'العربي' : 'الإنكليزي') + ' أولاً');
    allBi(doc, []);
    document.body.classList.add('busy');
    let r; try { r = await api.translate({ texts: [src], kinds: [kindOf.get(o) || 'text'], from, to, context: docContext() }); } finally { document.body.classList.remove('busy'); }
    const x = r.results[0];
    if (!x.text) return toast(r.error || (r.offline ? 'تعذّر الاتصال بخدمة الترجمة — تحقق من الإنترنت' : 'لم تُترجم'), 5000);
    o[to] = x.text; const t = to === 'ar' ? a : e; t.value = x.text; autosize(t); changed(); if (opt.onch) opt.onch();
    if (x.src !== 'local') toast('تُرجم عبر ' + r.engineLabel + (r.error ? ' (' + r.error + ')' : '') + ' — راجع النص', 3500);
  };
  const g = el('div', { class: 'bi' }, a, el('div', { class: 'trb' }, el('button', { title: 'ترجمة النص العربي إلى الإنكليزية', text: 'إلى EN', dir: 'rtl', onclick: () => tr('ar', 'en') }), el('button', { title: 'ترجمة النص الإنكليزي إلى العربية', text: 'إلى ع', dir: 'rtl', onclick: () => tr('en', 'ar') })), e);
  return label ? el('div', { class: 'f' }, el('label', { text: label }), g) : g;
}
const tx = o => (o && ((doc.lang === 'en' ? o.en : o.ar) || o.ar || o.en)) || '';
function move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }
function tools(arr, i, onDone, extra) {
  return el('span', { class: 'tools', onclick: e => e.stopPropagation() },
    extra || null,
    el('button', { title: 'تحريك للأعلى', text: '▲', onclick: () => { move(arr, i, -1); onDone(); } }),
    el('button', { title: 'تحريك للأسفل', text: '▼', onclick: () => { move(arr, i, 1); onDone(); } }),
    el('button', { title: 'تكرار', text: '⧉', onclick: () => { const c = clone(arr[i]); arr.splice(i + 1, 0, c); opened.add(c); onDone(); } }),
    el('button', { title: 'حذف', text: '✕', onclick: () => confirmBox('حذف هذا العنصر؟', () => { arr.splice(i, 1); onDone(); }) }));
}
function box(obj, cls, head, bodyFn, defaultOpen) {
  if (defaultOpen && !box._seen.has(obj)) { opened.add(obj); }
  box._seen.add(obj);
  const b = el('div', { class: cls + (opened.has(obj) ? '' : ' closed') });
  const h = el('div', { class: 'bh', onclick: () => { if (opened.has(obj)) opened.delete(obj); else opened.add(obj); b.classList.toggle('closed'); if (!b._built && opened.has(obj)) { b._built = true; bb.append(bodyFn()); requestAnimationFrame(() => $$('textarea', bb).forEach(autosize)); } } },
    el('span', { class: 'caret', text: '▾' }), head);
  const bb = el('div', { class: 'bb' });
  if (opened.has(obj)) { b._built = true; bb.append(bodyFn()); }
  b.append(h, bb); return b;
}
box._seen = new WeakSet();

function rebuild() { const sc = $('#tab-content').scrollTop; buildContent(); $('#tab-content').scrollTop = sc; changed(true); }

function buildContent() {
  const C = $('#tab-content'); C.innerHTML = '';
  const H = doc.header = doc.header || { top: TPL.T(), title: TPL.T(), subtitle: TPL.T() };
  doc.band = doc.band || []; doc.theme = doc.theme || TPL.T(); doc.footer = doc.footer || TPL.T();
  C.append(box(doc.header, 'box', el('span', { class: 'ttl', text: 'الترويسة، الشريط الذهبي، والتذييل' }), () => el('div', {},
    bi(H.top, 'السطر العلوي (ذهبي)'), bi(H.title, 'العنوان الرئيسي'), bi(H.subtitle, 'العنوان الفرعي'),
    el('div', { class: 'f' }, el('label', { text: 'الشريط الذهبي (اليوم — التاريخ — المكان)' }),
      ...doc.band.map((b, i) => el('div', { style: { display: 'flex', gap: '4px', alignItems: 'start', marginTop: '4px' } }, el('div', { style: { flex: 1 } }, bi(b)), tools(doc.band, i, rebuild))),
      el('div', { class: 'addbar' }, el('button', { text: '＋ خانة في الشريط', onclick: () => { doc.band.push(TPL.T()); rebuild(); } }))),
    bi(doc.theme, 'محور اليوم (تحت الشريط) — اتركه فارغاً لإخفائه'),
    bi(doc.footer, 'تذييل الصفحات (يُضاف إليه رقم الصفحة تلقائياً)')), true));

  doc.tracks = doc.tracks || [];
  C.append(box(doc.tracks, 'box', el('span', { class: 'ttl', text: 'المسارات وألوان الجلسات' + (doc.tracks.length ? ' (' + doc.tracks.length + ')' : '') }), () => {
    const w = el('div', {}, el('div', { class: 'hint', text: 'أنشئ مسارات (مثل: الطاقة، المال، التقنية) ولكل مسار لون. ثم اختر مسار كل جلسة من داخلها، فيظهر وسم ملوّن وشريط جانبي بلونه، ومفتاح ألوان تحت الترويسة.' }));
    doc.tracks.forEach((t, i) => {
      const col = el('input', { type: 'color', value: t.color || '#1B6584', class: 'trk-col', oninput: e => { t.color = e.target.value; changed(); } });
      w.append(el('div', { class: 'trk-ed' }, col, el('div', { style: { flex: 1 } }, bi(t.name)), tools(doc.tracks, i, () => { const seen = new Set(); doc.tracks.forEach((x, j) => { if (seen.has(x.id)) x.id = 't' + Date.now().toString(36) + j; seen.add(x.id); }); rebuild(); })));
    });
    w.append(el('div', { class: 'addbar' },
      el('button', { text: '＋ مسار', onclick: () => { const used = doc.tracks.map(t => t.color); const c = TRACK_COLORS.find(x => !used.includes(x)) || TRACK_COLORS[doc.tracks.length % TRACK_COLORS.length]; doc.tracks.push({ id: 't' + Date.now().toString(36), name: TPL.T(), color: c }); opened.add(doc.tracks); rebuild(); } })),
      el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: doc.style.trackLegend !== false, onchange: e => { doc.style.trackLegend = e.target.checked; changed(true); } }), 'إظهار مفتاح الألوان تحت الترويسة'));
    return w;
  }));
  let n = 0;
  doc.sections.forEach((s, si) => {
    const num = s.noNum ? '' : R.sectionNum(n++, 'ar');
    C.append(box(s, 'box sec-box' + (s.style === 'banner' ? ' banner' : ''),
      [el('span', { class: 'num', text: num }), el('span', { class: 'ttl', text: tx(s.title) || 'قسم بلا عنوان' }), tools(doc.sections, si, rebuild)],
      () => sectionBody(s), si === 0));
  });
  C.append(el('div', { class: 'addbar' }, el('button', { class: 'primary', text: '＋ قسم جديد', onclick: () => { const s = TPL.newSection(); s.blocks.push(TPL.newItem()); doc.sections.push(s); opened.add(s); rebuild(); } })));
}
function sectionBody(s) {
  s.hall = s.hall || TPL.T();
  const st = el('select', { onchange: e => { s.style = e.target.value; rebuild(); } },
    el('option', { value: 'plain', text: 'عنوان بخط ذهبي (كالقالب الأول)', selected: s.style !== 'banner' }),
    el('option', { value: 'banner', text: 'شريط كحلي مع القاعة (كقالب THE HOUSE)', selected: s.style === 'banner' }));
  const wrap = el('div', {},
    bi(s.title, 'عنوان القسم'),
    el('div', { class: 'row2' }, el('div', { class: 'f' }, el('label', { text: 'شكل عنوان القسم' }), st), bi(s.hall, 'القاعة / المكان (اختياري)')),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: !!s.noNum, onchange: e => { s.noNum = e.target.checked; rebuild(); } }), 'بلا ترقيم (أولاً، ثانياً…)'));
  s.blocks.forEach((b, bi_) => wrap.append(b.type === 'sector' ? sectorBox(s, b, bi_) : itemBox(s, b, bi_)));
  wrap.append(el('div', { class: 'addbar' },
    el('button', { text: '＋ جلسة / فقرة', onclick: () => { const it = TPL.newItem(); const last = [...s.blocks].reverse().find(x => x.type !== 'sector'); if (last && last.end) it.start = last.end; s.blocks.push(it); opened.add(it); rebuild(); } }),
    el('button', { text: '＋ شريط قطاع / قاعة', onclick: () => { const it = TPL.newSector(); s.blocks.push(it); opened.add(it); rebuild(); } })));
  return wrap;
}
function sectorBox(s, b, i) {
  b.sub = b.sub || TPL.T(); b.hall = b.hall || TPL.T();
  return box(b, 'blk sector', [el('span', { class: 'tm', dir: 'auto', text: tx(b.label) }), el('span', { class: 'ttl', text: tx(b.title) || 'شريط قطاع' }), tools(s.blocks, i, rebuild)], () => el('div', {},
    el('div', { class: 'row2' }, bi(b.label, 'التسمية (ذهبية)'), bi(b.title, 'عنوان القطاع / الشريك')),
    el('div', { class: 'row2' }, bi(b.sub, 'سطر فرعي (اختياري)'), bi(b.hall, 'القاعة (اختياري)'))));
}
const GROUP_PRESETS = [
  ['المتحدثون', 'Speakers', 'list'], ['المتحدث', 'Speaker', 'list'], ['يدير الجلسة', 'Moderator', 'moderator'], ['المشاركون', 'Participants', 'list'],
  ['يقدّمه', 'Presented by', 'list'], ['يقدّمها', 'Presented by', 'list'], ['الكلمات', 'Addresses', 'list'], ['', 'Programme', 'timed'], ['العقود', 'Contracts', 'list']
];
const TRACK_COLORS = ['#1B6584', '#C0392B', '#1E8449', '#8E44AD', '#D35400', '#2471A3', '#B7950B', '#17A589', '#A93226', '#5D6D7E'];
function itemBox(s, b, i) {
  ['startText', 'kicker', 'title', 'desc', 'place'].forEach(k => b[k] = b[k] || TPL.T()); b.groups = b.groups || [];
  const tm = () => (b.start || tx(b.startText) || '—') + (b.end ? '–' + b.end : '');
  const head = [el('span', { class: 'tm', dir: 'ltr', text: tm() }), el('span', { class: 'ttl', text: tx(b.title) || tx(b.kicker) || 'جلسة جديدة' }), tools(s.blocks, i, rebuild)];
  const bx = box(b, 'blk' + (b.hl ? ' hl' : ''), head, () => {
    const timeIn = (k, ph) => { const x = el('input', { class: 'en', value: b[k] || '', placeholder: ph, dir: 'ltr' }); x.oninput = () => { b[k] = x.value.trim(); head[0].textContent = tm(); changed(); }; return x; };
    const w = el('div', {},
      el('div', { class: 'row3' },
        el('div', { class: 'f' }, el('label', { text: 'من' }), timeIn('start', '09:00')),
        el('div', { class: 'f' }, el('label', { text: 'إلى' }), timeIn('end', '09:30')),
        el('label', { class: 'check', style: { marginBottom: '6px' } }, el('input', { type: 'checkbox', checked: !!b.hl, onchange: e => { b.hl = e.target.checked; bx.classList.toggle('hl', b.hl); changed(true); } }), 'تمييز الوقت بالذهبي (افتتاح، توقيع، جلسة رئيسية…)')),
      bi(b.startText, 'بدل الوقت نصاً (يظهر إن ترك «من» فارغاً، مثل: بالتوازي)'),
      bi(b.kicker, 'نوع الجلسة (السطر الصغير فوق العنوان)'),
      bi(b.title, 'عنوان الجلسة / الفقرة', { onch: () => head[1].textContent = tx(b.title) || 'جلسة جديدة' }),
      bi(b.desc, 'وصف مختصر (اختياري)'),
      bi(b.place, 'المكان / القاعة (اختياري)'));
    // المسار (ج)
    const trs = doc.tracks || [];
    const tsel = el('select', { onchange: e => { b.track = e.target.value; changed(true); } },
      el('option', { value: '', text: trs.length ? '— بلا مسار —' : '— أضف المسارات من «المسارات وألوان الجلسات» —' }),
      trs.map(t => el('option', { value: t.id, text: '● ' + (t.name.ar || t.name.en || 'مسار'), selected: b.track === t.id, style: { color: t.color } })));
    // رمز QR للجلسة (و)
    b.qr = b.qr || { url: '', direct: true, label: TPL.T('العرض التقديمي', 'Presentation') };
    const qu = el('input', { class: 'en', dir: 'ltr', value: b.qr.url || '', placeholder: 'رابط Drive للعرض أو الملف (اختياري)' });
    qu.oninput = () => { b.qr.url = qu.value.trim(); changed(); };
    w.append(el('div', { class: 'row2' },
      el('div', { class: 'f' }, el('label', { text: 'المسار (لون الجلسة)' }), tsel),
      el('div', { class: 'f' }, el('label', { text: 'رمز QR للجلسة — رابط العرض / الملف' }), qu)),
      el('div', { class: 'row2' },
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: !!b.qr.direct, onchange: e => { b.qr.direct = e.target.checked; changed(true); } }), 'رابط تحميل مباشر لملف Drive'),
        bi(b.qr.label, 'العبارة تحت رمز الجلسة')));
    b.groups.forEach((g, gi) => w.append(groupBox(b, g, gi)));
    w.append(el('div', { class: 'addbar' },
      el('button', { text: '＋ المتحدثون', onclick: () => { b.groups.push(mkGroup(0)); rebuild(); } }),
      el('button', { text: '＋ يدير الجلسة', onclick: () => { b.groups.push(mkGroup(2)); rebuild(); } }),
      el('button', { text: '＋ المشاركون', onclick: () => { b.groups.push(mkGroup(3)); rebuild(); } }),
      el('button', { text: '＋ قائمة أخرى', onclick: () => { b.groups.push(mkGroup(6)); rebuild(); } })));
    return w;
  });
  return bx;
}
function mkGroup(p) { const [a, e, k] = GROUP_PRESETS[p]; return { kind: k, label: TPL.T(a, e), entries: [TPL.newEntry()] }; }
function groupBox(b, g, gi) {
  const sel = el('select', { onchange: e => { const v = e.target.value; if (v === '') return; const [a, en, k] = GROUP_PRESETS[+v]; g.label = TPL.T(a, en); g.kind = k; rebuild(); } },
    el('option', { value: '', text: '— تسمية جاهزة —' }), GROUP_PRESETS.map((p, i) => el('option', { value: i, text: (p[0] || '(بلا تسمية عربية)') + ' / ' + p[1] })));
  const w = el('div', { class: 'grp' },
    el('div', { class: 'grp-h' }, sel, bi(g.label), tools(b.groups, gi, rebuild)),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: g.kind === 'moderator', onchange: e => { g.kind = e.target.checked ? 'moderator' : 'list'; changed(true); } }), 'بصيغة «يدير الجلسة: الاسم — الصفة» في سطر واحد (بالعربية)'),
    el('div'));
  g.entries.forEach((en, ei) => {
    const t = el('input', { class: 't', value: en.t || '', placeholder: '—', dir: 'ltr', title: 'وقت الفقرة (اختياري)' }); t.oninput = () => { en.t = t.value.trim(); changed(); };
    w.append(el('div', { class: 'ent' }, t, el('div', { class: 'ent-txt' }, el('div', { class: 'ent-l', text: 'الاسم / الجهة' }), bi(en.name), el('div', { class: 'ent-l', text: 'الصفة / المنصب' }), bi(en.role)),
      el('div', { class: 'opts' },
        el('label', { title: 'الاسم بخط غامق', style: { fontSize: '.75em' } }, el('input', { type: 'checkbox', checked: en.strong !== false, onchange: e => { en.strong = e.target.checked; changed(); } }), 'غامق'),
        tools(g.entries, ei, rebuild))));
  });
  w.append(el('div', { class: 'addbar' },
    el('button', { class: 'sm', text: '＋ اسم', onclick: () => { g.entries.push(TPL.newEntry()); rebuild(); } }),
    el('button', { class: 'sm', text: '📋 لصق قائمة أسماء', onclick: () => pasteList(g) })));
  return w;
}
// لصق عدة أسماء دفعة واحدة: كل سطر «الاسم — الصفة»
function pasteList(g) {
  modal((b, close) => {
    const lang = el('select', {}, el('option', { value: 'ar', text: 'النصوص عربية' }), el('option', { value: 'en', text: 'النصوص إنكليزية' }));
    const t = el('textarea', { rows: 10, style: { height: '220px', overflow: 'auto' }, placeholder: 'كل سطر: الاسم — الصفة\nمثال:\nالأستاذ زياد الجمل — المدير المفوض للمصرف العربي – العراق\nد. علي علوان — رئيس مصرف TBI' });
    const tr = el('input', { type: 'checkbox', checked: true });
    b.append(el('h2', { text: 'لصق قائمة أسماء' }), lang, el('div', { style: { height: '8px' } }), t, el('label', { class: 'check' }, tr, 'ترجمة القائمة إلى اللغة الأخرى تلقائياً'),
      el('div', { class: 'mfoot' }, el('button', { text: 'إلغاء', onclick: close }), el('button', { class: 'primary', text: 'إضافة', onclick: async () => {
        const L = lang.value, O = L === 'ar' ? 'en' : 'ar';
        const rows = t.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(x => { const m = x.split(/\s+[—–-]{1,2}\s+|\t/); return { n: m[0].trim(), r: m.slice(1).join(' – ').trim() }; });
        if (!rows.length) return close();
        g.entries = g.entries.filter(e => (e.name.ar || e.name.en || e.role.ar || e.role.en));
        const ents = rows.map(r => { const e = TPL.newEntry(); e.name[L] = r.n; e.role[L] = r.r; return e; });
        g.entries.push(...ents); close(); rebuild();
        if (tr.checked) await translateObjs(ents.flatMap(e => [e.name, e.role]), L, O, false);
      } })));
  });
}

/* ----- الترجمة الشاملة ----- */
const kindOf = new WeakMap();
const KIND = { title: 'session title or heading', name: 'person name', role: 'job title and organisation', desc: 'session description', kicker: 'session type label', place: 'venue', hall: 'hall / venue', label: 'label', sub: 'subtitle', top: 'header line', subtitle: 'subtitle', theme: 'theme of the day', footer: 'footer', welcome: 'welcome message', welcomeTitle: 'heading', tagline: 'tagline', contact: 'contact details', caption: 'caption', startText: 'time text', tier: 'sponsorship tier' };
function allBi(o, out, key) {
  if (!o || typeof o !== 'object') return out;
  if (Array.isArray(o)) { o.forEach(x => allBi(x, out, key)); return out; }
  if (typeof o.ar === 'string' && typeof o.en === 'string') { kindOf.set(o, KIND[key] || key || 'text'); out.push(o); return out; }
  for (const k in o) if (k !== 'style') allBi(o[k], out, k === 'band' ? 'date / place line' : ('logo' in o && k === 'name') ? 'sponsor company name' : ('color' in o && k === 'name') ? 'track / topic name' : k === 'tier' ? 'sponsorship tier' : k);
  return out;
}
const docContext = () => { const h = doc && doc.header; const L = o => o && (o.en || o.ar); return h ? [L(h.top), L(h.title), L(h.subtitle)].filter(Boolean).join(' — ') : ''; };
async function translateObjs(objs, from, to, overwrite) {
  allBi(doc, []);
  const todo = objs.filter(o => o[from] && o[from].trim() && (overwrite || !o[to] || !o[to].trim()));
  if (!todo.length) { toast('لا توجد حقول تحتاج ترجمة'); return; }
  document.body.classList.add('busy'); toast('جارٍ ترجمة ' + todo.length + ' حقلاً…', 600000);
  try {
    const r = await api.translate({ texts: todo.map(o => o[from]), kinds: todo.map(o => kindOf.get(o) || 'text'), from, to, context: docContext() });
    let ok = 0, loc = 0, fail = 0;
    r.results.forEach((x, i) => { if (x.text) { todo[i][to] = x.text; ok++; if (x.src === 'local') loc++; } else fail++; });
    buildContent(); changed(true);
    toast(`تمت ترجمة ${ok} حقلاً (${loc} من ذاكرة الترجمة` + (ok - loc ? `، ${ok - loc} عبر ${r.engineLabel}` : '') + ')' + (r.error ? ` — ملاحظة: ${r.error}` : '') + (fail ? ` — لم تُترجم ${fail} ${r.offline ? '(لا يوجد اتصال بالإنترنت)' : ''}` : '') + '. راجع النصوص قبل التصدير.', 8000);
  } finally { document.body.classList.remove('busy'); }
}
/* ----- إعدادات المترجم ----- */
const ENGINE_INFO = {
  claude: { name: 'Claude — الأدق (موصى به)', desc: 'نموذج ذكاء اصطناعي من Anthropic. يترجم الأجندة كلها دفعة واحدة ويفهم السياق: يميّز الاسم من الصفة وعنوان الجلسة، ويلتزم بألقاب البروتوكول (معالي ← H.E.) وبالأسماء الرسمية للوزارات، ويستعمل ترجماتك السابقة مرجعاً. يحتاج مفتاح API مدفوعاً.', keyUrl: 'https://console.anthropic.com/settings/keys', keyPh: 'sk-ant-…' },
  deepl: { name: 'DeepL', desc: 'مترجم آلي احترافي، جيد في الجمل العامة، لكنه لا يعرف مصطلحات الأجندة وألقاب البروتوكول. يحتاج مفتاح DeepL API (المجاني ينتهي بـ ‎:fx‎).', keyUrl: 'https://www.deepl.com/your-account/keys', keyPh: 'xxxxxxxx-…:fx' },
  google: { name: 'Google — مجاني', desc: 'دون مفتاح. ترجمة حرفية تحتاج مراجعة أكثر. يُستعمل تلقائياً احتياطاً إذا تعذّر المحرك المختار.' }
};
async function trSettings() {
  const cfg = await api.trConfig();
  modal((b, close) => {
    let sel = cfg.engine;
    const keyBox = el('div'), optBox = el('div');
    const drawOpts = () => {
      optBox.innerHTML = '';
      for (const k of Object.keys(ENGINE_INFO)) optBox.append(el('label', { class: 'eng' + (k === sel ? ' on' : '') },
        el('input', { type: 'radio', name: 'eng', value: k, checked: k === sel, onchange: () => { sel = k; drawOpts(); draw(); } }),
        el('div', {}, el('b', { text: ENGINE_INFO[k].name + (cfg.keys[k] ? '   ✓ مفتاح محفوظ' : '') + (k === cfg.engine ? '   (المعتمد الآن)' : '') }), el('div', { class: 'hint', text: ENGINE_INFO[k].desc }))));
    };
    const refresh = async () => { Object.assign(cfg, await api.trConfig()); drawOpts(); draw(); };
    const draw = () => {
      keyBox.innerHTML = '';
      const I = ENGINE_INFO[sel];
      if (sel === 'google') return;
      const inp = el('input', { type: 'password', dir: 'ltr', class: 'key-in', placeholder: cfg.keys[sel] ? 'المفتاح محفوظ ' + cfg.keys[sel] + ' — اكتب مفتاحاً جديداً لاستبداله' : I.keyPh });
      const res = el('div', { class: 'hint test-res' });
      keyBox.append(el('div', { class: 'f' }, el('label', { text: 'مفتاح ' + cfg.engines[sel] }), inp),
        el('div', { class: 'row-btns' },
          el('button', { class: 'sm primary', text: 'حفظ المفتاح', onclick: async () => { if (!inp.value.trim()) return toast('اكتب المفتاح'); await api.trSet({ keyFor: sel, key: inp.value.trim() }); await refresh(); toast('حُفظ المفتاح على هذه الحاسبة'); } }),
          el('button', { class: 'sm', text: 'اختبار', onclick: async () => { res.textContent = 'جارٍ الاختبار…'; const t = await api.trTest(sel); res.textContent = t.ok ? '✓ يعمل: «الجلسة الافتتاحية: فرص الاستثمار في قطاع الطاقة» ← ' + t.text : '✕ ' + t.error; } }),
          cfg.keys[sel] ? el('button', { class: 'sm danger ghost', text: 'حذف المفتاح', onclick: async () => { await api.trSet({ keyFor: sel, key: '' }); await refresh(); } }) : null,
          el('button', { class: 'sm ghost', text: 'الحصول على مفتاح ↗', onclick: () => api.openUrl(I.keyUrl) })),
        res,
        el('div', { class: 'hint', text: cfg.encrypted ? 'يُحفظ المفتاح مشفّراً بحساب ويندوز الحالي، ولا يُنقل مع نسخ الأجندات.' : 'تنبيه: التشفير غير متاح على هذا النظام، فالمفتاح يُحفظ في ملف الإعدادات.' }));
    };
    b.append(el('h2', { text: 'إعدادات المترجم' }),
      el('div', { class: 'hint', text: 'ترتيب الترجمة: ذاكرة الترجمة أولاً (ترجماتك المعتمدة، دون إنترنت)، ثم المحرك المختار، ثم Google احتياطاً إذا تعذّر.' }),
      optBox, keyBox,
      el('div', { class: 'mfoot' }, el('button', { text: 'إغلاق', onclick: close }), el('button', { class: 'primary', text: 'اعتماد المحرك المختار', onclick: async () => {
        if (sel !== 'google' && !cfg.keys[sel]) return toast('احفظ مفتاح ' + cfg.engines[sel] + ' أولاً');
        await api.trSet({ engine: sel }); close(); toast('المترجم الآن: ' + ENGINE_INFO[sel].name); } })));
    drawOpts(); draw();
  });
}
$('#btnTr').onclick = e => { e.stopPropagation(); $('#trMenu').hidden = !$('#trMenu').hidden; };
document.addEventListener('click', () => $('#trMenu').hidden = true);
$$('#trMenu button').forEach(b => b.onclick = () => {
  $('#trMenu').hidden = true;
  if (b.dataset.tr === 'cfg') return trSettings();
  const v = b.dataset.tr, ow = v.endsWith('!'), [from, to] = v.replace('!', '').split('-');
  const go = () => translateObjs(allBi(doc, []), from, to, ow);
  if (ow) confirmBox('سيتم استبدال كل النصوص ' + (to === 'en' ? 'الإنكليزية' : 'العربية') + ' بترجمة جديدة. متابعة؟', go); else go();
});

/* ----- الخطوط والتنسيق ----- */
const COMMON_AR = ['Simplified Arabic', 'Traditional Arabic', 'Sakkal Majalla', 'Arabic Typesetting', 'Arial', 'Tahoma', 'Segoe UI', 'Times New Roman', 'Dubai', 'Calibri', 'Andalus', 'Microsoft Uighur', 'PT Bold Heading', 'AL-Mohanad', 'Droid Arabic Kufi', 'GE SS Two'];
const COMMON_EN = ['Arial', 'Calibri', 'Segoe UI', 'Times New Roman', 'Georgia', 'Cambria', 'Verdana', 'Tahoma', 'Garamond', 'Century Gothic', 'Helvetica', 'Book Antiqua'];
const SIZE_LABELS = { top: 'السطر العلوي', title: 'العنوان الرئيسي', subtitle: 'العنوان الفرعي', band: 'الشريط الذهبي', theme: 'محور اليوم', section: 'عناوين الأقسام', sector: 'شريط القطاع', time: 'الوقت', kicker: 'نوع الجلسة', itemTitle: 'عنوان الجلسة', body: 'الأسماء والنصوص' };
const COLOR_LABELS = { navy: 'الكحلي (الترويسة)', gold: 'الذهبي', teal: 'الأزرق (نوع الجلسة)', text: 'النص', muted: 'الرمادي (الصفات)', timeBg: 'خلفية الوقت' };
function fontSelect(cur, common, onPick) {
  const own = [...new Set(faces.map(f => f.family))];
  const s = el('select', {});
  const add = (label, list) => { const og = el('optgroup', { label }); list.forEach(f => og.append(el('option', { value: f, text: f, selected: f === cur, style: { fontFamily: `'${f}'` } }))); s.append(og); };
  add('خطوط مضمّنة في البرنامج', own); add('خطوط شائعة', common.filter(f => !own.includes(f)));
  if (sysFonts) add('كل خطوط الحاسبة', sysFonts.filter(f => !own.includes(f) && !common.includes(f)));
  if (![...s.options].some(o => o.value === cur)) s.prepend(el('option', { value: cur, text: cur, selected: true }));
  s.onchange = () => onPick(s.value); return s;
}
const PALETTES = [
  ['IBS كحلي وذهبي', { navy: '#0E2744', gold: '#B8902F', teal: '#1B6584', text: '#14243B', muted: '#6B7280', timeBg: '#F1F3F7' }],
  ['زمردي', { navy: '#0B3D2E', gold: '#C9A227', teal: '#1E7A5A', text: '#13261F', muted: '#66736D', timeBg: '#EEF5F1' }],
  ['عنابي', { navy: '#4A1020', gold: '#C08A3E', teal: '#8C2F39', text: '#2A1418', muted: '#76666A', timeBg: '#F7EFF0' }],
  ['أزرق ملكي', { navy: '#123C8C', gold: '#E0A526', teal: '#1F6FD1', text: '#14213D', muted: '#647089', timeBg: '#EEF3FB' }],
  ['فحمي وبرتقالي', { navy: '#22262E', gold: '#E07B24', teal: '#2E86AB', text: '#1C1F24', muted: '#6E737B', timeBg: '#F2F3F5' }],
  ['تركوازي', { navy: '#0F4C5C', gold: '#E36414', teal: '#0E7C86', text: '#102A30', muted: '#5F7479', timeBg: '#EDF5F6' }]
];
function buildStyle() {
  const S = doc.style, C = $('#tab-style'); C.innerHTML = '';
  // التصميم (ز)
  const dz = el('div', { class: 'design-grid' });
  for (const k in R.DESIGNS) dz.append(el('button', { class: 'design-card d-' + k + (((S.design || 'classic') === k) ? ' on' : ''), onclick: () => { S.design = k; buildStyle(); changed(true); } },
    el('div', { class: 'dc-prev', style: '--n:' + S.colors.navy + ';--g:' + S.colors.gold }, el('i', { class: 'h' }), el('i', { class: 'b' }), el('i', { class: 'r' }), el('i', { class: 'r' })), el('span', { text: R.DESIGNS[k] })));
  const pz = el('div', { class: 'pal-row' });
  for (const [nm, cols] of PALETTES) pz.append(el('button', { class: 'pal', title: nm, onclick: () => { Object.assign(S.colors, cols); buildStyle(); changed(true); } },
    el('i', { style: { background: cols.navy } }), el('i', { style: { background: cols.gold } }), el('i', { style: { background: cols.teal } }), el('span', { text: nm })));
  doc.glance = Object.assign({ agenda: false, title: TPL.T('البرنامج في لمحة', 'Programme at a Glance') }, doc.glance || {});
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'التصميم' }), dz,
    el('div', { class: 'hint', text: 'يغيّر شكل الترويسة والأقسام والجلسات في المعاينة وPDF والبروشور. ملف Word يبقى بالتصميم الكلاسيكي مع ألوانك.' }),
    el('div', { class: 'f' }, el('label', { text: 'مجموعات ألوان جاهزة (يمكن تعديل كل لون من «الألوان» أدناه)' }), pz)));
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'البرنامج في لمحة' }),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: !!doc.glance.agenda, onchange: e => { doc.glance.agenda = e.target.checked; changed(true); } }), 'صفحة «البرنامج في لمحة» في أول الأجندة (PDF و Word)'),
    el('div', { class: 'hint', text: 'جدول مختصر: الوقت وعنوان كل جلسة ولون مسارها، ثم يبدأ البرنامج التفصيلي في صفحة جديدة. وللبروشور خيار مستقل في تبويب «البروشور و QR».' }),
    bi(doc.glance.title, 'عنوان الصفحة')));
  const sample = el('div', { class: 'font-sample' });
  const upd = () => { sample.innerHTML = `<div style="font-family:'${S.arFont}',serif;font-size:${1.1 * S.scale / 100}em"><b>قمة الأعمال العراقية الثالثة</b> — الجلسة الوزارية العليا ١٢٣</div><div dir="ltr" style="font-family:'${S.enFont}',sans-serif;font-size:${S.scale / 100}em"><b>Iraq Business Summit III</b> — High-Level Ministerial Session 09:30</div>`; };
  const ch = (rebuildStyle) => { upd(); changed(); if (rebuildStyle) buildStyle(); };
  const scale = el('input', { type: 'range', min: 60, max: 170, step: 5, value: S.scale });
  const scaleN = el('input', { type: 'number', min: 60, max: 170, step: 5, value: S.scale, style: { width: '70px' } });
  const setScale = v => { S.scale = Math.max(50, Math.min(200, +v || 100)); scale.value = scaleN.value = S.scale; ch(); };
  scale.oninput = () => setScale(scale.value); scaleN.onchange = () => setScale(scaleN.value);
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'الخطوط' }),
    el('div', { class: 'row2' },
      el('div', { class: 'f' }, el('label', { text: 'الخط العربي' }), fontSelect(S.arFont, COMMON_AR, v => { S.arFont = v; ch(); })),
      el('div', { class: 'f' }, el('label', { text: 'الخط الإنكليزي (والأرقام)' }), fontSelect(S.enFont, COMMON_EN, v => { S.enFont = v; ch(); }))),
    sample,
    el('div', { class: 'addbar' },
      el('button', { text: '＋ إضافة خط من ملف (.ttf / .otf)', onclick: async () => { const a = await api.addFont(); if (a.length) { faces = await api.fontFaces(); S.arFont = /[؀-ۿ]|arab|naskh|kufi|thuluth|ruqaa/i.test(a[0]) ? a[0] : S.arFont; toast('أُضيف: ' + a.join('، ')); ch(true); } } }),
      el('button', { text: sysFonts ? 'خطوط الحاسبة محمّلة ✓' : 'عرض كل خطوط الحاسبة', onclick: async () => { toast('جارٍ قراءة خطوط الحاسبة…'); sysFonts = await api.systemFonts(); buildStyle(); } }),
      el('button', { text: 'تثبيت الخط العربي في ويندوز (لـ Word)', title: 'الخطوط المضمّنة تظهر في PDF دائماً؛ أما Word فيحتاج الخط مثبتاً على الحاسبة', onclick: async () => { const n = await api.installFont(S.arFont); toast(n ? 'فُتح مثبّت الخطوط — اضغط «تثبيت» في كل نافذة' : 'هذا الخط من خطوط الحاسبة أصلاً'); } })),
    el('div', { class: 'hint', text: 'PDF يحمل الخطوط معه دائماً. ملف Word يستعمل الخطوط المثبّتة على الحاسبة التي يُفتح عليها — اختر خطاً من خطوط ويندوز (مثل Simplified Arabic أو Sakkal Majalla) أو ثبّت الخط المضمّن.' })));
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'تكبير / تصغير كل الخطوط' }),
    el('div', { class: 'scale-row' }, el('button', { text: 'A−', onclick: () => setScale(S.scale - 5) }), scale, el('button', { text: 'A+', onclick: () => setScale(S.scale + 5) }), scaleN, '%'),
    el('div', { class: 'hint', text: 'يكبّر أو يصغّر كل نصوص الأجندة بنسبة واحدة. لضبط عنصر بعينه استعمل الأحجام أدناه (بالنقطة pt قبل النسبة).' })));
  const sg = el('div', { class: 'st-grid' });
  for (const k in SIZE_LABELS) { const x = el('input', { type: 'number', min: 5, max: 60, step: 0.5, value: S.sizes[k] }); x.oninput = () => { S.sizes[k] = +x.value || TPL.STYLE_DEFAULT.sizes[k]; ch(); }; sg.append(el('label', {}, SIZE_LABELS[k], x)); }
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'حجم كل عنصر (pt)' }), sg));
  const cg = el('div', { class: 'st-grid' });
  for (const k in COLOR_LABELS) { const x = el('input', { type: 'color', value: S.colors[k] }); x.oninput = () => { S.colors[k] = x.value.toUpperCase(); ch(); }; cg.append(el('label', {}, COLOR_LABELS[k], x)); }
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'الألوان' }), cg));
  const ck = (k, label) => el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: S[k] !== false && !!S[k], onchange: e => { S[k] = e.target.checked; ch(); } }), label);
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'عرض النموذج العربي' }),
    ck('showEnSections', 'إظهار السطر الإنكليزي المساعد تحت الشريط وعناوين الأقسام'),
    ck('showEnItems', 'إظهار العنوان الإنكليزي تحت عنوان كل جلسة (كقالب THE HOUSE)'),
    ck('footer', 'تذييل الصفحات مع رقم الصفحة')));
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'الافتراضي' }),
    el('div', { class: 'addbar' },
      el('button', { text: 'استعادة تنسيق القالب الأصلي', onclick: () => confirmBox('إرجاع الخطوط والأحجام والألوان إلى تنسيق القالب الأصلي؟', () => { const keep = { showEnItems: S.showEnItems }; doc.style = Object.assign(clone(TPL.STYLE_DEFAULT), keep); buildStyle(); changed(true); }) }),
      el('button', { text: 'اعتماد هذا التنسيق للأجندات الجديدة', onclick: async () => { settings.defaultStyle = clone(S); await api.setSettings({ defaultStyle: settings.defaultStyle }); toast('سيُطبّق هذا التنسيق على كل أجندة جديدة'); } }),
      settings.defaultStyle ? el('button', { text: 'تطبيق التنسيق المعتمد هنا', onclick: () => { doc.style = Object.assign(clone(settings.defaultStyle), { showEnItems: S.showEnItems }); buildStyle(); changed(true); } }) : null)));
  upd();
}


/* ----- البروشور و QR ----- */
function ensureBro() {
  const T = TPL.T;
  doc.qr = Object.assign({ url: '', direct: false, caption: T('امسح الرمز لتحميل البرنامج والعروض التقديمية', 'Scan to download the programme & presentations'), inAgenda: false, atEnd: false }, doc.qr || {});
  doc.brochure = Object.assign({ size: 'A4', cover: '', logo: '', shade: 55, title: T(), subtitle: T(), tagline: T(), welcomeTitle: T('كلمة ترحيبية', 'Welcome'), welcome: T(), contact: T(), include: [], qrCover: true, qrBack: true, back: true, sponsors: [], spTitle: T('الرعاة والشركاء', 'Sponsors & Partners'), spCover: true, spBack: false, spNames: true, spPage: false, spAgenda: false, glance: false }, doc.brochure || {});
}
async function buildBro() {
  if (!doc) return; ensureBro();
  const C = $('#tab-bro'), Q = doc.qr, B = doc.brochure; const sc = C.scrollTop; C.innerHTML = '';
  const chk = (o, k, label, struct) => el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: !!o[k], onchange: e => { o[k] = e.target.checked; if (struct) buildBro(); changed(true); } }), label);
  // QR
  const url = el('input', { class: 'en', dir: 'ltr', value: Q.url, placeholder: 'https://drive.google.com/…' });
  const out = el('div', { class: 'link-out' });
  const showOut = () => { const l = R.qrLink(doc); out.textContent = l && l !== Q.url.trim() ? 'الرابط في الرمز: ' + l : ''; };
  url.oninput = () => { Q.url = url.value.trim(); showOut(); changed(); };
  showOut();
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'رمز QR من رابط Google Drive' }),
    el('div', { class: 'hint', text: 'ارفع الملفات (البرنامج، العروض التقديمية، الصور…) إلى Google Drive، واجعل المشاركة «أي شخص لديه الرابط»، ثم الصق الرابط هنا ليتولد الرمز فوراً.' }),
    el('div', { class: 'qr-wrap' }, el('div', { class: 'qr-prev', id: 'qrPrev', html: qrSvg || 'أدخل الرابط ليظهر الرمز' }),
      el('div', { style: { flex: 1 } },
        el('div', { class: 'f' }, el('label', { text: 'رابط Drive (ملف أو مجلد) أو أي رابط' }), url), out,
        chk(Q, 'direct', 'تحويل رابط الملف إلى رابط تحميل مباشر (يبدأ التنزيل عند المسح)'),
        el('div', { class: 'addbar' },
          el('button', { class: 'sm', text: 'فتح الرابط للتجربة', onclick: () => R.qrLink(doc) ? api.openUrl(R.qrLink(doc)) : toast('أدخل الرابط أولاً') }),
          el('button', { class: 'sm', text: 'حفظ الرمز صورة (PNG / SVG)', onclick: async () => { const f = await api.saveQr(doc); if (f) toast('حُفظ: ' + f.split(/[\\/]/).pop()); } })))),
    bi(Q.caption, 'العبارة تحت الرمز'),
    el('div', { class: 'f' }, el('label', { text: 'أين يظهر الرمز' })),
    chk(B, 'qrCover', 'على غلاف البروشور'), chk(B, 'qrBack', 'على الغلاف الخلفي للبروشور (كبيراً مع الرابط)'),
    chk(Q, 'inAgenda', 'في ترويسة الأجندة العادية (PDF)'), chk(Q, 'atEnd', 'في نهاية الأجندة العادية (PDF و Word)')));
  // الغلاف
  const iu = n => n ? info.imagesUrl + encodeURIComponent(n) : '';
  const pick = (k, label, cls) => el('div', { class: 'img-pick' },
    el('div', { class: 'thumb ' + (cls || ''), style: { backgroundImage: B[k] ? `url('${iu(B[k])}')` : '' }, text: B[k] ? '' : 'لا توجد صورة' }),
    el('div', {}, el('div', { style: { fontWeight: 700, fontSize: '.9em' }, text: label }),
      el('div', { class: 'addbar' }, el('button', { class: 'sm', text: B[k] ? 'تغيير الصورة' : 'اختيار صورة…', onclick: async () => { const n = await api.pickImage(k); if (n) { B[k] = n; buildBro(); changed(true); } } }),
        B[k] ? el('button', { class: 'sm danger', text: 'إزالة', onclick: () => { B[k] = ''; buildBro(); changed(true); } }) : null)));
  const shade = el('input', { type: 'range', min: 0, max: 90, value: B.shade, style: { flex: 1 } });
  shade.oninput = () => { B.shade = +shade.value; changed(); };
  const size = el('select', { onchange: e => { B.size = e.target.value; changed(true); } }, el('option', { value: 'A4', text: 'A4 (210×297 ملم)', selected: B.size === 'A4' }), el('option', { value: 'A5', text: 'A5 كتيّب (148×210 ملم)', selected: B.size === 'A5' }));
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'غلاف البروشور' }),
    pick('cover', 'صورة الغلاف (تملأ الصفحة كاملة)'), pick('logo', 'الشعار (أعلى الغلاف وعلى الغلاف الخلفي)', 'logo'),
    el('div', { class: 'f' }, el('label', { text: 'تعتيم الصورة لوضوح النص' }), el('div', { class: 'scale-row' }, 'فاتح', shade, 'داكن')),
    el('div', { class: 'f' }, el('label', { text: 'حجم البروشور' }), size),
    bi(B.title, 'عنوان الغلاف (يُترك فارغاً ليؤخذ من الترويسة)'), bi(B.subtitle, 'العنوان الفرعي للغلاف (اختياري)'), bi(B.tagline, 'شعار / عبارة القمة (ذهبي)')));
  // الرعاة
  const SP = B.sponsors;
  const newSp = (logo, base) => (base = (base || '').replace(/[_]+/g, ' ').trim(), { name: TPL.T(base && /[\u0600-\u06FF]/.test(base) ? base : '', base && !/[\u0600-\u06FF]/.test(base) ? base : ''), tier: TPL.T(), logo: logo || '' });
  const spList = el('div', { class: 'sp-list' });
  SP.forEach((x, i) => {
    spList.append(el('div', { class: 'sp-ed' },
      el('div', { class: 'sp-head' }, el('b', { text: (i + 1) + '. ' + (x.name.ar || x.name.en || 'راعٍ بلا اسم') }), tools(SP, i, () => { buildBro(); changed(true); })),
      el('div', { class: 'img-pick' },
        el('div', { class: 'thumb logo', style: { backgroundImage: x.logo ? `url('${iu(x.logo)}')` : '' }, text: x.logo ? '' : 'بلا شعار' }),
        el('div', { class: 'addbar' }, el('button', { class: 'sm', text: x.logo ? 'تغيير الشعار' : 'تحميل الشعار…', onclick: async () => { const n = await api.pickImage('sponsor'); if (n) { x.logo = n; buildBro(); changed(true); } } }),
          x.logo ? el('button', { class: 'sm danger', text: 'إزالة الشعار', onclick: () => { x.logo = ''; buildBro(); changed(true); } }) : null)),
      bi(x.name, 'اسم الراعي', { onch: () => {} }), bi(x.tier, 'فئة الرعاية (اختياري — مثل: الراعي الماسي، الراعي الذهبي، الشريك الإعلامي)')));
  });
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'الرعاة (السبونسرات)' }),
    el('div', { class: 'hint', text: 'تظهر شعارات الرعاة وأسماؤهم على واجهة البروشور. الرعاة بالفئة نفسها يُجمعون معاً بترتيب القائمة، فضع الأعلى رعاية أولاً.' }),
    bi(B.spTitle, 'عنوان شريط الرعاة'),
    chk(B, 'spCover', 'على الغلاف (الواجهة)'), chk(B, 'spBack', 'على الغلاف الخلفي أيضاً'), chk(B, 'spNames', 'إظهار الاسم تحت الشعار'),
    chk(B, 'spPage', 'صفحة كاملة للرعاة في البروشور (شعارات كبيرة حسب الفئة، قبل الغلاف الخلفي)'),
    chk(B, 'spAgenda', 'صفحة الرعاة في نهاية الأجندة العادية (PDF)'),
    spList,
    el('div', { class: 'addbar' },
      el('button', { class: 'sm primary', text: '＋ تحميل شعارات عدة رعاة دفعة واحدة…', onclick: async () => { const r = await api.pickImage('sponsors', true); if (r) { r.forEach(f => SP.push(newSp(f.name, f.base))); buildBro(); changed(true); toast('أُضيف ' + r.length + ' راعياً — اكتب أسماءهم وفئاتهم'); } } }),
      el('button', { class: 'sm', text: '＋ راعٍ واحد', onclick: () => { SP.push(newSp()); buildBro(); changed(true); } }))));
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'صفحات إضافية' }),
    chk(B, 'glance', 'صفحة «البرنامج في لمحة» لكل أيام البروشور (بعد الكلمة الترحيبية)'),
    bi(B.welcomeTitle, 'عنوان الصفحة الترحيبية'), bi(B.welcome, 'نص الكلمة الترحيبية (اتركه فارغاً لإلغاء الصفحة)'),
    chk(B, 'back', 'غلاف خلفي'), bi(B.contact, 'معلومات التواصل على الغلاف الخلفي (هاتف، بريد، موقع…)')));
  // دمج الأيام
  const list = (await api.list()).filter(p => p.id !== doc.id);
  const inc = el('div', { class: 'inc-list' }, el('label', {}, el('input', { type: 'checkbox', checked: true, disabled: true }), (doc.name || 'هذه الأجندة') + ' (الأولى)'));
  for (const p of list) inc.append(el('label', {}, el('input', { type: 'checkbox', checked: B.include.includes(p.id), onchange: async e => {
    B.include = B.include.filter(x => x !== p.id); if (e.target.checked) B.include.push(p.id); await loadIncluded(); changed(true); } }), p.name || 'بلا اسم'));
  C.append(el('div', { class: 'st-sec' }, el('h3', { text: 'أيام البروشور' }), el('div', { class: 'hint', text: 'اختر الأجندات التي تُضم بعد هذه الأجندة (مثلاً اليوم الثاني) لتصبح كلها بروشوراً واحداً بتنسيق هذه الأجندة ولغتها.' }), inc));
  C.append(el('div', { class: 'addbar' }, el('button', { class: 'primary navy', text: '⬇ تصدير البروشور PDF', onclick: () => exportAs('brochure') })));
  requestAnimationFrame(() => { $$('textarea', C).forEach(autosize); C.scrollTop = sc; });
}

/* ===== التصدير ===== */
async function exportAs(kind, d) {
  d = d || doc; if (doc && d === doc) await saveNow();
  document.body.classList.add('busy'); toast('جارٍ التصدير…', 60000);
  try {
    const f = kind === 'pdf' ? await api.exportPdf(d) : kind === 'brochure' ? await api.exportBrochure(d) : await api.exportDocx(d);
    if (!f) { $('#toast').hidden = true; return; }
    toast('تم الحفظ: ' + f.split(/[\\/]/).pop(), 9000, [{ label: 'فتح الملف', fn: () => api.openFile(f) }, { label: 'إظهار في المجلد', fn: () => api.showFile(f) }]);
  } catch (e) { toast('تعذّر التصدير: ' + (e.message || e), 8000); }
  finally { document.body.classList.remove('busy'); }
}
$('#btnPdf').onclick = () => exportAs('pdf');
$('#btnDocx').onclick = () => exportAs('docx');
$('#btnBro').onclick = () => exportAs('brochure');
$('#btnJson').onclick = async () => { await saveNow(); const f = await api.exportJson(doc); if (f) toast('حُفظت نسخة: ' + f.split(/[\\/]/).pop()); };
window.addEventListener('beforeunload', () => { if (doc) api.save(doc); });

/* ===== البدء ===== */
(async () => {
  settings = await api.settings(); faces = await api.fontFaces(); info = await api.info();
  applyUiZoom();
  if (settings.pvZoom) { $('#pvZoom').value = settings.pvZoom; $('#pvZoomVal').textContent = settings.pvZoom + '%'; }
  const list = await api.list();
  if (!list.length && !settings.seeded) {
    // أول تشغيل: تُنشأ أجندتا القالبين لتكونا نقطة البداية
    await api.create('day1'); await api.create('day2'); await api.setSettings({ seeded: true });
  }
  showBoard();
})();
