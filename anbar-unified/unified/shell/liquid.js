/* 2.40.0 «الزجاج السائل» (بأسلوب LiquidGlass: انكسار 64، ضبابية 0.1، تشبّع 130%، انحراف لوني 2، مرونة 0.35، زوايا 100).
   - في واجهة البرنامج فقط، وفي المظهر «نهاري» فقط، وعلى عناصر صغيرة: أزرار الشريط العلوي، والأزرار الرئيسية (.btn.pri)، والتبويب النشط.
     لا يمس الجداول ولا النماذج ولا الأنظمة ولا الطباعة — المرشح ثقيل نسبياً فلا يُطبّق على المساحات الكبيرة.
   - يُطفأ من: القائمة ← عرض ← «الزجاج السائل للأزرار والتبويبات» (data-liquid="off")، أو بإطفاء «تحسين الخطوط والبطاقات»،
     وتتوقف المرونة مع «تقليل الحركة» في ويندوز. */
(function () {
  'use strict';
  if (window.__anbarLiquid) return; window.__anbarLiquid = 1;
  const H = document.documentElement;
  try { if (window.desktop && window.desktop.liquidOff && window.desktop.liquidOff()) H.setAttribute('data-liquid', 'off'); } catch (_) {}
  const SCALE = 64, AB = 2, EL = 0.35;
  /* خريطة الانكسار: الأحمر = الإزاحة الأفقية، الأخضر = العمودية؛ قوية عند الحواف ومحايدة في الوسط — كالعدسة */
  function mapURL() {
    const W = 128, Hh = 128, c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d'), im = x.createImageData(W, Hh), R = 0.42;
    for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
      const u = i / (W - 1) * 2 - 1, v = j / (Hh - 1) * 2 - 1;
      const ex = Math.max(0, Math.abs(u) - (1 - R)) / R, ey = Math.max(0, Math.abs(v) - (1 - R)) / R, k = Math.pow(Math.min(1, Math.hypot(ex, ey)), 2.2);
      const o = (j * W + i) * 4; im.data[o] = 128 - Math.sign(u) * k * (ex > 0 ? 127 : 0); im.data[o + 1] = 128 - Math.sign(v) * k * (ey > 0 ? 127 : 0); im.data[o + 2] = 128; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); return c.toDataURL();
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
  svg.innerHTML = `<filter id="anbarLq" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
<feImage result="map" preserveAspectRatio="none" href="${mapURL()}"/>
<feDisplacementMap in="SourceGraphic" in2="map" scale="${SCALE + AB}" xChannelSelector="R" yChannelSelector="G" result="r"/><feColorMatrix in="r" type="matrix" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="rr"/>
<feDisplacementMap in="SourceGraphic" in2="map" scale="${SCALE}" xChannelSelector="R" yChannelSelector="G" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="gg"/>
<feDisplacementMap in="SourceGraphic" in2="map" scale="${SCALE - AB}" xChannelSelector="R" yChannelSelector="G" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="bb"/>
<feBlend in="rr" in2="gg" mode="screen" result="rg"/><feBlend in="rg" in2="bb" mode="screen"/></filter>`;
  const S = 'html[data-ui="day"]:not([data-liquid="off"]):not([data-polish="off"])', T = `:is(.bar .btn,.btn.pri,.bar .tab.on)`;
  const css = `
@media screen{
${S} ${T}{backdrop-filter:url(#anbarLq) saturate(130%) blur(.1px);border-radius:100px;
  box-shadow:inset 0 1px 1px rgba(255,255,255,.85),inset 0 -1px 1px rgba(255,255,255,.35),inset 0 0 0 1px rgba(255,255,255,.3),0 6px 18px rgba(11,36,71,.14)}
${S} .bar .btn{background:linear-gradient(160deg,rgba(255,255,255,.42),rgba(255,255,255,.12) 55%,rgba(255,255,255,.22))}
${S} .btn.pri{background:linear-gradient(160deg,rgba(24,96,200,.94),rgba(15,74,168,.9) 55%,rgba(30,104,206,.92))}   /* 2.42.1: أغمق قليلاً ليُقرأ النص الأبيض (فحص Impeccable) */
${S} ${T}{transition:translate .5s cubic-bezier(.34,1.56,.64,1),scale .15s,box-shadow .2s}
}
@media print{${T}{backdrop-filter:none!important}}`;
  const st = document.createElement('style'); st.id = 'anbarLiquidCss'; st.textContent = css;
  function mount() { (document.head || H).appendChild(st); document.body.appendChild(svg); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  /* المرونة: العنصر يميل نحو الماوس قليلاً ثم يرجع بنابض — بخاصية translate المستقلة فلا تمس transform ولا scale */
  const RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const live = el => !RM.matches && H.getAttribute('data-ui') === 'day' && H.getAttribute('data-liquid') !== 'off' && H.getAttribute('data-polish') !== 'off' && el.matches(T);
  let cur = null;
  document.addEventListener('pointermove', e => {
    const el = e.target.closest && e.target.closest('.btn,.tab');
    if (cur && cur !== el) { cur.style.translate = ''; cur = null; }
    if (!el || !live(el)) return; cur = el;
    const r = el.getBoundingClientRect(), dx = (e.clientX - r.left - r.width / 2) / r.width, dy = (e.clientY - r.top - r.height / 2) / r.height;
    el.style.translate = `${(dx * EL * 10).toFixed(1)}px ${(dy * EL * 6).toFixed(1)}px`;
  }, { passive: true });
  document.addEventListener('mouseout', e => { if (!e.relatedTarget && cur) { cur.style.translate = ''; cur = null; } });
  window.addEventListener('blur', () => { if (cur) { cur.style.translate = ''; cur = null; } });
  window.__anbarLiquidSet = off => { if (off) H.setAttribute('data-liquid', 'off'); else H.removeAttribute('data-liquid'); };
})();
