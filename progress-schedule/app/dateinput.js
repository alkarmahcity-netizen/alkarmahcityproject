/* حقول التاريخ دائماً يوم/شهر/سنة (dd/mm/yyyy) مهما كانت إعدادات ويندوز الإقليمية.
   حقل التاريخ الأصلي (type=date) يبقى مخفياً ويحمل القيمة yyyy-mm-dd وأحداثه كما هي،
   فوقه حقل نصي يعرض ويقبل dd/mm/yyyy، وزر 📅 يفتح التقويم. لا يتغير شيء في بقية الكود. */
(function () {
  'use strict';
  const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const pad = n => String(n).padStart(2, '0');
  const show = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
  const digits = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  /* يقرأ: 5/3/2026 أو 05-03-2026 أو 05.03.26 أو 05032026 (يوم ثم شهر)، أو 2026-03-05 */
  function parse(s) {
    s = digits(s).trim();
    if (!s) return '';
    let d, m, y, x;
    if ((x = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/.exec(s))) [, y, m, d] = x;
    else if ((x = /^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{2}|\d{4})$/.exec(s))) [, d, m, y] = x;
    else if ((x = /^(\d{2})(\d{2})(\d{4})$/.exec(s))) [, d, m, y] = x;
    else return null;
    y = +y; m = +m; d = +d;
    if (y < 100) y += 2000;
    const t = new Date(Date.UTC(y, m - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
    return `${y}-${pad(m)}-${pad(d)}`;
  }
  function enhance(el) {
    if (el.dataset.dx) return;
    el.dataset.dx = '1';
    const wrap = document.createElement('span');
    wrap.className = 'dwrap';
    const txt = document.createElement('input');
    txt.className = 'dtxt ' + el.className;
    txt.setAttribute('dir', 'ltr');
    txt.placeholder = 'dd/mm/yyyy';
    txt.autocomplete = 'off';
    txt.spellcheck = false;
    txt.disabled = el.disabled;
    if (el.title) txt.title = el.title;
    if (el.id) txt.dataset.for = el.id;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'dpick'; btn.tabIndex = -1; btn.textContent = '📅';
    btn.disabled = el.disabled;
    el.parentNode.insertBefore(wrap, el);
    wrap.append(txt, btn, el);
    txt.value = show(proto.get.call(el));
    Object.defineProperty(el, 'value', {
      configurable: true,
      get() { return proto.get.call(this); },
      set(v) { proto.set.call(this, v); txt.value = show(proto.get.call(this)); txt.classList.remove('bad'); }
    });
    el.focus = () => txt.focus();
    el.addEventListener('input', () => { txt.value = show(proto.get.call(el)); txt.classList.remove('bad'); });
    el.addEventListener('change', () => { txt.value = show(proto.get.call(el)); txt.classList.remove('bad'); });
    const apply = () => {
      const iso = parse(txt.value);
      if (iso === null) { txt.classList.add('bad'); return; }
      txt.classList.remove('bad');
      if (iso === proto.get.call(el)) { txt.value = show(iso); return; }
      proto.set.call(el, iso);
      txt.value = show(iso);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    txt.addEventListener('change', e => { e.stopPropagation(); apply(); });
    txt.addEventListener('input', e => e.stopPropagation());
    txt.addEventListener('keydown', e => { if (e.key === 'Enter') apply(); if (e.key === 'Escape') { txt.value = show(proto.get.call(el)); txt.classList.remove('bad'); } });
    btn.addEventListener('click', () => { try { el.showPicker(); } catch (_) { txt.focus(); } });
  }
  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.matches && root.matches('input[type=date]')) enhance(root);
    if (root.querySelectorAll) root.querySelectorAll('input[type=date]:not([data-dx])').forEach(enhance);
  }
  window.DateInput = { parse, show, scan };
  const start = () => {
    scan(document.body);
    new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(scan); }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
