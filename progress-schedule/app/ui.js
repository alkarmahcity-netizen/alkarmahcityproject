/* واجهة برنامج جداول تقدم العمل */
(function () {
  'use strict';
  const S = window.Sched;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (v, d = 1) => (v == null || !isFinite(v) ? '' : v.toFixed(d));
  const api = window.api || {};
  /* اللغة والدولة والعملة */
  const EN = () => I18N.lang === 'en';
  const RTL = () => !EN();
  const CTRY = () => I18N.country(P && P.country);
  const CUR = () => I18N.currency(P, I18N.lang);
  function applyLocale() {
    const c = CTRY();
    S.setLocale({ lang: I18N.lang, months: EN() ? I18N.MONTHS.en : I18N.MONTHS[c.months], weekStart: c.weekStart, dec: CUR().dec });
    $$('.cur').forEach(e => { e.textContent = CUR().sym; });
  }

  let P = null, R = null, filePath = null, dirty = false, sel = -1, tab = 'tasks';
  let ISS = [], FLAG = new Map(), alertIss = null, CKL = [];
  const undo = [], redo = [];
  const collapsed = new Set();
  let nextId = 1;

  /* ---------- المشروع ---------- */
  function blank() {
    const d = JSON.parse(localStorage.getItem('psDefaults') || '{}');
    const today = S.fromDay(Math.floor(Date.now() / 86400000));
    return {
      format: 'progress-schedule', version: 1,
      org1: d.org1 || '', org2: d.org2 || '', org3: d.org3 || (EN() ? 'Resident Engineer Office' : 'دائرة المهندس المقيم'), title: EN() ? 'Planned Progress Schedule' : 'جدول تقدم العمل المخطط',
      country: d.country || 'IQ', currency: d.currency || I18N.country(d.country || 'IQ').cur,
      name: '', company: '', engineer: d.engineer || '', companyRep: '', committeeHead: d.committeeHead || '', contractNo: '',
      startDate: today, duration: 180, countStartDay: false, contractAmount: '', revisedAmount: '', revisedLabel: '',
      statusDate: today, weightBase: 'items', extensions: [], stops: [], progressLog: [], notes: '', ignoreChecks: [],
      calendar: { on: !!(d.calendar && d.calendar.on), work: (d.calendar && Array.isArray(d.calendar.work) && d.calendar.work.length === 7) ? d.calendar.work.slice() : defWeek(d.country || 'IQ'), holidays: [] },
      tasks: [
        { id: 1, level: 0, name: EN() ? 'Preliminary works' : 'الأعمال التحضيرية' },
        { id: 2, level: 1, name: EN() ? 'Commencement and site handover' : 'المباشرة وتسليم الموقع', unit: '', qty: '', amount: '', start: today, dur: 0, actual: '' },
        { id: 3, level: 1, name: '', unit: '', qty: '', amount: '', start: today, dur: 15, actual: '' }
      ]
    };
  }
  function normalize(p) {
    const b = blank();
    const out = Object.assign({}, b, p);
    if (!p.country) out.country = 'IQ';   // الملفات القديمة: العراق بالدينار
    if (!p.currency) out.currency = I18N.country(out.country).cur;
    if (!p.calendar || typeof p.calendar !== 'object') out.calendar = { on: false, work: defWeek(out.country), holidays: [] };   // الملفات القديمة: بلا تقويم
    if (!Array.isArray(out.calendar.holidays)) out.calendar.holidays = [];
    if (!Array.isArray(out.calendar.work) || out.calendar.work.length !== 7) out.calendar.work = defWeek(out.country);
    ['extensions', 'stops', 'progressLog', 'tasks', 'ignoreChecks'].forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
    nextId = 1;
    out.tasks.forEach(t => { if (!t.id) t.id = 0; nextId = Math.max(nextId, t.id + 1); });
    out.tasks.forEach(t => { if (!t.id) t.id = nextId++; });
    return out;
  }
  function load(p, path) {
    P = normalize(p); filePath = path || null; dirty = false; sel = -1;
    undo.length = 0; redo.length = 0; collapsed.clear();
    hideAlert();
    renderAll();
    const n = ISS.filter(x => x.sev === 'warn').length;
    if (n) setTimeout(() => toast(EN() ? `⚠ ${n} sequence/logic problems found — click the ⚠ button for details and fixes` : `⚠ وُجد ${n} خطأ في تسلسل الفقرات أو العلاقات — انقر زر ⚠ للتفاصيل والإصلاح`, 5000), 300);
  }
  function snapshot() { return JSON.stringify(P); }
  /* كل تعديل يمر من هنا: لقطة للتراجع، إعادة حساب، رسم */
  function commit(fn, opts) {
    if (readOnly()) { toast('👁 حسابك للمشاهدة فقط: لا يمكنه تعديل الجدول'); render(); return; }
    const before = snapshot();
    const prevKeys = new Set(ISS.map(x => x.key));
    fn();
    if (snapshot() === before) { if (!opts || !opts.quiet) render(); return; }
    undo.push(before); if (undo.length > 200) undo.shift(); redo.length = 0;
    setDirty(true);
    render();
    if (!opts || !opts.noAlert) liveAlert(prevKeys);
  }
  function setDirty(v) {
    dirty = v;
    const n = filePath ? filePath.split(/[\\/]/).pop() : 'مشروع جديد (غير محفوظ)';
    $('#fname').textContent = '— ' + n + (dirty ? ' •' : '');
    document.title = (dirty ? '• ' : '') + I18N.tr(n) + ' — Engineering Hand Tools Tracking & Progress Schedule';
    if (api.recoveryPut) api.recoveryPut(dirty ? { path: filePath, data: P, at: Date.now() } : null);
  }
  function doUndo() { if (!undo.length) return; redo.push(snapshot()); P = JSON.parse(undo.pop()); setDirty(true); renderAll(); }
  function doRedo() { if (!redo.length) return; undo.push(snapshot()); P = JSON.parse(redo.pop()); setDirty(true); renderAll(); }

  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms || 2600);
  }

  /* ---------- الرسم ---------- */
  function renderAll() { renderInfo(); render(); }
  function render() {
    applyLocale();
    R = S.compute(P);
    ISS = window.Logic ? Logic.check(R, P, I18N.lang) : [];
    FLAG = new Map();
    for (const x of ISS) if (x.sev === 'warn' && x.i != null && x.i >= 0) { if (!FLAG.has(x.i)) FLAG.set(x.i, []); FLAG.get(x.i).push(x); }
    if (alertIss && !ISS.some(x => x.key === alertIss.key)) hideAlert();
    renderStatus();
    $('#nStops').textContent = P.stops.length || '';
    $('#nExt').textContent = P.extensions.length || '';
    if (tab === 'tasks') renderTasks();
    else if (tab === 'stops') renderStops();
    else if (tab === 'ext') renderExt();
    else if (tab === 'actual') renderActual();
    else if (tab === 'curve') renderCurve();
    else if (tab === 'report') renderReport();
    else if (tab === 'info') { renderInfoSummary(); renderSig(); renderCal(); }
    if ($('#chkPanel').classList.contains('on')) renderChecks();
    setDirty(dirty);
  }
  function renderStatus() {
    const c = R.contract;
    const parts = [
      `مدة العقد: <b>${esc(c.formula)}</b>`,
      `المباشرة: <b>${S.fmtDate(c.start)}</b>`,
      `الانتهاء: <b>${S.fmtDate(c.end)}</b>`,
      `تاريخ الموقف: <b>${S.fmtDate(R.statusDay)}</b>`,
      `المخطط: <b>${pct(R.plannedStatus)}%</b>`,
      `الفعلي (من الفقرات): <b>${pct(R.actualStatus)}%</b>`,
      `مجموع المبالغ: <b>${S.money(R.sumItems)}</b>`
    ];
    if (R.contract.stopDays) parts.push(`أيام التوقف: <b>${R.contract.stopDays}</b>`);
    if (P.savedBy && P.savedBy.name) parts.push(`آخر حفظ: <b data-nt>${esc(P.savedBy.name)} ${P.savedBy.at ? S.fmtDate(S.toDay(P.savedBy.at.slice(0, 10))) : ''}</b>`);
    if (R.links.length) parts.push(`العلاقات: <b>${R.links.length}</b> — المسار الحرج: <b>${R.leaves.filter(r => r.critical && r.preds.length + r.succs.length > 0).length}</b> فقرة`);
    $('#status').innerHTML = parts.map(x => `<span>${x}</span>`).join('');
    const w = $('#warnBtn');
    const nAll = R.warnings.length + ISS.length, nBad = R.warnings.length + ISS.filter(x => x.sev === 'warn').length;
    w.classList.toggle('hidden', !nAll);
    w.classList.toggle('bad', nBad > 0);
    w.textContent = EN() ? `⚠ ${nAll} check${nAll > 1 ? 's' : ''}` : `⚠ ${nAll} ملاحظة`;
    const ci = $('#calInfo');
    ci.classList.toggle('hidden', !R.cal.on);
    if (R.cal.on) {
      const nw = R.cal.wk.filter(Boolean).length, nh = (P.calendar.holidays || []).length;
      ci.textContent = EN() ? `📅 ${nw} working days/week — ${nh} holidays` : `📅 ${nw} أيام عمل/أسبوع — ${nh} عطلة`;
      ci.title = EN() ? 'Work calendar (Project data)' : 'تقويم العمل (بيانات المشروع)';
    }
  }

  /* --- بيانات المشروع --- */
  function renderInfo() {
    applyLocale(); fillLocale();
    $$('[data-f]').forEach(el => {
      const v = P[el.dataset.f];
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.classList.contains('money')) el.value = v === '' || v == null ? '' : S.money(v);
      else el.value = v == null ? '' : v;
    });
    renderInfoSummary();
    renderSig();
    renderCal();
  }
  /* التواقيع أسفل التقرير: قائمة يحررها المستخدم (الصفة، الاسم، المنصب/الموقع).
     ما لم تُحرَّر تؤخذ من حقول المشروع (المهندس المقيم، ممثل الشركة، رئيس لجنة المتابعة) */
  const SIG_DEF = [['المهندس المقيم', 'engineer'], ['ممثل الشركة المنفذة', 'companyRep'], ['رئيس لجنة المتابعة', 'committeeHead']];
  function signers() {
    return Array.isArray(P.signers) ? P.signers : SIG_DEF.map(([role, k]) => ({ role, name: P[k] || '', pos: '' }));
  }
  function editSigners(fn) { commit(() => { if (!Array.isArray(P.signers)) P.signers = signers().map(x => ({ ...x })); fn(P.signers); }); }
  function renderSig() {
    const L = signers(), n = L.length;
    $('#sigTbl tbody').innerHTML = L.map((g, i) => `<tr data-i="${i}"><td class="n">${i + 1}</td>` +
      `<td><input data-sg="role" value="${esc(g.role)}" placeholder="مثال: المهندس المقيم"></td>` +
      `<td><input data-sg="name" value="${esc(g.name)}" placeholder="الاسم"></td>` +
      `<td><input data-sg="pos" value="${esc(g.pos)}" placeholder="مثال: مدير قسم المشاريع"></td>` +
      `<td><button type="button" data-sgmv="-1" ${i ? '' : 'disabled'} title="تحريك للأعلى">▲</button> <button type="button" data-sgmv="1" ${i < n - 1 ? '' : 'disabled'} title="تحريك للأسفل">▼</button> <button type="button" data-sgdel class="danger" title="حذف">🗑</button></td></tr>`).join('') ||
      `<tr><td colspan="5" class="n" style="padding:10px">لا توجد تواقيع — التقرير يُطبع بلا تواقيع. أضف موقِّعاً بالزر أدناه</td></tr>`;
  }
  $('#sigTbl').addEventListener('change', e => {
    const k = e.target.dataset.sg; if (!k) return;
    const i = +e.target.closest('tr').dataset.i, v = e.target.value.trim();
    editSigners(L => { L[i][k] = v; });
  });
  $('#sigTbl').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-i]'); if (!tr) return;
    const i = +tr.dataset.i, mv = e.target.closest('[data-sgmv]');
    if (mv) editSigners(L => { const j = i + +mv.dataset.sgmv; if (j >= 0 && j < L.length) [L[i], L[j]] = [L[j], L[i]]; });
    else if (e.target.closest('[data-sgdel]')) editSigners(L => { L.splice(i, 1); });
  });
  function sigHtml() {
    const L = signers().filter(g => g.role || g.name || g.pos);
    if (!L.length) return '';
    return `<div class="sigs" style="--n:${Math.min(L.length, 4)}">${L.map(g => `<div>${esc(g.role)}${g.name ? `<span class="sn" data-nt>${esc(g.name)}</span>` : ''}${g.pos ? `<small data-nt>${esc(g.pos)}</small>` : ''}</div>`).join('')}</div>`;
  }
  function renderInfoSummary() {
    const c = R ? R.contract : null; if (!c) return;
    $('#infoSummary').innerHTML = `مدة العقد: <b>${esc(c.formula)}</b> — تاريخ الانتهاء الأصلي: <b>${S.fmtDate(c.endOrig)}</b> — تاريخ الانتهاء بعد المدد الإضافية والتوقفات: <b>${S.fmtDate(c.end)}</b>`;
  }
  document.addEventListener('change', e => {
    const el = e.target;
    if (!el.dataset || !el.dataset.f) return;
    const k = el.dataset.f;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.classList.contains('money')) { v = v.replace(/[^\d.]/g, ''); v = v === '' ? '' : +v; }
    if (el.type === 'number') v = v === '' ? '' : +v;
    commit(() => { P[k] = v; if (k === 'country') { P.currency = I18N.country(v).cur; if (!cal().on) cal().work = defWeek(v); } });
    if (k === 'country' || k === 'currency') renderInfo();
    if (/^(org1|org2|org3|engineer|committeeHead|country|currency)$/.test(k)) {
      const d = JSON.parse(localStorage.getItem('psDefaults') || '{}'); d[k] = v; localStorage.setItem('psDefaults', JSON.stringify(d));
    }
    if (el.classList.contains('money')) el.value = v === '' ? '' : S.money(v);
  });

  /* قوائم الدولة والعملة بلغة الواجهة */
  function fillLocale() {
    const en = EN();
    const cs = $('#selCountry'), cu = $('#selCurrency');
    cs.innerHTML = I18N.COUNTRIES.map(c => `<option value="${c.id}">${esc(en ? c.en : c.ar)}</option>`).join('');
    cu.innerHTML = I18N.CURRENCIES.map(c => `<option value="${c.code}">${c.code} — ${esc(en ? c.en : c.ar)}${en ? '' : ' (' + esc(c.arS) + ')'}</option>`).join('') +
      `<option value="OTHER">${en ? 'Other currency…' : 'عملة أخرى…'}</option>`;
    cs.value = P.country || 'IQ';
    cu.value = I18N.CURRENCIES.some(c => c.code === P.currency) ? P.currency : 'OTHER';
    $('#curOther').classList.toggle('hidden', cu.value !== 'OTHER');
    $('#langBtn').textContent = en ? 'عربي' : 'English';
    $('#langBtn').title = en ? 'التحويل الى العربية' : 'Switch to English';
  }
  function setLang(l) {
    localStorage.setItem('psLang', l);
    I18N.setLang(l, document);
    if (api.setLang) api.setLang(l);
    renderAll();
    setDirty(dirty);
    if (tab === 'report') renderReport();
  }

  /* ---------- تقويم العمل: أيام العمل في الأسبوع والعطل ---------- */
  const DOW = { ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
  function defWeek(country) { const we = I18N.country(country).weekend || [5]; return [0, 1, 2, 3, 4, 5, 6].map(d => !we.includes(d)); }
  function cal() {
    if (!P.calendar || typeof P.calendar !== 'object') P.calendar = { on: false, work: defWeek(P.country), holidays: [] };
    if (!Array.isArray(P.calendar.holidays)) P.calendar.holidays = [];
    return P.calendar;
  }
  function weekHtml(work, attr, country) {
    const ws = I18N.country(country || (P && P.country)).weekStart || 0;
    const names = EN() ? DOW.en : DOW.ar;
    return [0, 1, 2, 3, 4, 5, 6].map(k => (ws + k) % 7).map(d =>
      `<label class="${work[d] ? 'on' : 'off'}" title="${work[d] ? 'يوم عمل' : 'عطلة أسبوعية'}"><input type="checkbox" ${attr}="${d}" ${work[d] ? 'checked' : ''}>${names[d]}</label>`).join('');
  }
  const projYears = () => {
    const a = S.toDay(P.startDate), b = R && R.contract && R.contract.end != null ? R.contract.end : a;
    if (a == null) { const y = new Date().getUTCFullYear(); return [y, y + 1]; }
    const out = []; for (let y = S.ymd(a).y; y <= S.ymd(Math.max(a, b)).y + 1; y++) out.push(y); return out;
  };
  function renderCal() {
    if (!P || !R) return;
    const c = cal();
    const act = document.activeElement, keep = act && act.dataset && act.dataset.h && act.closest('#holTbl') ? { i: act.closest('tr').dataset.i, k: act.dataset.h } : null;
    $('#calOn').checked = !!c.on;
    $('#calSet').classList.toggle('dim', !c.on);
    $('#calWeek').innerHTML = weekHtml(c.work, 'data-wd');
    const nw = c.work.filter(Boolean).length;
    $('#calWkN').textContent = EN() ? `(${nw} working days a week)` : `(${nw} أيام عمل في الأسبوع)`;
    const ys = projYears(), ySel = $('#holYear'), yv = +ySel.value;
    ySel.innerHTML = ys.map(y => `<option>${y}</option>`).join('');
    ySel.value = ys.includes(yv) ? yv : ys[0];
    $('#holTbl tbody').innerHTML = c.holidays.map((h, i) => {
      const a = S.toDay(h.date), b = h.to ? S.toDay(h.to) : a;
      const n = a != null && b != null && b >= a ? b - a + 1 : '';
      return `<tr data-i="${i}"><td class="n">${i + 1}</td><td><input type="date" data-h="date" value="${esc(h.date)}"></td><td><input type="date" data-h="to" value="${esc(h.to || '')}"></td>` +
        `<td class="n">${n === '' ? '<span style="color:#c0392b">؟</span>' : n}</td><td><input data-h="name" value="${esc(h.name)}" placeholder="اسم العطلة"></td><td><button type="button" data-del-hol="${i}" class="danger">🗑</button></td></tr>`;
    }).join('') || `<tr><td colspan="6" class="n" style="padding:10px">لا توجد عطل — أضفها يدوياً أو بزر «إضافة العطل الرسمية»</td></tr>`;
    if (keep) { const el = $(`#holTbl tr[data-i="${keep.i}"] [data-h="${keep.k}"]`); if (el) el.focus(); }
  }
  function addOfficial(years) {
    if (!window.Holidays) return;
    let add = [];
    for (const y of years) add = add.concat(Holidays.forYear(P.country, y, I18N.lang));
    const have = new Set(cal().holidays.map(h => h.date));
    add = add.filter(h => !have.has(h.date));
    const wasOn = cal().on;
    commit(() => { const c = cal(); c.holidays = c.holidays.concat(add).sort((x, y) => String(x.date).localeCompare(String(y.date))); c.on = true; });
    toast(add.length ? (EN() ? `✔ ${add.length} official holidays added for ${years.join(', ')}${wasOn ? '' : ' — work calendar enabled'}` : `✔ أُضيفت ${add.length} عطلة رسمية لسنة ${years.join('، ')}${wasOn ? '' : ' — وفُعّل تقويم العمل'}`) : (EN() ? 'No new holidays to add' : 'لا توجد عطل جديدة للإضافة'), 4000);
  }
  $('#calOn').addEventListener('change', e => commit(() => { cal().on = e.target.checked; }));
  $('#calWeek').addEventListener('change', e => {
    const d = e.target.dataset.wd; if (d == null) return;
    const on = e.target.checked;
    if (!on && cal().work.filter(Boolean).length <= 1) { e.target.checked = true; toast('يجب أن يبقى يوم عمل واحد على الأقل'); return; }
    commit(() => { cal().work[+d] = on; });
  });
  $('#holTbl').addEventListener('change', e => {
    const k = e.target.dataset.h; if (!k) return;
    const i = +e.target.closest('tr').dataset.i, v = e.target.value;
    commit(() => { const h = cal().holidays[i]; h[k] = v; if (k === 'date' && h.to && S.toDay(h.to) < S.toDay(v)) h.to = ''; });
  });
  $('#holTbl').addEventListener('click', e => { const b = e.target.closest('[data-del-hol]'); if (b) commit(() => cal().holidays.splice(+b.dataset.delHol, 1)); });
  document.addEventListener('change', e => { const l = e.target.closest && e.target.closest('.calweek label'); if (l) { l.classList.toggle('on', e.target.checked); l.classList.toggle('off', !e.target.checked); } });

  /* نافذة «مشروع جديد»: أيام العمل والعطل قبل بداية أي مشروع */
  function newDialog() {
    return new Promise(done => {
      const d = JSON.parse(localStorage.getItem('psDefaults') || '{}');
      const dlg = $('#newDlg'), cs = $('#nd-country');
      cs.innerHTML = I18N.COUNTRIES.map(c => `<option value="${c.id}">${esc(EN() ? c.en : c.ar)}</option>`).join('');
      cs.value = d.country || 'IQ';
      let week = d.calendar && Array.isArray(d.calendar.work) && d.calendar.work.length === 7 ? d.calendar.work.slice() : defWeek(cs.value), touched = !!(d.calendar && d.calendar.work);
      const drawWeek = () => { $('#nd-week').innerHTML = weekHtml(week, 'data-nw', cs.value); };
      drawWeek();
      $('#nd-name').value = '';
      $('#nd-start').value = S.fromDay(Math.floor(Date.now() / 86400000));
      $('#nd-dur').value = 180;
      $('#nd-cal').checked = !d.calendar || d.calendar.on !== false;
      $('#nd-hol').checked = true;
      const onCountry = () => { if (!touched) week = defWeek(cs.value); drawWeek(); };
      const onWeek = e => {
        const k = e.target.dataset.nw; if (k == null) return;
        if (!e.target.checked && week.filter(Boolean).length <= 1) { e.target.checked = true; return; }
        week[+k] = e.target.checked; touched = true;
      };
      const finish = ok => {
        dlg.classList.remove('on');
        cs.removeEventListener('change', onCountry); $('#nd-week').removeEventListener('change', onWeek);
        $('#nd-ok').onclick = $('#nd-cancel').onclick = null; dlg.onkeydown = null;
        if (!ok) return done(null);
        const p = blank();
        const start = $('#nd-start').value || p.startDate, dur = Math.max(1, +$('#nd-dur').value || 180);
        Object.assign(p, { name: $('#nd-name').value.trim(), country: cs.value, currency: I18N.country(cs.value).cur, startDate: start, statusDate: start, duration: dur });
        p.tasks.forEach(t => { if (t.start) t.start = start; });
        const on = $('#nd-cal').checked;
        p.calendar = { on, work: week.slice(), holidays: [] };
        if ($('#nd-hol').checked && window.Holidays) {
          const a = S.toDay(start), y0 = S.ymd(a).y, y1 = S.ymd(a + Math.round(dur * 1.5)).y;
          for (let y = y0; y <= y1; y++) p.calendar.holidays = p.calendar.holidays.concat(Holidays.forYear(cs.value, y, I18N.lang));
          p.calendar.on = true;
        }
        const dd = JSON.parse(localStorage.getItem('psDefaults') || '{}');
        dd.country = cs.value; dd.currency = p.currency; dd.calendar = { on: p.calendar.on, work: week.slice() };
        localStorage.setItem('psDefaults', JSON.stringify(dd));
        done(p);
      };
      cs.addEventListener('change', onCountry); $('#nd-week').addEventListener('change', onWeek);
      $('#nd-ok').onclick = () => finish(true); $('#nd-cancel').onclick = () => finish(false);
      dlg.onkeydown = e => { if (e.key === 'Escape') finish(false); else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') finish(true); };
      dlg.classList.add('on');
      setTimeout(() => $('#nd-name').focus(), 0);
    });
  }

  /* ---------- فحص الجدول: لوحة الملاحظات، والتنبيه الفوري عند خطأ التسلسل ---------- */
  function openChecks() { $('#chkPanel').classList.add('on'); renderChecks(); }
  function renderChecks() {
    const eng = R.warnings.map((w, k) => ({ key: 'eng:' + k, sev: 'eng', i: w.i, stop: w.stop, msg: w.msg }));
    const warn = ISS.filter(x => x.sev === 'warn'), info = ISS.filter(x => x.sev === 'info');
    CKL = [];
    const card = x => {
      const k = CKL.push(x) - 1;
      const canGo = (x.i != null && x.i >= 0) || x.stop != null;
      return `<div class="ck ${x.sev}"><div data-nt>${esc(x.msg)}</div>${x.hint ? `<div class="ck-h" data-nt>💡 ${esc(x.hint)}</div>` : ''}` +
        `<div class="ck-b">${canGo ? `<button data-ck-go="${k}">انتقال</button>` : ''}${x.fix ? `<button data-ck-fix="${k}" class="primary">🔧 ${x.fix.kind === 'unlink' ? 'حذف العلاقة' : 'إصلاح'}</button>` : ''}${x.sev !== 'eng' ? `<button data-ck-ign="${k}">تجاهل</button>` : ''}</div></div>`;
    };
    let h = '';
    if (warn.length) h += `<div class="ck-sec">أخطاء تسلسل الفقرات والعلاقات (${warn.length})</div>` + warn.map(card).join('');
    if (eng.length) h += `<div class="ck-sec">تنبيهات الحساب (${eng.length})</div>` + eng.map(card).join('');
    if (info.length) h += `<div class="ck-sec">ملاحظات لتحسين الجدول (${info.length})</div>` + info.map(card).join('');
    if (!h) h = '<div class="ck info">✔ لا توجد ملاحظات — تسلسل الفقرات سليم</div>';
    $('#chkList').innerHTML = h;
    const nAll = warn.length + eng.length + info.length;
    $('#chkCount').textContent = EN() ? `(${nAll})` : `(${nAll})`;
    const ni = (P.ignoreChecks || []).length;
    $('#chkReset').classList.toggle('hidden', !ni);
    $('#chkReset').textContent = EN() ? `Show ignored checks (${ni})` : `إظهار الملاحظات المتجاهلة (${ni})`;
  }
  function goIssue(x) {
    if (x.stop != null) {
      switchTab('stops');
      setTimeout(() => { const el = $(`#stopsTbl tr[data-i="${x.stop}"] [data-s="reason"]`); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } }, 0);
      return;
    }
    if (x.i == null || x.i < 0) return;
    if (tab !== 'tasks') switchTab('tasks');
    if (!visibleRows().some(r => r.i === x.i)) { collapsed.clear(); render(); }
    sel = -1; selectRow(x.i);
    const tr = $(`#grid tr[data-i="${x.i}"]`); if (tr) tr.scrollIntoView({ block: 'center' });
  }
  function fixIssue(x) {
    const f = x.fix; if (!f) return;
    const to = P.tasks.find(t => t.id === f.to); if (!to) return;
    commit(() => {
      const rest = (to.preds || []).filter(l => l.id !== f.from);
      to.preds = f.kind === 'link' ? rest.concat([{ id: f.from, type: f.type, lag: f.lag }]) : rest;
    }, { noAlert: true });
    const a = codeOfId(f.from), b = codeOfId(f.to);
    toast(f.kind === 'link' ? (EN() ? `✔ Linked ${b} ← ${a} (${f.type}${f.lag ? '+' + f.lag : ''})` : `✔ رُبطت ${b} ← ${a} بعلاقة ${f.type}${f.lag ? '+' + f.lag : ''}`) : (EN() ? `✔ Link ${b} ← ${a} removed` : `✔ حُذفت العلاقة ${b} ← ${a}`), 3500);
  }
  function ignoreIssue(x) { commit(() => { P.ignoreChecks = (P.ignoreChecks || []).concat([x.key]); }, { noAlert: true }); }
  $('#chkList').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, x = CKL[+(d.ckGo || d.ckFix || d.ckIgn)]; if (!x) return;
    if (d.ckGo != null) goIssue(x); else if (d.ckFix != null) fixIssue(x); else if (d.ckIgn != null) ignoreIssue(x);
  });
  $('#chkClose').addEventListener('click', () => $('#chkPanel').classList.remove('on'));
  $('#chkReset').addEventListener('click', () => commit(() => { P.ignoreChecks = []; }, { noAlert: true }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#chkPanel').classList.contains('on') && !$('#newDlg').classList.contains('on')) $('#chkPanel').classList.remove('on'); });

  // تنبيه فوري: إذا أدخل التعديل الأخير خطأ تسلسل جديداً
  function liveAlert(prev) {
    const nw = ISS.filter(x => x.sev === 'warn' && /^(seq|lead):/.test(x.key) && !prev.has(x.key));
    if (nw.length) showAlert(nw[0]);
  }
  function showAlert(x) {
    alertIss = x;
    $('#seqAlert .sa-msg').textContent = x.msg + (x.hint ? '  ' + x.hint : '');
    $('#seqAlert [data-sa="fix"]').classList.toggle('hidden', !x.fix);
    $('#seqAlert').classList.remove('hidden');
  }
  function hideAlert() { alertIss = null; $('#seqAlert').classList.add('hidden'); }
  $('#seqAlert').addEventListener('click', e => {
    const b = e.target.closest('[data-sa]'); if (!b || !alertIss) return;
    const x = alertIss, a = b.dataset.sa;
    if (a === 'fix') { hideAlert(); fixIssue(x); }
    else if (a === 'go') goIssue(x);
    else if (a === 'ign') { hideAlert(); ignoreIssue(x); }
    else if (a === 'all') openChecks();
    else hideAlert();
  });

  /* --- الفقرات --- */
  function visibleRows() {
    const out = [];
    let hideBelow = null;
    for (const r of R.rows) {
      if (hideBelow != null) { if (r.level > hideBelow) continue; hideBelow = null; }
      out.push(r);
      if (r.group && collapsed.has(r.t.id)) hideBelow = r.level;
    }
    return out;
  }
  function renderTasks() {
    const act = document.activeElement;
    const focus = act && act.closest && act.closest('#grid') && act.dataset.k ? { i: +act.closest('tr').dataset.i, k: act.dataset.k } : null;
    const rows = visibleRows();
    const tb = $('#grid tbody');
    tb.innerHTML = rows.map(r => rowHtml(r)).join('') + '<tr class="pad"><td colspan="13" style="height:40px;border:none"></td></tr>';
    if (focus) {
      const el = $(`#grid tr[data-i="${focus.i}"] [data-k="${focus.k}"]`);
      if (el) { el.focus(); if (el.select && el.type !== 'date') try { el.select(); } catch (_) {} }
    }
    renderGantt(rows);
    $('#showBase').closest('label').classList.toggle('hidden', !P.stops.length);
  }
  function rowHtml(r) {
    const t = r.t, g = r.group;
    const cls = ['lvl' + r.level, g ? 'grp' : 'leaf', r.i === sel ? 'sel' : ''].join(' ');
    const pad = r.level * 14;
    const tw = g ? `<span class="tw" data-tw="${t.id}">${collapsed.has(t.id) ? '◂' : '▾'}</span>` : '<span class="tw"></span>';
    const name = `<td class="c-name" style="padding-inline-start:${pad + 2}px">${tw}<input data-k="name" value="${esc(t.name)}" placeholder="${g ? 'اسم المجموعة' : 'وصف الفقرة'}"></td>`;
    const w = r.weight ? (r.weight * 100).toFixed(2) + '%' : '0.00%';
    if (g) {
      return `<tr data-i="${r.i}" class="${cls}"><td class="c-code">${r.code}</td>${name}<td></td><td></td>` +
        `<td class="ro">${r.amount ? S.money(r.amount) : ''}</td><td class="ro">${w}</td><td class="ro">${S.fmtDate(r.start)}</td>` +
        `<td class="ro">${r.dur || ''}</td><td class="ro">${S.fmtDate(r.end)}</td><td></td><td></td><td></td><td class="ro">${r.weight && r.actual ? pct(r.actual) : ''}</td></tr>`;
    }
    const predTxt = S.formatPreds(t.preds, id => codeOfId(id));
    const fg = FLAG.get(r.i);
    const codeTd = fg ? `<td class="c-code flag" data-flag="${r.i}" title="${esc(fg.map(x => x.msg).join('\n'))}">${r.code}<span class="fl">⚠</span></td>` : `<td class="c-code">${r.code}</td>`;
    const fl = r.float == null ? '' : r.float;
    const flCls = r.float != null && r.float <= 0 ? ' crit-t' : '';
    const sh = r.consMoved ? `<span class="shift" title="التاريخ المدخل ${S.fmtDate(r.baseStart)} — نُقلت الى ${S.fmtDate(r.start)} بسبب القيد">📌</span>` : r.shifted ? `<span class="shift" title="الموعد الأصلي ${S.fmtDate(r.baseStart)} — رُحّلت الى ${S.fmtDate(r.start)} بسبب ${R.cal.on ? 'التوقف أو العطلة' : 'التوقف'}">↶</span>` : '';
    const st = r.stretched ? `<span class="shift" title="تمددت ${r.stretched} يوماً بسبب التوقف (أيام العمل ${r.work})">+${r.stretched}</span>` : '';
    return `<tr data-i="${r.i}" class="${cls}">${codeTd}${name}` +
      `<td><input data-k="unit" value="${esc(t.unit)}"></td>` +
      `<td class="num"><input data-k="qty" value="${esc(fmtNum(t.qty))}"></td>` +
      `<td class="num"><input data-k="amount" value="${t.amount === '' || t.amount == null ? '' : S.money(t.amount)}"></td>` +
      `<td class="ro">${w}</td>` +
      (r.consMoved && !r.driven ? `<td class="ro drv" title="التاريخ المدخل ${S.fmtDate(r.baseStart)} — نُقلت بسبب القيد: ${esc(S.consText(t.cons))}">📌 ${S.fmtDate(r.start)}</td>` : r.cons && (r.cons.type === 'MSO' || r.cons.type === 'MFO') ? `<td class="ro drv" title="محددة بالقيد: ${esc(S.consText(t.cons))}">📌 ${S.fmtDate(r.start)}</td>` : r.driven ? `<td class="ro drv" title="محسوبة من الفقرات السابقة${r.consMoved ? ' ومقيدة: ' + esc(S.consText(t.cons)) : ''}">${r.consMoved ? '📌' : '⛓'} ${S.fmtDate(r.start)}</td>` : `<td style="display:flex;align-items:center">${sh}<input type="date" data-k="start" value="${esc(t.start || '')}"></td>`) +
      `<td class="num" style="position:relative"><input data-k="dur" class="num" value="${t.dur === '' || t.dur == null ? '' : t.dur}">${st ? '' : ''}</td>` +
      `<td style="display:flex;align-items:center">${st}<input type="date" data-k="end" value="${r.end != null ? S.fromDay(r.end) : ''}"></td>` +
      `<td><input data-k="preds" class="num" value="${esc(predTxt)}" placeholder="—"></td>` +
      `<td class="c-cons-td${r.consBroken ? ' crit-t' : ''}" data-cons="${r.i}" title="${r.consBroken ? 'لا يمكن الوفاء بالقيد — ' : ''}انقر لتحديد قيد التاريخ">${t.cons && S.consText(t.cons) ? esc(S.consText(t.cons)) : '<span class="mute">—</span>'}</td>` +
      `<td class="ro${flCls}">${fl}</td>` +
      `<td class="num"><input data-k="actual" value="${t.actual === '' || t.actual == null ? '' : t.actual}"></td></tr>`;
  }
  function codeOfId(id) { const r = R.rows.find(x => x.t.id === id); return r ? r.code : ''; }
  /* رقم الفقرة ← معرّفها (الفقرات الطرفية فقط؛ المجموعات لا تُربط) */
  function idOfCode(c, rows) { const r = (rows || R.rows).find(x => x.code === c); return r && !r.group ? r.t.id : null; }
  const fmtNum = v => (v === '' || v == null ? '' : (isFinite(+v) ? (+v).toLocaleString('en-US', { maximumFractionDigits: 3 }) : v));

  function timeline() {
    const c = R.contract;
    let a = R.projStart, b = R.projEnd;
    if (a == null) { a = Math.floor(Date.now() / 86400000); b = a + 180; }
    if (R.statusDay != null) b = Math.max(b, R.statusDay);
    for (const s of R.stops.merged) b = Math.max(b, s.b);
    const ya = S.ymd(a), yb = S.ymd(b);
    const t0 = S.monthStart(ya.y, ya.m);
    const t1 = S.monthStart(yb.m === 11 ? yb.y + 1 : yb.y, (yb.m + 1) % 12) - 1;
    const months = [];
    let y = ya.y, m = ya.m;
    while (S.monthStart(y, m) <= t1) { const s = S.monthStart(y, m); const e = S.monthStart(m === 11 ? y + 1 : y, (m + 1) % 12) - 1; months.push({ y, m, s, e }); m++; if (m > 11) { m = 0; y++; } }
    return { t0, t1, months, contractEnd: c.end };
  }

  const PX = { day: 22, week: 4.5, month: 1.4, quarter: 0.55 };
  const scale = () => $('#zoom').value;
  const pxPerDay = () => PX[scale()] * (+$('#zoomW').value || 1);
  function renderGantt(rows) {
    const px = pxPerDay();
    const T = timeline();
    const per = S.periods(T.t0, T.t1, scale());
    T.t0 = per[0].start; T.t1 = per[per.length - 1].end;
    const W = (T.t1 - T.t0 + 1) * px;
    const x = d => (d - T.t0) * px;
    const showBase = $('#showBase').checked;
    const crit = $('#showCrit').checked && R.links.length > 0;
    const trs = $$('#grid tbody tr[data-i]');
    const headH = $('#grid thead').offsetHeight;
    const bodyH = $('#grid').offsetHeight - headH;
    // سطران: العلوي (الشهر والسنة، أو السنة) والسفلي (اليوم/الأسبوع/الشهر/الربع)
    let h = `<div class="g-head" style="width:${W}px">`;
    const tops = [];
    for (const p of per) { const l = tops[tops.length - 1]; if (l && l.top === p.top) l.e = p.end; else tops.push({ top: p.top, s: p.start, e: p.end }); }
    for (const t of tops) { const s0 = Math.max(t.s, T.t0); h += `<div class="t1" style="inset-inline-start:${x(s0)}px;width:${(t.e - s0 + 1) * px}px">${(t.e - s0 + 1) * px > 40 ? esc(t.top) : ''}</div>`; }
    for (const p of per) {
      const w = p.days * px;
      const lbl = w < 16 ? '' : (scale() === 'month' && w < 40 ? p.label.slice(0, 3) : p.label);
      h += `<div class="t2" style="inset-inline-start:${x(p.start)}px;width:${w}px" title="${S.fmtDate(p.start)} — ${S.fmtDate(p.end)}">${esc(lbl)}</div>`;
    }
    h += `</div><div class="g-body" style="width:${W}px;height:${bodyH}px">`;
    for (const p of per) {
      if (scale() === 'day') {
        const d = p.start, hol = R.cal.on && R.cal.hol.has(d);
        if (hol) h += `<div class="g-hol" style="inset-inline-start:${x(d)}px;width:${px}px" title="${esc(R.cal.hol.get(d) || (EN() ? 'Holiday' : 'عطلة'))}"></div>`;
        else if (R.cal.on ? R.cal.nonWork(d) : CTRY().weekend.includes(S.dowOf(d))) h += `<div class="g-fri" style="inset-inline-start:${x(d)}px;width:${px}px"></div>`;
      }
      h += `<div class="g-grid ${per.length > 1 && S.ymd(p.end + 1).d === 1 ? 'mo' : ''}" style="inset-inline-start:${x(p.end + 1)}px"></div>`;
    }
    for (const s of R.stops.merged) h += `<div class="g-stop" style="inset-inline-start:${x(s.a)}px;width:${(s.b - s.a + 1) * px}px" title="توقف ${S.fmtDate(s.a)} — ${S.fmtDate(s.b)}"><span>توقف ${s.b - s.a + 1} يوم</span></div>`;
    if (R.statusDay != null) h += `<div class="g-today" style="inset-inline-start:${x(R.statusDay + 1)}px" title="تاريخ الموقف ${S.fmtDate(R.statusDay)}"></div>`;
    if (T.contractEnd != null) h += `<div class="g-cend" style="inset-inline-start:${x(T.contractEnd + 1)}px" title="انتهاء مدة العقد ${S.fmtDate(T.contractEnd)}"></div>`;
    rowY.clear();
    rows.forEach((r, k) => {
      const tr = trs[k]; if (!tr) return;
      const top = tr.offsetTop - headH;
      h += `<div class="g-row ${r.group ? 'grp' : ''} ${r.i === sel ? 'sel' : ''}" data-i="${r.i}" style="top:${top}px;height:${tr.offsetHeight}px">`;
      if (r.start != null) {
        if (r.group) h += S.segments(r.start, r.end, R.stops.merged).map(([a, b]) => `<div class="bar-g" style="inset-inline-start:${x(a)}px;width:${(b - a + 1) * px}px"></div>`).join('');
        else if (r.milestone) h += `<div class="mile ${crit && r.critical ? 'crit' : ''}" data-bar="${r.i}" data-mile="1" style="inset-inline-start:${x(r.start) + px / 2}px" title="${esc(r.t.name)} ${S.fmtDate(r.start)}"></div>`;
        else {
          if (showBase && (r.shifted || r.stretched)) h += `<div class="bar-base" style="inset-inline-start:${x(r.baseStart)}px;width:${r.work * px}px" title="الموقع الأصلي"></div>`;
          const done = r.actual ? `<div class="done" style="width:${r.actual}%"></div>` : '';
          // الشريط حاوية شفافة (للسحب)، وأجزاء العمل داخلها مقطوعة عند التوقف
          const segs = S.segments(r.start, r.end, R.stops.merged);
          const parts = segs.map(([a, b]) => `<i class="seg" style="inset-inline-start:${(a - r.start) * px}px;width:${Math.max(2, (b - a + 1) * px)}px"></i>`).join('');
          h += `<div class="bar-t ${r.amount ? '' : 'unpriced'} ${segs.length > 1 ? 'cut' : ''} ${crit && r.critical ? 'crit' : ''} ${FLAG.has(r.i) ? 'flag' : ''}" data-bar="${r.i}" style="inset-inline-start:${x(r.start)}px;width:${Math.max(2, (r.end - r.start + 1) * px)}px" title="${esc(r.t.name)}&#10;${S.fmtDate(r.start)} ← ${S.fmtDate(r.end)} (${r.dur} يوم${r.stretched ? '، منها ' + r.stretched + ' يوم توقف' : ''})${r.offDays > 0 ? '&#10;أيام العطل ضمنها: ' + r.offDays : ''}${r.actual ? '&#10;المنجز ' + r.actual + '%' : ''}&#10;${r.float != null ? '&#10;الفائض ' + r.float + ' يوم' + (r.critical ? ' (حرجة)' : '') : ''}&#10;${r.driven ? 'مرتبطة بفقرات سابقة — ' : 'اسحب للتحريك، '}اسحب الطرف الأيسر لتغيير المدة، واسحب الدائرة الى فقرة أخرى لربطها">${parts}${done}<span class="lk" data-lk="${r.i}"></span></div>`;
        }
        if (r.cons) {
          const sc = /^(SNET|SNLT|MSO)$/.test(r.cons.type), cx = sc ? x(r.cons.day) : x(r.cons.day + 1);
          h += `<div class="g-cons ${sc ? 's' : 'f'} ${r.consBroken ? 'bad' : ''}" style="inset-inline-start:${cx - 5}px" title="${esc(S.consText(r.t.cons))}${r.consBroken ? ' — لا يمكن الوفاء به' : ''}"></div>`;
        }
        const lx = x(r.end + 1) + 4;
        if (!r.group && px >= 4) h += `<div class="g-label" style="inset-inline-start:${lx}px">${esc((r.t.name || '').slice(0, 40))}</div>`;
      }
      h += '</div>';
      rowY.set(r.i, { top, h: tr.offsetHeight });
    });
    h += linksSVG(W, bodyH, x, crit) + '</div>';
    $('#gantt').innerHTML = h;
    $('#gantt').style.width = W + 'px';
  }

  /* أسهم العلاقات: من نهاية/بداية السابقة الى بداية/نهاية اللاحقة (الزمن يجري من اليمين الى اليسار) */
  const rowY = new Map();
  function linksSVG(W, H, x, crit) {
    if (!$('#showLinks').checked || !R.links.length) return `<svg class="g-links" width="${W}" height="${H}"></svg>`;
    const L = v => (RTL() ? W - v : v);   // موضع من بداية السطر ← إحداثي من اليسار
    const F = RTL() ? -1 : 1;           // اتجاه تقدم الزمن على المحور
    let s = `<svg class="g-links" width="${W}" height="${H}"><defs><marker id="ah" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#4a5b6d" stroke="none"/></marker><marker id="ahc" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#c0392b" stroke="none"/></marker></defs>`;
    for (const k of R.links) {
      const a = rowY.get(k.from.i), b = rowY.get(k.to.i);
      if (!a || !b || k.from.start == null || k.to.start == null) continue;
      const y1 = a.top + 13, y2 = b.top + 13;
      const fromEnd = k.type === 'FS' || k.type === 'FF', toStart = k.type === 'FS' || k.type === 'SS';
      const P = k.from, Q = k.to;
      const x1 = fromEnd ? L(x(P.end + 1)) : L(x(P.start));
      const x2 = toStart ? L(x(Q.start)) : L(x(Q.end + 1));
      const p1 = x1 + F * (fromEnd ? 6 : -6);           // الخروج: من النهاية الى اليسار، ومن البداية الى اليمين
      const q = x2 + F * (toStart ? -8 : 8);            // الدخول: الى البداية من اليمين، والى النهاية من اليسار
      const simple = toStart ? F * p1 <= F * q : F * p1 >= F * q;
      const ym = y2 > y1 ? b.top - 1 : b.top + b.h + 1;
      const d = simple ? `M${x1},${y1} H${p1} V${y2} H${x2}` : `M${x1},${y1} H${p1} V${ym} H${q} V${y2} H${x2}`;
      const c = crit && P.critical && Q.critical;
      s += `<path class="${c ? 'c' : ''}" d="${d}" marker-end="url(#${c ? 'ahc' : 'ah'})"/>`;
    }
    return s + '</svg>';
  }

  /* أحداث الجدول */
  const grid = $('#grid');
  grid.addEventListener('focusin', e => { const tr = e.target.closest('tr[data-i]'); if (tr) selectRow(+tr.dataset.i, true); });
  grid.addEventListener('click', e => {
    const tw = e.target.closest('[data-tw]');
    if (tw) { const id = +tw.dataset.tw; collapsed.has(id) ? collapsed.delete(id) : collapsed.add(id); render(); return; }
    const fc = e.target.closest('[data-flag]');
    if (fc) { selectRow(+fc.dataset.flag); return openChecks(); }
    const cc = e.target.closest('[data-cons]');
    if (cc) { selectRow(+cc.dataset.cons); return consEditor(+cc.dataset.cons, cc); }
    const tr = e.target.closest('tr[data-i]'); if (tr) selectRow(+tr.dataset.i);
  });
  /* محرر قيد التاريخ */
  function consEditor(i, anchor) {
    const t = P.tasks[i]; if (!t || R.rows[i].group) return;
    let pop = $('#consPop');
    if (!pop) { pop = document.createElement('div'); pop.id = 'consPop'; document.body.appendChild(pop); }
    const c = t.cons || {};
    pop.innerHTML = `<div class="cp-t">قيد التاريخ — ${esc(R.rows[i].code)} ${esc((t.name || '').slice(0, 40))}</div>` +
      `<select id="cpType"><option value="">بلا قيد</option>${Object.entries(S.CONS).map(([k, v]) => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${v} (${k})</option>`).join('')}</select>` +
      `<input type="date" id="cpDate" value="${esc(c.date || (R.rows[i].start != null ? S.fromDay(R.rows[i].start) : ''))}">` +
      `<div class="cp-h">لا تبدأ/تنتهي قبل: تؤخر الفقرة ولا تقدّمها · تبدأ/تنتهي في: تثبّتها على التاريخ · لا تبدأ/تنتهي بعد: تحدد آخر موعد وتظهر فائضاً سالباً عند التأخر</div>` +
      `<div class="cp-b"><button id="cpOk" class="pri">حفظ</button><button id="cpDel">حذف القيد</button><button id="cpX">إلغاء</button></div>`;
    const rc = anchor.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 190, rc.bottom + 2) + 'px';
    pop.style.left = Math.max(4, rc.left - 120) + 'px';
    pop.classList.add('on');
    const close = () => { pop.classList.remove('on'); document.removeEventListener('mousedown', out, true); };
    const out = ev => { if (!pop.contains(ev.target)) close(); };
    setTimeout(() => document.addEventListener('mousedown', out, true), 0);
    const save = cons => { close(); commit(() => { if (cons) t.cons = cons; else delete t.cons; }); };
    $('#cpOk').onclick = () => {
      const ty = $('#cpType').value, d = $('#cpDate').value;
      if (!ty) return save(null);
      if (S.toDay(d) == null) { toast('اختر تاريخ القيد'); return; }
      save({ type: ty, date: d });
    };
    $('#cpDel').onclick = () => save(null);
    $('#cpX').onclick = close;
    pop.onkeydown = ev => { if (ev.key === 'Escape') close(); else if (ev.key === 'Enter') $('#cpOk').click(); };
    $('#cpType').focus();
  }
  grid.addEventListener('change', e => {
    const el = e.target, k = el.dataset.k; if (!k) return;
    const i = +el.closest('tr').dataset.i;
    const t = P.tasks[i];
    let v = el.value;
    commit(() => {
      if (k === 'qty' || k === 'amount') { v = v.replace(/[^\d.\-]/g, ''); t[k] = v === '' ? '' : +v; }
      else if (k === 'dur') { v = v.replace(/[^\d]/g, ''); t.dur = v === '' ? '' : +v; }
      else if (k === 'actual') { v = v.replace(/[^\d.]/g, ''); t.actual = v === '' ? '' : Math.min(100, +v); }
      else if (k === 'preds') {
        const me = P.tasks[i].id;
        const res = S.parsePreds(v, c => { const id = idOfCode(c); return id === me ? null : id; });
        t.preds = res.preds;
        if (res.bad.length) setTimeout(() => toast('لم تُقبل: ' + res.bad.join('، ') + ' — رقم غير موجود أو مجموعة أو الفقرة نفسها', 4500), 0);
      }
      else if (k === 'end') {
        const r = R.rows[i]; const d = S.toDay(v);
        if (d == null || r.start == null) return;
        if (d < r.start) { toast('تاريخ النهاية قبل البداية'); return; }
        t.dur = R.cal.work(r.start, d);
      } else t[k] = v;
    });
  });
  grid.addEventListener('keydown', e => {
    const el = e.target; if (!el.dataset || !el.dataset.k) return;
    if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (el.type === 'date' && e.key !== 'Enter') return;
      e.preventDefault();
      const tr = el.closest('tr');
      const nx = e.key === 'ArrowUp' ? tr.previousElementSibling : tr.nextElementSibling;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      setTimeout(() => {
        const cur = $(`#grid tr[data-i="${tr.dataset.i}"]`);
        const target = cur && (e.key === 'ArrowUp' ? cur.previousElementSibling : cur.nextElementSibling);
        const inp = target && $(`[data-k="${el.dataset.k}"]`, target);
        if (inp) inp.focus();
        else if (e.key === 'Enter' && !nx) act('addTask');
      }, 0);
    }
  });
  function selectRow(i, noRender) {
    if (sel === i) return;
    sel = i;
    $$('#grid tr.sel, #gantt .g-row.sel').forEach(x => x.classList.remove('sel'));
    $$(`#grid tr[data-i="${i}"], #gantt .g-row[data-i="${i}"]`).forEach(x => x.classList.add('sel'));
  }
  // الفاصل بين الجدول والمخطط (يُحفظ عرضه)
  const sw = +localStorage.getItem('psGridW'); if (sw) $('#gridPane').style.width = sw + 'px';
  $('#splitter').addEventListener('mousedown', e => {
    e.preventDefault();
    const x0 = e.clientX, w0 = $('#gridPane').offsetWidth;
    // الجدول على اليمين: السحب لليسار يوسّعه
    const mv = ev => { $('#gridPane').style.width = Math.max(300, Math.min(window.innerWidth - 200, w0 + (RTL() ? x0 - ev.clientX : ev.clientX - x0))) + 'px'; };
    const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); localStorage.setItem('psGridW', $('#gridPane').offsetWidth); render(); };
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
  });
  // مزامنة التمرير
  const gp = $('#gridPane'), gt = $('#ganttPane');
  gt.addEventListener('scroll', () => { gp.scrollTop = gt.scrollTop; });
  gp.addEventListener('wheel', e => { if (!e.shiftKey) { gt.scrollTop += e.deltaY; e.preventDefault(); } }, { passive: false });
  /* بعد تغيير التقسيم: إظهار الفقرة المحددة، وإلا تاريخ الموقف */
  function focusTimeline() {
    const el = (sel >= 0 && $(`#gantt [data-bar="${sel}"]`)) || $('#gantt .g-today') || $('#gantt .bar-t');
    if (!el) return;
    const pane = $('#ganttPane'), top = pane.scrollTop;
    el.scrollIntoView({ block: 'nearest', inline: 'center' });
    pane.scrollTop = top;
  }
  $('#zoom').addEventListener('change', () => { localStorage.setItem('psScale', $('#zoom').value); $('#curveScale').value = $('#zoom').value; render(); focusTimeline(); });
  $('#curveScale').addEventListener('change', () => { $('#zoom').value = $('#curveScale').value; localStorage.setItem('psScale', $('#zoom').value); render(); });
  $('#zoomW').addEventListener('input', () => render());
  if (localStorage.getItem('psScale')) $('#zoom').value = localStorage.getItem('psScale');
  $('#curveScale').value = $('#zoom').value;
  $('#showBase').addEventListener('change', () => render());
  $('#showLinks').addEventListener('change', () => render());
  $('#showCrit').addEventListener('change', () => render());
  $('#gantt').addEventListener('click', e => { const r = e.target.closest('.g-row'); if (r) selectRow(+r.dataset.i); });

  /* سحب الأشرطة: تحريك أو تغيير المدة */
  $('#gantt').addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    const lk = e.target.closest('[data-lk]');
    if (lk) { e.preventDefault(); return dragLink(+lk.dataset.lk, e); }
    const bar = e.target.closest('[data-bar]'); if (!bar || bar.dataset.mile) return;
    e.preventDefault();
    const i = +bar.dataset.bar, r = R.rows[i], px = pxPerDay();
    const rect = bar.getBoundingClientRect();
    const resize = RTL() ? e.clientX - rect.left < 7 : rect.right - e.clientX < 7;
    if (!resize && r.cons && (r.cons.type === 'MSO' || r.cons.type === 'MFO')) { selectRow(i); toast('الفقرة مثبّتة بقيد «' + S.consText(P.tasks[i].cons) + '» — عدّل القيد أو احذفه من عمود القيد', 4000); return; }
    if (!resize && r.driven) { selectRow(i); toast('الفقرة مرتبطة بفقرات سابقة — بدايتها تُحسب منها. لتحريكها احذف العلاقة أو عدّل التأخير (مثل 2.1+5)', 4000); return; }
    const x0 = e.clientX, right0 = parseFloat(bar.style.insetInlineStart), w0 = parseFloat(bar.style.width);
    selectRow(i);
    let dd = 0;
    const move = ev => {
      dd = Math.round((RTL() ? x0 - ev.clientX : ev.clientX - x0) / px);   // RTL: السحب لليسار = تأخير
      if (resize) bar.style.width = Math.max(px, w0 + dd * px) + 'px';
      else bar.style.insetInlineStart = (right0 + dd * px) + 'px';
      bar.title = resize ? `المدة ${Math.max(1, r.dur + dd)} يوم` : `البداية ${S.fmtDate(r.baseStart + dd)}`;
    };
    const up = () => {
      document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
      if (!dd) return;
      const t = P.tasks[i];
      commit(() => {
        if (resize) { const ne = Math.max(r.start, r.end + dd); t.dur = R.cal.work(r.start, ne); }
        else t.start = S.fromDay(r.baseStart + dd);
      });
    };
    document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
  });

  /* ربط بالسحب: من دائرة نهاية الشريط الى شريط فقرة أخرى = علاقة FS */
  function dragLink(i, e) {
    const svg = $('#gantt .g-links'); const box = $('#gantt .g-body').getBoundingClientRect();
    const sx = e.clientX - box.left, sy = e.clientY - box.top;
    const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'path'); tmp.setAttribute('class', 'tmp'); svg.appendChild(tmp);
    let over = null;
    const move = ev => {
      tmp.setAttribute('d', `M${sx},${sy} L${ev.clientX - box.left},${ev.clientY - box.top}`);
      const t = document.elementFromPoint(ev.clientX, ev.clientY);
      const row = t && t.closest && t.closest('.g-row');
      const j = row ? +row.dataset.i : null;
      if (over) over.classList.remove('drop');
      over = j != null && j !== i && !R.rows[j].group ? $(`#gantt [data-bar="${j}"]`) : null;
      if (over) over.classList.add('drop');
    };
    const up = () => {
      document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
      tmp.remove();
      if (!over) return;
      const j = +over.dataset.bar; over.classList.remove('drop');
      addLink(i, j, 'FS', 0);
    };
    document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
  }
  function addLink(i, j, type, lag) {
    const from = P.tasks[i], to = P.tasks[j];
    if (!from || !to || from === to || R.rows[i].group || R.rows[j].group) return;
    if ((to.preds || []).some(l => l.id === from.id)) { toast('العلاقة موجودة'); return; }
    commit(() => { to.preds = (to.preds || []).concat([{ id: from.id, type, lag }]); });
    toast(`رُبطت ${R.rows[i].code} ← ${R.rows[j].code} (FS)`);
  }

  /* عمليات الفقرات */
  function blockEnd(i) { const lv = R.rows[i].level; let j = i + 1; while (j < P.tasks.length && R.rows[j].level > lv) j++; return j; }
  function newTask(level, from) {
    const f = from || {};
    return { id: nextId++, level, name: '', unit: '', qty: '', amount: '', start: f.start || P.startDate || '', dur: f.dur || 30, actual: '' };
  }
  const ops = {
    addTask() {
      commit(() => {
        let at = P.tasks.length, lv = 1, from = null;
        if (sel >= 0 && sel < P.tasks.length) {
          const r = R.rows[sel];
          if (r.group) { at = blockEnd(sel); lv = r.level + 1; }
          else { at = sel + 1; lv = r.level; from = { start: P.tasks[sel].start, dur: P.tasks[sel].dur }; }
        } else if (!P.tasks.length) lv = 0;
        else lv = Math.min(1, P.tasks.length ? R.rows[R.rows.length - 1].level : 0);
        P.tasks.splice(at, 0, newTask(lv, from)); sel = at;
      });
      focusName(sel);
    },
    addGroup() {
      commit(() => {
        const at = P.tasks.length;
        P.tasks.push({ id: nextId++, level: 0, name: '' }, newTask(1));
        sel = at;
      });
      focusName(sel);
    },
    indent() { if (sel < 1) return; commit(() => { const lv = R.rows[sel].level, prev = R.rows[sel - 1].level; if (lv <= prev) { const e = blockEnd(sel); for (let j = sel; j < e; j++) P.tasks[j].level = R.rows[j].level + 1; } }); },
    outdent() { if (sel < 0) return; commit(() => { if (R.rows[sel].level > 0) { const e = blockEnd(sel); for (let j = sel; j < e; j++) P.tasks[j].level = Math.max(0, R.rows[j].level - 1); } }); },
    up() {
      if (sel < 1) return;
      commit(() => {
        const lv = R.rows[sel].level, e = blockEnd(sel);
        let p = sel - 1; while (p > 0 && R.rows[p].level > lv) p--;
        if (R.rows[p].level < lv) return;
        const blk = P.tasks.splice(sel, e - sel); P.tasks.splice(p, 0, ...blk); sel = p;
      });
    },
    down() {
      if (sel < 0) return;
      commit(() => {
        const lv = R.rows[sel].level, e = blockEnd(sel);
        if (e >= P.tasks.length || R.rows[e].level < lv) return;
        const e2 = blockEnd(e);
        const blk = P.tasks.splice(e, e2 - e); P.tasks.splice(sel, 0, ...blk); sel = sel + blk.length;
      });
    },
    dup() {
      if (sel < 0) return;
      commit(() => { const e = blockEnd(sel); const blk = P.tasks.slice(sel, e).map(t => Object.assign({}, t, { id: nextId++ })); P.tasks.splice(e, 0, ...blk); sel = e; });
    },
    async del() {
      if (sel < 0) return;
      const r = R.rows[sel], e = blockEnd(sel);
      if (e - sel > 1 && await ask(`حذف المجموعة «${r.t.name || r.code}» مع ${e - sel - 1} فقرة تابعة لها؟`, ['حذف', 'إلغاء']) !== 0) return;
      commit(() => {
        const gone = new Set(P.tasks.slice(sel, e).map(t => t.id));
        P.tasks.splice(sel, e - sel); sel = Math.min(sel, P.tasks.length - 1);
        P.tasks.forEach(t => { if (t.preds) t.preds = t.preds.filter(l => !gone.has(l.id)); });
      });
    }
  };
  function focusName(i) { setTimeout(() => { const el = $(`#grid tr[data-i="${i}"] [data-k="name"]`); if (el) { el.focus(); el.scrollIntoView({ block: 'nearest' }); } }, 0); }

  /* --- التوقفات --- */
  function renderStops() {
    $('#stopsTbl tbody').innerHTML = P.stops.map((s, i) => {
      const a = S.toDay(s.from), b = S.toDay(s.to);
      const n = a != null && b != null && b >= a ? b - a + 1 : '';
      const ok = !!String(s.reason || '').trim(), pend = n !== '' && !ok;
      const badge = n === '' ? '' : ok ? '<span class="badge-ok" title="محتسب في المدة والجدول">معتمد</span>' : '<span class="badge-no" title="لا يُحتسب حتى يُذكر سبب التوقف">غير معتمد</span>';
      return `<tr data-i="${i}" class="${pend ? 'pend' : ''}"><td class="n">${i + 1}</td><td><input type="date" data-s="from" value="${esc(s.from)}"></td><td><input type="date" data-s="to" value="${esc(s.to)}"></td>` +
        `<td class="n">${n === '' ? '<span style="color:#c0392b">؟</span>' : n}</td><td><div style="display:flex;gap:5px;align-items:center"><input data-s="reason" class="req" value="${esc(s.reason)}" placeholder="مطلوب — اذكر سبب التوقف لكي يُعتمد (مثال: الظروف الجوية)">${badge}</div></td>` +
        `<td><input data-s="ref" value="${esc(s.ref)}" placeholder="العدد ... في ..."></td>` +
        `<td><button data-del-stop="${i}" class="danger">🗑</button></td></tr>`;
    }).join('') || '<tr><td colspan="7" class="n" style="padding:16px">لا توجد فترات توقف</td></tr>';
    const c = R.contract;
    $('#stopsSummary').innerHTML = `مجموع أيام التوقف: <b>${c.stopDays}</b> يوم — مدة العقد: <b>${esc(c.formula)}</b> — تاريخ الانتهاء: <b>${S.fmtDate(c.end)}</b>` +
      (R.stops.pending.length ? ` — <span style="color:#c0392b">⚠ ${R.stops.pending.length} فترة غير معتمدة: لا تُحتسب حتى يُذكر سبب التوقف</span>` : '') +
      (R.stops.list.length + R.stops.pending.length < P.stops.length ? ' — <span style="color:#c0392b">فترات ناقصة التاريخ أو مقلوبة لا تُحتسب</span>' : '');
  }
  $('#stopsTbl').addEventListener('change', e => {
    const el = e.target, k = el.dataset.s; if (!k) return;
    const i = +el.closest('tr').dataset.i;
    commit(() => { P.stops[i][k] = el.value; });
  });
  $('#stopsTbl').addEventListener('click', async e => {
    const b = e.target.closest('[data-del-stop]'); if (!b) return;
    if (await ask('حذف فترة التوقف؟', ['حذف', 'إلغاء']) === 0) commit(() => P.stops.splice(+b.dataset.delStop, 1));
  });

  /* --- المدد الإضافية --- */
  function renderExt() {
    const c = R.contract;
    let run = c.start != null ? c.endOrig : null;
    $('#extTbl tbody').innerHTML = P.extensions.map((x, i) => {
      if (run != null) run += S.num(x.days);
      return `<tr data-i="${i}"><td class="n">${i + 1}</td><td><input data-x="label" value="${esc(x.label)}" placeholder="${EN() ? 'EOT ' : 'أ.ت '}${i + 1}" style="width:110px"></td>` +
        `<td><input data-x="reason" value="${esc(x.reason)}" placeholder="أمر التغيير رقم (${i + 1}) / مدة إضافية بسبب ..."></td>` +
        `<td><input data-x="days" type="number" min="0" value="${esc(x.days)}" style="width:90px"></td>` +
        `<td><input data-x="ref" value="${esc(x.ref)}" placeholder="العدد ... في ..."></td><td class="n">${S.fmtDate(run)}</td>` +
        `<td><button data-del-ext="${i}" class="danger">🗑</button></td></tr>`;
    }).join('') || '<tr><td colspan="7" class="n" style="padding:16px">لا توجد مدد إضافية</td></tr>';
    $('#extSummary').innerHTML = `المدة الأصلية <b>${c.orig}</b> يوم تنتهي <b>${S.fmtDate(c.endOrig)}</b> — المدد الإضافية <b>${c.extDays}</b> يوم — التوقفات <b>${c.stopDays}</b> يوم<br>مدة العقد: <b>${esc(c.formula)}</b> — تاريخ الانتهاء: <b>${S.fmtDate(c.end)}</b>`;
  }
  $('#extTbl').addEventListener('change', e => {
    const el = e.target, k = el.dataset.x; if (!k) return;
    const i = +el.closest('tr').dataset.i;
    commit(() => { P.extensions[i][k] = k === 'days' ? (el.value === '' ? '' : +el.value) : el.value; });
  });
  $('#extTbl').addEventListener('click', async e => {
    const b = e.target.closest('[data-del-ext]'); if (!b) return;
    if (await ask('حذف المدة الإضافية؟', ['حذف', 'إلغاء']) === 0) commit(() => P.extensions.splice(+b.dataset.delExt, 1));
  });

  /* --- الإنجاز الفعلي --- */
  function renderActual() {
    const log = P.progressLog;
    $('#logTbl tbody').innerHTML = log.map((l, i) => {
      const d = S.toDay(l.date); const pl = d != null ? R.plannedAt(d) : null;
      const diff = pl != null && l.pct !== '' && l.pct != null ? (+l.pct - pl) : null;
      return `<tr data-i="${i}"><td class="n">${i + 1}</td><td><input type="date" data-l="date" value="${esc(l.date)}"></td>` +
        `<td><input data-l="pct" type="number" min="0" max="100" step="0.1" value="${esc(l.pct)}" style="width:110px"></td>` +
        `<td class="n">${pct(pl)}</td><td class="n" style="color:${diff != null && diff < 0 ? '#c0392b' : '#1f7a3f'}">${diff == null ? '' : (diff > 0 ? '+' : '') + diff.toFixed(1)}</td>` +
        `<td><input data-l="note" value="${esc(l.note)}"></td><td><button data-del-log="${i}" class="danger">🗑</button></td></tr>`;
    }).join('') || '<tr><td colspan="7" class="n" style="padding:16px">لا توجد مواقف مسجلة</td></tr>';
    const dv = R.actualStatus - (R.plannedStatus || 0);
    $('#actSummary').innerHTML = `تاريخ الموقف <b>${S.fmtDate(R.statusDay)}</b> — المخطط <b>${pct(R.plannedStatus)}%</b> — الفعلي المحسوب من الفقرات <b>${pct(R.actualStatus)}%</b> — الانحراف <b style="color:${dv < 0 ? '#c0392b' : '#1f7a3f'}">${dv > 0 ? '+' : ''}${dv.toFixed(1)}%</b>`;
  }
  $('#logTbl').addEventListener('change', e => {
    const el = e.target, k = el.dataset.l; if (!k) return;
    const i = +el.closest('tr').dataset.i;
    commit(() => { P.progressLog[i][k] = k === 'pct' ? (el.value === '' ? '' : +el.value) : el.value; P.progressLog.sort((a, b) => String(a.date).localeCompare(String(b.date))); });
  });
  $('#logTbl').addEventListener('click', async e => {
    const b = e.target.closest('[data-del-log]'); if (!b) return;
    if (await ask('حذف الموقف؟', ['حذف', 'إلغاء']) === 0) commit(() => P.progressLog.splice(+b.dataset.delLog, 1));
  });

  /* --- المنحني S (SVG) --- */
  const UNIT = {
    day: { per: 'اليومية', col: 'اليوم' }, week: { per: 'الأسبوعية', col: 'الأسبوع' },
    month: { per: 'الشهرية', col: 'الشهر' }, quarter: { per: 'الفصلية', col: 'الربع' }
  };
  /* المنحني S بحسب تقسيم الجدول: نقطة في نهاية كل فترة، وعمود للنسبة المخططة لكل فترة */
  function curveSVG(W, H, big, m, unit) {
    if (!m || !m.length) return '<div class="summary">أدخل الفقرات وتواريخها لرسم المنحني</div>';
    const padR = 60, padL = 24, padT = 34, padB = 66;
    const t0 = m[0].start, t1 = m[m.length - 1].end + 1;
    const X = d => W - padR - (d - t0) / (t1 - t0) * (W - padR - padL);
    const Y = v => H - padB - v / 100 * (H - padT - padB);
    const fs = big ? 13 : 11;
    const sp = (W - padR - padL) / m.length;                       // عرض الفترة بالبكسل
    const every = Math.max(1, Math.ceil(fs * 2.8 / sp));           // إظهار تسمية كل n فترة عند الازدحام
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Tahoma, Arial" direction="${RTL() ? 'rtl' : 'ltr'}">`;
    for (let v = 0; v <= 100; v += 20) s += `<line x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e8ee"/><text x="${W - padR + 8}" y="${Y(v) + 4}" font-size="${fs}" fill="#555" text-anchor="start">${v}%</text>`;
    for (const st of R.stops.merged) if (st.b >= t0 && st.a < t1) s += `<rect x="${X(Math.min(t1, st.b + 1))}" y="${padT}" width="${X(Math.max(t0, st.a)) - X(Math.min(t1, st.b + 1))}" height="${H - padT - padB}" fill="rgba(192,57,43,.12)"/>`;
    // أعمدة النسبة لكل فترة (تُكبَّر في التقسيم الدقيق ليُرى شكلها) + تسميات المحور
    const maxPct = Math.max(...m.map(x => x.pct), 0.0001);
    const bScale = (unit === 'day' || unit === 'week') && maxPct < 25 ? 25 / maxPct : 1;   // أعمدة الأيام والأسابيع صغيرة: تُكبَّر ليظهر توزيعها
    let lastTop = null;
    m.forEach((mo, k) => {
      const x1 = X(mo.end + 1), x2 = X(mo.start);
      const gap = sp > 8 ? 2 : 0;
      const bh = Math.max(0, mo.pct * bScale) / 100 * (H - padT - padB);
      s += `<rect x="${x1 + gap}" y="${Y(0) - bh}" width="${Math.max(0.6, x2 - x1 - gap * 2)}" height="${bh}" fill="#cfe0f1"/>`;
      if (k % every === 0) {
        const cx = (x1 + x2) / 2;
        const showTop = unit === 'month' || unit === 'quarter' || mo.top !== lastTop;
        s += `<text x="${cx}" y="${H - padB + 16}" font-size="${fs}" fill="#333" text-anchor="middle">${esc(mo.label)}</text>`;
        if (showTop) s += `<text x="${cx}" y="${H - padB + 30}" font-size="${fs - 1}" fill="#777" text-anchor="middle">${esc(unit === 'month' || unit === 'quarter' ? mo.top : mo.top.split(' ')[0])}</text>`;
        lastTop = mo.top;
        s += `<line x1="${x1}" x2="${x1}" y1="${Y(0)}" y2="${Y(0) + 4}" stroke="#999"/>`;
      }
    });
    // المخطط التراكمي
    const c0 = m[0].cum - m[0].pct;
    const pts = [[X(t0), Y(c0)]].concat(m.map(mo => [X(mo.end + 1), Y(mo.cum)]));
    s += `<polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#2e75b6" stroke-width="2.5"/>`;
    if (sp >= 7) pts.forEach(p => { s += `<circle cx="${p[0]}" cy="${p[1]}" r="${sp >= 14 ? 3.5 : 2.2}" fill="#fff" stroke="#2e75b6" stroke-width="${sp >= 14 ? 2 : 1.4}"/>`; });
    if (big) m.forEach((mo, k) => { if (sp >= 30 || (k % every === every - 1 && sp * every >= 30)) s += `<text x="${X(mo.end + 1)}" y="${Y(mo.cum) - 8}" font-size="${fs - 2}" fill="#2e75b6" text-anchor="middle">${mo.cum.toFixed(1)}</text>`; });
    // الفعلي (ضمن مدى المنحني)
    const lg = P.progressLog.filter(l => S.toDay(l.date) != null && l.pct !== '' && l.pct != null).map(l => [S.toDay(l.date), +l.pct]).sort((a, b) => a[0] - b[0]);
    const lgIn = lg.filter(([d]) => d >= t0 - 1 && d < t1);
    if (lgIn.length) {
      const ap = (R.projStart != null && t0 <= R.projStart ? [[X(t0), Y(0)]] : []).concat(lgIn.map(([d, v]) => [X(d + 1), Y(v)]));
      s += `<polyline points="${ap.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#2f9e44" stroke-width="2.5"/>`;
      lgIn.forEach(([d, v]) => { s += `<rect x="${X(d + 1) - 3.5}" y="${Y(v) - 3.5}" width="7" height="7" fill="#2f9e44"/>`; });
    }
    if (R.statusDay != null && R.statusDay >= t0 && R.statusDay < t1) {
      const xs = X(R.statusDay + 1);
      s += `<line x1="${xs}" x2="${xs}" y1="${padT - 6}" y2="${Y(0)}" stroke="#c0392b" stroke-dasharray="5,4" stroke-width="1.5"/>`;
      const txt = `تاريخ الموقف ${S.fmtDate(R.statusDay)} — المخطط ${pct(R.plannedStatus)}%` + (lg.length || R.actualStatus ? ` — الفعلي ${pct(lg.length && lg[lg.length - 1][0] === R.statusDay ? lg[lg.length - 1][1] : R.actualStatus)}%` : '');
      s += `<text x="${xs - 6}" y="${padT - 12}" font-size="${fs + 1}" fill="#333" text-anchor="${xs < W / 2 ? 'end' : 'start'}">${esc(txt)}</text>`;
    }
    // مفتاح
    const ky = H - 10;
    const items = [['line', '#2e75b6', 'المخطط التراكمي'], ['rect', '#cfe0f1', `النسبة ${UNIT[unit].per}${bScale > 1.001 ? ' (مكبّرة ×' + (+bScale.toFixed(1)) + ')' : ''}`]];
    if (lgIn.length) items.push(['line', '#2f9e44', 'الفعلي']);
    if (R.stops.merged.length) items.push(['rect', 'rgba(192,57,43,.25)', 'توقف']);
    // العناصر متتالية من بداية السطر، والمسافة بحسب طول النص بعد الترجمة
    let cx = W - padR;
    s += `<g font-size="${fs}">`;
    for (const [k, col, txt] of items) {
      if (k === 'line') s += `<line x1="${cx}" x2="${cx - 26}" y1="${ky - 4}" y2="${ky - 4}" stroke="${col}" stroke-width="2.5"/>`;
      else s += `<rect x="${cx - 22}" y="${ky - 9}" width="18" height="10" fill="${col}"/>`;
      s += `<text x="${cx - 32}" y="${ky}" text-anchor="start">${esc(txt)}</text>`;
      cx -= 32 + I18N.tr(txt).length * fs * 0.56 + 26;
    }
    s += '</g></svg>';
    return RTL() ? s : mirrorSVG(s, W);
  }
  /* المنحني مرسوم والزمن من اليمين الى اليسار؛ في الإنجليزية تُعكس الإحداثيات الأفقية (النصوص لا تنعكس) */
  function mirrorSVG(svg, W) {
    const f = v => (W - parseFloat(v)).toFixed(1);
    return svg.replace(/<rect\b[^>]*>/g, t => {
      const x = /\sx="([-\d.]+)"/.exec(t), w = /\swidth="([-\d.]+)"/.exec(t);
      return x && w ? t.replace(/\sx="[-\d.]+"/, ` x="${(W - parseFloat(x[1]) - parseFloat(w[1])).toFixed(1)}"`) : t;
    }).replace(/<(?!rect)[^>]*>/g, t => t
      .replace(/\s(x|x1|x2|cx)="([-\d.]+)"/g, (_, a, v) => ` ${a}="${f(v)}"`)
      .replace(/\spoints="([^"]*)"/, (_, pts) => ` points="${pts.split(' ').map(p => { const [x, y] = p.split(','); return f(x) + ',' + y; }).join(' ')}"`));
  }
  function curvePeriods(unit) { return R.projStart == null ? [] : R.periods(R.projStart, R.projEnd, unit); }
  function renderCurve() {
    const box = $('#curveBox');
    const unit = $('#curveScale').value;
    const m = curvePeriods(unit);
    const W = Math.max(900, box.clientWidth - 4), H = Math.max(460, Math.min(640, window.innerHeight - 300));
    box.innerHTML = curveSVG(W, H, true, m, unit) + periodTable(m, unit);
  }
  /* جدول النسب لكل فترة، مقسّم الى أجزاء متتالية حتى لا يتجاوز عرض الصفحة */
  function periodTable(m, unit, perRow) {
    if (!m || !m.length) return '';
    const base = R.base, n = perRow || (unit === 'day' ? 31 : 24), dg = unit === 'day' ? 2 : 1;
    let out = '';
    for (let i = 0; i < m.length; i += n) {
      const ch = m.slice(i, i + n);
      out += `<table class="rp ptab" style="margin-top:8px;background:#fff"><tr><th style="width:110px">${UNIT[unit].col}</th>${ch.map(x => `<th class="mh">${esc(x.label)}<br>${esc(unit === 'day' || unit === 'week' ? x.top.split(' ')[0] + ' ' + String(x.y).slice(2) : x.top)}</th>`).join('')}${n > ch.length && i ? `<th colspan="${n - ch.length}" style="background:#fff;border:none"></th>` : ''}</tr>` +
        `<tr><td><b>النسبة ${UNIT[unit].per} %</b></td>${ch.map(x => `<td class="c">${x.pct.toFixed(dg)}</td>`).join('')}</tr>` +
        `<tr><td><b>التراكمية %</b></td>${ch.map(x => `<td class="c"><b>${x.cum.toFixed(1)}</b></td>`).join('')}</tr>` +
        (base ? `<tr><td><b>مليون ${esc(CUR().sym)}</b></td>${ch.map(x => `<td class="c">${S.money(x.cum / 100 * base / 1e6)}</td>`).join('')}</tr>` : '') + '</table>';
    }
    return out;
  }

  /* --- التقرير --- */
  function autoNotes() {
    const c = R.contract, out = [];
    if (EN()) {
      if (c.start != null) {
        let s = `Durations are in calendar days: original duration ${c.orig} days ending ${S.fmtDate(c.endOrig)}`;
        let run = c.endOrig;
        P.extensions.forEach((x, i) => { if (!S.num(x.days)) return; run += S.num(x.days); s += `; ${x.reason || x.label || 'extension ' + (i + 1)}${x.ref ? ' ' + x.ref : ''}: ${S.num(x.days)} days until ${S.fmtDate(run)}`; });
        out.push(s + '.');
      }
      if (R.stops.list.length) {
        const st = P.stops.filter(x => S.toDay(x.from) != null && S.toDay(x.to) != null && String(x.reason || '').trim()).map(x => `from ${S.fmtDate(S.toDay(x.from))} to ${S.fmtDate(S.toDay(x.to))} (${S.toDay(x.to) - S.toDay(x.from) + 1} days${x.reason ? ' — ' + x.reason : ''}${x.ref ? ' — ' + x.ref : ''})`);
        out.push(`Suspension periods: ${st.join('; ')}. A suspension stops all work; later activities were shifted by its days, which were added to the contract duration (${c.stopDays} days), giving a completion date of ${S.fmtDate(c.end)}.`);
      }
      return out;
    }
    if (c.start != null) {
      let s = `احتُسبت المدد بالأيام التقويمية: المدة الأصلية ${c.orig} يوماً تنتهي ${S.fmtDate(c.endOrig)}`;
      let run = c.endOrig;
      P.extensions.forEach((x, i) => { if (!S.num(x.days)) return; run += S.num(x.days); s += `، و${x.reason || x.label || 'مدة إضافية ' + (i + 1)}${x.ref ? ' ' + x.ref : ''} بمدة ${S.num(x.days)} يوماً لغاية ${S.fmtDate(run)}`; });
      out.push(s + '.');
    }
    if (R.stops.list.length) {
      const st = P.stops.filter(x => S.toDay(x.from) != null && S.toDay(x.to) != null && String(x.reason || '').trim()).map(x => `من ${S.fmtDate(S.toDay(x.from))} الى ${S.fmtDate(S.toDay(x.to))} (${S.toDay(x.to) - S.toDay(x.from) + 1} يوماً${x.reason ? ' — ' + x.reason : ''}${x.ref ? ' — ' + x.ref : ''})`);
      out.push(`فترات التوقف: ${st.join('؛ ')}. التوقف قاطع لكل الأعمال، وزحفت الفقرات اللاحقة بعدد أيامه، وأُضيفت أيامه الى مدة العقد (${c.stopDays} يوماً) ليصبح تاريخ الانتهاء ${S.fmtDate(c.end)}.`);
    }
    return out;
  }
  function renderReport() {
    const paper = $('#paper').value, showAmt = $('#repAmounts').checked, showAct = $('#repActual').checked, showCurve = $('#repCurve').checked;
    const small = $('#repFont').checked || paper === 'A4';
    // تقسيم أعمدة المخطط في التقرير + نطاق اختياري (من/الى)
    const unit = $('#repScale').value;
    const rf = S.toDay($('#repFrom').value), rt = S.toDay($('#repTo').value);
    const ra = rf != null ? rf : R.projStart, rb = rt != null ? rt : R.projEnd;
    const ranged = rf != null || rt != null;
    let T = R.projStart == null || rb < ra ? [] : R.periods(ra, rb, unit);
    const MAXC = paper === 'A4' ? 120 : 180;
    $('#repWarn').textContent = T.length > MAXC ? `⚠ ${T.length} عموداً كثيرة على الورقة — اختر تقسيماً أكبر أو حدّد نطاقاً (من/الى)؛ يُطبع أول ${MAXC}` : '';
    if (T.length > MAXC) T = T.slice(0, MAXC);
    const n = T.length || 1;
    const inRange = r => r.start != null && T.length && r.end >= T[0].start && r.start <= T[T.length - 1].end;
    const t0 = T.length ? T[0].start : 0;
    const pos = d => { // موقع التاريخ ضمن أعمدة الأشهر المتساوية (0..1)
      if (!T.length) return 0;
      if (d <= T[0].start) return 0;
      for (let k = 0; k < T.length; k++) { const mo = T[k]; if (d <= mo.end) return (k + (d - mo.start) / mo.days) / n; }
      return 1;
    };
    const c = R.contract;
    // عرض الأعمدة
    const dataCols = [['ت', 3], ['الفقرة', 0], ['الوحدة', 3.2], ['الكمية', 4.2]];
    if (showAmt) dataCols.push([`المبلغ (${CUR().sym})`, 6.6], ['الوزن', 3.6]);
    dataCols.push(['البداية', 5.2], ['النهاية', 5.2], ['المدة', 2.8]);
    const showPred = $('#repPred').checked && R.links.length > 0, showCrit = $('#repCrit').checked && R.links.length > 0;
    if (showPred) dataCols.push(['السابقة', 5]);
    const showCons = $('#repCons') && $('#repCons').checked && R.rows.some(r => r.cons);
    if (showCons) dataCols.push(['القيد', 6.4]);
    if (showAct) dataCols.push(['المنجز %', 3.4]);
    const ganttPct = paper === 'A4' ? 38 : 44;
    const fixed = dataCols.reduce((a, x) => a + x[1], 0);
    dataCols[1][1] = Math.max(12, 100 - ganttPct - fixed);
    const mW = (100 - dataCols.reduce((a, x) => a + x[1], 0)) / n;
    const colg = '<colgroup>' + dataCols.map(x => `<col style="width:${x[1]}%">`).join('') + T.map(() => `<col style="width:${mW}%">`).join('') + '</colgroup>';
    const tops = [];
    for (const p of T) { const l = tops[tops.length - 1]; if (l && l.top === p.top) l.n++; else tops.push({ top: p.top, n: 1 }); }
    const vert = n > 45 ? ' vt' : '';
    const head = `<thead><tr>${dataCols.map(x => `<th rowspan="2">${x[0]}</th>`).join('')}${tops.map(t => `<th class="mh" colspan="${t.n}">${t.n * mW > 2.2 ? esc(t.top) : ''}</th>`).join('')}</tr>` +
      `<tr>${T.map(p => `<th class="mh${vert}">${esc(p.label)}</th>`).join('')}</tr></thead>`;
    const grid = T.map((_, k) => `<div class="vg" style="inset-inline-start:${(k / n) * 100}%"></div>`).join('');
    const stopsH = R.stops.merged.map(s => `<div class="rs" style="inset-inline-start:${pos(s.a) * 100}%;width:${(pos(s.b + 1) - pos(s.a)) * 100}%"></div>`).join('');
    const statusL = R.statusDay != null && T.length ? `<div class="rl" style="inset-inline-start:${pos(R.statusDay + 1) * 100}%"></div>` : '';
    const onlyIn = ranged && $('#repOnlyIn').checked;
    const segIn = ([a, b]) => T.length && b >= T[0].start && a <= T[T.length - 1].end;
    const body = R.rows.filter(r => !onlyIn || inRange(r)).map(r => {
      const g = r.group, t = r.t;
      let cells = `<td class="c">${r.code}</td><td style="padding-inline-start:${3 + r.level * 8}px">${esc(t.name)}</td><td class="c">${g ? '' : esc(t.unit)}</td><td class="n">${g ? '' : esc(fmtNum(t.qty))}</td>`;
      if (showAmt) cells += `<td class="n">${r.amount ? S.money(r.amount) : ''}</td><td class="n">${(r.weight * 100).toFixed(2)}%</td>`;
      cells += `<td class="n">${S.fmtDate(r.start)}</td><td class="n">${S.fmtDate(r.end)}</td><td class="n">${r.start == null ? '' : r.milestone ? 0 : r.dur}</td>`;
      if (showPred) cells += `<td class="n">${g ? '' : esc(S.formatPreds(t.preds, id => codeOfId(id)))}</td>`;
      if (showCons) cells += `<td class="c" style="font-size:.85em">${g ? '' : esc(S.consText(t.cons))}</td>`;
      if (showAct) cells += `<td class="n">${g ? (r.weight ? pct(r.actual) : '') : (t.actual === '' || t.actual == null ? '' : t.actual)}</td>`;
      let bar = '';
      if (r.start != null && T.length) {
        const a = pos(r.start), b = pos(r.end + 1);
        if (g) bar = S.segments(r.start, r.end, R.stops.merged).filter(segIn).map(([sa, sb]) => { const pa = pos(sa), pb = pos(sb + 1); return `<div class="rb g" style="inset-inline-start:${pa * 100}%;width:${(pb - pa) * 100}%"></div>`; }).join('');
        else if (r.milestone) bar = inRange(r) ? `<div class="rm" style="inset-inline-start:${pos(r.start) * 100}%"></div>` : '';
        else {
          bar = S.segments(r.start, r.end, R.stops.merged).filter(segIn).map(([sa, sb]) => { const pa = pos(sa), pb = pos(sb + 1); return `<div class="rb ${r.amount ? '' : 'u'} ${showCrit && r.critical ? 'cr' : ''}" style="inset-inline-start:${pa * 100}%;width:${Math.max(0.15, (pb - pa) * 100)}%"></div>`; }).join('');
          if (showAct && S.num(t.actual) > 0 && inRange(r)) bar += `<div class="rb done" style="inset-inline-start:${a * 100}%;width:${(b - a) * S.num(t.actual)}%"></div>`;
        }
      }
      return `<tr class="${g ? 'g' : ''}">${cells}<td class="gc" colspan="${n}">${grid}${stopsH}${statusL}${bar}</td></tr>`;
    }).join('');
    const span = dataCols.length;
    const uName = { day: 'اليومية', week: 'الأسبوعية', month: 'الشهرية', quarter: 'الفصلية' }[unit];
    const dg = unit === 'day' ? 2 : 1;
    const foot = T.length ? `<tr class="tot"><td colspan="${span}">النسبة المخططة ${uName} %</td>${T.map(p => `<td class="${vert}">${p.pct.toFixed(dg)}</td>`).join('')}</tr>` +
      `<tr class="tot"><td colspan="${span}">النسبة المخططة التراكمية %</td>${T.map(p => `<td class="${vert}">${p.cum.toFixed(1)}</td>`).join('')}</tr>` : '';
    const org = [P.org1, P.org2, P.org3].filter(Boolean).map(esc).join('<br>');
    const header = sub => `<div class="rp-head"><div class="org">${org}</div><div class="ttl"><h1>${esc(sub || P.title || 'جدول تقدم العمل المخطط')}</h1><h2>${esc(P.name)}</h2></div>` +
      `<div class="meta"><div>${P.company ? 'الشركة المنفذة: ' + esc(P.company) + '<br>' : ''}تاريخ المباشرة: ${S.fmtDate(c.start)}<br>تاريخ الانتهاء: ${S.fmtDate(c.end)}${P.engineer ? '<br>المهندس المقيم: ' + esc(P.engineer) : ''}</div></div></div>`;
    const strip = [`مدة العقد: <b>${esc(c.formula)}</b>`];
    if (S.num(P.contractAmount)) strip.push(`مبلغ العقد الأصلي: <b>${S.money(P.contractAmount)} ${esc(CUR().sym)}</b>`);
    if (S.num(P.revisedAmount)) strip.push(`${esc(P.revisedLabel || 'الكلفة بعد التغيير')}: <b>${S.money(P.revisedAmount)} ${esc(CUR().sym)}</b>`);
    if (P.contractNo) strip.push(`العقد: <b>${esc(P.contractNo)}</b>`);
    if (R.statusDay != null) strip.push(`تاريخ الموقف: <b>${S.fmtDate(R.statusDay)}</b>`, `نسبة الإنجاز المخططة حتى تاريخ الموقف: <b>${pct(R.plannedStatus)}%</b>`);
    if (showAct) strip.push(`نسبة الإنجاز الفعلية: <b>${pct(R.actualStatus)}%</b>`);
    if (c.stopDays) strip.push(`أيام التوقف: <b>${c.stopDays}</b>`);
    const legend = `<div class="legend"><b>الدليل:</b><span><i style="background:#2e75b6"></i>فقرة مسعّرة</span><span><i style="background:#9dc3e6"></i>نشاط غير مسعّر</span><span><i style="background:#1b2b3c"></i>مجموعة</span><span><i class="m"></i> حدث رئيسي</span><span><i style="background:#c0392b;width:2px;height:12px"></i>تاريخ الموقف</span>${R.stops.merged.length ? '<span><i style="background:rgba(192,57,43,.25)"></i>توقف</span>' : ''}${showAct ? '<span><i style="background:#2f9e44;height:3px"></i>المنجز</span>' : ''}${showCrit ? '<span><i style="background:#d9534f"></i>مسار حرج</span>' : ''}</div>`;
    const sigs = sigHtml();
    let html = `<div class="page ${paper} ${small ? 'small' : ''}">${header()}<div class="rp-strip">${strip.map(x => `<span>${x}</span>`).join('')}</div>` +
      `<table class="rp">${colg}${head}<tbody>${body}${foot}</tbody></table>${legend}${showCurve ? '' : sigs}</div>`;
    if (showCurve) {
      const W = paper === 'A4' ? 1040 : 1500, H = paper === 'A4' ? 380 : 560;
      const notes = autoNotes().concat(String(P.notes || '').split('\n').map(x => x.trim()).filter(Boolean));
      const cm = R.projStart == null || rb < ra ? [] : R.periods(ra, rb, unit);   // المنحني يتبع تقسيم التقرير ونطاقه
      const rng = ranged ? ` (${S.fmtDate(ra)} — ${S.fmtDate(rb)})` : '';
      html += `<div class="page ${paper} pbreak">${header('المنحني S — النسبة المخططة التراكمية ' + { day: 'يومياً', week: 'أسبوعياً', month: 'شهرياً', quarter: 'فصلياً' }[unit] + rng)}<div style="margin-top:10px;text-align:center">${curveSVG(W, H, true, cm, unit)}</div>${periodTable(cm, unit, paper === 'A4' ? (unit === 'day' ? 24 : 18) : undefined)}` +
        (notes.length ? `<div class="notes"><b>ملاحظات:</b><ol>${notes.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>` : '') + sigs + '</div>';
    }
    $('#report').innerHTML = html;
  }
  ['#repScale', '#repFrom', '#repTo', '#repOnlyIn', '#paper', '#repAmounts', '#repActual', '#repPred', '#repCrit', '#repCurve', '#repFont'].forEach(s => $(s).addEventListener('change', () => renderReport()));

  /* ---------- الملفات ---------- */
  async function ask(message, buttons, detail) {
    message = I18N.tr(message); buttons = (buttons || []).map(I18N.tr); detail = I18N.tr(detail);
    if (api.ask) return api.ask({ message, buttons, detail });
    return confirm(message) ? 0 : buttons.length - 1;
  }
  async function guard() {
    if (!dirty) return true;
    const r = await ask('هل تريد حفظ التغييرات على المشروع الحالي؟', ['حفظ', 'عدم الحفظ', 'إلغاء']);
    if (r === 2) return false;
    if (r === 0) return save(false);
    return true;
  }
  async function save(as) {
    const r = await api.save({ path: filePath, data: P, as, suggest: P.name || 'جدول تقدم العمل' });
    if (!r) return false;
    if (r.error) { await ask(r.error, ['موافق']); return false; }
    if (r.savedBy) { P.savedBy = r.savedBy; renderStatus(); }
    filePath = r.path; setDirty(false); toast('✔ تم الحفظ'); return true;
  }
  async function openFile(f) {
    if (!(await guard())) return;
    const r = await api.open(f);
    if (!r) return;
    if (r.error) { await ask(r.error, ['موافق']); return; }
    if (!r.data || !Array.isArray(r.data.tasks)) { await ask('الملف ليس جدول تقدم عمل صالحاً', ['موافق']); return; }
    load(r.data, r.path); toast('تم فتح ' + r.path.split(/[\\/]/).pop());
  }
  async function showRecent() {
    const info = await api.info();
    const m = $('#recentMenu');
    m.innerHTML = info.recent.length ? info.recent.map(f => `<div data-recent="${esc(f)}" title="${esc(f)}">${esc(f)}</div>`).join('') : '<div style="direction:rtl">لا توجد ملفات حديثة</div>';
    m.classList.toggle('on');
  }
  document.addEventListener('click', e => {
    const rc = e.target.closest('[data-recent]');
    if (rc) { $('#recentMenu').classList.remove('on'); openFile(rc.dataset.recent); return; }
    if (!e.target.closest('.dd')) { $('#recentMenu').classList.remove('on'); $('#userMenu').classList.remove('on'); }
  });

  /* ---------- Excel ---------- */
  // عناوين الأعمدة بالعربية والإنجليزية (ملفات البرنامج بالإنجليزية وملفات MS Project/Primavera المصدّرة)
  const HEAD = {
    code: /^(ت|التسلسل|تسلسل|رقم الفقرة|الرقم|#|no\.?|s\.?\s?no\.?|item no\.?|wbs|id)$/i,
    name: /((الفقرة|البند|الوصف|الفعالية|النشاط|اسم الفقرة|تفاصيل)|^(activity|activity name|description|item|task|task name|name)$)/i,
    unit: /^(الوحدة|unit$)/i, qty: /^(الكمية|quantity|qty)/i,
    amount: /((المبلغ|الكلفة|المبلغ الكلي|القيمة)|^(amount|cost|value|total cost))/i, price: /((سعر الوحدة|السعر|الفئة)|^(unit price|rate|price))/i,
    start: /((البداية|بداية|تاريخ البدء|من تاريخ)|^start)/i, dur: /^(المدة|مدة|duration)/i, end: /((النهاية|نهاية|الى تاريخ|تاريخ الانتهاء)|^(finish|end))/i,
    actual: /((المنجز|الإنجاز الفعلي|نسبة الانجاز)|complete|progress)/i, preds: /(السابقة|الفقرات السابقة|Predecessors?)/i, cons: /^(القيد|قيد التاريخ|Constraint)/i
  };
  function cellDate(v) {
    if (v == null || v === '') return '';
    if (typeof v === 'object' && v.date) { const d = new Date(v.date); return S.fromDay(Math.round((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000)); }
    if (typeof v === 'number' && v > 20000 && v < 80000) return S.fromDay(Math.round(v) - 25569);
    const d = S.toDay(String(v).trim()); return d == null ? '' : S.fromDay(d);
  }
  function parseSheet(rows) {
    let hi = -1, map = {};
    for (let i = 0; i < Math.min(rows.length, 30); i++) {
      const m = {};
      rows[i].forEach((c, j) => {
        const s = String(c || '').replace(/\s+/g, ' ').trim(); if (!s) return;
        for (const k of Object.keys(HEAD)) if (m[k] == null && HEAD[k].test(s)) { if (k === 'amount' && HEAD.price.test(s)) continue; m[k] = j; break; }
      });
      if (m.name != null && Object.keys(m).length >= 2) { hi = i; map = m; break; }
    }
    if (hi < 0) return null;
    const out = [];
    const codes = [];
    for (let i = hi + 1; i < rows.length; i++) {
      const r = rows[i]; const g = k => (map[k] == null ? '' : r[map[k]]);
      const name = String(g('name') || '').trim(); if (!name) continue;
      if (/^(المجموع|الإجمالي|المجموع الكلي|النسبة المخططة)/.test(name)) continue;
      const code = String(g('code') || '').trim();
      const qty = S.num(g('qty')); let amount = S.num(g('amount'));
      if (!amount && map.price != null && qty) amount = qty * S.num(r[map.price]);
      const start = cellDate(g('start')); const end = cellDate(g('end'));
      let dur = g('dur') === '' ? '' : Math.round(S.num(g('dur')));
      if (dur === '' && start && end) dur = S.toDay(end) - S.toDay(start) + 1;
      codes.push(code);
      out.push({ code, name, unit: String(g('unit') || '').trim(), qty: qty || '', amount: amount || '', start, dur: dur === '' ? 30 : dur, actual: g('actual') === '' ? '' : S.num(g('actual')), predText: String(g('preds') || '').trim(), consText: map.cons == null ? '' : String(g('cons') || '').trim() });
    }
    const dotted = codes.some(c => /^\d+(\.\d+)+$/.test(c));
    out.forEach(t => {
      t.level = dotted ? (/^\d+(\.\d+)*$/.test(t.code) ? t.code.split('.').length - 1 : 1) : 0;
      delete t.code; t.id = nextId++;
    });
    // المجموعة لا تحمل بيانات خاصة بها
    return out;
  }
  /* ---------- ملف الإدخال (Excel) يغذي كل الحقول ---------- */
  const INFO = [
    ['name', ['اسم المشروع', 'المشروع']], ['company', ['الشركة المنفذة', 'الشركة', 'المقاول']], ['engineer', ['المهندس المقيم']],
    ['companyRep', ['ممثل الشركة المنفذة', 'ممثل الشركة']], ['committeeHead', ['رئيس لجنة المتابعة']], ['contractNo', ['رقم العقد', 'رقم العقد / تاريخه', 'رقم العقد وتاريخه']],
    ['org1', ['الترويسة 1', 'الترويسة1']], ['org2', ['الترويسة 2', 'الترويسة2']], ['org3', ['الترويسة 3', 'الترويسة3']], ['title', ['عنوان الجدول']],
    ['startDate', ['تاريخ المباشرة', 'المباشرة'], 'date'], ['duration', ['مدة العقد (يوم)', 'مدة العقد الأصلية', 'مدة العقد', 'المدة الأصلية'], 'num'],
    ['contractAmount', ['مبلغ العقد الأصلي', 'مبلغ العقد'], 'num'], ['revisedAmount', ['الكلفة بعد التغيير', 'الكلفة المعدلة', 'كلفة المشروع بعد التغيير'], 'num'],
    ['revisedLabel', ['وصف الكلفة المعدلة']], ['statusDate', ['تاريخ الموقف'], 'date'], ['notes', ['ملاحظات', 'الملاحظات']],
    ['country', ['الدولة'], 'country'], ['currency', ['العملة'], 'cur']
  ];
  const nrm = v => String(v == null ? '' : v).replace(/[:：]\s*$/, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const cellTxt = v => (v && typeof v === 'object' && v.date ? S.fmtDate(S.toDay(cellDate(v))) : String(v == null ? '' : v).trim());
  /* صفوف «اسم الحقل | القيمة» في أي ورقة */
  function readInfo(sheets) {
    const out = {};
    for (const sh of sheets) for (const row of sh.rows) {
      const k = nrm(row[0]); if (!k) continue;
      const f = INFO.find(x => x[1].some(l => nrm(l) === k || nrm(I18N.en(l)) === k)); if (!f || out[f[0]] != null) continue;
      const v = row[1];
      if (v === '' || v == null) continue;
      if (f[2] === 'country') { const t = nrm(v), c = I18N.COUNTRIES.find(c => [c.id, c.ar, c.en].some(x => nrm(x) === t)); if (c) out.country = c.id; continue; }
      if (f[2] === 'cur') { const t = cellTxt(v).toUpperCase().split(/[\s—-]/)[0]; if (I18N.CURRENCIES.some(c => c.code === t)) out.currency = t; continue; }
      out[f[0]] = f[2] === 'date' ? cellDate(v) : f[2] === 'num' ? S.num(v) : cellTxt(v);
      if (f[2] === 'date' && !out[f[0]]) delete out[f[0]];
    }
    return out;
  }
  /* جدول بصف عناوين معروف: يقرأ الصفوف تحته حتى أول صف فارغ */
  function readTable(sheets, test, cols) {
    for (const sh of sheets) {
      for (let i = 0; i < sh.rows.length; i++) {
        const hdr = sh.rows[i].map(nrm);
        if (!test(hdr)) continue;
        const idx = {}; for (const [k, re] of Object.entries(cols)) idx[k] = hdr.findIndex(h => re.test(h));
        const out = [];
        for (let j = i + 1; j < sh.rows.length; j++) {
          const r = sh.rows[j]; if (!r.some(v => String(v).trim() !== '')) break;
          const o = {}; for (const k of Object.keys(cols)) o[k] = idx[k] < 0 ? '' : r[idx[k]];
          out.push(o);
        }
        return out;
      }
    }
    return null;
  }
  function readStops(sheets) {
    const FROM = /^(من( تاريخ)?|from( date)?)$/, TO = /^(الي( تاريخ)?|to( date)?)$/, WHY = /^(السبب|reason)/;
    const t = readTable(sheets, h => h.some(x => FROM.test(x)) && h.some(x => TO.test(x)) && h.some(x => WHY.test(x)) && !h.some(x => /^(الفقره|activity)$/.test(x)),
      { from: FROM, to: TO, reason: WHY, ref: /(الكتاب|رقم الكتاب|letter|ref)/ });
    return t && t.map(o => ({ from: cellDate(o.from), to: cellDate(o.to), reason: cellTxt(o.reason), ref: cellTxt(o.ref) })).filter(o => o.from && o.to);
  }
  function readExt(sheets) {
    const t = readTable(sheets, h => h.some(x => /^(المده|duration)/.test(x)) && h.some(x => /^(الرمز|النوع|code|type)/.test(x)) && !h.some(x => /^(الفقره|activity)$/.test(x)),
      { label: /^(الرمز|code)/, reason: /^(النوع|السبب|type|reason)/, days: /^(المده|duration)/, ref: /(الكتاب|رقم الكتاب|letter|ref)/ });
    return t && t.map(o => ({ label: cellTxt(o.label), reason: cellTxt(o.reason), days: S.num(o.days) || '', ref: cellTxt(o.ref) })).filter(o => o.days || o.label);
  }
  /* ---------- الجدول السريع الذكي ---------- */
  function quickPreview() {
    const leaves = S.structure(P.tasks).filter(r => !r.group && String(r.t.name || '').trim());
    const cnt = new Map(); let unk = 0, amt = 0;
    for (const r of leaves) {
      amt += S.num(r.t.amount);
      const cs = Logic.catsOf(r.t.name);
      if (!cs.length) unk++;
      for (const c of cs) cnt.set(c, (cnt.get(c) || 0) + 1);
    }
    const name = c => (EN() ? Logic.CATS[c][2] : Logic.CATS[c][1]);
    const tags = [...cnt].sort((a, b) => (Auto.PHASE[a[0]] || 0) - (Auto.PHASE[b[0]] || 0)).map(([c, n]) => `<span class="tg">${esc(name(c))} (${n})</span>`).join('');
    return { n: leaves.length, amt, html: leaves.length ? (EN()
      ? `<b>${leaves.length}</b> activities — total amount <b>${S.money(amt)} ${esc(CUR().sym)}</b><br>Recognized work types: ${tags || '—'}${unk ? `<br><span class="tg unk">${unk} unclassified</span> — placed with the activity before them in the list` : ''}`
      : `<b>${leaves.length}</b> فقرة — مجموع المبالغ <b>${S.money(amt)} ${esc(CUR().sym)}</b><br>أنواع الأعمال المتعرَّف عليها: ${tags || '—'}${unk ? `<br><span class="tg unk">${unk} فقرة غير مصنّفة</span> — توضع مع الفقرة التي قبلها في القائمة` : ''}`) : '' };
  }
  function quickDialog() {
    const pv = quickPreview();
    if (!pv.n) {
      ask('أدخل الفقرات أولاً', ['موافق'], 'اكتب وصف كل فقرة وكميتها ومبلغها في جدول الفقرات (أو استورد جدول الكميات بزر «📋 جدول الكميات»)، ثم اضغط «⚡ جدول سريع ذكي» ليقترح البرنامج البدايات والمدد والعلاقات.');
      return;
    }
    const dlg = $('#quickDlg');
    $('#q-start').value = P.startDate || S.fromDay(Math.floor(Date.now() / 86400000));
    $('#q-dur').value = S.num(P.duration) || 180;
    $('#q-amt').value = S.num(P.contractAmount) ? S.money(P.contractAmount) : '';
    $('#q-sum').innerHTML = pv.html;
    const had = P.tasks.some(t => (t.preds || []).length || t.cons);
    $('#q-warn').textContent = had ? 'تنبيه: ستُستبدل تواريخ البداية والمدد والعلاقات والقيود الحالية بالجدول المقترح (يمكن التراجع بـ Ctrl+Z).' : '';
    const close = () => { dlg.classList.remove('on'); dlg.onkeydown = null; };
    $('#q-cancel').onclick = close;
    $('#q-ok').onclick = () => {
      const start = $('#q-start').value, dur = Math.round(S.num($('#q-dur').value));
      if (!start || dur < 7) { toast('أدخل تاريخ المباشرة ومدة العقد (7 أيام على الأقل)'); return; }
      const amt = $('#q-amt').value.replace(/[^\d.]/g, '');
      close();
      quickBuild({ start, dur, amt: amt === '' ? null : +amt, ratio: +$('#q-ratio').value, overlap: $('#q-over').value });
    };
    dlg.onkeydown = e => { if (e.key === 'Escape') close(); };
    dlg.classList.add('on');
  }
  function quickBuild(o) {
    let res = null;
    commit(() => {
      P.startDate = o.start; P.duration = o.dur;
      if (o.amt != null) P.contractAmount = o.amt;
      res = Auto.plan(P, S, Logic, { ratio: o.ratio, overlap: o.overlap });
      if (res) P.tasks = res.tasks;
    }, { noAlert: true });
    if (!res) { toast('تعذّر إنشاء الجدول: تحقق من تاريخ المباشرة والفقرات'); return; }
    collapsed.clear();
    if (tab !== 'tasks') switchTab('tasks');
    const end = Math.max(...R.leaves.filter(r => r.start != null).map(r => r.end));
    toast(EN() ? `⚡ Proposed schedule: ${res.count} activities, ${R.links.length} links — works finish ${S.fmtDate(end)}. Review and adjust (Ctrl+Z to undo)` : `⚡ الجدول المقترح: ${res.count} فقرة و ${R.links.length} علاقة — تنتهي الأعمال ${S.fmtDate(end)}. راجعه وعدّل ما تريد (Ctrl+Z للتراجع)`, 7000);
  }
  /* استيراد جدول الكميات (BOQ): الأبواب مجموعات، والفقرات بوحداتها وكمياتها ومبالغها، ومسودة تواريخ متدرجة */
  async function importBoq(file) {
    const r = await api.xlsxImport(file);
    if (!r) return;
    if (r.error) { await ask(r.error, ['موافق']); return; }
    const b = BOQ.parse(r.sheets);
    const nI = b.items.filter(x => !x.heading).length, nG = b.items.filter(x => x.heading).length;
    if (!nI) {
      await ask('لم يُعثر في الملف على جدول كميات.', ['موافق'], 'يجب أن يحوي سطر عناوين فيه «وصف الفقرة» ومعه «الكمية» أو «سعر الوحدة» أو «المبلغ»، ويُفضّل «التسلسل» و«الوحدة». العناوين بالعربية أو الإنجليزية (Description, Unit, Qty, Rate, Amount). في Word يجب أن يكون الجدول جدولاً حقيقياً (إدراج ← جدول) وليس نصاً بمسافات.');
      return;
    }
    const head = EN() ? `Bill of quantities: ${nI} items${nG ? ' in ' + nG + ' sections' : ''} — total ${S.money(b.total)} ${CUR().sym}` : `جدول الكميات: ${nI} فقرة${nG ? ' في ' + nG + ' باب' : ''} — المجموع ${S.money(b.total)} ${CUR().sym}`;
    const detail = (EN() ? 'Activities, units, quantities and amounts are filled in (amount = quantity × unit rate when missing). Start dates and durations are a draft staggered over the contract duration in the order of the bill — adjust them or link the activities.' : 'تُملأ الفقرات والوحدات والكميات والمبالغ (المبلغ = الكمية × سعر الوحدة عند عدم وجوده). تواريخ البداية والمدد مسودة متدرجة على مدة العقد بترتيب الجدول — عدّلها أو اربط الفقرات بالعلاقات.') +
      (b.sheets.length > 1 ? (EN() ? '\nSheets: ' : '\nالأوراق: ') + b.sheets.join(EN() ? ', ' : '، ') : '') +
      (b.skipped.length ? (EN() ? '\nSkipped summary sheets: ' : '\nأوراق خلاصة لم تُستورد: ') + b.skipped.join(EN() ? ', ' : '، ') : '');
    const choice = file ? 0 : await ask(head, EN() ? ['Replace current activities', 'Append at the end', 'Cancel'] : ['استبدال الفقرات الحالية', 'إضافة في النهاية', 'إلغاء'], detail);
    if (choice === 2) return;
    const D = Math.max(7, +P.duration || 180), s0 = S.toDay(P.startDate) != null ? S.toDay(P.startDate) : Math.floor(Date.now() / 86400000);
    const dur = Math.max(7, Math.round(D * 0.35));
    let k = 0;
    const tasks = b.items.map(x => {
      if (x.heading) return { id: nextId++, level: x.level, name: x.name };
      const st = s0 + Math.floor((nI > 1 ? k / (nI - 1) : 0) * (D - dur)); k++;
      return { id: nextId++, level: x.level, name: x.name, unit: x.unit || '', qty: x.qty === '' ? '' : x.qty, amount: x.amount === '' ? '' : x.amount, start: S.fromDay(st), dur, actual: '' };
    });
    commit(() => {
      if (choice === 0) { P.tasks = tasks; if (!S.num(P.contractAmount)) P.contractAmount = Math.round(b.total * 1000) / 1000; }
      else P.tasks.push(...tasks);
    });
    collapsed.clear();
    if (tab !== 'tasks') switchTab('tasks');
    toast(EN() ? `✔ Imported ${nI} items from the bill of quantities` : `✔ استُوردت ${nI} فقرة من جدول الكميات`, 4500);
    if (!file && await ask(EN() ? 'Create a smart quick schedule from these items now?' : 'هل تريد إنشاء جدول تقدم عمل سريع ذكي من هذه الفقرات الآن؟', EN() ? ['⚡ Quick schedule', 'Later'] : ['⚡ جدول سريع ذكي', 'لاحقاً'],
      EN() ? 'The program proposes start dates, durations and links in engineering order within the contract duration.' : 'يقترح البرنامج البدايات والمدد والعلاقات بتسلسل هندسي ضمن مدة العقد.') === 0) quickDialog();
  }
  async function importXlsx(file) {
    const r = await api.xlsxImport(file);
    if (!r) return;
    if (r.error) { await ask(r.error, ['موافق']); return; }
    // ورقة «الفقرات» أولاً إن وُجدت
    const sheets = r.sheets.slice().sort((a, b) => (/الفقرات|activities/i.test(b.name) ? 1 : 0) - (/الفقرات|activities/i.test(a.name) ? 1 : 0));
    let tasks = null, sheet = null;
    for (const s of sheets) { tasks = parseSheet(s.rows); if (tasks && tasks.length) { sheet = s.name; break; } }
    const info = readInfo(r.sheets), stops = readStops(r.sheets), exts = readExt(r.sheets);
    const nInfo = Object.keys(info).length;
    if ((!tasks || !tasks.length) && !nInfo && !(stops && stops.length) && !(exts && exts.length)) {
      await ask('لم يُعثر في الملف على بيانات يمكن استيرادها.', ['موافق'], 'استعمل «📄 ملف الإدخال» لإنشاء قالب Excel بالأوراق: بيانات المشروع، الفقرات، التوقفات، المدد الإضافية، ثم املأه واستورده.');
      return;
    }
    const parts = [];
    if (tasks && tasks.length) parts.push(`${tasks.length} فقرة (ورقة «${sheet}»)`);
    if (nInfo) parts.push(`${nInfo} حقلاً من بيانات المشروع`);
    if (stops && stops.length) parts.push(`${stops.length} فترة توقف`);
    if (exts && exts.length) parts.push(`${exts.length} مدة إضافية`);
    const choice = file ? 0 : await ask('وُجد في الملف: ' + parts.join('، '), ['استيراد الكل (استبدال الحالي)', 'إضافة الفقرات فقط في النهاية', 'إلغاء'],
      'الاستيراد الكامل يستبدل الفقرات، ويملأ حقول بيانات المشروع الموجودة في الملف، ويستبدل التوقفات والمدد الإضافية إن وُجدت أوراقها.');
    if (choice === 2) return;
    const badCons = [];
    commit(() => {
      if (tasks && tasks.length) {
        if (choice === 0) P.tasks = tasks; else P.tasks.push(...tasks);
        // الفقرات السابقة بأرقامها كما في الملف: تُطابق ترقيم الفقرات المستوردة نفسها
        const st = S.structure(tasks);
        tasks.forEach((t, k) => {
          if (t.predText) t.preds = S.parsePreds(t.predText, c => { const x = st.find(y => y.code === c); return x && !x.group && x.i !== k ? tasks[x.i].id : null; }).preds;
          delete t.predText;
          if (t.consText) { const c = S.parseCons(t.consText); if (c) t.cons = c; else badCons.push((t.code || k + 1) + ': ' + t.consText); }
          delete t.consText;
        });
      }
      if (choice === 0) {
        Object.assign(P, info);
        if (stops && stops.length) P.stops = stops;
        if (exts && exts.length) P.extensions = exts;
      }
    });
    renderInfo();
    toast('تم الاستيراد: ' + parts.join('، '), 4000);
    if (badCons.length) setTimeout(() => toast('قيود لم تُفهم (اكتبها مثل «لا تبدأ قبل 01/03/2026»): ' + badCons.slice(0, 4).join(' · '), 7000), 4100);
  }
  /* قالب الإدخال: بيانات المشروع الحالي بالأوراق التي يقرؤها الاستيراد (يُملأ ويُعاد استيراده) */
  function inputSheets() {
    const v = k => (P[k] == null ? '' : P[k]);
    const info = [['الحقل', 'القيمة'],
      ['اسم المشروع', v('name')], ['الشركة المنفذة', v('company')], ['المهندس المقيم', v('engineer')], ['ممثل الشركة المنفذة', v('companyRep')],
      ['رئيس لجنة المتابعة', v('committeeHead')], ['رقم العقد', v('contractNo')], ['تاريخ المباشرة', S.fmtDate(S.toDay(P.startDate))], ['مدة العقد (يوم)', v('duration')],
      ['مبلغ العقد الأصلي', v('contractAmount')], ['الكلفة بعد التغيير', v('revisedAmount')], ['وصف الكلفة المعدلة', v('revisedLabel')], ['تاريخ الموقف', S.fmtDate(S.toDay(P.statusDate))],
      ['الدولة', EN() ? CTRY().en : CTRY().ar], ['العملة', P.currency || ''],
      ['الترويسة 1', v('org1')], ['الترويسة 2', v('org2')], ['الترويسة 3', v('org3')], ['عنوان الجدول', v('title')], ['ملاحظات', v('notes')],
      [], ['التواريخ يوم/شهر/سنة. المدد بالأيام التقويمية.']];
    const tasks = [['ت', 'الفقرة', 'الوحدة', 'الكمية', 'سعر الوحدة', 'المبلغ', 'البداية', 'المدة', 'الفقرات السابقة', 'القيد', 'المنجز %']].concat(R.rows.map(r => {
      const t = r.t;
      if (r.group) return [r.code, t.name || '', '', '', '', '', '', '', '', '', ''];
      const q = S.num(t.qty), a = S.num(t.amount);
      return [r.code, t.name || '', t.unit || '', q || '', q && a ? +(a / q).toFixed(3) : '', a || '', S.fmtDate(S.toDay(t.start)), t.dur === '' || t.dur == null ? '' : +t.dur,
        S.formatPreds(t.preds, id => codeOfId(id)), S.consText(t.cons), t.actual === '' || t.actual == null ? '' : +t.actual];
    }));
    tasks.push([], ['المجموعة: رقم بلا نقطة (1، 2…) وفقراتها 1.1، 1.2… — المبلغ أو (الكمية × سعر الوحدة) — الفقرات السابقة مثل 2.1 أو 2.1SS+5 أو 3.4FF-2'],
      [EN() ? 'Constraint: ' + Object.values(S.CONS_EN).join(' / ') + ' then the date, e.g. Start no earlier than 01/03/2026' : 'القيد: ' + Object.values(S.CONS).join(' / ') + ' ثم التاريخ، مثل: لا تبدأ قبل 01/03/2026']);
    const stops = [['من تاريخ', 'الى تاريخ', 'السبب', 'رقم الكتاب وتاريخه']].concat(P.stops.map(x => [S.fmtDate(S.toDay(x.from)), S.fmtDate(S.toDay(x.to)), x.reason || '', x.ref || '']));
    const ext = [['الرمز', 'النوع / السبب', 'المدة (يوم)', 'رقم الكتاب وتاريخه']].concat(P.extensions.map(x => [x.label || '', x.reason || '', S.num(x.days) || '', x.ref || '']));
    return trSheets([
      { name: 'بيانات المشروع', rows: info, cols: [24, 70] },
      { name: 'الفقرات', rows: tasks, cols: [7, 60, 9, 11, 13, 16, 12, 8, 18, 24, 9] },
      { name: 'التوقفات', rows: stops, cols: [14, 14, 40, 28] },
      { name: 'المدد الإضافية', rows: ext, cols: [12, 40, 12, 28] }
    ]);
  }
  /* في الوضع الإنجليزي تُترجم أسماء الأوراق والنصوص الثابتة */
  const trSheets = list => (EN() ? list.map(x => ({ ...x, name: I18N.tr(x.name), rows: x.rows.map(r => r.map(c => (typeof c === 'string' ? I18N.tr(c) : c))) })) : list);
  /* ---------- Excel مرسوم مثل ملف PDF: الجدول + المخطط الزمني بخلايا ملونة + المنحني S صورة ---------- */
  function svgPng(svg, W, H, scale) {
    scale = scale || 2;
    if (EN()) svg = svg.replace(/>([^<>]*[؀-ۿ][^<>]*)</g, (_, t) => '>' + I18N.tr(t) + '<');
    return new Promise(res => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(scale, scale); g.drawImage(img, 0, 0, W, H);
        res(c.toDataURL('image/png').split(',')[1]);
      };
      img.onerror = () => res(null);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  const XC = { blue: '#2e75b6', light: '#9dc3e6', group: '#1b2b3c', crit: '#d9534f', done: '#2f9e44', stop: '#f8d7d3', head: '#1f4e79', grpRow: '#dde9f6', tot: '#eef3f8', status: '#c0392b', line: '#b7c4d3' };
  function reportXlsx() {
    const unit = $('#repScale').value || 'month';
    const rf = S.toDay($('#repFrom').value), rt = S.toDay($('#repTo').value);
    const ra = rf != null ? rf : R.projStart, rb = rt != null ? rt : R.projEnd;
    let T = R.projStart == null || rb < ra ? [] : R.periods(ra, rb, unit);
    if (T.length > 400) T = T.slice(0, 400);
    const n = T.length, c = R.contract, sym = CUR().sym, dec = CUR().dec;
    const showAct = R.leaves.some(r => S.num(r.t.actual) > 0);
    const crit = R.links.length > 0;
    const dcols = [['ت', 6], ['الفقرة', 46], ['الوحدة', 7], ['الكمية', 10], [`المبلغ (${sym})`, 15], ['الوزن %', 8], ['البداية', 11], ['النهاية', 11], ['المدة', 6]];
    if (showAct) dcols.push(['المنجز %', 8]);
    const dc = dcols.length, NC = dc + n, last = NC - 1;
    const pw = unit === 'day' ? 2.6 : unit === 'week' ? 3.4 : unit === 'month' ? 5.2 : 7;
    const rows = [], merges = [], fmt = [], rowH = {};
    const put = (r, cc, v) => { while (rows.length <= r) rows.push([]); rows[r][cc] = v; };
    const merge = (r1, c1, r2, c2) => { if (r2 > r1 || c2 > c1) merges.push([r1, c1, r2, c2]); };
    const st = (r1, c1, r2, c2, s) => fmt.push([r1, c1, r2, c2, s]);
    // الترويسة
    const L = Math.max(last, 8);
    put(0, 0, P.title || 'جدول تقدم العمل المخطط'); merge(0, 0, 0, L); st(0, 0, 0, 0, { bold: 1, size: 16, h: 'center', color: XC.head }); rowH[0] = 26;
    put(1, 0, P.name || ''); merge(1, 0, 1, L); st(1, 0, 1, 0, { bold: 1, size: 13, h: 'center' }); rowH[1] = 22;
    const org = [P.org1, P.org2, P.org3].filter(Boolean).join(' — ');
    const meta = [P.company ? 'الشركة المنفذة: ' + P.company : '', 'تاريخ المباشرة: ' + S.fmtDate(c.start), 'تاريخ الانتهاء: ' + S.fmtDate(c.end), P.engineer ? 'المهندس المقيم: ' + P.engineer : ''].filter(Boolean);
    put(2, 0, org); merge(2, 0, 2, Math.min(dc - 1, L)); st(2, 0, 2, 0, { bold: 1, color: '#33475b' });
    if (L > dc) { put(2, dc, meta.join('   •   ')); merge(2, dc, 2, L); st(2, dc, 2, dc, { h: 'center' }); }
    else put(3, 0, meta.join('   •   '));
    const strip = ['مدة العقد: ' + c.formula];
    if (S.num(P.contractAmount)) strip.push('مبلغ العقد الأصلي: ' + S.money(P.contractAmount) + ' ' + sym);
    if (S.num(P.revisedAmount)) strip.push((P.revisedLabel || 'الكلفة بعد التغيير') + ': ' + S.money(P.revisedAmount) + ' ' + sym);
    if (R.statusDay != null) strip.push('تاريخ الموقف: ' + S.fmtDate(R.statusDay), 'نسبة الإنجاز المخططة حتى تاريخ الموقف: ' + pct(R.plannedStatus) + '%');
    if (showAct) strip.push('نسبة الإنجاز الفعلية: ' + pct(R.actualStatus) + '%');
    if (c.stopDays) strip.push('أيام التوقف: ' + c.stopDays);
    const sr = L > dc ? 3 : 4;
    put(sr, 0, strip.join('   •   ')); merge(sr, 0, sr, L); st(sr, 0, sr, 0, { h: 'center', fill: XC.tot, wrap: 1 }); rowH[sr] = 30;
    // عناوين الجدول
    const h1 = sr + 2, h2 = h1 + 1;
    dcols.forEach(([t], k) => { put(h1, k, t); merge(h1, k, h2, k); });
    const tops = [];
    T.forEach((p, k) => { const l = tops[tops.length - 1]; if (l && l.top === p.top) l.e = k; else tops.push({ top: p.top, s: k, e: k }); });
    tops.forEach(t => { put(h1, dc + t.s, t.top); merge(h1, dc + t.s, h1, dc + t.e); });
    T.forEach((p, k) => put(h2, dc + k, p.label));
    st(h1, 0, h2, last, { fill: XC.head, color: '#ffffff', bold: 1, h: 'center', wrap: 1, border: 1 });
    const rot = n > 30 || unit === 'day' || unit === 'week';
    if (rot) { st(h2, dc, h2, last, { rot: 90 }); rowH[h2] = unit === 'day' ? 26 : 40; }
    const sp = R.statusDay != null ? T.findIndex(p => R.statusDay >= p.start && R.statusDay <= p.end) : -1;
    if (sp >= 0) st(h2, dc + sp, h2, dc + sp, { fill: XC.status });
    // الصفوف
    let r = h2 + 1;
    const body0 = r;
    const stopCov = p => R.stops.merged.reduce((t, s) => t + Math.max(0, Math.min(s.b, p.end) - Math.max(s.a, p.start) + 1), 0);
    for (const row of R.rows) {
      const g = row.group, t = row.t;
      const v = [row.code, t.name || '', g ? '' : t.unit || '', g || t.qty === '' || t.qty == null ? '' : S.num(t.qty), row.amount || '', +(row.weight * 100).toFixed(2),
        S.fmtDate(row.start), S.fmtDate(row.end), row.start == null ? '' : row.milestone ? 0 : row.dur];
      if (showAct) v.push(g ? (row.weight ? +row.actual.toFixed(1) : '') : (t.actual === '' || t.actual == null ? '' : S.num(t.actual)));
      v.forEach((x, k) => put(r, k, x));
      st(r, 0, r, dc - 1, { border: 1 });
      st(r, 1, r, 1, { indent: Math.min(6, row.level * 2) });
      st(r, 3, r, 3, { nf: '#,##0.###' }); st(r, 4, r, 4, { nf: dec ? '#,##0.' + '0'.repeat(dec) : '#,##0' }); st(r, 5, r, 5, { nf: '0.00' });
      st(r, 0, r, 0, { h: 'center' }); st(r, 6, r, 8, { h: 'center' });
      if (g) st(r, 0, r, dc - 1, { fill: XC.grpRow, bold: 1 });
      if (n) {
        st(r, dc, r, last, { border: 1 });
        if (row.start != null) {
          const segs = S.segments(row.start, row.end, R.stops.merged);
          const doneEnd = !g && S.num(t.actual) > 0 ? row.start + (row.end - row.start + 1) * S.num(t.actual) / 100 : null;
          T.forEach((p, k) => {
            if (row.milestone) { if (row.start >= p.start && row.start <= p.end) { put(r, dc + k, '◆'); st(r, dc + k, r, dc + k, { color: '#c0392b', h: 'center', bold: 1 }); } return; }
            const cov = segs.reduce((s2, [a, b]) => s2 + Math.max(0, Math.min(b, p.end) - Math.max(a, p.start) + 1), 0);
            if (cov > 0) {
              const col = g ? XC.group : doneEnd != null && p.start < doneEnd ? XC.done : crit && row.critical ? XC.crit : row.amount ? XC.blue : XC.light;
              st(r, dc + k, r, dc + k, { fill: col });
            } else if (row.start <= p.end && row.end >= p.start && stopCov(p)) st(r, dc + k, r, dc + k, { fill: XC.stop });
          });
        }
      }
      r++;
    }
    // النسب لكل فترة
    const uName = { day: 'اليومية', week: 'الأسبوعية', month: 'الشهرية', quarter: 'الفصلية' }[unit];
    if (n) {
      put(r, 0, `النسبة المخططة ${uName} %`); merge(r, 0, r, dc - 1);
      T.forEach((p, k) => put(r, dc + k, +p.pct.toFixed(unit === 'day' ? 2 : 1)));
      put(r + 1, 0, 'النسبة المخططة التراكمية %'); merge(r + 1, 0, r + 1, dc - 1);
      T.forEach((p, k) => put(r + 1, dc + k, +p.cum.toFixed(1)));
      st(r, 0, r + 1, last, { fill: XC.tot, bold: 1, border: 1, h: 'center' });
      if (rot) { st(r, dc, r + 1, last, { rot: 90 }); rowH[r] = rowH[r + 1] = 34; }
      r += 2;
    }
    // الدليل
    r++;
    put(r, 1, 'الدليل:'); st(r, 1, r, 1, { bold: 1 }); r++;
    const leg = [[XC.blue, 'فقرة مسعّرة'], [XC.light, 'نشاط غير مسعّر'], [XC.group, 'مجموعة']];
    if (crit) leg.push([XC.crit, 'مسار حرج']);
    if (showAct) leg.push([XC.done, 'المنجز']);
    if (R.stops.merged.length) leg.push([XC.stop, 'توقف']);
    if (sp >= 0) leg.push([XC.status, 'تاريخ الموقف']);
    leg.forEach(([col, txt]) => { st(r, 0, r, 0, { fill: col, border: 1 }); put(r, 1, txt); r++; });
    put(r, 0, '◆'); st(r, 0, r, 0, { color: '#c0392b', h: 'center', bold: 1 }); put(r, 1, 'حدث رئيسي'); r += 2;
    // التواقيع
    const sig = signers().filter(g => g.role || g.name || g.pos);
    for (let k0 = 0; k0 < sig.length; k0 += 4) {   // حتى 4 تواقيع في كل صف
      const row = sig.slice(k0, k0 + 4), part = Math.max(1, Math.floor((L + 1) / row.length));
      row.forEach((g, k) => { const c1 = k * part, c2 = k === row.length - 1 ? L : (k + 1) * part - 1; put(r, c1, [g.role, g.name, g.pos].filter(Boolean).join('\n')); merge(r, c1, r, c2); st(r, c1, r, c1, { h: 'center', bold: 1, wrap: 1 }); });
      rowH[r] = 52; r += 2;
    }
    return {
      name: 'جدول التقدم', rows, merges, fmt, rowH, report: 1, print: 1, freeze: { r: h2 + 1, c: 2 },
      cols: dcols.map(x => x[1]).concat(T.map(() => pw)), body0
    };
  }
  async function curveXlsx() {
    const unit = $('#repScale').value || 'month';
    const rf = S.toDay($('#repFrom').value), rt = S.toDay($('#repTo').value);
    const ra = rf != null ? rf : R.projStart, rb = rt != null ? rt : R.projEnd;
    const m = R.projStart == null || rb < ra ? [] : R.periods(ra, rb, unit);
    if (!m.length) return null;
    const W = 1300, H = 520;
    const png = await svgPng(curveSVG(W, H, true, m, unit), W, H, 2);
    const rows = [], merges = [], fmt = [], rowH = {};
    const put = (r, c, v) => { while (rows.length <= r) rows.push([]); rows[r][c] = v; };
    const ttl = 'المنحني S — النسبة المخططة التراكمية ' + { day: 'يومياً', week: 'أسبوعياً', month: 'شهرياً', quarter: 'فصلياً' }[unit];
    put(0, 0, ttl); merges.push([0, 0, 0, 13]); fmt.push([0, 0, 0, 0, { bold: 1, size: 15, h: 'center', color: XC.head }]); rowH[0] = 24;
    put(1, 0, P.name || ''); merges.push([1, 0, 1, 13]); fmt.push([1, 0, 1, 0, { bold: 1, size: 12, h: 'center' }]);
    let r = 3 + Math.ceil(H / 20) + 2;   // تحت الصورة
    const sym = CUR().sym, base = R.base;
    const hdr = [UNIT[unit].col, 'من', 'الى', `النسبة ${UNIT[unit].per} %`, 'النسبة التراكمية %'].concat(base ? [`المبلغ التراكمي (${sym})`] : []);
    hdr.forEach((x, k) => put(r, k, x));
    fmt.push([r, 0, r, hdr.length - 1, { fill: XC.head, color: '#ffffff', bold: 1, h: 'center', wrap: 1, border: 1 }]); rowH[r] = 30;
    r++;
    const r0 = r;
    for (const p of m) {
      [p.label + (unit === 'month' || unit === 'quarter' ? ' ' + p.y : ''), S.fmtDate(p.start), S.fmtDate(p.end), +p.pct.toFixed(unit === 'day' ? 3 : 2), +p.cum.toFixed(2)].concat(base ? [Math.round(p.cum / 100 * base)] : []).forEach((x, k) => put(r, k, x));
      r++;
    }
    fmt.push([r0, 0, r - 1, hdr.length - 1, { border: 1, h: 'center' }]);
    if (base) fmt.push([r0, 5, r - 1, 5, { nf: '#,##0' }]);
    const notes = autoNotes().concat(String(P.notes || '').split('\n').map(x => x.trim()).filter(Boolean));
    if (notes.length) {
      r++; put(r, 0, 'ملاحظات:'); fmt.push([r, 0, r, 0, { bold: 1 }]); r++;
      notes.forEach((x, k) => { put(r, 0, (k + 1) + '. ' + x); merges.push([r, 0, r, 13]); fmt.push([r, 0, r, 0, { wrap: 1 }]); rowH[r] = x.length > 150 ? 32 : 18; r++; });
    }
    return { name: 'المنحني S', rows, merges, fmt, rowH, report: 1, print: 1, cols: [16, 12, 12, 14, 16, 22, 8, 8, 8, 8, 8, 8, 8, 8], images: png ? [{ png, r: 3, c: 0, w: W, h: H }] : [] };
  }
  async function excelBook() {
    const rep = trSheets([reportXlsx()])[0];
    const cur = await curveXlsx();
    return [rep].concat(cur ? trSheets([cur]) : [], exportSheets());
  }
  function exportSheets() {
    const c = R.contract;
    const info = [[P.org1 || ''], [P.title || 'جدول تقدم العمل'], [P.name || ''], ['الشركة المنفذة', P.company || ''], ['المهندس المقيم', P.engineer || ''],
      ['تاريخ المباشرة', S.fmtDate(c.start)], ['تاريخ الانتهاء', S.fmtDate(c.end)], ['مدة العقد', c.formula],
      ['تاريخ الموقف', S.fmtDate(R.statusDay)], ['النسبة المخططة %', R.plannedStatus == null ? '' : +R.plannedStatus.toFixed(2)], ['النسبة الفعلية %', +R.actualStatus.toFixed(2)], []];
    const hdr = ['ت', 'الفقرة', 'الوحدة', 'الكمية', `المبلغ (${CUR().sym})`, 'الوزن %', 'البداية', 'النهاية', 'المدة', 'الفقرات السابقة', 'القيد', 'الفائض', 'المنجز %'];
    const rows = R.rows.map(r => [r.code, (r.group ? '' : '   '.repeat(r.level)) + (r.t.name || ''), r.group ? '' : r.t.unit || '', r.group ? '' : (r.t.qty === '' ? '' : S.num(r.t.qty)),
      r.amount || '', +(r.weight * 100).toFixed(2), S.fmtDate(r.start), S.fmtDate(r.end), r.start == null ? '' : r.milestone ? 0 : r.dur, r.group ? '' : S.formatPreds(r.t.preds, id => codeOfId(id)), r.group ? '' : S.consText(r.t.cons), r.float == null ? '' : r.float, r.group ? +r.actual.toFixed(1) : (r.t.actual === '' ? '' : S.num(r.t.actual))]);
    const months = [['الشهر', 'السنة', 'النسبة الشهرية %', 'النسبة التراكمية %', `المبلغ التراكمي (${CUR().sym})`]].concat(R.months.map(m => [S.LOC.months[m.m], m.y, +m.pct.toFixed(2), +m.cum.toFixed(2), Math.round(m.cum / 100 * R.base)]));
    const dur = [['المدد الإضافية'], ['الرمز', 'النوع / السبب', 'المدة (يوم)', 'الكتاب']].concat(P.extensions.map(x => [x.label || '', x.reason || '', S.num(x.days), x.ref || '']))
      .concat([[], ['فترات التوقف'], ['من', 'الى', 'الأيام', 'السبب', 'الكتاب']])
      .concat(P.stops.map(s => { const a = S.toDay(s.from), b = S.toDay(s.to); return [S.fmtDate(a), S.fmtDate(b), a != null && b != null ? b - a + 1 : '', s.reason || '', s.ref || '']; }))
      .concat([[], ['مدة العقد', c.formula], ['تاريخ الانتهاء', S.fmtDate(c.end)]]);
    return trSheets([
      { name: 'الفقرات', rows: info.concat([hdr], rows), cols: [6, 60, 9, 11, 16, 9, 12, 12, 7, 18, 22, 8, 9], head: info.length },
      { name: 'النسب الشهرية', rows: months, cols: [12, 8, 16, 18, 22], head: 0 },
      ...(R.projStart != null ? ['week', 'day'].map(u => ({ name: u === 'week' ? 'النسب الأسبوعية' : 'النسب اليومية', cols: [12, 12, 16, 18],
        head: 0, rows: [['من', 'الى', 'النسبة %', 'النسبة التراكمية %']].concat(R.periods(R.projStart, R.projEnd, u).map(x => [S.fmtDate(x.start), S.fmtDate(x.end), +x.pct.toFixed(3), +x.cum.toFixed(2)])) })) : []),
      { name: 'المدد والتوقفات', rows: dur, cols: [14, 40, 12, 30, 24, 18] }
    ]);
  }

  /* ---------- الأوامر ---------- */
  async function act(a) {
    if (readOnly() && (RO_BLOCK.has(a) || ops[a])) { toast('👁 حسابك للمشاهدة فقط: لا يمكنه تعديل الجدول'); return; }
    if (a !== 'userMenu') $('#userMenu').classList.remove('on');
    switch (a) {
      case 'userMenu': $('#userMenu').classList.toggle('on'); $('#recentMenu').classList.remove('on'); break;
      case 'password': passDialog(); break;
      case 'help': if (api.help) api.help(); break;
      case 'users': usersDialog(); break;
      case 'logout': logout(); break;
      case 'lang': setLang(EN() ? 'ar' : 'en'); break;
      case 'new': if (await guard()) { const p = await newDialog(); if (p) { load(p, null); switchTab('info'); } } break;
      case 'addSig': editSigners(L => { L.push({ role: '', name: '', pos: '' }); }); setTimeout(() => { const el = $$('#sigTbl input[data-sg="role"]').pop(); if (el) el.focus(); }, 0); break;
      case 'addHol': commit(() => { cal().holidays.push({ date: '', to: '', name: '' }); }); setTimeout(() => { const el = $$('#holTbl input[data-h="date"]').pop(); if (el) el.focus(); }, 0); break;
      case 'offHol': addOfficial([+$('#holYear').value]); break;
      case 'clearHol': if (cal().holidays.length && await ask('حذف كل العطل من التقويم؟', ['حذف', 'إلغاء']) === 0) commit(() => { cal().holidays = []; }); break;
      case 'calDefault': {
        const d = JSON.parse(localStorage.getItem('psDefaults') || '{}');
        d.calendar = { on: !!cal().on, work: cal().work.slice() }; localStorage.setItem('psDefaults', JSON.stringify(d));
        toast('✔ حُفظت أيام العمل كإعداد افتراضي للمشاريع الجديدة'); break;
      }
      case 'checks': openChecks(); break;
      case 'open': openFile(); break;
      case 'recent': showRecent(); break;
      case 'save': save(false); break;
      case 'saveAs': save(true); break;
      case 'undo': doUndo(); break;
      case 'redo': doRedo(); break;
      case 'importXlsx': importXlsx(); break;
      case 'importBoq': importBoq(); break;
      case 'quick': quickDialog(); break;
      case 'inputXlsx': { const r = await api.xlsxExport({ sheets: inputSheets(), suggest: (P.name || 'جدول تقدم العمل') + ' - ملف الإدخال' }); if (r && r.error) ask(r.error, ['موافق']); else if (r) toast('✔ أُنشئ ملف الإدخال — املأه ثم «استيراد Excel»', 4000); break; }
      case 'exportXlsx': { const r = await api.xlsxExport({ sheets: await excelBook(), suggest: P.name }); if (r && r.error) ask(r.error, ['موافق']); else if (r) toast('✔ تم التصدير'); break; }
      case 'pdf': case 'print': {
        const prev = tab; switchTab('report');
        await new Promise(r => setTimeout(r, 80));
        if (a === 'pdf') { const r = await api.pdf({ suggest: P.name, size: $('#paper').value, landscape: true }); if (r && r.error) ask(r.error, ['موافق']); else if (r) toast('✔ تم إنشاء PDF'); }
        else await api.print();
        if (prev !== 'report') switchTab(prev);
        break;
      }
      case 'addStop': commit(() => P.stops.push({ from: '', to: '', reason: '', ref: '' })); setTimeout(() => { const el = $$('#stopsTbl input[data-s="from"]').pop(); if (el) el.focus(); }, 0); break;
      case 'addExt': commit(() => P.extensions.push({ label: (EN() ? 'EOT ' : 'م.إ ') + (P.extensions.length + 1), reason: '', days: '', ref: '' })); setTimeout(() => { const el = $$('#extTbl input[data-x="days"]').pop(); if (el) el.focus(); }, 0); break;
      case 'addLog': commit(() => P.progressLog.push({ date: P.statusDate || '', pct: '', note: '' })); break;
      case 'logNow': {
        if (!P.statusDate) { toast('حدّد تاريخ الموقف أولاً'); break; }
        commit(() => {
          const v = +R.actualStatus.toFixed(2);
          const ex = P.progressLog.find(l => l.date === P.statusDate);
          if (ex) ex.pct = v; else P.progressLog.push({ date: P.statusDate, pct: v, note: 'محسوب من الفقرات' });
          P.progressLog.sort((x, y) => String(x.date).localeCompare(String(y.date)));
        });
        break;
      }
      default: if (ops[a]) { if (tab !== 'tasks') switchTab('tasks'); ops[a](); }
    }
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) { e.preventDefault(); act(b.dataset.act); } });
  $('#warnBtn').addEventListener('click', () => openChecks());
  $('#calInfo').addEventListener('click', () => { switchTab('info'); setTimeout(() => $('#calSet').scrollIntoView({ block: 'start' }), 0); });

  function switchTab(t) {
    tab = t;
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    $$('.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
    if (t === 'info') renderInfo();
    render();
  }
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) switchTab(b.dataset.tab); });
  window.addEventListener('resize', () => { if (tab === 'curve') renderCurve(); else if (tab === 'tasks') render(); });

  document.addEventListener('keydown', e => {
    if (e.key === 'F1') { e.preventDefault(); act('help'); return; }
    const k = e.key.toLowerCase();
    if (e.ctrlKey && !e.shiftKey && !e.altKey) {
      const m = { s: 'save', o: 'open', n: 'new', z: 'undo', y: 'redo', p: 'print' }[k];
      if (m) {
        if ((m === 'undo' || m === 'redo') && document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) document.activeElement.blur();
        e.preventDefault(); act(m); return;
      }
    }
    if (e.ctrlKey && e.shiftKey && k === 's') { e.preventDefault(); act('saveAs'); return; }
    if (tab === 'tasks') {
      if (e.key === 'Insert') { e.preventDefault(); act('addTask'); }
      else if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); act('indent'); }
      else if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); act('outdent'); }
      else if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); act('up'); }
      else if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); act('down'); }
      else if (e.ctrlKey && e.key === 'Delete') { e.preventDefault(); act('del'); }
    }
  });

  if (api.onClosing) api.onClosing(async () => { if (await guard()) { await api.recoveryPut(null); api.confirmClose(); } });
  if (api.onOpenFile) api.onOpenFile(f => openFile(f));

  /* ---------- المستخدمون: الدخول والصلاحيات ---------- */
  let ME = null;
  const ROLE_NAME = { admin: 'مدير النظام', edit: 'مهندس — تعديل وحفظ', view: 'مشاهدة فقط' };
  const RO_BLOCK = new Set(['new', 'save', 'saveAs', 'undo', 'redo', 'importXlsx', 'importBoq', 'quick', 'addStop', 'addExt', 'addLog', 'logNow']);
  function readOnly() { return !!(ME && ME.role === 'view'); }
  function applyUser() {
    document.body.classList.toggle('ro', readOnly());
    document.body.classList.toggle('admin', !!(ME && ME.role === 'admin'));
    $('#userName').textContent = ME ? ME.name : '';
    $('#um-name').textContent = ME ? ME.name + ' (' + ME.u + ')' : '';
    $('#um-role').textContent = ME ? I18N.tr(ROLE_NAME[ME.role]) : '';
    $$('[data-act]').forEach(b => { if (b.closest('#userMenu')) return; const a = b.dataset.act; if (RO_BLOCK.has(a) || ops[a]) b.hidden = readOnly(); });
    render();
  }
  /* شاشة الدخول: login | setup (أول تشغيل: حساب مدير النظام) | recover (نسيت كلمة السر) */
  function loginScreen(mode) {
    const scr = $('#loginScr'), q = s => $(s);
    return new Promise(done => {
      const show = m => {
        mode = m;
        const setup = m === 'setup', rec = m === 'recover';
        q('#lg-title').textContent = setup ? 'إنشاء حساب مدير النظام' : rec ? 'استرجاع كلمة سر مدير النظام' : 'تسجيل الدخول';
        q('#lg-hint').textContent = setup ? 'أول تشغيل للبرنامج: أنشئ حساب مدير النظام. يضيف المدير بعدها المستخدمين ويحدد صلاحية كل منهم من قائمة 👤 في أعلى البرنامج.'
          : rec ? 'اكتب رمز الاسترجاع الذي ظهر عند إنشاء الحساب واسم مستخدم مدير النظام وكلمة سر جديدة.' : '';
        q('#lg-nameRow').hidden = !setup; q('#lg-codeRow').hidden = !rec; q('#lg-pass2Row').hidden = !(setup || rec);
        q('#lg-passLbl').textContent = setup || rec ? 'كلمة السر الجديدة' : 'كلمة السر';
        q('#lg-ok').textContent = setup ? 'إنشاء الحساب والدخول' : rec ? 'تعيين كلمة السر' : 'دخول';
        q('#lg-forgot').textContent = rec ? 'رجوع الى تسجيل الدخول' : 'نسيت كلمة السر؟';
        q('#lg-forgot').hidden = setup;
        q('#lg-pass').value = q('#lg-pass2').value = q('#lg-code').value = '';
        q('#lg-err').textContent = ''; scr.classList.remove('lgok');
        setTimeout(() => (setup ? q('#lg-name') : rec ? q('#lg-code') : q('#lg-user').value ? q('#lg-pass') : q('#lg-user')).focus(), 0);
      };
      const fail = m => { q('#lg-err').textContent = m; scr.classList.remove('lgok'); };
      async function ok() {
        const u = q('#lg-user').value.trim(), pass = q('#lg-pass').value;
        q('#lg-err').textContent = '';
        if (!u) return fail('اكتب اسم المستخدم');
        if (mode !== 'login' && pass !== q('#lg-pass2').value) return fail('كلمتا السر غير متطابقتين');
        if (mode === 'setup') {
          const r = await api.auth('setup', { u, name: q('#lg-name').value, pass });
          if (r.error) return fail(r.error);
          localStorage.setItem('psLastUser', r.user.u);
          await showCode(r.recovery); finish(r.user);
        } else if (mode === 'recover') {
          const r = await api.auth('recover', { code: q('#lg-code').value, u, pass });
          if (r.error) return fail(r.error);
          await showCode(r.recovery);
          show('login'); q('#lg-user').value = u; q('#lg-err').textContent = 'تم تعيين كلمة السر الجديدة: سجّل الدخول بها'; scr.classList.add('lgok');
        } else {
          const r = await api.auth('login', { u, pass });
          if (r.error) { q('#lg-pass').value = ''; return fail(r.error); }
          localStorage.setItem('psLastUser', r.user.u); finish(r.user);
        }
      }
      function finish(user) {
        q('#lg-ok').onclick = q('#lg-forgot').onclick = q('#lg-lang').onclick = null; scr.onkeydown = null;
        q('#lg-pass').value = q('#lg-pass2').value = '';
        scr.classList.remove('on'); done(user);
      }
      q('#lg-ok').onclick = ok;
      q('#lg-forgot').onclick = e => { e.preventDefault(); show(mode === 'recover' ? 'login' : 'recover'); };
      q('#lg-lang').onclick = () => { setLang(EN() ? 'ar' : 'en'); q('#lg-lang').textContent = EN() ? 'عربي' : 'English'; };
      q('#lg-lang').textContent = EN() ? 'عربي' : 'English';
      scr.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } };
      q('#lg-user').value = mode === 'login' ? localStorage.getItem('psLastUser') || '' : '';
      q('#lg-name').value = '';
      scr.classList.add('on'); show(mode);
    });
  }
  function showCode(code) {
    return new Promise(done => {
      const dlg = $('#codeDlg'); $('#cd-code').textContent = code; dlg.classList.add('on');
      $('#cd-copy').onclick = () => {
        const r = document.createRange(); r.selectNodeContents($('#cd-code'));
        const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); document.execCommand('copy'); toast('✔ نُسخ الرمز');
      };
      $('#cd-ok').onclick = () => { dlg.classList.remove('on'); $('#cd-copy').onclick = $('#cd-ok').onclick = null; done(); };
    });
  }
  async function signIn() {
    if (!api.auth) return;
    const st = await api.auth('state');
    ME = st.user || await loginScreen(st.hasUsers ? 'login' : 'setup');
    applyUser();
    if (ME) toast((EN() ? 'Welcome, ' : 'أهلاً ') + ME.name);
  }
  async function logout() {
    if (!(await guard())) return;
    await api.recoveryPut(null);
    await api.auth('logout'); ME = null;
    load(blank(), null);
    await signIn();
  }
  function passDialog() {
    const dlg = $('#passDlg'), q = s => $(s);
    q('#pw-old').value = q('#pw-new').value = q('#pw-new2').value = ''; q('#pw-err').textContent = '';
    dlg.classList.add('on'); setTimeout(() => q('#pw-old').focus(), 0);
    const close = () => { dlg.classList.remove('on'); q('#pw-ok').onclick = q('#pw-cancel').onclick = dlg.onkeydown = null; };
    q('#pw-ok').onclick = async () => {
      if (q('#pw-new').value !== q('#pw-new2').value) { q('#pw-err').textContent = I18N.tr('كلمتا السر غير متطابقتين'); return; }
      const r = await api.auth('password', { old: q('#pw-old').value, pass: q('#pw-new').value });
      if (r.error) { q('#pw-err').textContent = r.error; return; }
      close(); toast('✔ تم تغيير كلمة السر');
    };
    q('#pw-cancel').onclick = close;
    dlg.onkeydown = e => { if (e.key === 'Escape') close(); else if (e.key === 'Enter') q('#pw-ok').click(); };
  }
  async function usersDialog() {
    const dlg = $('#usersDlg'), q = s => $(s);
    let edit = null;
    const fmtT = t => (t ? S.fmtDate(S.toDay(t.slice(0, 10))) + ' ' + t.slice(11, 16) : '—');
    async function list() {
      const r = await api.auth('list');
      if (r.error) { q('#u-err').textContent = r.error; return; }
      q('#u-list').innerHTML = r.users.map(u => `<tr class="${u.active ? '' : 'off'} ${ME && u.u === ME.u ? 'me' : ''}" data-u="${esc(u.u)}"><td data-nt>${esc(u.u)}</td><td data-nt>${esc(u.name)}</td>` +
        `<td><span class="rolebadge ${u.role}">${esc(I18N.tr(ROLE_NAME[u.role]))}</span></td><td>${I18N.tr(u.active ? 'فعّال' : 'موقوف')}</td><td data-nt>${fmtT(u.last)}</td>` +
        `<td><button data-ue="${esc(u.u)}">✎ تعديل</button> <button data-ud="${esc(u.u)}">🗑</button></td></tr>`).join('');
      list.users = r.users;
    }
    function form(u) {
      edit = u ? u.u : null;
      q('#u-legend').textContent = u ? I18N.tr('تعديل المستخدم') + ': ' + u.u : 'إضافة مستخدم جديد';
      q('#u-save').textContent = u ? '💾 حفظ التعديل' : '➕ إضافة المستخدم';
      q('#u-user').value = u ? u.u : ''; q('#u-name').value = u ? u.name : ''; q('#u-role').value = u ? u.role : 'edit';
      q('#u-active').checked = u ? u.active : true; q('#u-pass').value = '';
      q('#u-pass').placeholder = I18N.tr(u ? 'اتركها فارغة لعدم التغيير' : 'لا تقل عن 4 أحرف');
      q('#u-err').textContent = '';
    }
    q('#u-list').onclick = async e => {
      const be = e.target.closest('[data-ue]'), bd = e.target.closest('[data-ud]');
      if (be) form(list.users.find(u => u.u === be.dataset.ue));
      if (bd) {
        if ((await ask('حذف المستخدم ' + bd.dataset.ud + '؟', ['حذف', 'إلغاء'], 'لن يستطيع الدخول الى البرنامج. الجداول المحفوظة لا تتأثر.')) !== 0) return;
        const r = await api.auth('remove', bd.dataset.ud);
        if (r.error) { q('#u-err').textContent = r.error; return; }
        form(null); list();
      }
    };
    q('#u-save').onclick = async () => {
      const r = await api.auth('save', { orig: edit, u: q('#u-user').value, name: q('#u-name').value, role: q('#u-role').value, pass: q('#u-pass').value, active: q('#u-active').checked });
      if (r.error) { q('#u-err').textContent = r.error; return; }
      if (ME && edit === ME.u) { ME = r.user; applyUser(); }
      toast('✔ ' + I18N.tr(edit ? 'حُفظ المستخدم' : 'أُضيف المستخدم') + ': ' + r.user.u);
      form(null); list();
    };
    q('#u-clear').onclick = () => form(null);
    q('#u-rec').onclick = async () => {
      if ((await ask('إنشاء رمز استرجاع جديد؟', ['إنشاء', 'إلغاء'], 'يبطل الرمز السابق ويظهر رمز جديد لاسترجاع كلمة سر مدير النظام.')) !== 0) return;
      const r = await api.auth('newRecovery'); if (r.recovery) showCode(r.recovery);
    };
    q('#u-close').onclick = () => { dlg.classList.remove('on'); };
    dlg.onkeydown = e => { if (e.key === 'Escape' && !$('#codeDlg').classList.contains('on')) dlg.classList.remove('on'); };
    form(null); await list(); dlg.classList.add('on'); setTimeout(() => q('#u-user').focus(), 0);
  }

  /* للاختبارات */
  window.__psSheets = () => exportSheets();
  window.__psBook = () => excelBook();
  window.__psInput = () => inputSheets();
  window.__ps = { get P() { return P; }, get R() { return R; }, load, act, switchTab, commit, importXlsx, importBoq, quickBuild, parseSheet, select: i => { sel = i; }, get dirty() { return dirty; }, get ME() { return ME; }, signIn, logout };

  /* بدء التشغيل */
  I18N.setDict(window.I18N_EN || {}, window.I18N_PATS || []);
  I18N.watch(document);
  I18N.setLang(localStorage.getItem('psLang') || 'ar', document);
  if (api.setLang) api.setLang(I18N.lang);
  (async () => {
    load(blank(), null);
    await signIn();
    if (!api.info) return;
    const info = await api.info();
    if (info.argFile) { await openFile(info.argFile); return; }
    const rec = await api.recoveryGet();
    if (rec && rec.data && Array.isArray(rec.data.tasks)) {
      const r = await ask('أُغلق البرنامج سابقاً دون حفظ آخر التعديلات. هل تريد استرجاعها؟', ['استرجاع', 'تجاهل'], rec.path || 'مشروع غير محفوظ');
      if (r === 0) { load(rec.data, rec.path); setDirty(true); return; }
      api.recoveryPut(null);
    }
  })();
})();
