/* الموقف العام ← «🏢 الشركات»: الشركات المنفذة من الموقف (حقل الشركة في كل مشروع) مجمّعة باسم موحّد،
   مع عدد مشاريعها وكلفتها ومعدل إنجازها، وحقلا «المدير المفوض» و«رقم الهاتف» لكل شركة (يُكتبان هنا أو يُستوردان من Excel).
   تُحفظ في ملف الموقف المشترك (companies) فتنتقل بالمزامنة وتصل الى صفحة كبار الشخصيات (iPhone) مع نسخة الاطلاع.
   لا يغيّر شيئاً في المشاريع نفسها. */
(function () {
  if (!window.AnbarReg) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => typeof v === 'number' ? (isFinite(v) ? v : 0) : (parseFloat(String(v == null ? '' : v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\d.\-]/g, '')) || 0);
  const has = v => v !== '' && v != null && String(v).trim() !== '';
  const fl = (m, bad) => { if (window.flash) window.flash(m, bad); };
  const done = s => /منجز/.test(String(s || '')) && !/غير\s*منجز/.test(String(s || ''));
  const money = v => v >= 1e9 ? (v / 1e9).toFixed(2) + ' مليار' : v >= 1e6 ? (v / 1e6).toFixed(1) + ' مليون' : v ? Math.round(v).toLocaleString('en-US') : '—';
  const RO = () => document.body.classList.contains('viewer');
  let Q = '', OPEN = '', ONLY = '';

  /* مكوّنات ملف التخطيط + المنافذ وإعادة الاستقرار غير المرتبطة بمشروع في الموقف (المرتبط يُعدّ مرة واحدة من الموقف)؛ المقسّم/المدمج لا يُعدّ */
  let plAsk = false;
  const pctOf = v => { let n = num(v); if (n > 0 && n <= 1.0001 && !/%/.test(String(v))) n *= 100; return Math.max(0, Math.min(100, n)); };
  function plExtra() {
    const PL = window.PlanLink; if (!PL) return [];
    if (!PL.data() && !plAsk) { plAsk = true; Promise.resolve(PL.load()).then(() => { const b = $('st-co'); if (b && !b.hidden) render(); }).catch(() => {}); return []; }
    let m = null, mm = null; try { m = PL.model(); mm = PL.matchAll(); } catch (_) { return []; }
    if (!m || !Array.isArray(m.comps)) return []; const by = (mm && mm.byComp) || {}, dup = plDup(m, by, (mm && mm.byFn) || {});
    return m.comps.filter(c => c && !by[c.key] && !dup.has(c.key) && has(c.company) && !/مكون (مقسم|مدمج)/.test(AnbarReg.RN(c.status))).map(c => ({ fileNo: '', name: c.name, contractor: c.company, district: String(c.district || '').trim(), status: c.status, contractNo: c.contractNo,
      actualPct: has(c.actPct) ? pctOf(c.actPct) : '', total: num(c.contractAfter) || num(c.contract), _src: c.kind === 's2' || /منافذ|استقرار/.test(String(c.fund || '')) ? 's2' : 'pl' }));
  }
  /* تكرار بالاسم (احتياط بعد الربط): مكوّن غير مرتبط اسمه يطابق مشروعاً في الموقف — غير مرتبط: 85% فأكثر أو 70% والشركة نفسها؛ مرتبط بمكوّن آخر (المشروع مكرر في الملف): 90% — وبالأرقام والمرحلة نفسها ⇒ المشروع نفسه، يُعدّ مرة واحدة من الموقف */
  const PT = s => AnbarReg.RN(s).replace(/[ؤ]/g, 'و').replace(/[ئ]/g, 'ي').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^ء-ي0-9a-zA-Z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const flat = s => PT(s).replace(/\s+/g, ''), sig = s => { const t = PT(s); return (t.match(/\d+/g) || []).join(',') + '|' + (t.match(/(اولي|ثانيه|ثالثه|رابعه|خامسه)/g) || []).join(','); };
  const STOP = new Set(['مشروع', 'في', 'من', 'الى', 'مع', 'و', 'قضاء', 'ناحيه', 'محافظه', 'الانبار']), toks = s => new Set(PT(s).split(' ').map(w => w.replace(/^ال(?=..)/, '')).filter(w => w.length > 1 && !STOP.has(w)));
  function dice(a, b) { if (!a || !b) return 0; if (a === b) return 1; const g = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const t = s.substr(i, 2); m.set(t, (m.get(t) || 0) + 1); } return m; }, A = g(a), B = g(b); let x = 0; A.forEach((v, k) => { x += Math.min(v, B.get(k) || 0); }); return 2 * x / Math.max(1, a.length + b.length - 2); }
  let DUPC = { k: '', v: null };
  function plDup(m, byComp, byFn) {
    const P = AnbarReg.state().projects || [], key = (PlanLink.data() || {}).updated + '|' + P.length + '|' + Object.keys(byFn).length; if (DUPC.k === key && DUPC.v) return DUPC.v;
    const S = P.map(p => ({ ln: !!byFn[String(p.fileNo)], fn: String(p.fileNo), f: flat(p.name), g: sig(p.name), k: AnbarReg.coKey(p.contractor), t: toks(p.name) })), inv = new Map(), used = new Set(), out = new Set();
    S.forEach(x => x.t.forEach(w => (inv.get(w) || inv.set(w, []).get(w)).push(x)));
    m.comps.forEach(c => { if (!c || byComp[c.key]) return; const f = flat(c.name), g = sig(c.name), k = AnbarReg.coKey(c.company), cnt = new Map(); toks(c.name).forEach(w => (inv.get(w) || []).forEach(x => cnt.set(x, (cnt.get(x) || 0) + 1)));
      let b = null, bs = 0; cnt.forEach((n, x) => { if (n < 2 || used.has(x.fn) || x.g !== g) return; const d = dice(f, x.f); if ((x.ln ? d >= 0.9 : (d >= 0.85 || (d >= 0.7 && k && k === x.k))) && d > bs) { b = x; bs = d; } }); if (b) { if (!b.ln) used.add(b.fn); out.add(c.key); } });
    DUPC = { k: key, v: out }; return out;
  }
  /* تجميع المشاريع حسب الشركة */
  function data() {
    const S = AnbarReg.state(), CM = S.companies || {}, G = new Map();
    (S.projects || []).concat(plExtra()).forEach(p => {
      if (!has(p.contractor)) return; const k = AnbarReg.coKey(p.contractor); if (!k) return;
      let g = G.get(k); if (!g) { g = { k, names: {}, projects: [] }; G.set(k, g); }
      const n = String(p.contractor).trim(); g.names[n] = (g.names[n] || 0) + 1; g.projects.push(p);
    });
    Object.keys(CM).forEach(k => { if (!G.has(k) && CM[k] && (has(CM[k].manager) || has(CM[k].phone))) G.set(k, { k, names: { [CM[k].name || k]: 1 }, projects: [] }); });
    /* دمج أسماء الشركات المتشابهة 90% فأكثر (للعرض؛ البيانات المحفوظة بمفاتيحها) — المدير والهاتف من أي اسم مدموج، والتعديل يُحفظ على الاسم الممثل */
    const MR = AnbarReg.coMerge([...G.values()].map(g => ({ k: g.k, name: Object.entries(g.names).sort((a, b) => b[1] - a[1])[0][0], w: g.projects.length }))), G2 = new Map();
    G.forEach(g => { const r = MR[g.k] || g.k; let h = G2.get(r); if (!h) { h = { k: r, names: {}, projects: [], keys: [] }; G2.set(r, h); } Object.entries(g.names).forEach(([n, c]) => { h.names[n] = (h.names[n] || 0) + c; }); h.projects.push(...g.projects); h.keys.push(g.k); });
    const cmOf = g => { const c = Object.assign({}, CM[g.k]); [g.k].concat(g.keys).forEach(x => { const o = CM[x] || {}; if (!c.manager && o.manager) c.manager = o.manager; if (!c.phone && o.phone) c.phone = o.phone; }); return c; };
    return [...G2.values()].map(g => {
      const name0 = Object.entries(g.names).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0], name = String(AnbarReg.coBase(name0)).trim() || name0, c = cmOf(g);
      const act = g.projects.filter(p => !done(p.status)), cost = g.projects.reduce((a, p) => a + (num(p.total) || num(p.orig)), 0);
      const pr = g.projects.filter(p => has(p.actualPct)), avg = pr.length ? pr.reduce((a, p) => a + num(p.actualPct), 0) / pr.length : null;
      const fm = (g.projects.find(p => has(p.coManager)) || {}).coManager || '', fp = (g.projects.find(p => has(p.coPhone)) || {}).coPhone || '';
      const nPl = g.projects.filter(p => p._src === 'pl').length, nS2 = g.projects.filter(p => p._src === 's2').length;
      return { k: g.k, name, alt: Object.keys(g.names).filter(x => x !== name && x !== name0), projects: g.projects, nPl, nS2, nSit: g.projects.length - nPl - nS2, act: act.length, cost, avg, manager: c.manager || fm || '', phone: c.phone || fp || '' };
    });
  }
  function list() {
    const q = AnbarReg.RN(Q).trim();
    return data().filter(c => (!ONLY || (ONLY === 'miss' ? !has(c.manager) && !has(c.phone) : has(c.manager) || has(c.phone)))
      && (!q || [c.name, c.manager, c.phone].concat(c.alt).some(v => AnbarReg.RN(v).includes(q)) || c.projects.some(p => AnbarReg.RN(p.name).includes(q) || String(p.fileNo || '') === Q.trim())))
      .sort((a, b) => b.projects.length - a.projects.length || a.name.localeCompare(b.name, 'ar'));
  }

  function render() {
    const box = $('st-co'); if (!box) return;
    const all = data(), L = list(), withC = all.filter(c => has(c.manager) || has(c.phone)).length, ro = RO();
    box.innerHTML = `<div class="rbox"><div class="rhd"><div><b>🏢 الشركات المنفذة</b><div class="co">من حقل «الشركة» في الموقف، مجمّعة باسم موحّد (شركة/مكتب/للمقاولات العامة لا تفرّق). المدير المفوض ورقم الهاتف يُكتبان هنا أو يُستوردان من Excel، ويظهران في صفحة كبار الشخصيات بعد نشر نسخة الاطلاع.</div></div>
      <div class="cobtns">${ro ? '' : `<button class="btn pri" data-coa="up" title="ملف Excel فيه عمود «الشركة» ومعه «المدير المفوض» و«الهاتف»">⬆ استيراد المدراء والهواتف (Excel)</button>`}<button class="btn" data-coa="xl" title="قائمة الشركات بأعمدة المدير المفوض والهاتف — تُملأ وتُعاد بالاستيراد">⬇ قائمة الشركات (Excel)</button></div></div>
      <div class="kpis"><div class="kpi ekf${ONLY === '' ? ' on' : ''}" data-cof=""><b>${all.length}</b><span>شركة في الموقف</span></div><div class="kpi ekf${ONLY === 'have' ? ' on' : ''}" data-cof="have"><b>${withC}</b><span>حُمّل لها المدير أو الهاتف</span></div><div class="kpi ekf${ONLY === 'miss' ? ' on' : ''}" data-cof="miss"><b>${all.length - withC}</b><span>لم يُحمَّل بعد</span></div></div>
      <div class="filters"><input id="coQ" placeholder="بحث: اسم الشركة، المدير المفوض، الهاتف، اسم المشروع أو رقم الاضبارة..." value="${esc(Q)}"></div>
      <div class="tw"><table class="cot"><thead><tr><th>الشركة</th><th>المشاريع</th><th>الجارية</th><th>الكلفة الكلية</th><th>معدل الإنجاز</th><th>المدير المفوض</th><th>رقم الهاتف</th></tr></thead><tbody>
      ${L.length ? L.slice(0, 600).map(c => `<tr data-cok="${esc(c.k)}"><td class="con"><b>${esc(c.name)}</b>${c.nPl || c.nS2 ? `<div class="coalt">الموقف ${c.nSit}${c.nPl ? ` · ملف التخطيط ${c.nPl}` : ''}${c.nS2 ? ` · المنافذ وإعادة الاستقرار ${c.nS2}` : ''}</div>` : ''}${c.alt.length ? `<div class="coalt">${esc(c.alt.slice(0, 3).join(' • '))}${c.alt.length > 3 ? ' …' : ''}</div>` : ''}</td>
        <td><button class="btn sm" data-coo="${esc(c.k)}">${c.projects.length} ${OPEN === c.k ? '▲' : '▼'}</button></td><td>${c.act}</td><td>${money(c.cost)}</td><td>${c.avg == null ? '—' : Math.round(c.avg * 10) / 10 + '%'}</td>
        <td><input class="coin" data-cf="manager" value="${esc(c.manager)}" placeholder="لم يُحمَّل بعد"${ro ? ' disabled' : ''}></td><td><input class="coin" data-cf="phone" dir="ltr" value="${esc(c.phone)}" placeholder="—"${ro ? ' disabled' : ''}></td></tr>
        ${OPEN === c.k ? `<tr class="coprj"><td colspan="7">${c.projects.map(p => `<div><b>${esc(p.fileNo ? 'اضبارة ' + p.fileNo : p._src === 's2' ? '🛂 المنافذ وإعادة الاستقرار:' : p._src === 'pl' ? '📐 ملف التخطيط:' : '')}</b> ${esc(p.name || '')} <small>— ${esc([p.district, p.status].filter(Boolean).join(' — '))}${has(p.actualPct) ? ' — الإنجاز ' + Math.round(num(p.actualPct) * 10) / 10 + '%' : ''}</small></div>`).join('') || '<div>لا مشاريع لها في الموقف الحالي</div>'}</td></tr>` : ''}`).join('')
        : `<tr><td colspan="7" class="empty">${all.length ? 'لا نتائج للبحث' : 'لم يُستورد الموقف بعد، أو لا يوجد فيه حقل الشركة'}</td></tr>`}</tbody></table></div></div>`;
    const qi = $('coQ'); qi.oninput = () => { Q = qi.value; clearTimeout(render.t); render.t = setTimeout(() => { render(); const i = $('coQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  }

  /* الاستيراد: أي ورقة فيها صف عناوين بعمود الشركة، ومعه المدير المفوض و/أو الهاتف */
  /* استيراد بيانات الشركات (ملف أو عدة ملفات — سجلات العقود السنوية): يُقرأ «اسم الشركة» و«المدير المفوض» و«رقم الهاتف».
     الملفات تُقرأ حسب الاسم (السنة) تصاعدياً فالأحدث يغلب. الهاتف يُقبل صحيحاً فقط (07xxxxxxxxx)، والمدير اسماً لا رقماً ولا تاريخاً. */
  function parse(sheets, into) {
    const R = s => AnbarReg.RN(s).replace(/\s+/g, ' '), out = into || {};
    sheets.forEach(sh => {
      const rows = sh.rows || []; let h = -1, ci = -1, mi = -1, pi = -1;
      for (let i = 0; i < Math.min(rows.length, 15) && h < 0; i++) {
        const r = (rows[i] || []).map(R); const c = r.findIndex(x => /(^|\s)(الشركه|اسم الشركه|الشركه المنفذه|المقاول|الجهه المنفذه)$/.test(x) || x === 'الشركه');
        if (c < 0) continue; h = i; ci = c; mi = r.findIndex(x => /المدير المفوض|المفوض|المدير/.test(x)); pi = r.findIndex(x => /هاتف|موبايل|جوال|تلفون|رقم الاتصال/.test(x));
      }
      if (h < 0 || (mi < 0 && pi < 0)) return;
      rows.slice(h + 1).forEach(r => {
        const n = String((r || [])[ci] == null ? '' : r[ci]).trim(); if (!n) return; const k = AnbarReg.coKey(n); if (!k) return;
        let m = mi >= 0 ? String(r[mi] == null ? '' : r[mi]).replace(/\s+/g, ' ').trim() : '', p = pi >= 0 ? String(r[pi] == null ? '' : r[pi]).trim().replace(/\.0+$/, '').replace(/[\s\-]/g, '') : '';
        if (!/[ء-ي]{2}/.test(m) || /\d/.test(m)) m = '';          // ليس اسماً (تاريخ أو رقم في عمود المدير)
        if (/^7\d{9}$/.test(p)) p = '0' + p; if (!/^07\d{9}$/.test(p)) p = '';   // هاتف عراقي صحيح فقط
        if (!m && !p) return; const o = out[k] || (out[k] = { name: n }); o.name = n; if (m) o.manager = m; if (p) o.phone = p;
      });
    });
    return out;
  }
  /* إكمال الشركات الموجودة في البرنامج فقط: لكل شركة يُختار الاسم المستورد المطابق 90% فأكثر (تشابه الحروف بعد توحيد الكتابة وحذف «شركة/مكتب…»)،
     ويُملأ المدير المفوض والهاتف الفارغان فقط — لا تُغيَّر قيمة موجودة ولا يُضاف اسم شركة جديد */
  function fill(M) {
    /* عدد الشركاء في الاسم (ائتلاف «أ + ب» أو «أ - ب» أو «أ و شركة ب»): المطابقة التقريبية بين اسمين بعدد شركاء مختلف ممنوعة (لا يأخذ الائتلاف مدير أحد شركائه) */
    const parts = n => AnbarReg.RN(n).split(/[+،\-\/]|\sو\s?شركه\s|\sو\s?(?=ال)/).filter(x => x.trim().length > 1).length || 1;
    const IK = Object.keys(M), byLen = IK.map(k => ({ k, n: k.length, p: parts(M[k].name) })), T = data().filter(c => c.projects.length);
    let nm = 0, np = 0, nc = 0, nomatch = 0, full = 0; const U = {}, fuzzy = [];
    T.forEach(t => {
      const needM = !has(t.manager), needP = !has(t.phone); if (!needM && !needP) { full++; return; }
      let best = M[t.k] ? t.k : null, bs = best ? 1 : 0;
      const tp = parts(t.name);
      if (!best) byLen.forEach(x => { if (x.p !== tp || Math.abs(x.n - t.k.length) > Math.max(2, t.k.length * 0.25)) return; const d = dice(t.k, x.k); if (d >= 0.9 && d > bs) { bs = d; best = x.k; } });
      if (!best) { nomatch++; return; }
      const src = M[best], v = { name: t.name }; let any = 0;
      if (needM && src.manager) { v.manager = src.manager; nm++; any = 1; } if (needP && src.phone) { v.phone = src.phone; np++; any = 1; }
      if (any) { U[t.k] = v; nc++; if (best !== t.k) fuzzy.push(t.name + ' ← ' + src.name); }
    });
    if (nc) AnbarReg.setCompanies(U);
    return { nc, nm, np, nomatch, full, fuzzy, total: T.length, imported: IK.length };
  }
  async function load(files) {
    try {
      const L = [...(files && files.length != null ? files : [files])].filter(Boolean).sort((a, b) => String(a.name).localeCompare(String(b.name), 'en', { numeric: true }));
      const M = {}; for (const f of L) parse(await AnbarReg.readSheets(f), M);
      if (!Object.keys(M).length) { fl('لم يُعثر على بيانات: يلزم صف عناوين فيه عمود «الشركة» ومعه «المدير المفوض» أو «الهاتف»', true); return 0; }
      const r = fill(M); render(); window.__coLast = r;
      fl(`أُكملت ${r.nc} شركة من ${L.length} ملف: ${r.nm} مدير مفوض، ${r.np} هاتف (مطابقة الاسم 90% فأكثر؛ القيم الموجودة لم تُغيَّر)${r.nomatch ? ` — ${r.nomatch} شركة بلا اسم مطابق في الملفات` : ''}`);
      return r.nc;
    } catch (err) { fl('تعذّر قراءة الملف: ' + (err && err.message || err), true); return 0; }
  }
  function book() {
    const X = XLW.S, C = ['ت', 'الشركة', 'المدير المفوض', 'رقم الهاتف', 'عدد المشاريع', 'الجارية'], rows = [[{ v: 'الشركات المنفذة — المدير المفوض ورقم الهاتف', s: X.head }], [{ v: 'املأ المدير المفوض والهاتف ثم أعد الملف من «⬆ استيراد المدراء والهواتف»', s: X.txt }], C.map(h => ({ v: h, s: X.head }))];
    data().sort((a, b) => a.name.localeCompare(b.name, 'ar')).forEach((c, i) => rows.push([{ v: i + 1, s: X.int }, { v: c.name, s: X.txt }, { v: c.manager, s: X.txt }, { v: c.phone, s: X.txt }, { v: c.projects.length, s: X.int }, { v: c.act, s: X.int }]));
    return XLW.book([{ name: 'الشركات', cols: [6, 46, 32, 18, 12, 10], rows, merges: ['A1:F1', 'A2:F2'], freeze: 3 }], { title: 'الشركات المنفذة', author: 'قسم الشؤون الهندسية — محافظة الأنبار' });
  }
  async function save(name, buf) {
    if (window.desktop && window.desktop.saveFile) { const r = await window.desktop.saveFile(name, buf); if (r === 'ok') fl('تم حفظ الملف'); else if (r === 'error') fl('تعذّر حفظ الملف', true); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf])); a.download = name; a.click(); }
  }

  document.addEventListener('click', e => {
    const box = $('st-co'); if (!box || !box.contains(e.target)) return;
    const o = e.target.closest('[data-coo]'); if (o) { OPEN = OPEN === o.dataset.coo ? '' : o.dataset.coo; render(); return; }
    const f = e.target.closest('[data-cof]'); if (f) { ONLY = f.dataset.cof; render(); return; }
    const b = e.target.closest('[data-coa]'); if (!b) return;
    if (b.dataset.coa === 'up') { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xlsm,.csv'; inp.multiple = true; inp.onchange = () => { if (inp.files.length) load(inp.files); }; inp.click(); }
    else if (b.dataset.coa === 'xl') save(`الشركات-المنفذة_${new Date().toISOString().slice(0, 10)}.xlsx`, book());
  });
  document.addEventListener('change', e => {
    const i = e.target.closest('#st-co .coin'); if (!i || RO()) return; const tr = i.closest('[data-cok]'), k = tr && tr.dataset.cok; if (!k) return;
    const c = data().find(x => x.k === k); const v = { name: c ? c.name : k }; v[i.dataset.cf] = i.value.trim();
    if (AnbarReg.setCompanies({ [k]: v })) fl(`حُفظ ${i.dataset.cf === 'phone' ? 'رقم الهاتف' : 'المدير المفوض'} لـ «${v.name}»`);
  });
  window.AnbarCo = { render, parse, load, fill, data, book };
})();
