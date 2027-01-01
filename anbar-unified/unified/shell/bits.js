/* 2.42.0 — حركات بأسلوب React Bits (أعيدت كتابتها بلا React ولا مكتبات، ترخيص MIT + Commons Clause: تُستخدم داخل البرنامج فقط):
   ١ بطاقة الضوء (SpotlightCard): ضوء وحافة يتبعان الفأرة على بطاقات المؤشرات .kpi
   ٢ حافة النجم (StarBorder): ضوء يدور حول زر الإجراء الرئيسي — زر واحد في الصفحة («إصدار…»، «حفظ وإرسال…»، «إرسال إلى…»)
   ٣ النص اللامع (ShinyText): لمعة على نصوص «جارٍ…» أثناء العمل (تُزال حين يتغير النص)
   ٤ ظهور العنوان (BlurText): عنوان النظام يظهر كلمة كلمة عند فتحه (مرة واحدة، ويعود النص كما كان)
   ٥ شرارة النقر (ClickSpark): شرارات صغيرة عند الضغط على أزرار الحفظ والإصدار والاعتماد والإرسال
   ٦ القائمة المتحركة (AnimatedList): العناصر الجديدة في القوائم تدخل متتابعة، والتنقل بالأسهم و Enter حين تكون القائمة محددة
   ٧ الحافة النابضة (ElectricBorder مخففة): تنبيه «المشروع متوقف حالياً» وانتهاء المدة
   ٨ التلاشي التدريجي (GradualBlur): حافة القائمة الطويلة السفلى تتلاشى ما دام تحتها المزيد
   - لا تغيّر البيانات ولا التخطيط ولا الطباعة؛ ما يُضاف للعناصر صنف (class) يُزال، أو طبقة ثابتة فوقها بلا نقر.
   - تتوقف كلها مع «تقليل الحركة» في ويندوز، أو إطفاء «تحسين الواجهة» (data-polish="off")، وفي الطباعة.
   يُحمَّل في الواجهة (shell/index.html) ويُحقن في الأنظمة مع motion.js (main.js: applyPolishSys). */
(function () {
  'use strict';
  if (window.__anbarBits) return; window.__anbarBits = 1;
  const RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const on = () => !RM.matches && document.documentElement.getAttribute('data-polish') !== 'off';
  const anim = (el, kf, o) => { try { return el.animate(kf, o); } catch (_) { return null; } };
  const vis = el => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

  const css = `
@property --anbar-a{syntax:'<angle>';inherits:false;initial-value:0deg}
@keyframes anbarSpin{to{--anbar-a:360deg}}
@keyframes anbarShine{from{background-position:130% 0}to{background-position:-130% 0}}
@keyframes anbarPulse{0%,100%{box-shadow:0 0 0 1px rgba(194,65,58,.55),0 0 6px 0 rgba(194,65,58,.25)}50%{box-shadow:0 0 0 2px rgba(194,65,58,.9),0 0 18px 3px rgba(194,65,58,.45)}}
.anbar-spot{position:fixed;pointer-events:none;z-index:2147483640;opacity:0;transition:opacity .3s;overflow:hidden}
.anbar-spot i{position:absolute;inset:0;border-radius:inherit}
.anbar-spot .l{background:radial-gradient(240px circle at var(--x) var(--y),var(--c),transparent 62%)}
.anbar-spot .e{padding:1px;background:radial-gradient(160px circle at var(--x) var(--y),var(--e),transparent 62%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
html:not([data-polish="off"]) .anbar-star{background-image:var(--anbar-sbi),conic-gradient(from var(--anbar-a),transparent 0 68%,#ffd98a 77%,#fff 80%,#ffd98a 83%,transparent 92%)!important;background-origin:border-box!important;background-clip:padding-box,border-box!important;border-color:transparent!important;animation:anbarSpin 3.2s linear infinite}
html:not([data-polish="off"]) .anbar-shiny{background-image:linear-gradient(110deg,currentColor 38%,rgba(255,255,255,.95) 50%,currentColor 62%)!important;background-size:250% 100%!important;background-repeat:no-repeat!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent;animation:anbarShine 2.6s linear infinite}
html:not([data-polish="off"]) .anbar-pulse{animation:anbarPulse 2s ease-in-out infinite}
html:not([data-polish="off"]) .anbar-fade{-webkit-mask-image:linear-gradient(#000 calc(100% - 34px),transparent);mask-image:linear-gradient(#000 calc(100% - 34px),transparent)}
.anbar-lsel{outline:2px solid rgba(31,138,91,.7)!important;outline-offset:-2px}
.anbar-spark{position:fixed;inset:0;pointer-events:none;z-index:2147483641}
@media (prefers-reduced-motion:reduce){.anbar-star,.anbar-shiny,.anbar-pulse{animation:none!important}.anbar-spot,.anbar-spark{display:none!important}}
@media print{.anbar-spot,.anbar-spark{display:none!important}.anbar-star,.anbar-shiny,.anbar-pulse{animation:none!important;background-image:none!important;-webkit-text-fill-color:currentColor!important;box-shadow:none!important}.anbar-star{border-color:currentColor!important}.anbar-fade{-webkit-mask-image:none!important;mask-image:none!important}}`;
  const st = document.createElement('style'); st.id = 'anbarBitsCss'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  /* ١ بطاقة الضوء */
  const SPOTC = { bad: ['rgba(194,65,58,.13)', 'rgba(194,65,58,.75)'], warn: ['rgba(176,138,46,.16)', 'rgba(176,138,46,.8)'], ok: ['rgba(31,138,91,.14)', 'rgba(31,138,91,.75)'], d: ['rgba(29,78,137,.12)', 'rgba(29,78,137,.7)'] };
  let spot = null, spotEl = null;
  const spotHide = () => { if (spot) spot.style.opacity = '0'; spotEl = null; };
  document.addEventListener('pointermove', e => {
    if (!on()) return spotHide(); const k = e.target && e.target.closest ? e.target.closest('.kpi') : null; if (!k) return spotHide();
    if (!spot) { spot = document.createElement('div'); spot.className = 'anbar-spot'; spot.setAttribute('aria-hidden', 'true'); spot.innerHTML = '<i class="l"></i><i class="e"></i>'; document.body.appendChild(spot); }
    const r = k.getBoundingClientRect();
    if (spotEl !== k) { spotEl = k; const cs = getComputedStyle(k), c = SPOTC[/\bbad\b/.test(k.className) ? 'bad' : /\bwarn/.test(k.className) ? 'warn' : /\bok\b/.test(k.className) ? 'ok' : 'd'];
      spot.style.borderRadius = cs.borderRadius; spot.style.setProperty('--c', c[0]); spot.style.setProperty('--e', c[1]); }
    Object.assign(spot.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', opacity: '1' });
    spot.style.setProperty('--x', (e.clientX - r.left) + 'px'); spot.style.setProperty('--y', (e.clientY - r.top) + 'px');
  }, { passive: true });
  addEventListener('scroll', spotHide, { passive: true, capture: true }); addEventListener('blur', spotHide);

  /* ٢ حافة النجم: أول زر إجراء رئيسي ظاهر في الصفحة فقط */
  const STAR_RX = /^\s*(إصدار|حفظ وإرسال|حفظ و إرسال|إرسال إلى|ارسال الى)/;
  let starEl = null;
  function star() {
    if (starEl && (!on() || !vis(starEl) || !STAR_RX.test(starEl.textContent) || starEl.disabled)) { starEl.classList.remove('anbar-star'); starEl = null; }
    if (starEl || !on()) return;
    for (const b of document.querySelectorAll('button,.btn,[role="button"]')) {
      if (b.disabled || !STAR_RX.test(b.textContent) || b.textContent.length > 60 || !vis(b)) continue;
      const cs = getComputedStyle(b); if (parseFloat(cs.borderTopWidth) < 1) continue;
      const bg = cs.backgroundImage && cs.backgroundImage !== 'none' ? cs.backgroundImage : `linear-gradient(${/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) ? '#fff' : cs.backgroundColor},${/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) ? '#fff' : cs.backgroundColor})`;
      b.style.setProperty('--anbar-sbi', bg); b.classList.add('anbar-star'); starEl = b; break;
    }
  }

  /* ٣ النص اللامع: عنصر نصي صرف يبدأ بـ«جارٍ» وبلا خلفية خاصة به */
  const SHINY_RX = /^\s*[⏳⟳↻…]?\s*جار[ٍِ]?\s/; const shinies = new Set();
  function shinyCheck(el) {
    if (!el || el.nodeType !== 1 || el.childElementCount || /^(INPUT|TEXTAREA|SELECT|OPTION|SCRIPT|STYLE|BUTTON)$/.test(el.tagName)) return;
    const t = el.textContent || ''; if (t.length > 80 || !SHINY_RX.test(t)) return; const cs = getComputedStyle(el);
    if (!/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) || (cs.backgroundImage !== 'none' && !el.classList.contains('anbar-shiny'))) return;
    el.classList.add('anbar-shiny'); shinies.add(el);
  }
  function shinyScan(root) {
    if (!root) return; if (root.nodeType === 3) return shinyCheck(root.parentElement);
    if (root.nodeType !== 1 || !(root.textContent || '').includes('جار')) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => /جار/.test(n.nodeValue) ? 1 : 3 }); let n, k = 0;
    while ((n = w.nextNode()) && k++ < 200) shinyCheck(n.parentElement);
  }
  function shinyPrune() { for (const el of shinies) if (!on() || !el.isConnected || el.childElementCount || !SHINY_RX.test(el.textContent || '')) { el.classList.remove('anbar-shiny'); shinies.delete(el); } }

  /* ٤ ظهور العنوان: مرة واحدة عند فتح النظام */
  function blurTitle() {
    if (!on()) return; const h = [...document.querySelectorAll('h1, #bar > b, header > b, header h2, .hdr h1')].find(x => vis(x) && !x.childElementCount && (x.textContent || '').trim().length > 2 && (x.textContent || '').length < 90);
    if (!h || h.__bt) return; h.__bt = 1; const txt = h.textContent, words = txt.trim().split(/\s+/); if (words.length < 2) return;
    h.textContent = ''; words.forEach((w, i) => { const s = document.createElement('span'); s.textContent = w; s.style.display = 'inline-block'; h.appendChild(s); if (i < words.length - 1) h.appendChild(document.createTextNode(' '));
      anim(s, [{ opacity: 0, filter: 'blur(9px)', transform: 'translateY(-8px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], { duration: 560, delay: i * 110, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }); });
    setTimeout(() => { if (h.isConnected && h.childElementCount === words.length) h.textContent = txt; }, 700 + words.length * 110);
  }

  /* ٥ شرارة النقر */
  const SPARK_RX = /حفظ|إصدار|اعتماد|تُعتمد|تعتمد|إرسال|ارسال/; let cv = null, cx = null, S = [], raf = 0;
  function loop(now) { if (!cx) return; cx.clearRect(0, 0, innerWidth, innerHeight); S = S.filter(s => now - s.t < 420);
    for (const s of S) { const p = (now - s.t) / 420, e = p * (2 - p), d = e * 22, l = 10 * (1 - e); cx.strokeStyle = s.c; cx.lineWidth = 2; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(s.x + d * Math.cos(s.a), s.y + d * Math.sin(s.a)); cx.lineTo(s.x + (d + l) * Math.cos(s.a), s.y + (d + l) * Math.sin(s.a)); cx.stroke(); }
    if (S.length) raf = requestAnimationFrame(loop); else { raf = 0; cv.remove(); cv = cx = null; } }
  document.addEventListener('click', e => {
    if (!on() || !e.isTrusted) return; const b = e.target && e.target.closest ? e.target.closest('button,.btn,[role="button"]') : null;
    if (!b || b.disabled || !(SPARK_RX.test(b.textContent || '') || /\bpri\b/.test(b.className)) || (b.textContent || '').length > 60) return;
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'anbar-spark'; cv.setAttribute('aria-hidden', 'true'); const d = devicePixelRatio || 1; cv.width = innerWidth * d; cv.height = innerHeight * d; cx = cv.getContext('2d'); cx.setTransform(d, 0, 0, d, 0, 0); document.body.appendChild(cv); }
    const col = /حذف|إلغاء/.test(b.textContent) ? '#c2413a' : /\bpri\b/.test(b.className) || /حفظ|اعتماد|تعتمد|تُعتمد/.test(b.textContent) ? '#1f8a5b' : '#b08a2e', t = performance.now();
    const x = e.clientX || (b.getBoundingClientRect().left + b.offsetWidth / 2), y = e.clientY || (b.getBoundingClientRect().top + b.offsetHeight / 2);
    for (let i = 0; i < 8; i++) S.push({ x, y, a: i / 8 * Math.PI * 2, t, c: col }); if (!raf) raf = requestAnimationFrame(loop);
  }, true);

  /* ٦ القائمة المتحركة + ٨ التلاشي التدريجي */
  const LISTS = '.list, .mlist, .drlist, .rlist, .alist';
  const seen = new WeakMap(); const keyOf = el => el.dataset && (el.dataset.id || el.dataset.fn || el.dataset.k) || (el.textContent || '').slice(0, 60);
  function listEnter(L) {
    const kids = [...L.children].filter(x => x.nodeType === 1 && !/^(P|SCRIPT|STYLE)$/.test(x.tagName)); let S0 = seen.get(L); const first = !S0; if (!S0) { S0 = new Set(); seen.set(L, S0); }
    let k = 0; for (const el of kids) { const key = keyOf(el); if (S0.has(key)) continue; S0.add(key);
      if (on() && k < 10 && vis(el)) anim(el, [{ opacity: 0, transform: 'scale(.94) translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: k++ * (first ? 55 : 80), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); }
    if (!L.hasAttribute('tabindex')) L.setAttribute('tabindex', '0'); fade(L);
  }
  function fade(L) { if (!L.isConnected) return; const more = on() && L.scrollHeight > L.clientHeight + 6 && L.scrollTop + L.clientHeight < L.scrollHeight - 6; L.classList.toggle('anbar-fade', more); }
  document.addEventListener('scroll', e => { const t = e.target; if (t && t.nodeType === 1 && t.matches && t.matches(LISTS)) fade(t); }, { passive: true, capture: true });
  let lsel = -1;
  document.addEventListener('keydown', e => {
    const L = document.activeElement; if (!on() || !L || !L.matches || !L.matches(LISTS) || !/^(ArrowDown|ArrowUp|Enter)$/.test(e.key)) return;
    const kids = [...L.children].filter(x => x.nodeType === 1 && vis(x) && !/^(P|SCRIPT|STYLE)$/.test(x.tagName)); if (!kids.length) return;
    const cur = kids.findIndex(x => x.classList.contains('anbar-lsel')); lsel = cur >= 0 ? cur : lsel;
    if (e.key === 'Enter') { if (cur >= 0) { e.preventDefault(); kids[cur].click(); setTimeout(() => L.isConnected && L.focus(), 0); } return; }
    e.preventDefault(); kids.forEach(x => x.classList.remove('anbar-lsel')); lsel = Math.max(0, Math.min(kids.length - 1, (cur < 0 ? (e.key === 'ArrowDown' ? -1 : kids.length) : cur) + (e.key === 'ArrowDown' ? 1 : -1)));
    kids[lsel].classList.add('anbar-lsel'); kids[lsel].scrollIntoView({ block: 'nearest' });
  });
  document.addEventListener('focusout', e => { const L = e.target; if (L && L.matches && L.matches(LISTS)) L.querySelectorAll(':scope>.anbar-lsel').forEach(x => x.classList.remove('anbar-lsel')); });

  /* ٧ الحافة النابضة: «المشروع متوقف حالياً» وانتهاء المدة */
  const PULSE_RX = /متوقف حالياً|متوقف حاليا|انتهت المدة/; const pulses = new Set();
  function pulseScan(root) { if (!root || root.nodeType !== 1) return;
    const c = root.matches && root.matches('.tlkbox, .duwarn, .mrwarn') ? [root] : root.querySelectorAll ? root.querySelectorAll('.tlkbox, .duwarn') : [];
    for (const el of c) if (PULSE_RX.test(el.textContent || '')) { el.classList.toggle('anbar-pulse', on()); pulses.add(el); } }

  /* المراقبة: دفعة واحدة لكل إطار */
  let q = new Set(), pend = 0;
  function flush() { pend = 0; const roots = q; q = new Set(); if (!on()) { off(); return; }
    for (const r of roots) { shinyScan(r); pulseScan(r.nodeType === 1 ? r : r.parentElement); const L = r.nodeType === 1 ? (r.matches && r.matches(LISTS) ? r : r.closest && r.closest(LISTS)) : null; if (L) listEnter(L);
      if (r.nodeType === 1 && r.querySelectorAll) for (const l2 of r.querySelectorAll(LISTS)) listEnter(l2); }
    shinyPrune(); star(); for (const el of pulses) if (!el.isConnected) pulses.delete(el); }
  function off() { shinyPrune(); spotHide(); if (starEl) { starEl.classList.remove('anbar-star'); starEl = null; } for (const el of pulses) el.classList.remove('anbar-pulse'); document.querySelectorAll('.anbar-fade').forEach(x => x.classList.remove('anbar-fade')); }
  const mo = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'attributes') { if (m.target === document.documentElement) { q.add(document.body); } continue; }
    if (m.type === 'characterData') q.add(m.target); else { if (m.target.nodeType === 1 && m.target.matches && m.target.matches(LISTS)) q.add(m.target); m.addedNodes.forEach(n => (n.nodeType === 1 || n.nodeType === 3) && q.add(n)); } }
    if (q.size && !pend) pend = requestAnimationFrame(flush); });
  function start() { if (!document.body) return setTimeout(start, 50);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-polish'] });
    q.add(document.body); flush(); setTimeout(blurTitle, 120); }
  if (RM.addEventListener) RM.addEventListener('change', () => { q.add(document.body); if (!pend) pend = requestAnimationFrame(flush); });
  addEventListener('beforeprint', () => { spotHide(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.AnbarBits = { flush: () => { q.add(document.body); flush(); }, blurTitle };
})();
