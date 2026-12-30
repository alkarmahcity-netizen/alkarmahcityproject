/* 2.40.0 — حركة ناعمة للواجهة (بأسلوب Animate UI، بلا React ولا مكتبات):
   ١ عدّ أرقام بطاقات المؤشرات ٢ انزلاق مؤشر التبويب ٣ موجة عند الضغط وانضغاط الزر ٤ امتلاء أشرطة الإنجاز
   ٥ ظهور البطاقات بالتتابع ٦ ارتفاع البطاقة عند المرور ٧ نبضة مربع الاختيار ٨ دخول النوافذ والتنبيهات بنابض.
   - كل الحركات عابرة (Web Animations): لا تترك أنماطاً على العناصر، ولا تغيّر التخطيط ولا البيانات ولا الطباعة.
   - العدّ والامتلاء والتتابع تعمل فقط خلال 1.5 ثانية بعد فتح صفحة أو تبويب — لا عند كل تحديث (المزامنة) فلا ترمش البطاقات.
   - تتوقف كلها إذا فُعّل «تقليل الحركة» في ويندوز، أو أُطفئ «تحسين الواجهة» (data-polish="off").
   يُحمَّل في واجهة البرنامج (shell/index.html) ويُحقن في الأنظمة مع polish-sys (main.js: applyPolishSys). */
(function () {
  'use strict';
  if (window.__anbarMotion) return; window.__anbarMotion = 1;
  const RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const on = () => !RM.matches && document.documentElement.getAttribute('data-polish') !== 'off' && !(window.matchMedia && matchMedia('print').matches);
  const SPRING = 'cubic-bezier(.34,1.56,.64,1)', OUT = 'cubic-bezier(.22,1,.36,1)';
  const anim = (el, kf, o) => { try { return el.animate(kf, o); } catch (_) { return null; } };

  /* أنماط صغيرة: انضغاط الزر وارتفاع البطاقة — بخصائص scale/translate المستقلة فلا تمس transform الموجود */
  const css = `
html:not([data-polish="off"]) :where(button,.btn,[role="button"]):not(:disabled){transition-property:scale,translate,background-color,box-shadow,color,border-color,opacity;transition-duration:.15s;transition-timing-function:${OUT}}
html:not([data-polish="off"]) :where(button,.btn,[role="button"]):not(:disabled):active{scale:.96}
html:not([data-polish="off"]) :where(.kpi,.rec,.card){transition-property:translate,box-shadow,background-color,border-color,outline-color;transition-duration:.22s;transition-timing-function:${OUT}}
html:not([data-polish="off"]) :where(.kpi.ekf,.rec,.card):hover{translate:0 -2px}
.anbar-rip-host{position:fixed;pointer-events:none;overflow:hidden;z-index:2147483646}
.anbar-rip{position:absolute;border-radius:50%;pointer-events:none}
.anbar-tabind{position:fixed;pointer-events:none;z-index:2147483645;border-radius:2px}
.anbar-nfx{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
number-flow{direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums;--number-flow-char-height:1.15em}
@media print{number-flow{display:none!important}.anbar-nfx{position:static!important;width:auto;height:auto;clip:auto}}
@media (prefers-reduced-motion:reduce){:where(button,.btn,[role="button"],.kpi,.rec,.card){transition:none!important;scale:none!important;translate:none!important}}
@media print{.anbar-rip-host,.anbar-tabind{display:none!important}:where(button,.btn,.kpi,.rec,.card){scale:none!important;translate:none!important}}`;
  const st = document.createElement('style'); st.id = 'anbarMotionCss'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  /* نافذة «الصفحة جديدة»: العدّ والامتلاء والتتابع لا تعمل إلا خلالها */
  let freshUntil = performance.now() + 1500;
  const fresh = () => performance.now() < freshUntil;
  const markFresh = () => { freshUntil = performance.now() + 1500; };
  window.__anbarMotionFresh = markFresh;

  /* ١ عدّ الأرقام: فقط نص رقمي صرف داخل <b> بطاقة المؤشر، بالتنسيق نفسه (فواصل الآلاف/الأرقام العربية) */
  const AR = '٠١٢٣٤٥٦٧٨٩';
  function countUp(b) {
    if (b.__mc || b.childNodes.length !== 1 || b.firstChild.nodeType !== 3) return;
    const t = b.textContent.trim(); if (!/^[\d٠-٩][\d٠-٩,٬]*$/.test(t)) return;
    const ar = /[٠-٩]/.test(t), sep = (t.match(/[,٬]/) || [''])[0];
    const n = parseInt(t.replace(/[,٬]/g, '').replace(/[٠-٩]/g, d => AR.indexOf(d)), 10); if (!(n > 1)) return;
    b.__mc = 1; const fmt = v => { let s = String(v); if (sep) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, sep); return ar ? s.replace(/\d/g, d => AR[d]) : s; };
    const t0 = performance.now(), D = Math.min(900, 450 + n * 4);
    (function f(now) { if (!b.isConnected) return; const p = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - p, 3);
      b.firstChild.nodeValue = fmt(p < 1 ? Math.round(n * e) : n); if (p < 1) requestAnimationFrame(f); })(t0);
  }
  /* ٤ امتلاء الشريط: <i style="width:..%"> داخل شريط رفيع — من جهة البداية (يمين في العربية) */
  function fillBar(i) {
    const p = i.parentElement; if (!p || i.__mb) return; const h = p.getBoundingClientRect().height; if (!(h > 0 && h <= 16)) return;
    i.__mb = 1; const rtl = getComputedStyle(p).direction === 'rtl';
    anim(i, [{ transformOrigin: rtl ? 'right' : 'left', transform: 'scaleX(0)' }, { transformOrigin: rtl ? 'right' : 'left', transform: 'scaleX(1)' }], { duration: 800, easing: OUT });
  }
  /* ٥ التتابع: أول 12 عنصراً في مجموعات البطاقات */
  function stagger(list) { let k = 0; for (const el of list) { if (k >= 12) break; if (el.__ms) continue; el.__ms = 1;
    anim(el, [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 380, delay: 40 * k++, easing: OUT, fill: 'backwards' }); } }
  /* 2.40.0 NumberFlow (الواجهة فقط — shell/vendor/number-flow.min.js): خانات تدور كالعدّاد.
     عند فتح الصفحة: من الصفر إلى القيمة. عند تحديث المزامنة: من القيمة السابقة للبطاقة نفسها إلى الجديدة — فقط إن تغيّرت.
     الرقم الأصلي يبقى نصاً مخفياً داخل <b> (للنسخ والتصدير والاختبارات)، والعدّاد للعرض فقط. */
  const NF = () => !!(window.customElements && customElements.get('number-flow'));
  const lastV = new Map();
  const kpiKey = b => { const k = b.closest('.kpi'), g = k && k.closest('.kpis'); const lab = k && k.querySelector(':scope>span'); return (g && (g.id || '')) + '|' + (lab ? lab.textContent.trim() : [...(g ? g.children : [])].indexOf(k)); };
  function flowNum(b, isFresh) {
    if (b.__mf || b.childNodes.length !== 1 || b.firstChild.nodeType !== 3) return false;
    const t = b.textContent.trim(); if (!/^\d{1,3}(,\d{3})*$|^\d+$/.test(t)) return false;
    const n = parseInt(t.replace(/,/g, ''), 10), key = kpiKey(b), prev = lastV.get(key); lastV.set(key, n);
    const from = isFresh ? 0 : prev; if (from == null || from === n) return true;   // لم يتغير: يبقى نصاً عادياً بلا حركة
    b.__mf = 1; const txt = b.firstChild; const nf = document.createElement('number-flow'); nf.setAttribute('aria-hidden', 'true');
    nf.locales = 'en-US'; if (!/,/.test(t)) nf.format = { useGrouping: false };
    const hid = document.createElement('span'); hid.className = 'anbar-nfx'; hid.appendChild(txt);   // النص الأصلي كما هو
    nf.animated = false; nf.update(from); b.append(nf, hid);
    requestAnimationFrame(() => { nf.animated = true; nf.update(n); });
    return true;
  }
  function kpiNumbers(root, isFresh) { for (const b of root.querySelectorAll('.kpi>b')) { if (!(NF() && flowNum(b, isFresh)) && isFresh) countUp(b); } }
  function freshScan(root) {
    if (!root.querySelectorAll) return;
    const kp = root.matches && root.matches('.kpis') ? [root] : root.matches && root.matches('.kpi') && root.parentElement ? [root.parentElement] : root.querySelectorAll('.kpis');
    for (const g of kp) { stagger(g.querySelectorAll(':scope>.kpi')); kpiNumbers(g, true); }
    const tl = root.querySelectorAll('.tiles'); for (const g of tl) stagger(g.querySelectorAll(':scope>.tile'));
    let n = 0; for (const i of root.querySelectorAll('i[style*="width:"]')) { if (n++ > 60) break; fillBar(i); }
  }
  /* ٨ دخول النوافذ: .ov/.modal/.dlg/dialog — الخلفية تظهر والصندوق ينبض */
  const DLG = '.ov,.modal,.dlgwrap,dialog,[role="dialog"]';
  function popDialog(ov) {
    if (!ov || ov.hidden) return; const now = performance.now(); if (ov.__mpT && now - ov.__mpT < 400) return; ov.__mpT = now;
    const r = ov.getBoundingClientRect(); if (!r.width || !r.height) return;
    const box = ov.matches('dialog,[role="dialog"]') ? ov : (ov.querySelector(':scope>.dlg,:scope>.box,:scope>div') || null);
    if (box !== ov) anim(ov, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
    if (box) anim(box, [{ opacity: 0, scale: .92, translate: '0 12px' }, { opacity: 1, scale: 1, translate: '0 0' }], { duration: 420, easing: SPRING });
  }
  function popToast(t) { anim(t, [{ scale: .85, translate: '0 14px' }, { scale: 1, translate: '0 0' }], { duration: 450, easing: SPRING }); }

  const mo = new MutationObserver(recs => {
    if (!on()) return; const fr = fresh();
    for (const r of recs) {
      if (r.type === 'childList') {
        for (const n of r.addedNodes) { if (n.nodeType !== 1) continue;
          if (n.matches(DLG)) popDialog(n);
          if (fr) freshScan(n); else if (NF() && n.querySelectorAll && (n.matches('.kpi,.kpis') || n.querySelector('.kpi>b'))) kpiNumbers(n.matches('.kpi') ? n.parentElement || n : n, false); }
      } else {
        const t = r.target;
        if (r.attributeName === 'hidden' && !t.hidden && t.matches(DLG)) popDialog(t);
        else if (r.attributeName === 'open' && t.open) popDialog(t);
        else if (r.attributeName === 'class' && t.id === 'toast' && /\b(on|show)\b/.test(t.className) && !/\b(on|show)\b/.test(r.oldValue || '')) popToast(t);
        else if (r.attributeName === 'class' && t.classList.contains('modal') && !/\bhidden\b/.test(t.className)) popDialog(t);
      }
    }
  });
  function start() {
    mo.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['hidden', 'class', 'open'] });
    if (on()) freshScan(document.body);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  /* ٣ موجة الضغط: طبقة ثابتة فوق الزر بحدوده وزواياه — لا تغيّر الزر نفسه */
  document.addEventListener('pointerdown', e => {
    if (!on() || e.button !== 0) return;
    const b = e.target.closest && e.target.closest('button,.btn,[role="button"],.tab,.st'); if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(); if (r.width < 18 || r.height < 14 || r.width > 700) return;
    const cs = getComputedStyle(b), host = document.createElement('span'), s = Math.max(r.width, r.height) * 2.2, sp = document.createElement('span');
    host.className = 'anbar-rip-host'; host.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${cs.borderRadius}`;
    const dark = (() => { const m = cs.backgroundColor.match(/\d+(\.\d+)?/g); if (!m || (m[3] != null && +m[3] < .3)) return false; return (+m[0] * .299 + +m[1] * .587 + +m[2] * .114) < 150; })();
    sp.className = 'anbar-rip'; sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px;background:${dark ? 'rgba(255,255,255,.38)' : 'rgba(26,115,232,.16)'}`;
    host.appendChild(sp); document.body.appendChild(host);
    const a = anim(sp, [{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: 600, easing: OUT });
    const done = () => host.remove(); if (a) a.onfinish = done; setTimeout(done, 700);
  }, true);

  /* ٢ انزلاق مؤشر التبويب (تبويبات الواجهة .tab و.st): خط ينتقل من التبويب السابق إلى الجديد */
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('.tab,.st,.subtabs button,[data-go]');
    if (!t) return; markFresh();
    if (!on() || !t.matches('.tab,.st')) return;
    const bar = t.parentElement; const prev = bar && [...bar.children].find(x => x !== t && x.classList.contains('on'));
    if (!prev) return;
    const a = prev.getBoundingClientRect(), z = t.getBoundingClientRect(), bw = parseFloat(getComputedStyle(prev).borderBottomWidth) || 3;
    const col = getComputedStyle(prev).borderBottomColor; if (!a.width || !z.width || /rgba\(0, 0, 0, 0\)|transparent/.test(col)) return;
    const ind = document.createElement('div'); ind.className = 'anbar-tabind';
    ind.style.cssText = `left:${a.left}px;top:${a.bottom - bw}px;width:${a.width}px;height:${bw}px;background:${col}`;
    document.body.appendChild(ind);
    requestAnimationFrame(() => {
      const nb = t.classList.contains('on') ? t : null;
      if (nb) anim(nb, [{ borderBottomColor: 'transparent' }, { borderBottomColor: 'transparent', offset: .95 }, { borderBottomColor: col }], { duration: 380 });
      const m = anim(ind, [{ left: a.left + 'px', width: a.width + 'px' }, { left: z.left + 'px', width: z.width + 'px' }], { duration: 380, easing: SPRING });
      const done = () => ind.remove(); if (m) m.onfinish = done; setTimeout(done, 500);
    });
  }, true);

  /* ٧ نبضة مربع الاختيار عند التأشير */
  document.addEventListener('change', e => {
    const c = e.target; if (!on() || !c || c.type !== 'checkbox' && c.type !== 'radio' || !c.checked) return;
    anim(c, [{ scale: .7 }, { scale: 1.15 }, { scale: 1 }], { duration: 360, easing: SPRING });
  }, true);

  document.addEventListener('visibilitychange', () => { if (!document.hidden) markFresh(); });
})();
