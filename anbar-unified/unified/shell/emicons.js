/* 2.36.0 — أيقونات مرسومة موحّدة بدل الرموز التعبيرية (💰 📥 ⚠ 🔒 …) في الأزرار والعناوين والتنبيهات.
   تعمل في الواجهة وداخل الأنظمة (يحقنها main.js)، ولا تمس الورق والمعاينات والطباعة (.page / .pg / .doc / .sheet / .prev-col / .pd).
   الرمز الأصلي يبقى في النص (مصغّراً إلى صفر) فلا يتغير نص الأزرار ولا البحث ولا النسخ؛ وعند إلغاء «تحسين الخطوط والبطاقات والرسوم»
   (html[data-polish="off"]) يعود الرمز الأصلي ظاهراً وتختفي الأيقونة. بلا حركة، وتُعالج العناصر الجديدة فقط عند ظهورها. */
(function () {
  'use strict';
  if (window.__emIcons) return; window.__emIcons = 1;
  const P = {
    warn: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.3h.01"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
    unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.6-1.7"/>',
    money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/>',
    clip: '<rect x="5" y="4.5" width="14" height="17" rx="2"/><rect x="9" y="2.5" width="6" height="4" rx="1"/><path d="M8.5 11h7M8.5 14.5h7M8.5 18h4"/>',
    save: '<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" transform="translate(0 0)"/><path d="M8 3v5h7V3"/><rect x="8" y="13" width="8" height="6" rx="1"/>',
    inbox: '<path d="M12 3v11M7.5 9.5 12 14l4.5-4.5"/><path d="M3 14v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
    outbox: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M3 14v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
    chart: '<path d="M4 20V4M4 20h16"/><rect x="7" y="11" width="3" height="6" rx=".6"/><rect x="12" y="7" width="3" height="10" rx=".6"/><rect x="17" y="13" width="3" height="4" rx=".6"/>',
    cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.3 9.6 4.5 4.5 0 0 0 7 18.5z"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 16.5h7"/>',
    docs: '<path d="M15 6H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-10z"/><path d="M9 3h7l5 5v10"/><path d="M9.5 13h6M9.5 16.5h6"/>',
    edit: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/><path d="M10 15.5l9-9 2 2-9 9H10z"/>',
    mega: '<path d="M3 10v4h3l7 5V5L6 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5"/>',
    cam: '<path d="M3 8.5a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.6"/>',
    eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    sync: '<path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    ruler: '<path d="M3 21 21 3v18z"/><path d="M15 21v-2M11 21v-2M17 13h2M13.5 17.5h0"/>',
    bldg: '<path d="M4 21V5l8-2v18M12 8h8v13"/><path d="M3 21h18M7.5 8h1M7.5 12h1M7.5 16h1M15.5 12h1M15.5 16h1"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14.5 8.5l2 2"/>',
    screen: '<rect x="3" y="4" width="18" height="12.5" rx="1.8"/><path d="M8.5 20.5h7M12 16.5v4"/>',
    attach: '<path d="M20 11.5 12 19.5a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.7 17.2a1.6 1.6 0 0 1-2.3-2.3L15 7.3"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
    print: '<path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
    book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4M8 13.5h2M14 13.5h2M8 17h2"/>',
    stop: '<circle cx="12" cy="12" r="9"/><path d="M7.5 12h9"/>',
    image: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
    puzzle: '<path d="M9 4.5a2 2 0 0 1 4 0V6h4v4h-1.5a2 2 0 0 0 0 4H17v4h-4v-1.5a2 2 0 0 0-4 0V18H5v-4h1.5a2 2 0 0 0 0-4H5V6h4z"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    broom: '<path d="M14.5 3.5 10 12"/><path d="M6.5 12h7l2 8.5H4.5z"/><path d="M8 16.5v4M11 16.5v4"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3.3-3.3a4 4 0 0 0-5.7-5.7L12 6.3"/><path d="M14 10a4 4 0 0 0-5.7 0L5 13.3A4 4 0 0 0 10.7 19L12 17.7"/>',
    hash: '<path d="M5 9h15M4 15h15M10 3.5 8 20.5M16 3.5l-2 17"/>',
    calc: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><rect x="8" y="5.5" width="8" height="4" rx=".8"/><path d="M8.5 13h.01M12 13h.01M15.5 13h.01M8.5 17h.01M12 17h.01M15.5 17h.01"/>',
    pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16.2a3.4 3.4 0 0 1 6.4 0M14.5 10h4M14.5 13.5h3"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    tool: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2z"/><path d="M4 20l3-3"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    tag: '<path d="M3 12V4.5A1.5 1.5 0 0 1 4.5 3H12l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
    down: '<path d="M12 4v15M6 13l6 6 6-6"/>',
    up: '<path d="M12 20V5M6 11l6-6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    sat: '<path d="m13 11 4-4"/><rect x="14.5" y="2.5" width="4" height="6" rx=".5" transform="rotate(45 16.5 5.5)"/><path d="M5 13a6 6 0 0 0 6 6M5 17l2 2"/><path d="M8.5 9.5l6 6-2 2-6-6z"/>'
  };
  const M = {
    '⚠': 'warn', '🔒': 'lock', '🔓': 'unlock', '💰': 'money', '📋': 'clip', '💾': 'save', '📥': 'inbox', '📤': 'outbox', '📊': 'chart', '☁': 'cloud',
    '📄': 'doc', '📑': 'docs', '📝': 'edit', '📢': 'mega', '⚙': 'gear', '📷': 'cam', '📸': 'cam', '👁': 'eye', '🔄': 'sync', '↻': 'sync', '⟳': 'sync',
    '🔍': 'search', '📂': 'folder', '📁': 'folder', '👤': 'user', '👷': 'user', '📐': 'ruler', '🏢': 'bldg', '🏗': 'bldg', '🔑': 'key', '📺': 'screen',
    '🖥': 'screen', '💻': 'screen', '📎': 'attach', '⛶': 'expand', '🛰': 'sat', '🌍': 'globe', '🌐': 'globe', '🖨': 'print', '📘': 'book', '📖': 'book',
    '🗓': 'cal', '📅': 'cal', '⛔': 'stop', '🖼': 'image', '🧩': 'puzzle', '🎯': 'target', '🧹': 'broom', '🔗': 'link', '🔢': 'hash', '🧮': 'calc',
    '📌': 'pin', '🕘': 'clock', '🛂': 'idcard', '📧': 'mail', '📱': 'phone', '🔔': 'bell', '🛠': 'tool', '🧭': 'compass', '🏷': 'tag', '⬇': 'down', '⬆': 'up', '➕': 'plus'
  };
  const RX = new RegExp('(' + Object.keys(M).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\uFE0F?', 'g');
  const SEL = 'button,.btn,a.btn,summary,h1,h2,h3,h4,h5,.hint,.kpi>span,.kpi>b,.pill,.chip,[data-fx],.tab,label';
  /* .page في الأنظمة = الورقة؛ أما صفحات الواجهة الرئيسية (#pg-home، #pg-sit، #pg-pl …) فتحمل الاسم نفسه وليست ورقاً */
  const SKIP = '.page:not([id^="pg-"]),.pg,.doc,.sheet,.prev-col,.pd,[contenteditable],textarea,input,select,option,script,style,svg,.emj,#pg-cc';
  const icon = (e, k) => `<span class="emj emj-${k}" data-e="${e}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg><span class="emt">${e}</span></span>`;
  function fixText(t) {
    const s = t.nodeValue; RX.lastIndex = 0; if (!s || !RX.test(s)) return; RX.lastIndex = 0;
    const box = document.createElement('span');
    box.innerHTML = s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(RX, (m, e) => icon(m, M[e]));
    const f = document.createDocumentFragment(); while (box.firstChild) f.appendChild(box.firstChild); t.parentNode.replaceChild(f, t);
  }
  function scanEl(el) {
    if (!el || el.nodeType !== 1 || el.closest(SKIP)) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement && !n.parentElement.closest(SKIP)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const L = []; let n; while ((n = w.nextNode())) L.push(n); L.forEach(fixText);
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) { if (root && root.nodeType === 3 && root.parentElement) { const p = root.parentElement.closest(SEL); if (p) scanEl(p); } return; }
    if (root.matches && root.matches(SEL)) scanEl(root); else { const p = root.closest && root.closest(SEL); if (p) { scanEl(p); return; } }
    root.querySelectorAll && root.querySelectorAll(SEL).forEach(scanEl);
  }
  const css = document.createElement('style');
  css.textContent = `@media screen{html:not([data-polish="off"]) .emj{display:inline-flex;align-items:center;vertical-align:-.16em;line-height:1}
html:not([data-polish="off"]) .emj svg{width:1.12em;height:1.12em;flex:none}
html:not([data-polish="off"]) .emj .emt{font-size:0;line-height:0;letter-spacing:0;display:inline-block;width:0;overflow:hidden}
html:not([data-polish="off"]) .emj-warn svg{color:#c77700}html:not([data-polish="off"]) .emj-stop svg{color:#d93025}html:not([data-polish="off"]) .emj-lock svg,html:not([data-polish="off"]) .emj-unlock svg{color:#a37a12}
html[data-polish="off"] .emj svg{display:none}}
@media print{.emj svg{display:none!important}.emj .emt{font-size:inherit!important;width:auto!important}}`;
  (document.head || document.documentElement).appendChild(css);
  let q = [], raf = 0;
  const flush = () => { raf = 0; const L = q; q = []; try { L.forEach(scan); } catch (_) {} };
  const start = () => { scan(document.body); new MutationObserver(R => { for (const r of R) r.addedNodes.forEach(x => q.push(x)); if (q.length && !raf) raf = requestAnimationFrame(flush); }).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.EmIcons = { scan, map: M };
})();
