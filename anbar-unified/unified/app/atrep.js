/* الحضور والدوام: عرض حالة المنتسب وجداول التقرير اليومي — مشترك بين تبويب حاسبة القسم (app/at.html) ونسخة اللجنة (shell/atc.html) */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DMY = d => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
  const today = () => { const t = new Date(); return new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const dayName = d => WD[new Date(d + 'T00:00:00').getDay()] || '';
  const ST = { p: 'حاضر', a: 'غائب', d: 'واجب رسمي', l: 'إجازة', '': 'لم يُسجَّل' };
  const CLS = { p: 'sp', a: 'sa', d: 'sd', l: 'sl', '': 'sn' };
  /* حالة منتسب في يوم: {s, label, req, dec, decLabel} */
  function status(com, day, emp) {
    const v = ((com.days || {})[day] || {})[emp] || null; const s = v ? v.s : '';
    const req = v && v.rq ? (com.reqs || {})[v.rq] : null; const dec = req && v.rq ? (com.dec || {})[v.rq] : null;
    let decLabel = ''; if (req) decLabel = dec ? (dec.ok ? 'موافق' : 'غير موافق') : 'بانتظار موافقة مدير القسم';
    let label = ST[s] || ''; if (req && !req.del && (s === 'd' || s === 'l')) label += dec ? (dec.ok ? ' (معتمد)' : ' (غير موافق)') : ' (بانتظار القرار)';
    return { s, label, req: req && !req.del ? Object.assign({ id: v.rq }, req) : null, dec, decLabel: req && !req.del ? decLabel : '' };
  }
  const reqText = r => !r ? '' : r.type === 'd'
    ? 'واجب: ' + esc(r.reason) + (r.place ? ' — المكان: ' + esc(r.place) : '') + (r.to && r.to !== r.from ? ' (من ' + DMY(r.from) + ' الى ' + DMY(r.to) + ')' : '')
    : 'إجازة' + (r.kind ? ' ' + esc(r.kind) : '') + (r.to && r.to !== r.from ? ' من ' + DMY(r.from) + ' الى ' + DMY(r.to) : '') + (r.reason ? ' — ' + esc(r.reason) : '');
  const activeStaff = com => (com.staff || []).filter(x => !x.off);
  function counts(com, day) {
    const c = { n: 0, p: 0, a: 0, d: 0, l: 0, '': 0, pend: 0, rej: 0 };
    activeStaff(com).forEach(e => { const st = status(com, day, e.id); c.n++; c[st.s]++; if (st.req && !st.dec) c.pend++; if (st.dec && !st.dec.ok) c.rej++; });
    return c;
  }
  function comTable(com, day, opt) {
    opt = opt || {}; const L = activeStaff(com);
    if (!L.length) return '<p class="muted">لم تُدخل اللجنة منتسبيها بعد.</p>';
    return '<table class="att"><thead><tr><th>ت</th><th>الاسم</th><th>العنوان الوظيفي</th><th>الحالة</th><th>التفاصيل</th><th>قرار مدير القسم</th></tr></thead><tbody>' +
      L.map((e, i) => { const st = status(com, day, e.id);
        const dl = st.decLabel ? `<span class="dc ${st.dec ? (st.dec.ok ? 'ok' : 'no') : 'pd'}">${st.decLabel}</span>${st.dec && st.dec.note ? '<div class="muted">' + esc(st.dec.note) + '</div>' : ''}` : '';
        return `<tr><td class="n">${i + 1}</td><td>${esc(e.name)}</td><td>${esc(e.title)}</td><td><span class="st ${CLS[st.s]}">${st.label}</span></td><td>${reqText(st.req)}</td><td>${dl}</td></tr>`; }).join('') + '</tbody></table>';
  }
  function sumTable(coms, day) {
    const T = { n: 0, p: 0, a: 0, d: 0, l: 0, '': 0, pend: 0, rej: 0 };
    const rows = coms.map((c, i) => { const k = counts(c, day); Object.keys(T).forEach(x => T[x] += k[x]);
      return `<tr><td class="n">${i + 1}</td><td>${esc(c.name)}</td><td class="n">${k.n}</td><td class="n">${k.p}</td><td class="n">${k.a}</td><td class="n">${k.d}</td><td class="n">${k.l}</td><td class="n">${k[''] || ''}</td><td class="n">${k.pend || ''}</td><td class="n">${k.rej || ''}</td></tr>`; }).join('');
    return '<table class="att sum"><thead><tr><th>ت</th><th>اللجنة</th><th>المنتسبون</th><th>حاضر</th><th>غائب</th><th>واجب رسمي</th><th>إجازة</th><th>لم يُسجَّل</th><th>بانتظار القرار</th><th>غير موافق عليه</th></tr></thead><tbody>' + rows +
      `</tbody><tfoot><tr><th></th><th>المجموع</th><th>${T.n}</th><th>${T.p}</th><th>${T.a}</th><th>${T.d}</th><th>${T.l}</th><th>${T[''] || ''}</th><th>${T.pend || ''}</th><th>${T.rej || ''}</th></tr></tfoot></table>`;
  }
  const head = (title, day) => `<div class="ph"><div><b>محافظة الأنبار</b><br>قسم الشؤون الهندسية</div><div class="pt"><h2>${esc(title)}</h2><div>ليوم ${dayName(day)} ${DMY(day)}</div></div><div class="pd">تاريخ الطباعة: ${DMY(today())}</div></div>`;
  const sign = (a, b) => `<div class="sg"><div>${esc(a)}<br><br>التوقيع: ..............................</div><div>${esc(b)}<br><br>التوقيع: ..............................</div></div>`;
  /* صفحات الطباعة: ملخص القسم (اختياري) ثم صفحة لكل لجنة */
  function printHtml(coms, day, withSummary) {
    let h = '';
    if (withSummary) h += `<section class="pg">${head('تقرير الحضور اليومي — ملخص اللجان', day)}${sumTable(coms, day)}${sign('معاون مدير القسم', 'مدير قسم الشؤون الهندسية')}</section>`;
    coms.forEach(c => { h += `<section class="pg">${head('تقرير الحضور اليومي — ' + c.name, day)}${comTable(c, day)}${sign('رئيس اللجنة', 'مدير قسم الشؤون الهندسية')}</section>`; });
    return h;
  }
  /* ---------- التقرير الأسبوعي / الشهري لكل منتسب ---------- */
  const addD = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const wd = d => new Date(d + 'T00:00:00Z').getUTCDay();             // 0 الأحد … 5 الجمعة 6 السبت
  const workDay = d => wd(d) !== 5 && wd(d) !== 6;                    // عطلة الجمعة والسبت
  /* الأسبوع: من السبت الى الجمعة الذي يقع فيه اليوم — الشهر: من أوله الى آخره */
  function period(kind, d) {
    d = d || today();
    if (kind === 'm') { const a = d.slice(0, 8) + '01', b = addD(addD(a, 32).slice(0, 8) + '01', -1); return { from: a, to: b, label: 'شهر ' + d.slice(5, 7) + '/' + d.slice(0, 4) }; }
    const a = addD(d, -((wd(d) + 1) % 7)); return { from: a, to: addD(a, 6), label: 'الأسبوع من ' + DMY(a) + ' الى ' + DMY(addD(a, 6)) };
  }
  /* «قُدِّم مسبقاً»: أُرسل الطلب قبل يوم الواجب (التاريخ المحلي لإرساله أقدم من تاريخ الواجب) */
  const reqDay = r => { if (!r || !r.at) return ''; const t = new Date(r.at); return new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const late = r => !!(r && r.type === 'd' && r.at && reqDay(r) >= r.from);
  function empStats(com, emp, from, to) {
    const k = { p: 0, a: 0, d: 0, dp: 0, dn: 0, l: 0, lp: 0, ln: 0, n: 0, work: 0, rq: {} }, last = today();
    for (let d = from, i = 0; d <= to && i < 400; d = addD(d, 1), i++) {
      const st = status(com, d, emp), w = workDay(d);
      if (w && d <= last) k.work++;
      if (st.req) { const r = k.rq[st.req.id] = k.rq[st.req.id] || Object.assign({ days: [] }, st.req, { dec: st.dec }); r.days.push(d); }
      if (st.s === 'p') k.p++; else if (st.s === 'a') k.a++;
      else if (st.s === 'd') { if (!st.req || (st.dec && st.dec.ok)) k.d++; else if (st.dec) k.dn++; else k.dp++; }
      else if (st.s === 'l') { if (!st.req || (st.dec && st.dec.ok)) k.l++; else if (!st.dec) k.lp++; else k.ln++; }
      else if (w && d <= last) k.n++;
    }
    return k;
  }
  const rqLine = r => `<div class="rl">${DMY(r.days[0])}${r.days.length > 1 ? ' — ' + DMY(r.days[r.days.length - 1]) + ' (' + r.days.length + ' أيام)' : ''}: ${reqText(r)} <span class="dc ${r.dec ? (r.dec.ok ? 'ok' : 'no') : 'pd'}">${r.dec ? (r.dec.ok ? 'معتمد' : 'غير موافق') : 'بانتظار القرار'}</span>${late(r) ? ' <span class="dc no">لم يُقدَّم مسبقاً</span>' : ''}</div>`;
  /* جدول لكل المنتسبين في اللجان المختارة للفترة */
  function periodTable(coms, from, to, opt) {
    opt = opt || {}; const T = { p: 0, a: 0, d: 0, dp: 0, l: 0, n: 0 }; let i = 0;
    const rows = coms.map(c => activeStaff(c).map(e => { const k = empStats(c, e.id, from, to); Object.keys(T).forEach(x => T[x] += k[x]); T.dp += k.dn;
      const det = Object.values(k.rq).sort((a, b) => a.days[0] < b.days[0] ? -1 : 1).map(rqLine).join('');
      return `<tr><td class="n">${++i}</td>${opt.oneCom ? '' : `<td>${esc(c.name)}</td>`}<td>${esc(e.name)}<div class="muted">${esc(e.title)}</div></td><td class="n">${k.p}</td><td class="n">${k.a || ''}</td><td class="n">${k.d || ''}</td><td class="n">${(k.dp || '') + (k.dn ? (k.dp ? ' + ' : '') + k.dn + ' مرفوض' : '')}</td><td class="n">${k.l || ''}${k.lp ? ' (+' + k.lp + ' بانتظار)' : ''}${k.ln ? ' (' + k.ln + ' مرفوض)' : ''}</td><td class="n">${k.n || ''}</td><td class="det">${det}</td></tr>`; }).join('')).join('');
    if (!i) return '<p class="muted">لا يوجد منتسبون.</p>';
    return `<table class="att per"><thead><tr><th>ت</th>${opt.oneCom ? '' : '<th>اللجنة</th>'}<th>الاسم والعنوان الوظيفي</th><th>أيام الحضور</th><th>الغياب</th><th>الواجب الرسمي (معتمد)</th><th>واجب بانتظار القرار / مرفوض</th><th>الإجازات</th><th>أيام دوام لم تُسجَّل</th><th>تفاصيل الواجبات والإجازات</th></tr></thead><tbody>${rows}</tbody>
      <tfoot><tr><th></th>${opt.oneCom ? '' : '<th></th>'}<th>المجموع</th><th>${T.p}</th><th>${T.a}</th><th>${T.d}</th><th>${T.dp || ''}</th><th>${T.l}</th><th>${T.n || ''}</th><th></th></tr></tfoot></table>`;
  }
  const headP = (title, from, to) => `<div class="ph"><div><b>محافظة الأنبار</b><br>قسم الشؤون الهندسية</div><div class="pt"><h2>${esc(title)}</h2><div>للمدة من ${DMY(from)} الى ${DMY(to)}</div></div><div class="pd">تاريخ الطباعة: ${DMY(today())}</div></div>`;
  /* الطباعة: جدول الكادر كله ثم صفحة لكل لجنة */
  function periodHtml(coms, from, to, title, withAll) {
    let h = '';
    if (withAll) h += `<section class="pg land">${headP(title + ' — الكادر الهندسي للقسم', from, to)}${periodTable(coms, from, to)}${sign('معاون مدير القسم', 'مدير قسم الشؤون الهندسية')}</section>`;
    coms.forEach(c => { h += `<section class="pg land">${headP(title + ' — ' + c.name, from, to)}${periodTable([c], from, to, { oneCom: true })}${sign('رئيس اللجنة', 'مدير قسم الشؤون الهندسية')}</section>`; });
    return h;
  }
  function printPeriod(coms, from, to, title, withAll) {
    let el = document.getElementById('printArea'); if (!el) { el = document.createElement('div'); el.id = 'printArea'; document.body.appendChild(el); }
    el.innerHTML = periodHtml(coms, from, to, title, withAll); setTimeout(() => window.print(), 50);
  }
  const CSS = `
.att{border-collapse:collapse;width:100%;background:#fff}
.att th,.att td{border:1px solid #cfc7b5;padding:5px 8px;text-align:right;vertical-align:top}
.att th{background:#efe7d4}.att td.n,.att.sum td.n,.att tfoot th{text-align:center}
.st{display:inline-block;padding:0 9px;border-radius:10px;font-size:12px;font-weight:700;white-space:nowrap}
.sp{background:#dcfce7;color:#166534}.sa{background:#fee2e2;color:#991b1b}.sd{background:#dbeafe;color:#1e40af}.sl{background:#fef3c7;color:#92400e}.sn{background:#eee;color:#666}
.dc{font-size:12px;font-weight:700}.dc.ok{color:#166534}.dc.no{color:#b42318}.dc.pd{color:#a16207}
.muted{color:#6b6252;font-size:12px}
.att.per td.det{font-size:12px;min-width:260px}.att.per .rl{border-bottom:1px dotted #ddd3bf;padding:1px 0}.att.per .rl:last-child{border:0}
#printArea{display:none}
@media print{
  body>*:not(#printArea){display:none!important}
  #printArea{display:block!important}
  .pg{page-break-after:always;padding:4mm 2mm;font:12.5px/1.6 Tahoma,Arial,sans-serif;color:#000}
  .pg:last-child{page-break-after:auto}
  .ph{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #000;padding-bottom:6px;margin-bottom:10px}
  .ph h2{margin:0;font-size:17px}.pt{text-align:center}.pd{font-size:11px}
  .att th{background:#eee!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .st,.dc{background:none!important;color:#000!important;padding:0}
  .sg{display:flex;justify-content:space-between;margin-top:28px;text-align:center}.sg div{width:45%}
  @page{size:A4;margin:12mm}
  .pg.land .att{font-size:11px}.pg.land .att th,.pg.land .att td{padding:3px 5px}
}`;
  function print(coms, day, withSummary) {
    let el = document.getElementById('printArea'); if (!el) { el = document.createElement('div'); el.id = 'printArea'; document.body.appendChild(el); }
    el.innerHTML = printHtml(coms, day, withSummary); setTimeout(() => window.print(), 50);
  }
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  window.AtRep = { esc, DMY, today, dayName, ST, CLS, status, reqText, counts, comTable, sumTable, printHtml, print, addD, workDay, period, late, empStats, periodTable, periodHtml, printPeriod };
})();
