/* global openOv, closeOv */
/* أدوات حاسبة القسم: «النسخ الاحتياطي الخارجي» و«حالة الحاسبات المتصلة» — نافذتان مستقلتان لا تمسّان الأنظمة */
(function () {
  const D = window.desktop; if (!D || !D.xbGet) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tm = t => { if (!t) return '—'; const d = new Date(t); return d.toLocaleDateString('en-GB') + ' ' + d.toLocaleTimeString('en-GB').slice(0, 5); };
  const ago = t => { if (!t) return 'لم يتصل بعد'; const s = Math.round((Date.now() - t) / 1000); if (s < 90) return 'الآن'; const m = Math.round(s / 60); if (m < 60) return 'قبل ' + m + ' دقيقة'; const h = Math.round(m / 60); if (h < 36) return 'قبل ' + h + ' ساعة'; return 'قبل ' + Math.round(h / 24) + ' يوم'; };
  const mb = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' ميغابايت' : b > 1024 ? Math.round(b / 1024) + ' كيلوبايت' : (b || 0) + ' بايت';
  const fl = (m, bad) => { if (window.flash) window.flash(m, bad); };
  const css = document.createElement('style');
  css.textContent = `.adm-t{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0}.adm-t th,.adm-t td{border-bottom:1px solid var(--line,#ddd);padding:6px 8px;text-align:start;vertical-align:top}.adm-t th{background:rgba(31,107,58,.08)}
  .adm-ok{color:#1f6b3a;font-weight:700}.adm-warn{color:#a15c00;font-weight:700}.adm-bad{color:#b42318;font-weight:700}.adm-box{border:1px dashed #9ab;border-radius:8px;padding:8px 10px;margin:8px 0;line-height:1.8}
  #xbBanner{position:fixed;z-index:50;left:50%;transform:translateX(-50%);top:62px;background:#fdecea;color:#7a1f1f;border:1.5px solid #b42318;border-radius:10px;padding:8px 14px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.15);display:flex;gap:10px;align-items:center;max-width:92vw}
  #xbBanner button{font:inherit;font-weight:700;border-radius:8px;border:1px solid #b42318;background:#fff;color:#b42318;padding:4px 10px;cursor:pointer}`;
  document.head.appendChild(css);
  const mkOv = (id, html) => { let o = $(id); if (!o) { o = document.createElement('div'); o.className = 'ov'; o.id = id; o.hidden = true; document.body.appendChild(o); } o.innerHTML = html; return o; };
  const open = id => { if (typeof openOv === 'function') openOv(id); else $(id).hidden = false; };
  const close = id => { if (typeof closeOv === 'function') closeOv(id); else $(id).hidden = true; };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') for (const id of ['cbpOv', 'cbOv', 'xbOv', 'pzOv', 'rbOv']) if ($(id) && !$(id).hidden) { close(id); break; } });

  /* ---------- النسخ الاحتياطي الخارجي ---------- */
  function xbHtml(st) {
    const status = !st.dest ? '<span class="adm-warn">⚠ لم يُضبط بعد — اختر فلاشة أو قرصاً ثانياً أو مجلد شبكة</span>'
      : st.running ? '<span class="adm-warn">⏳ النسخ جارٍ الآن…</span>'
      : st.lastErr ? `<span class="adm-bad">✗ آخر محاولة فشلت: ${esc(st.lastErr)}</span>`
      : st.stale ? `<span class="adm-bad">⚠ لم تُعمل نسخة منذ ${st.ageDays == null ? 'البداية' : st.ageDays + ' يوم'}</span>`
      : `<span class="adm-ok">✔ آخر نسخة ناجحة: ${tm(st.lastOk)} (${ago(st.lastOk)})</span>`;
    return `<div class="dlg" style="width:min(620px,100%)"><h3>💾 النسخ الاحتياطي الخارجي</h3>
      <p>يحفظ البرنامج <b>كل يوم</b> نسخة من مجلد البيانات كله (كل الأنظمة والأرشيف ومرفقاته) في مكان خارج الحاسبة: فلاشة، أو قرص ثانٍ، أو مجلد على حاسبة أخرى في الشبكة. إن تعطلت الحاسبة يبقى عمل القسم محفوظاً. يُنسخ الجديد والمعدّل فقط، فالنسخة اليومية سريعة، ويعمل في الخلفية دون أن يبطئ العمل.</p>
      <label class="ml">مكان النسخة<div style="display:flex;gap:6px"><input id="xbDest" value="${esc(st.dest)}" readonly style="direction:ltr;flex:1" placeholder="لم يُختر"><button class="btn" id="xbPick" type="button">📂 اختيار…</button></div></label>
      <label class="ml">الاحتفاظ بالنسخ اليومية (أيام)<input id="xbKeep" inputmode="numeric" value="${esc(st.keepDays)}" style="width:90px;text-align:center"></label>
      <div class="adm-box">${status}${st.dest && st.lastOk ? `<br><small>عدد الملفات: ${st.files} — نُسخ في آخر مرة: ${st.copied} ملف (${mb(st.bytes)})</small>` : ''}${st.folder ? `<br><small style="direction:ltr;display:inline-block">${esc(st.folder)}</small>` : ''}</div>
      <p class="hint">المجلد: «نسخة-نظام-الشؤون-الهندسية» ← اسم هذه الحاسبة ← «الأحدث» (صورة كاملة لمجلد البيانات) و«يومي» (ملف واحد لكل يوم يضم كل الأنظمة). للاسترجاع: «↺ استرجاع نسخة…». إن لم تُعمل النسخة يومين يظهر تنبيه أحمر أعلى البرنامج.</p>
      <div class="row"><button class="btn" id="xbNo">إغلاق</button>${D.bkList ? '<button class="btn" id="xbRestore">↺ استرجاع نسخة…</button>' : ''}${D.cbGet ? '<button class="btn" id="xbCloud">☁ النسخة المشفّرة على Drive…</button>' : ''}${st.dest ? '<button class="btn" id="xbOpen">📁 فتح مجلد النسخة</button>' : ''}<button class="btn pri" id="xbRun"${st.dest ? '' : ' disabled'}>💾 نسخ الآن</button></div></div>`;
  }
  function xbShow() {
    const o = mkOv('xbOv', xbHtml(D.xbGet())); open('xbOv');
    o.onclick = async e => {
      const b = e.target.closest('button'); if (e.target === o) return close('xbOv'); if (!b) return;
      if (b.id === 'xbNo') return close('xbOv');
      if (b.id === 'xbPick') { const d = await D.xbPick(); if (d) { await D.xbSet({ dest: d, keepDays: +$('xbKeep').value || 30 }); o.innerHTML = xbHtml(D.xbGet()); fl('اختير مكان النسخة الاحتياطية — اضغط «نسخ الآن» للنسخة الأولى'); } return; }
      if (b.id === 'xbOpen') return D.xbOpen();
      if (b.id === 'xbRestore') { close('xbOv'); return rbShow(); }
      if (b.id === 'xbCloud') { close('xbOv'); return cbShow(); }
      if (b.id === 'xbRun') { await D.xbSet({ keepDays: +$('xbKeep').value || 30 }); b.disabled = true; o.innerHTML = xbHtml(Object.assign(D.xbGet(), { running: true }));
        const r = await D.xbRun(); o.innerHTML = xbHtml(D.xbGet()); fl(r && r.ok ? `✔ تمت النسخة الاحتياطية: ${r.copied} ملف جديد أو معدّل من ${r.files}` : '✗ ' + ((r && r.msg) || 'تعذّرت النسخة'), !(r && r.ok)); banner(D.xbGet()); }
    };
    o.onchange = e => { if (e.target.id === 'xbKeep') D.xbSet({ keepDays: +e.target.value || 30 }); };
  }
  /* تنبيه أعلى البرنامج: لم تُعمل النسخة منذ يومين، أو لم يُضبط النسخ على حاسبة القسم أو الحاسبة المستقلة */
  let bannerOff = 0;
  function banner(st) {
    let msg = '';
    if (st.quiet) { const b0 = $('xbBanner'); if (b0) b0.remove(); return; }   // تشغيل الاختبارات الآلية
    if (st.dest && st.stale && !st.running) msg = `⚠ لم تُعمل النسخة الاحتياطية الخارجية منذ ${st.ageDays == null ? 'ضبطها' : st.ageDays + ' يوم'}${st.lastErr ? ' — ' + st.lastErr : ''}`;
    else if (!st.dest) { let mode = ''; try { mode = ((D.syncGet && D.syncGet()) || {}).mode || 'off'; } catch (_) {} if (mode !== 'client') msg = '⚠ النسخ الاحتياطي الخارجي غير مضبوط — عمل القسم على هذه الحاسبة وحدها'; }
    let b = $('xbBanner');
    if (!msg || Date.now() < bannerOff) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'xbBanner'; document.body.appendChild(b); }
    b.innerHTML = `<span>${esc(msg)}</span><button data-xb="set">${st.dest ? 'نسخ الآن' : 'ضبط النسخ'}</button><button data-xb="later" title="إخفاء ساعة">لاحقاً</button>`;
    b.onclick = async e => { const k = e.target.dataset && e.target.dataset.xb; if (!k) return; if (k === 'later') { bannerOff = Date.now() + 3600000; b.remove(); return; }
      if (st.dest) { b.remove(); const r = await D.xbRun(); fl(r && r.ok ? '✔ تمت النسخة الاحتياطية' : '✗ ' + ((r && r.msg) || 'تعذّرت النسخة'), !(r && r.ok)); banner(D.xbGet()); } else xbShow(); };
  }
  D.onXb(st => { banner(st); if ($('xbOv') && !$('xbOv').hidden && !st.running) $('xbOv').innerHTML = xbHtml(st); });
  setTimeout(() => banner(D.xbGet()), 4000); setInterval(() => banner(D.xbGet()), 600000);


  /* ---------- النسخة المشفّرة على Google Drive ---------- */
  function cbHtml(st) {
    st = st || {};
    const status = !st.drive ? '<span class="adm-warn">⚠ البرنامج غير مربوط ببريد القسم في Google Drive — اربطه أولاً من «🔄 المزامنة» ← «☁ القناة الاحتياطية عبر Google Drive» ← «🔗 ربط هذه الحاسبة ببريد القسم»</span>'
      : !st.on ? '<span class="adm-warn">⏸ غير مفعّلة</span>'
      : st.running ? '<span class="adm-warn">⏳ التشفير والرفع جارٍ الآن…</span>'
      : st.lastErr ? `<span class="adm-bad">✗ آخر محاولة فشلت: ${esc(st.lastErr)}</span>`
      : st.stale ? `<span class="adm-bad">⚠ لم تُرفع نسخة منذ ${st.ageDays == null ? 'التفعيل' : st.ageDays + ' يوم'}</span>`
      : `<span class="adm-ok">✔ آخر نسخة مشفّرة رُفعت: ${tm(st.lastOk)} (${ago(st.lastOk)}) — ${mb(st.lastSize)}</span>`;
    return `<div class="dlg" style="width:min(640px,100%);max-height:92vh;overflow:auto"><h3>☁ النسخة الاحتياطية المشفّرة على Google Drive</h3>
      <p>يرفع البرنامج <b>كل يوم</b> نسخة من كل الأنظمة إلى بريد القسم في Google Drive${st.email ? ` (<span dir="ltr">${esc(st.email)}</span>)` : ''}، <b>مشفّرة على هذه الحاسبة قبل خروجها</b> بكلمة سر النسخة — فلا يقرؤها Google ولا من يطّلع على المجلد.
      تبقى سليمة إن تعطلت الحاسبة أو سُرقت أو أصابها فيروس فدية. يُحتفظ بنسخة لكل يوم (30 يوماً) ونسخة لكل شهر (12 شهراً)، ولا تُكتب نسخة فوق أخرى.</p>
      <div class="adm-box">${status}${st.suspect ? `<br><span class="adm-bad">⚠ آخر نسخة موسومة «مشبوهة» لأن بيانات نقصت فجأة (${esc(st.suspect)}) — لم يُحذف أي نسخة قديمة. تأكد من البيانات، والنسخ السابقة السليمة باقية للاسترجاع. إن كان النقص مقصوداً (حذف سجلات عمداً) اكتب كلمة سر المدير واضغط «✔ النقص مقصود».</span>` : ''}${st.lastName ? `<br><small>${esc(st.lastName)}</small>` : ''}<br><small>المجلد في Drive: «${esc(st.folder || '')}» (خاص ببريد القسم، بلا مشاركة)</small></div>
      <label class="ml">كلمة سر النسخة ${st.hasPass ? '<small class="adm-ok">(مضبوطة — اكتب جديدة لتغييرها)</small>' : '<small class="adm-warn">(12 حرفاً فأكثر)</small>'}<input id="cbP1" type="password" autocomplete="new-password" style="width:260px"></label>
      <label class="ml">تأكيد كلمة سر النسخة<input id="cbP2" type="password" autocomplete="new-password" style="width:260px"></label>
      <p class="hint" style="color:#8b1a1a"><b>مهم:</b> اكتب كلمة سر النسخة على ورقة واحفظها عند مدير القسم بعيداً عن الحاسبة. هي اللازمة لفتح النسخ من أي حاسبة أخرى، ولا توجد طريقة لفتحها إن ضاعت. تغييرها لا يغيّر النسخ القديمة (تبقى بكلمتها القديمة).</p>
      <label class="ml">كلمة سر المدير (للتفعيل أو الإيقاف أو تغيير كلمة سر النسخة)<input id="cbM" type="password" autocomplete="off" style="width:220px"></label>
      <div class="row"><button class="btn" id="cbNo">إغلاق</button><button class="btn" id="cbRestore">↺ استرجاع من Drive…</button>
        ${st.suspect ? '<button class="btn" id="cbAccept">✔ النقص مقصود</button>' : ''}${st.on ? '<button class="btn" id="cbOff">⏸ إيقاف</button>' : ''}<button class="btn" id="cbSave">${st.on ? '🔑 حفظ كلمة السر الجديدة' : '✔ تفعيل'}</button><button class="btn pri" id="cbRun"${st.on && st.drive && st.hasPass ? '' : ' disabled'}>☁ نسخ ورفع الآن</button></div></div>`;
  }
  function cbShow() {
    const o = mkOv('cbOv', cbHtml(D.cbGet())); open('cbOv');
    o.onclick = async e => {
      const b = e.target.closest('button'); if (e.target === o) return close('cbOv'); if (!b) return;
      if (b.id === 'cbNo') return close('cbOv');
      if (b.id === 'cbRestore') { close('cbOv'); return rbShow(true); }
      if (b.id === 'cbAccept') { if (!confirm('اعتماد البيانات الحالية؟ تُقارن النسخ القادمة بها، ويُستأنف حذف النسخ الأقدم حسب مدة الاحتفاظ.')) return;
        const r = await D.cbSet({ accept: true }, $('cbM').value); if (r && r.error) return fl('✗ ' + r.error, true); o.innerHTML = cbHtml(r); fl('✔ اعتُمدت البيانات الحالية'); return; }
      if (b.id === 'cbSave' || b.id === 'cbOff') { const p1 = $('cbP1').value, p2 = $('cbP2').value, m = $('cbM').value, st = D.cbGet() || {}, q = {};
        if (b.id === 'cbOff') { if (!confirm('إيقاف النسخة المشفّرة على Google Drive؟ النسخ المرفوعة سابقاً تبقى في Drive.')) return; q.on = false; }
        else { if (p1 || p2 || !st.hasPass) { if (p1.length < 12) return fl('كلمة سر النسخة 12 حرفاً على الأقل', true); if (p1 !== p2) return fl('تأكيد كلمة سر النسخة غير مطابق', true); q.pass = p1; } q.on = true; }
        const r = await D.cbSet(q, m); if (r && r.error) return fl('✗ ' + r.error, true);
        o.innerHTML = cbHtml(r); fl(q.on === false ? 'أُوقفت النسخة المشفّرة على Drive' : q.pass ? '✔ حُفظت كلمة سر النسخة وفُعّلت النسخة المشفّرة — اكتبها على ورقة واحفظها' : '✔ فُعّلت النسخة المشفّرة على Drive'); return; }
      if (b.id === 'cbRun') { b.disabled = true; o.innerHTML = cbHtml(Object.assign(D.cbGet(), { running: true }));
        const r = await D.cbRun(); o.innerHTML = cbHtml(D.cbGet()); fl(r && r.ok ? '✔ رُفعت نسخة مشفّرة إلى Google Drive (' + mb(r.size) + ')' + (r.suspect ? ' — موسومة مشبوهة: ' + r.suspect : '') : '✗ ' + ((r && r.msg) || 'تعذّر الرفع'), !(r && r.ok) || !!r.suspect); }
    };
  }
  /* اختيار نسخة من Drive للاسترجاع: القائمة ← كلمة سر النسخة ← تنزيل وفك ← تُضاف إلى قائمة الاسترجاع */
  async function cbPick() {
    const L = await D.cbList(); if (!Array.isArray(L)) { fl('✗ ' + ((L && L.error) || 'تعذّرت قراءة Drive'), true); return null; }
    if (!L.length) { fl('لا توجد نسخ مشفّرة في Drive بعد', true); return null; }
    return await new Promise(res => { const o = mkOv('cbpOv', `<div class="dlg" style="width:min(680px,100%);max-height:92vh;overflow:auto"><h3>☁ اختيار نسخة من Google Drive</h3>
      <div style="max-height:300px;overflow:auto;border:1px solid var(--line,#ddd);border-radius:8px"><table class="adm-t" style="margin:0"><thead><tr><th></th><th>التاريخ</th><th>الوقت</th><th>الحاسبة</th><th>الحجم</th></tr></thead><tbody>
      ${L.map((f, i) => `<tr><td><input type="radio" name="cbF" value="${i}" ${i ? '' : 'checked'}></td><td dir="ltr" style="text-align:right">${esc(f.day)}</td><td dir="ltr" style="text-align:right">${esc(f.time)}</td><td>${esc(f.device)}${f.suspect ? ' <small class="adm-bad">(مشبوهة)</small>' : ''}</td><td>${mb(f.size)}</td></tr>`).join('')}</tbody></table></div>
      <label class="ml">كلمة سر النسخة <small>(اتركها فارغة لاستعمال المحفوظة في هذه الحاسبة)</small><input id="cbpP" type="password" autocomplete="off" style="width:260px"></label>
      <div class="row"><button class="btn" id="cbpNo">إلغاء</button><button class="btn pri" id="cbpGo">⬇ تنزيل وفتح</button></div></div>`); open('cbpOv');
      o.onclick = async e => { const b = e.target.closest('button'); if (e.target === o || (b && b.id === 'cbpNo')) { close('cbpOv'); return res(null); } if (!b || b.id !== 'cbpGo') return;
        const i = +((o.querySelector('[name=cbF]:checked') || {}).value || 0); b.disabled = true; b.textContent = '⏳ جارٍ التنزيل وفك التشفير…';
        const r = await D.cbFetch(L[i].id, $('cbpP').value); if (r && r.error) { b.disabled = false; b.textContent = '⬇ تنزيل وفتح'; fl('✗ ' + r.error, true); return; }
        close('cbpOv'); res(r); }; });
  }
  if (D.onCb) D.onCb(st => { if ($('cbOv') && !$('cbOv').hidden && !st.running) $('cbOv').innerHTML = cbHtml(st); });

  /* ---------- «☁ القناة الاحتياطية عبر Google Drive» داخل نافذة المزامنة: الربط ببريد القسم ومشاركته مع حاسبات اللجان ---------- */
  async function rlBox() {
    const ov = $('syOv'); if (!ov || !D.gdStatus) return; let box = $('syRl');
    if (!box) { box = document.createElement('div'); box.id = 'syRl'; box.className = 'adm-box'; const at = $('syStat'); at.parentNode.insertBefore(box, at); }
    const mode = ($('syMode') || {}).value || 'off'; if (mode === 'off') { box.hidden = true; return; } box.hidden = false;
    const st = (await D.gdStatus()) || {}, sh = (await D.gdShareState()) || {}, sy = (D.syncGet && D.syncGet()) || {}, savedMode = sy.mode || 'off';
    const line = st.connected ? `<span class="adm-ok">✔ هذه الحاسبة مربوطة ببريد القسم <b dir="ltr">${esc(st.email || '')}</b></span>`
      : st.configured ? '<span class="adm-warn">أُدخل معرّف التطبيق — بقي تسجيل الدخول ببريد القسم</span>' : '<span class="adm-warn">⚠ هذه الحاسبة غير مربوطة ببريد القسم في Google Drive</span>';
    let body = '';
    if (mode === 'server') {
      body = !st.connected ? '<p class="hint" style="margin:4px 0">اربط حاسبة القسم أولاً (أدناه)، ثم فعّل المشاركة.</p>'
        : savedMode !== 'server' ? '<p class="hint" style="margin:4px 0">احفظ هذا الجهاز «حاسبة القسم» أولاً («حفظ وتشغيل») ثم افتح النافذة من جديد لتفعيل المشاركة.</p>'
        : sh.on ? `<div class="adm-ok">✔ القناة الاحتياطية مفعّلة — حاسبات اللجان تأخذ الربط تلقائياً عند اتصالها بالشبكة الداخلية، وتستعمل Drive وحدها إن انقطعت الشبكة.</div>
             <div class="row" style="justify-content:flex-start;margin:4px 0"><input id="rlPw" type="password" placeholder="كلمة سر المدير" autocomplete="off" style="width:170px;letter-spacing:normal;font-family:inherit;text-align:right;direction:rtl"><button class="btn" id="rlOff" type="button">⏸ إيقاف القناة الاحتياطية</button></div>`
        : `<div class="adm-warn">القناة الاحتياطية غير مفعّلة.</div>
             <div class="row" style="justify-content:flex-start;margin:4px 0"><input id="rlPw" type="password" placeholder="كلمة سر المدير" autocomplete="off" style="width:170px;letter-spacing:normal;font-family:inherit;text-align:right;direction:rtl"><button class="btn pri" id="rlOn" type="button">☁ تفعيل القناة الاحتياطية ومشاركة الربط مع اللجان</button></div>`;
    } else {
      body = st.connected ? '<div class="adm-ok">✔ القناة الاحتياطية جاهزة: إن تعذّر الوصول إلى حاسبة القسم عبر الشبكة الداخلية تتم المزامنة عبر الانترنت تلقائياً.</div>'
        : '<p class="hint" style="margin:4px 0">لا حاجة لعمل شيء هنا عادةً: إذا فعّل مدير القسم القناة الاحتياطية في حاسبة القسم يصل الربط إلى هذه الحاسبة تلقائياً عند أول اتصال بالشبكة الداخلية. أو اربطها يدوياً أدناه.</p>';
    }
    const setup = st.connected ? '' : `<details style="margin-top:4px"${mode === 'server' ? ' open' : ''}><summary style="cursor:pointer;font-weight:700">🔗 ربط هذه الحاسبة ببريد القسم</summary>
      <label class="ml">رمز إعداد Drive (من حاسبة مربوطة — يبدأ بـ GD1.)<input id="rlImp" dir="ltr" placeholder="GD1.…" style="width:100%"></label><button class="btn" id="rlImpGo" type="button">تطبيق الرمز</button>
      <details style="margin:6px 0"><summary style="cursor:pointer">أو معرّف التطبيق من Google Cloud (أول مرة فقط)</summary>
        <label class="ml">Client ID<input id="rlId" dir="ltr" placeholder="....apps.googleusercontent.com" style="width:100%"></label><label class="ml">Client secret<input id="rlSec" type="password" dir="ltr" autocomplete="off" style="width:100%"></label><button class="btn" id="rlSave" type="button">حفظ معرّف التطبيق</button></details>
      <button class="btn pri" id="rlGo" type="button"${st.configured ? '' : ' disabled'}>تسجيل الدخول ببريد القسم (يفتح المتصفح)</button></details>`;
    box.innerHTML = `<b>☁ القناة الاحتياطية عبر Google Drive</b> <small>(تعمل فقط عند انقطاع الشبكة الداخلية — كل ما يمر فيها مشفّر)</small><br>${line}${body}${setup}<div id="rlMsg" class="adm-bad" style="min-height:1.2em"></div>`;
  }
  const rlMsg = (t, good) => { const m = $('rlMsg'); if (m) { m.className = good ? 'adm-ok' : 'adm-bad'; m.textContent = t || ''; } };
  document.addEventListener('click', async e => { const t = e.target; if (!t || !t.closest || !t.closest('#syRl')) { if (t && (t.id === 'bSync' || (t.closest && t.closest('#bSync')))) setTimeout(rlBox, 60); return; }
    if (t.id === 'rlImpGo') { const r = await D.gdImport($('rlImp').value); if (r && r.error) return rlMsg(r.error); await rlBox(); return rlMsg('✔ طُبّق الرمز — اضغط «تسجيل الدخول ببريد القسم»', true); }
    if (t.id === 'rlSave') { const r = await D.gdSetApp($('rlId').value, $('rlSec').value); if (r && r.error) return rlMsg(r.error); await rlBox(); return rlMsg('✔ حُفظ معرّف التطبيق — اضغط «تسجيل الدخول ببريد القسم»', true); }
    if (t.id === 'rlGo') { t.disabled = true; t.textContent = '⏳ أكمل تسجيل الدخول في المتصفح…'; const r = await D.gdConnect(''); if (r && r.error) { t.disabled = false; t.textContent = 'تسجيل الدخول ببريد القسم (يفتح المتصفح)'; return rlMsg(r.error); } await rlBox(); return rlMsg('✔ رُبطت الحاسبة ببريد القسم', true); }
    if (t.id === 'rlOn' || t.id === 'rlOff') { const on = t.id === 'rlOn'; if (!on && !confirm('إيقاف القناة الاحتياطية؟ تبقى المزامنة عبر الشبكة الداخلية كما هي.')) return;
      const r = await D.gdShare(on, ($('rlPw') || {}).value || ''); if (r && r.error) return rlMsg(r.error); await rlBox(); return rlMsg(on ? '✔ فُعّلت القناة الاحتياطية — تبدأ خلال دقيقة' : 'أُوقفت القناة الاحتياطية', true); } });
  document.addEventListener('change', e => { if (e.target && e.target.id === 'syMode') rlBox(); });

  /* ---------- حالة الحاسبات المتصلة ---------- */
  function pzHtml() {
    const P = D.syncPeers() || { self: {}, list: [] }, me = P.self || {}, L = P.list || [];
    const cmp = v => String(v || '').split('.').map(n => +n || 0), newer = (a, b) => { const x = cmp(a), y = cmp(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
    const st = t => !t ? '<span class="adm-bad">●</span> لم يتصل' : Date.now() - t < 3 * 60000 ? '<span class="adm-ok">●</span> متصلة الآن' : Date.now() - t < 24 * 3600000 ? '<span class="adm-warn">●</span> اتصلت اليوم' : '<span class="adm-bad">●</span> منقطعة';
    const verCell = v => !v ? '<span class="adm-warn">قديم (قبل 1.53.0)</span>' : v === me.ver ? `<span class="adm-ok">${esc(v)}</span>` : newer(me.ver, v) ? `<span class="adm-bad">${esc(v)} — أقدم، حدّثها</span>` : `<span class="adm-warn">${esc(v)} — أحدث من هذه الحاسبة</span>`;
    const modeT = { server: '🏢 حاسبة القسم (الخادم)', client: '💻 حاسبة لجنة', off: 'المزامنة معطّلة (مستقلة)' }[me.mode] || '—';
    let body = '';
    if (me.mode === 'server') {
      body = L.length ? `<table class="adm-t"><thead><tr><th>الحاسبة</th><th>العنوان</th><th>الإصدار</th><th>آخر اتصال</th><th>الحالة</th></tr></thead><tbody>${L.map(p => `<tr><td><b>${esc(p.name || '(بلا اسم)')}</b></td><td style="direction:ltr;text-align:right">${esc(p.ip || '')}</td><td>${verCell(p.ver)}</td><td>${tm(p.last)}<br><small>${ago(p.last)}</small></td><td>${st(p.last)}</td></tr>`).join('')}</tbody></table>`
        : '<div class="adm-box">لم تتصل بهذه الحاسبة أي حاسبة لجنة بعد. تظهر هنا كل حاسبة بعد أول مزامنة لها.</div>';
      const old = L.filter(p => !p.ver || newer(me.ver, p.ver)).length, off = L.filter(p => !p.last || Date.now() - p.last > 24 * 3600000).length;
      body += `<div class="adm-box" id="pzOffer">🔄 التحديث عبر الشبكة: …</div>`;
      body += `<div class="adm-box">${L.length} حاسبة لجنة — ${old ? `<span class="adm-bad">${old} على إصدار أقدم</span>` : '<span class="adm-ok">كلها على هذا الإصدار أو أحدث</span>'} — ${off ? `<span class="adm-bad">${off} منقطعة منذ أكثر من يوم</span>` : '<span class="adm-ok">لا حاسبة منقطعة</span>'}</div>`;
    } else if (me.mode === 'client') {
      body = `<div class="adm-box">هذه حاسبة لجنة. حالة كل الحاسبات تُرى على <b>حاسبة القسم</b>.<br>
        آخر مزامنة ناجحة: <b>${tm(me.last)}</b> (${ago(me.last)}) — ${me.ok ? '<span class="adm-ok">متصلة</span>' : `<span class="adm-bad">غير متصلة${me.error ? ': ' + esc(me.error) : ''}</span>`}<br>
        حاسبة القسم: <b>${esc(me.serverName || '—')}</b> — إصدارها: ${me.serverVer ? (me.serverVer === me.ver ? `<span class="adm-ok">${esc(me.serverVer)} (مثل هذه الحاسبة)</span>` : `<span class="adm-bad">${esc(me.serverVer)} — يختلف عن هذه الحاسبة (${esc(me.ver)})</span>`) : '<span class="adm-warn">قديم (قبل 1.53.0) أو لم يُعرف بعد</span>'}</div>`;
    } else body = '<div class="adm-box">المزامنة معطّلة على هذه الحاسبة. اضبطها من 🔄 لتظهر الحاسبات المتصلة.</div>';
    return `<div class="dlg" style="width:min(760px,100%)"><h3>🖥 حالة الحاسبات المتصلة</h3>
      <p>هذه الحاسبة: <b>${esc(me.name || '')}</b> — ${modeT} — الإصدار <b>${esc(me.ver || '')}</b></p>${body}
      <p class="hint">● أخضر: اتصلت خلال 3 دقائق — ● برتقالي: اتصلت اليوم — ● أحمر: منقطعة منذ أكثر من يوم. يُستحسن أن تكون كل الحاسبات على الإصدار نفسه.</p>
      <div class="row"><button class="btn" id="pzNo">إغلاق</button><button class="btn pri" id="pzRe">↻ تحديث</button></div></div>`;
  }
  let pzT = null;
  async function pzOffer() { const el = $('pzOffer'); if (!el || !D.updOffer) return; const o = await D.updOffer();
    el.innerHTML = o ? `🔄 <b>التحديث عبر الشبكة:</b> هذه الحاسبة تعرض الإصدار <b>${esc(o.ver)}</b> (${mb(o.size)}) على حاسبات اللجان؛ كل حاسبة أقدم يظهر فيها «يتوفر تحديث» بعد مزامنتها.` : '🔄 <b>التحديث عبر الشبكة:</b> غير متاح في هذا التشغيل (يعمل حين يُشغَّل البرنامج من ملفه المستقل .exe).'; }
  function pzShow() { const o = mkOv('pzOv', pzHtml()); open('pzOv'); pzOffer(); clearInterval(pzT); pzT = setInterval(() => { if (o.hidden) return clearInterval(pzT); o.innerHTML = pzHtml(); pzOffer(); }, 20000);
    o.onclick = e => { const b = e.target.closest('button'); if (e.target === o || (b && b.id === 'pzNo')) { clearInterval(pzT); return close('pzOv'); } if (b && b.id === 'pzRe') { o.innerHTML = pzHtml(); pzOffer(); } }; }
  /* ---------- التحديث من حاسبة القسم (حاسبة لجنة) ---------- */
  function updBar(st) {
    let b = $('updBar');
    const show = st && (st.avail || st.phase || st.error);
    if (!show) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'updBar'; b.style.cssText = 'position:fixed;z-index:51;left:50%;transform:translateX(-50%);bottom:34px;background:#e8f3ec;color:#14532d;border:1.5px solid #1f6b3a;border-radius:10px;padding:8px 14px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.15);display:flex;gap:10px;align-items:center;max-width:92vw'; document.body.appendChild(b); }
    const pct = st.size ? Math.min(100, Math.round(st.got / st.size * 100)) : 0, v = st.avail ? st.avail.ver : (st.ready && st.ready.ver) || '';
    const btn = 'font:inherit;font-weight:700;border-radius:8px;border:1px solid #1f6b3a;background:#fff;color:#1f6b3a;padding:4px 10px;cursor:pointer';
    b.innerHTML = st.phase === 'download' ? `<span>⏳ تنزيل الإصدار ${esc(v)} من حاسبة القسم… ${pct}%</span>`
      : st.phase === 'ready' ? `<span>✔ نُزّل الإصدار ${esc(v)} وتُحقق من سلامته. يُغلق البرنامج ويُفتح بالإصدار الجديد خلال ثوانٍ — البيانات لا تتغير.</span><button data-upd="apply" style="${btn};background:#1f6b3a;color:#fff">إعادة التشغيل الآن</button><button data-upd="later" style="${btn}">لاحقاً</button>`
      : st.error && !st.avail ? `<span style="color:#b42318">✗ ${esc(st.error)}</span><button data-upd="hide" style="${btn}">إخفاء</button>`
      : `<span>🔔 يتوفر الإصدار ${esc(v)} من حاسبة القسم (هذه الحاسبة ${esc(st.cur)})${st.error ? ' — <span style="color:#b42318">' + esc(st.error) + '</span>' : ''}</span><button data-upd="fetch" style="${btn};background:#1f6b3a;color:#fff">تحديث الآن</button><button data-upd="hide" style="${btn}">لاحقاً</button>`;
    b.onclick = async e => { const k = e.target.dataset && e.target.dataset.upd; if (!k) return;
      if (k === 'hide' || k === 'later') { b.remove(); return; }
      if (k === 'fetch') { const r = await D.updFetch(); if (!r.ok) fl('✗ ' + r.msg, true); return; }
      if (k === 'apply') { const r = await D.updApply(); if (r && r.dry) fl('تشغيل تجريبي: سكربت الاستبدال جاهز'); else if (!(r && r.ok)) fl('✗ ' + ((r && r.msg) || 'تعذّر التحديث'), true); }
    };
  }
  if (D.onUpd) { D.onUpd(updBar); setTimeout(() => updBar(D.updGet()), 6000); }
  /* ---------- ↺ استرجاع نسخة احتياطية / 💾 حفظ نسخة كاملة (ملف واحد لكل الأنظمة) ---------- */
  let rbL = [], rbSel = null, rbInfo = null;
  const dmy = s => { const d = new Date(s); if (isNaN(d)) return String(s || '').slice(0, 10); return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function rbHtml() {
    const rows = rbL.map(x => `<tr class="rb-r${rbSel === x.key ? ' on' : ''}" data-rb="${x.key}" style="cursor:pointer${rbSel === x.key ? ';background:rgba(31,107,58,.12)' : ''}"><td><input type="radio" name="rbk" ${rbSel === x.key ? 'checked' : ''}></td>
      <td dir="ltr" style="text-align:right">${esc(dmy(x.at))}</td><td>${esc(x.where)}${x.safe ? ' <small class="adm-warn">(قبل استرجاع سابق)</small>' : ''}${x.legacy ? ' <small>(قديمة: ملف لكل نظام)</small>' : ''}</td>
      <td>${Object.keys(x.sys || {}).length} نظاماً${x.attachments ? ' + مرفقات الأرشيف' : ''}</td><td>${x.size ? mb(x.size) : ''}</td></tr>`).join('');
    const det = !rbInfo ? '<p class="hint">اختر نسخة من القائمة لتظهر أنظمتها.</p>' : rbInfo.error ? `<div class="adm-box adm-bad">${esc(rbInfo.error)}</div>`
      : `<table class="adm-t"><thead><tr><th><input type="checkbox" id="rbAll" checked></th><th>النظام</th><th>السجلات في النسخة</th><th>السجلات الآن</th></tr></thead><tbody>${rbInfo.rows.map(r => `<tr${r.has ? '' : ' style="opacity:.45"'}><td><input type="checkbox" data-rbs="${r.id}" ${r.has ? 'checked' : 'disabled'}></td><td>${esc(r.t)}${r.arf ? ` <small>(${r.arf} ملف مرفق)</small>` : ''}</td><td>${r.has ? (r.inB == null ? '✓' : r.inB) : '—'}</td><td>${r.now == null ? '—' : r.now}</td></tr>`).join('')}</tbody></table>`;
    return `<div class="dlg" style="width:min(820px,100%);max-height:92vh;overflow:auto"><h3>↺ استرجاع نسخة احتياطية</h3>
      <p class="hint" style="margin-top:0">كل نسخة <b>ملف واحد</b> يضم كل الأنظمة. اختر النسخة، ثم الأنظمة التي تُسترجع. قبل الاسترجاع يحفظ البرنامج تلقائياً نسخة «قبل الاسترجاع» من الحالة الحالية، فيمكن التراجع باسترجاعها.</p>
      <div style="max-height:260px;overflow:auto;border:1px solid var(--line,#ddd);border-radius:8px"><table class="adm-t" style="margin:0"><thead><tr><th></th><th>التاريخ</th><th>المكان</th><th>المحتوى</th><th>الحجم</th></tr></thead><tbody>${rows || '<tr><td colspan="5">لا توجد نسخ بعد — تُعمل أول نسخة يومية بعد دقيقة من تشغيل البرنامج.</td></tr>'}</tbody></table></div>
      <div class="row" style="justify-content:flex-start"><button class="btn" id="rbPick">📂 ملف نسخة آخر…</button>${D.cbList ? '<button class="btn" id="rbCloud">☁ نسخة من Google Drive…</button>' : ''}<button class="btn" id="rbSave">💾 حفظ نسخة كاملة الآن (ملف واحد)</button></div>
      ${det}
      ${rbInfo && !rbInfo.error ? `<label class="ml">كلمة سر المدير (للاسترجاع)<input id="rbPw" type="password" autocomplete="off" style="width:220px"></label>
      <p class="hint">السجلات في الأنظمة المختارة تُستبدل بما في النسخة. إن كانت الحاسبة متزامنة مع حاسبات أخرى فقد تعيد المزامنة إليها التعديلات الأحدث الموجودة على تلك الحاسبات.</p>` : ''}
      <div class="row"><button class="btn" id="rbNo">إغلاق</button>${rbInfo && !rbInfo.error ? '<button class="btn pri" id="rbGo">↺ استرجاع الأنظمة المحددة</button>' : ''}</div></div>`;
  }
  async function rbShow(cloud) { rbSel = null; rbInfo = null; const L = await D.bkList(); rbL = Array.isArray(L) ? L : []; const o = mkOv('rbOv', rbHtml()); open('rbOv');
    if (cloud === true && D.cbList) setTimeout(() => { const x = $('rbCloud'); if (x) x.click(); }, 50);
    o.onclick = async e => { const b = e.target.closest('button'), tr = e.target.closest('[data-rb]');
      if (e.target === o) return close('rbOv');
      if (tr && !b) { rbSel = +tr.dataset.rb; rbInfo = { rows: [] }; o.innerHTML = rbHtml(); rbInfo = await D.bkInspect(rbSel); o.innerHTML = rbHtml(); return; }
      if (e.target.id === 'rbAll') { o.querySelectorAll('[data-rbs]:not([disabled])').forEach(c => { c.checked = e.target.checked; }); return; }
      if (!b) return;
      if (b.id === 'rbNo') return close('rbOv');
      if (b.id === 'rbCloud') { const r = await cbPick(); if (!r) return; rbL.push({ key: r.key, where: 'Google Drive (مشفّرة)', at: r.at, size: 0, sys: r.sys || {}, device: r.device }); rbSel = r.key; rbInfo = await D.bkInspect(r.key); o.innerHTML = rbHtml(); return; }
      if (b.id === 'rbPick') { const k = await D.bkPick(); if (k == null) return; rbL.push({ key: k, where: 'ملف مختار', at: '', size: 0, sys: {} }); rbSel = k; rbInfo = await D.bkInspect(k); o.innerHTML = rbHtml(); return; }
      if (b.id === 'rbSave') { const r = await D.bkSave(true); if (r && r.ok) fl('✔ حُفظت نسخة كاملة بملف واحد: ' + r.file + ' (' + mb(r.size) + ')'); else if (r && r.error) fl('✗ ' + r.error, true); return; }
      if (b.id === 'rbGo') { const ids = [...o.querySelectorAll('[data-rbs]:checked')].map(c => c.dataset.rbs); if (!ids.length) return fl('اختر نظاماً واحداً على الأقل', true);
        const x = rbL.find(y => y.key === rbSel) || {};
        if (!confirm(`استرجاع ${ids.length} نظاماً من نسخة ${dmy(x.at)}؟\nستُستبدل السجلات الحالية لهذه الأنظمة بما في النسخة (تُحفظ قبلها نسخة «قبل الاسترجاع»).`)) return;
        b.disabled = true; b.textContent = '⏳ جارٍ الاسترجاع…'; const r = await D.bkRestore(rbSel, ids, ($('rbPw') || {}).value || '');
        if (r && r.ok) { close('rbOv'); fl(`✔ استُرجع ${r.done.length} نظاماً${r.skipped.length ? ' — لم يُسترجع: ' + r.skipped.join('، ') : ''}. تُعاد تهيئة البرنامج…`); }
        else { b.disabled = false; b.textContent = '↺ استرجاع الأنظمة المحددة'; fl('✗ ' + ((r && r.error) || 'تعذّر الاسترجاع'), true); } } };
  }
  async function bkSave() { const r = await D.bkSave(true); if (r && r.ok) fl('✔ حُفظت نسخة كاملة بملف واحد: ' + r.file + ' (' + mb(r.size) + ')'); else if (r && r.error) fl('✗ ' + r.error, true); }
  if (D.onCmd) D.onCmd(c => { if (c === 'xbackup') xbShow(); else if (c === 'cbackup' && D.cbGet) cbShow(); else if (c === 'peers') pzShow(); else if (c === 'restore' && D.bkList) rbShow(); else if (c === 'bksave' && D.bkSave) bkSave(); });
  window.AnbarAdmin = { rlBox, cbShow, xbShow, pzShow, rbShow, bkSave, banner: () => banner(D.xbGet()), updBar: () => updBar(D.updGet()) };
})();
