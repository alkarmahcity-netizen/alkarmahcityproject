/* 2.41.0 — الرسم المساحي المتحرك (نمط EvilCharts، مُعاد بناؤه بلا React على Apache ECharts 5.6 — Apache-2.0).
   AnbarArea.render(el, {key, labels, series:[{name,data,color,dash,noFill}], max, fmt, stack, brush})
   - تُحمَّل مكتبة ECharts عند أول رسم فقط (لا تُبطئ فتح البرنامج).
   - لا يُعاد التحريك إن لم تتغير البيانات (إعادة رسم الموقف مع المزامنة لا «تُرمِش» الرسم).
   - بلا تحريك مع «تقليل الحركة» أو إطفاء تحسينات الواجهة؛ والطباعة ثابتة (SVG). */
(function () {
  if (window.AnbarArea) return;
  const here = (document.currentScript && document.currentScript.src) || '';
  const LIB = here ? here.replace(/areachart\.js(\?.*)?$/, 'vendor/echarts.min.js') : 'vendor/echarts.min.js';
  let loading = null; const sig = new Map(), inst = new Set();
  const load = () => window.echarts ? Promise.resolve(window.echarts) : (loading || (loading = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = LIB; s.onload = () => ok(window.echarts); s.onerror = () => { loading = null; no(new Error('echarts')); }; document.head.appendChild(s); })));
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-polish') === 'off'; } catch (_) { return false; } };
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const rgba = (c, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c).trim()); if (!m) return c; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function sweep() { for (const c of [...inst]) { const d = c.getDom(); if (!d || !d.isConnected) { try { c.dispose(); } catch (_) {} inst.delete(c); } } }
  async function render(el, o) {
    if (!el) return null; let E; try { E = await load(); } catch (_) { el.textContent = 'تعذّر تحميل مكتبة الرسم'; return null; }
    if (!el.isConnected) return null; sweep();
    const dark = /dark|orbit|night/.test(document.documentElement.getAttribute('data-ui') || '') || document.documentElement.classList.contains('dark');
    const ink = dark ? '#c9d4e3' : '#5b6b82', grid = dark ? 'rgba(201,212,227,.14)' : 'rgba(19,41,75,.10)';
    const s0 = JSON.stringify([o.labels, o.series.map(s => s.data)]), same = o.key && sig.get(o.key) === s0; if (o.key) sig.set(o.key, s0);
    const anim = !calm() && !same, fmt = o.fmt || (v => v);
    let ch = E.getInstanceByDom(el); if (!ch) { ch = E.init(el, null, { renderer: 'svg' }); inst.add(ch); }
    ch.setOption({
      animation: anim, animationDuration: 1200, animationEasing: 'cubicOut',
      grid: { left: 6, right: 14, top: 16, bottom: o.brush ? 50 : 18, containLabel: true },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: dark ? 'rgba(20,30,48,.94)' : 'rgba(255,255,255,.94)', borderColor: grid, borderWidth: 1, padding: [8, 10],
        extraCssText: 'border-radius:12px;backdrop-filter:blur(8px);box-shadow:0 12px 28px -14px rgba(19,41,75,.45);direction:rtl;text-align:right',
        textStyle: { color: dark ? '#e6edf6' : '#13294b', fontFamily: 'inherit' }, axisPointer: { type: 'line', lineStyle: { color: grid, type: [4, 4] } },
        formatter: ps => `<div style="font-weight:700;font-size:12px;margin-bottom:3px">${esc(ps[0].axisValue)}</div>` + ps.filter(p => p.value != null && p.value !== '-').map(p => `<div style="display:flex;gap:12px;justify-content:space-between;font-size:12px"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;margin-left:6px;background:${o.series[p.seriesIndex].color}"></i>${esc(p.seriesName)}</span><b>${AR(fmt(p.value))}</b></div>`).join('') },
      legend: { show: false },
      xAxis: { type: 'category', boundaryGap: false, data: o.labels, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: ink, fontSize: 11, margin: 10, hideOverlap: true } },
      yAxis: { type: 'value', max: o.max, min: 0, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: ink, fontSize: 11, formatter: v => AR(fmt(v)) }, splitLine: { lineStyle: { color: grid, type: [3, 3] } } },
      dataZoom: o.brush && o.labels.length > 6 ? [{ type: 'inside' }, { type: 'slider', height: 20, bottom: 6, borderColor: 'transparent', backgroundColor: rgba('#1d4e89', .05), fillerColor: rgba('#1d4e89', .13), moveHandleSize: 0, textStyle: { color: ink } }] : [],
      series: o.series.map(s => ({ name: s.name, type: 'line', data: s.data, smooth: .35, connectNulls: true, stack: o.stack ? 's' : undefined, symbol: 'circle', symbolSize: 7, showSymbol: s.data.filter(v => v != null).length <= 1,
        lineStyle: { width: 2.2, color: s.color, type: s.dash ? [6, 5] : 'solid' }, itemStyle: { color: s.color, borderColor: '#fff', borderWidth: 2 },
        emphasis: { focus: 'series', lineStyle: { width: 3 } }, blur: { lineStyle: { opacity: .25 }, areaStyle: { opacity: .08 } },
        areaStyle: s.noFill ? undefined : { color: new E.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: rgba(s.color, o.stack ? .55 : .36) }, { offset: 1, color: rgba(s.color, o.stack ? .14 : 0) }]) } }))
    }, true);
    /* الدليل: اضغط لإخفاء السلسلة، ومرّر لإبرازها */
    const lg = el.previousElementSibling && el.previousElementSibling.classList.contains('aalg') ? el.previousElementSibling : null;
    if (lg) { lg.innerHTML = ''; o.series.forEach(s => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i style="background:${s.color}"></i>${esc(s.name)}`;
      b.onclick = () => { b.classList.toggle('off'); ch.dispatchAction({ type: 'legendToggleSelect', name: s.name }); };
      b.onmouseenter = () => ch.dispatchAction({ type: 'highlight', seriesName: s.name }); b.onmouseleave = () => ch.dispatchAction({ type: 'downplay', seriesName: s.name }); lg.appendChild(b); }); }
    return ch;
  }
  let rT; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { sweep(); inst.forEach(c => { try { c.resize(); } catch (_) {} }); }, 150); });
  addEventListener('beforeprint', () => { sweep(); inst.forEach(c => { try { c.resize(); } catch (_) {} }); });
  /* أنماط مشتركة */
  const st = document.createElement('style'); st.id = 'anbarAreaCss';
  st.textContent = `.aarea{height:260px;direction:ltr;width:100%}.aalg{display:flex;gap:8px;flex-wrap:wrap;margin:4px 0 0;font-size:12px}
.aalg button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:2px 9px;border-radius:999px;border:1px solid rgba(19,41,75,.14);background:rgba(255,255,255,.55)}
.aalg button.off{opacity:.4;text-decoration:line-through}.aalg i{width:9px;height:9px;border-radius:50%;display:inline-block}
.aanote{font-size:11.5px;opacity:.75;margin-top:2px}@media print{.aalg button{border:0}.aarea{break-inside:avoid}}`;
  (document.head || document.documentElement).appendChild(st);
  /* سلسلة شهرية من سجلات التقارير: [{m:'2026-03',a,p}] لكل مشروع ← متوسط الفعلي والمخطط لكل شهر */
  const ML = m => { const x = /^(\d{4})-(\d{2})/.exec(m || ''); return x ? AR(+x[2]) + '/' + AR(x[1].slice(2)) : m; };
  function monthly(lists) {
    const by = {}; lists.forEach(L => (L || []).forEach(r => { if (!r || !r.m) return; const o = by[r.m] || (by[r.m] = { a: 0, na: 0, p: 0, np: 0 }); if (r.a != null) { o.a += Math.min(100, r.a); o.na++; } if (r.p != null) { o.p += Math.min(100, r.p); o.np++; } }));
    const ms = Object.keys(by).sort(); const r1 = v => Math.round(v * 10) / 10;
    return { months: ms, labels: ms.map(ML), a: ms.map(m => by[m].na ? r1(by[m].a / by[m].na) : null), p: ms.map(m => by[m].np ? r1(by[m].p / by[m].np) : null), n: ms.map(m => Math.max(by[m].na, by[m].np)) };
  }
  window.AnbarArea = { render, monthly, ML };
})();
