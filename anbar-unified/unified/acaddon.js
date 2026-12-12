/* إضافة البرنامج الموحد داخل نظام الاستلام (يُحقن في صفحاته دون تعديل ملف الاستلام التنفيذي):
   1) لقطة سجلات الشهادات الأربع للوحة سير المعاملات (المعاملة = الشهادة؛ تُعدّ «منجزة» عند صدورها بعدد وتاريخ).
   2) عند إصدار الشهادة (طباعة / PDF): تنبيه مدخل البيانات إن كان ما يفتحه رمز QR قد يختلف عن المطبوع:
      - الرمز يفتح رابط ملف PDF رُبط والبيانات بشكل آخر (تغيّر «رمز التحقق» بعد ربط الرابط) ← سيفتح نسخة قديمة.
      - الرابط نفسه مستعمل لشهادة أخرى، أو اسم الملف في الرابط لرقم شهادة آخر.
      - بلا رابط: الرمز يحمل بيانات المحضر نصاً من الحقول نفسها (مطابق للمطبوع). */
(function () {
  'use strict';
  if (window.__acAddon) return; window.__acAddon = 1;
  const D = window.desktop || {};
  const TYPES = { pac: 'pac_records_v1', pap: 'pap_records_v1', fac: 'fac_records_v1', fpa: 'fpa_records_v1', rac: 'rac_records_v1' };   // rac: الاستلام (واقع حال)
  const recsOf = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } };
  /* ---------- 1) اللقطة ---------- */
  function snap() {
    const recs = [];
    for (const [t, k] of Object.entries(TYPES)) for (const [serial, r] of Object.entries(recsOf(k))) {
      if (!r) continue;
      recs.push({ t, serial: String(r.serial || serial), pName: String(r.pName || ''), fileNo: String(r.fileNo || ''), contractor: String(r.contractor || ''),
        resEng: String(r.resEng || ''), cNo: String(r.cNo || ''), outNo: String(r.outNo || ''), outDate: String(r.outDate || '') });
    }
    return { recs };
  }
  let last = '';
  function push() { try { const s = snap(), j = JSON.stringify(s); if (j === last) return; last = j; if (D.acFlowSnap) D.acFlowSnap(s); } catch (_) {} }
  /* سجلات الشهادات الأربع كما هي ← نسخة في مجلد البيانات (تدخل النسخة الاحتياطية بملف واحد) */
  let lastR = '';
  function pushRecs() { try { const d = {}; for (const [t, k] of Object.entries(TYPES)) d[t] = localStorage.getItem(k); const j = JSON.stringify(d); if (j === lastR) return; lastR = j; if (D.acRecsSave) D.acRecsSave(d); } catch (_) {} }
  push(); pushRecs(); setInterval(() => { push(); pushRecs(); }, 4000);
  /* الصفحة الرئيسية للنظام: بطاقة «الاستلام (واقع حال)» بعد بطاقة الاستلام الأولي */
  try { const pa = document.querySelector('a.card[href="preliminary.html"]'); if (pa && !document.querySelector('a.card[href="reality.html"]')) { const a = document.createElement('a'); a.className = 'card'; a.href = 'reality.html'; a.style.setProperty('--c', '#D9480F');
    a.innerHTML = '<i>RA</i><b>الاستلام (واقع حال)</b><span>محضر وشهادة ذرعة واقع حال للمشروع — بنموذج الاستلام الأولي.</span>'; pa.after(a); } } catch (_) {}
  window.addEventListener('beforeunload', () => { push(); pushRecs(); });

  /* ---------- 1ب) خانات المصادقة في المحاضر المطبوعة (2.20.6، بطلب القسم) ----------
     «ممثل لجنة المتابعة» ← «تأييد ممثل لجنة المتابعة»، و«مصادقة الجهة المستفيدة من المشروع» ← مع «(الاسم والتوقيع والختم)».
     يُستبدل في نص HTML قبل وضعه في الصفحة (القياس والتقسيم إلى صفحات ثم الصفحات نفسها) فيُحسب الطول بالنص الجديد.
     العنوان المطبوع فقط — خانات الإدخال والبيانات المحفوظة ورمز QR والعدّاد كما هي. */
  /* 2.22.1: «المدد الإضافية والتوقفات» في سطر مستقل بعرض الجدول (كما في الاستلام النهائي) بدل نصف السطر بجانب «المدة التعاقدية» — كانت تأخذ مساحة طولية */
  const EXT_RE = /<tr><td class="k">المدة التعاقدية:-<\/td><td class="c">([\s\S]*?)<\/td><td class="k2">المدد الإضافية والتوقفات:-<\/td><td style="([^"]*)">([\s\S]*?)<\/td><\/tr>/g;
  const EXT_FIX = s => s.indexOf('<td class="k2">المدد الإضافية والتوقفات:-') < 0 ? s
    : s.replace(EXT_RE, (_, dur, st, ext) => '<tr><td class="k">المدة التعاقدية:-</td><td colspan="3">' + dur + '</td></tr><tr><td class="k">المدد الإضافية والتوقفات:-</td><td colspan="3" style="' + st + '">' + ext + '</td></tr>');
  const SIG_FIX = s => SIG_FIX0(EXT_FIX(s));
  const SIG_FIX0 = s => s.indexOf('<b>ممثل لجنة المتابعة') < 0 && s.indexOf('<b>مصادقة الجهة المستفيدة من المشروع') < 0 ? s
    : s.replace(/<b>ممثل لجنة المتابعة<\/b>/g, '<b>تأييد ممثل لجنة المتابعة</b>')
      .replace(/<b>مصادقة الجهة المستفيدة من المشروع(?: <small([^>]*)>\([^)<]*\)<\/small>)?<\/b>/g, (_, st) => '<b>مصادقة الجهة المستفيدة من المشروع <small' + (st || ' style="font-weight:400;color:#333"') + '>(الاسم والتوقيع والختم)</small></b>');
  try { const P = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    if (P && P.set && !Element.prototype.__acSig) { Object.defineProperty(Element.prototype, '__acSig', { value: 1 });
      Object.defineProperty(Element.prototype, 'innerHTML', { configurable: true, enumerable: P.enumerable, get: P.get, set(v) { P.set.call(this, typeof v === 'string' ? SIG_FIX(v) : v); } }); }
    if ([...document.querySelectorAll('.appr')].some(e => SIG_FIX(e.innerHTML) !== e.innerHTML) || [...document.querySelectorAll('td.k2')].some(e => /المدد الإضافية والتوقفات/.test(e.textContent))) { try { if (typeof render === 'function') render(); } catch (_) {}   // ما رُسم قبل الحقن: يُعاد الرسم فيُعاد التقسيم
      document.querySelectorAll('.appr').forEach(e => { const h = e.innerHTML, n = SIG_FIX(h); if (n !== h) e.innerHTML = n; }); }
  } catch (_) {}
  window.__acSigFix = SIG_FIX;

  /* ---------- 2) رمز QR مقابل المطبوع ---------- */
  const T = (() => { try { return typeof KEY !== 'undefined' ? Object.keys(TYPES).find(t => TYPES[t] === KEY) : null; } catch (_) { return null; } })();   // KEY: مفتاح سجلات الصفحة
  if (!T || typeof collect !== 'function') return;
  const $ = id => document.getElementById(id);
  const BK = 'acq_qrbind_v1';
  const binds = () => { try { return JSON.parse(localStorage.getItem(BK) || '{}') || {}; } catch (_) { return {}; } };
  const putBind = (k, v) => { try { const b = binds(); if (v) b[k] = v; else delete b[k]; localStorage.setItem(BK, JSON.stringify(b)); } catch (_) {} };
  function qrUrlOf(o) {
    const base = (($('baseUrl') || {}).value || '').trim();
    let u = ''; try { u = cleanUrl(o.pdfUrl); } catch (_) { u = String(o.pdfUrl || '').trim(); }
    return u || (base && o.serial ? base.replace(/\/?$/, '/') + encodeURIComponent(o.serial) + '.pdf' : '');
  }
  const ver = () => String(window.__ver || '');
  /* الرابط الآن مربوط بأي بيانات؟ يُربط عند كتابة/لصق الرابط (أو أول مرة يُرى) بالبيانات الحالية */
  function bindNow(force) {
    const o = collect(); if (!o.serial) return; const u = qrUrlOf(o), k = T + ':' + o.serial, b = binds()[k];
    if (!u) { if (b) putBind(k, null); return; }
    if (force || !b || b.url !== u) putBind(k, { url: u, ver: ver(), at: Date.now() });
  }
  function problems() {
    const o = collect(), out = []; if (!o.serial) return out;
    const u = qrUrlOf(o); if (!u) return out;   // بلا رابط: الرمز نص من الحقول نفسها
    const b = binds()[T + ':' + o.serial];
    if (b && b.url === u && b.ver && ver() && b.ver !== ver())
      out.push(`رمز QR يفتح ملف PDF رُبط حين كانت بيانات الشهادة مختلفة (رمز التحقق عند الربط ${b.ver}، والمطبوع الآن ${ver()}): من يمسح الرمز سيرى نسخة قديمة تختلف عن هذه الورقة. اطبع/احفظ PDF الجديد وارفعه، ثم ضع رابطه الجديد.`);
    for (const [t, k] of Object.entries(TYPES)) for (const [s, r] of Object.entries(recsOf(k))) {
      if (!r || (t === T && String(r.serial || s) === String(o.serial))) continue;
      let ru = ''; try { ru = cleanUrl(r.pdfUrl); } catch (_) { ru = String(r.pdfUrl || '').trim(); }
      if (ru && ru === u) out.push(`رابط QR نفسه مستعمل في شهادة أخرى (رقم ${r.serial || s}${r.pName ? ' — ' + String(r.pName).slice(0, 40) : ''}): الرمز سيفتح تلك الشهادة لا هذه.`);
      else if (t === T && String(r.serial || s).length >= 3 && decodeURIComponent(u).includes(String(r.serial || s)) && !decodeURIComponent(u).includes(String(o.serial)))
        out.push(`اسم الملف في رابط QR يحمل رقم شهادة أخرى (${r.serial || s}) لا رقم هذه الشهادة (${o.serial}).`);
    }
    return [...new Set(out)];
  }
  /* سطر حالة دائم تحت حالة رمز QR في الصفحة */
  function paint() {
    const st = $('qrStatus'); if (!st) return; let el = $('acqChk');
    if (!el) { el = document.createElement('div'); el.id = 'acqChk'; el.style.cssText = 'margin-top:6px;padding:6px 10px;border-radius:8px;font-size:13px;line-height:1.7'; st.insertAdjacentElement('afterend', el); }
    const P = problems(), o = collect(), u = qrUrlOf(o);
    if (P.length) { el.style.background = '#fdecea'; el.style.color = '#8b1a1a'; el.innerHTML = '⚠ <b>رمز QR قد لا يطابق المطبوع:</b><br>' + P.map(x => '• ' + x.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))).join('<br>'); }
    else { el.style.background = '#e8f5e9'; el.style.color = '#1b5e20'; el.textContent = u ? '✔ بيانات المطبوع مطابقة لما رُبط به رابط رمز QR' : '✔ رمز QR يحمل بيانات الشهادة المطبوعة نفسها'; }
  }
  document.addEventListener('input', e => { if (e.target && (e.target.id === 'pdfUrl' || e.target.id === 'baseUrl')) setTimeout(() => { bindNow(true); paint(); }, 0); else setTimeout(paint, 0); }, true);
  document.addEventListener('change', () => setTimeout(paint, 0), true);
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('#btnPrint,#btnPdf,#btnLoad,#btnNew,#btnSave');
    if (!b) return;
    if (b.id === 'btnLoad' || b.id === 'btnNew' || b.id === 'btnSave') { setTimeout(() => { bindNow(false); paint(); push(); }, 50); return; }
    /* الإصدار (طباعة / PDF): تنبيه قبل أن يطبع */
    const P = problems();
    if (P.length && !confirm('⚠ تنبيه قبل إصدار الشهادة — رمز QR قد لا يطابق المطبوع:\n\n• ' + P.join('\n• ') + '\n\n«موافق» = أصدرها هكذا   ·   «إلغاء» = لا تُصدر الآن (صحّح الرابط أولاً)')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    setTimeout(push, 500);
  }, true);
  setTimeout(() => { bindNow(false); paint(); }, 300);

  /* ---------- 3) «☁ إصدار ورفع إلى Drive» (بريد القسم): رابط ثابت يُحجز قبل الطباعة ← رمز QR ← PDF ← يُرفع على الرابط نفسه ---------- */
  const TNAME = { pac: 'محضر الاستلام الأولي', pap: 'الاستلام الأولي الجزئي', fac: 'الاستلام النهائي', fpa: 'الاستلام النهائي الجزئي' };
  const GK = 'acq_gd_v1', gmap = () => { try { return JSON.parse(localStorage.getItem(GK) || '{}') || {}; } catch (_) { return {}; } };
  const gput = (k, v) => { try { const m = gmap(); m[k] = v; localStorage.setItem(GK, JSON.stringify(m)); } catch (_) {} };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const say = (m, bad) => { try { if (typeof toast === 'function') { toast(m); return; } } catch (_) {} if (bad) alert(m); };
  const escH = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let gdBusy = false;
  async function gdIssue() {
    if (gdBusy || !D.gdStatus) return; const st = await D.gdStatus(); if (!st || !st.connected) { gdDlg(); return; }
    gdBusy = true; const btn = $('btnGd'), lbl = btn ? btn.textContent : '';
    const step = t => { if (btn) btn.textContent = '⏳ ' + t; };
    try {
      if (!collect().serial) { $('btnSave').click(); await sleep(400); }
      const o = collect(); if (!o.serial) { alert('احفظ الشهادة أولاً'); return; }
      const P = problems().filter(x => !/نسخة قديمة/.test(x)); if (P.length && !confirm('⚠ ' + P.join('\n⚠ ') + '\n\nمتابعة الإصدار؟')) return;
      const k = T + ':' + o.serial, name = `${TNAME[T]} ${o.serial}${o.pName ? ' — ' + String(o.pName).slice(0, 60) : ''}.pdf`.replace(/[\\/:*?"<>|]+/g, ' ');
      let id = gmap()[k];
      if (!id) { step('حجز رابط الملف في Drive…'); const r = await D.gdReserve(name); if (!r || r.error) { alert('تعذّر الحجز في Google Drive:\n' + ((r && r.error) || '')); return; } id = r.id; gput(k, id); if (!r.shared) alert('⚠ ' + r.shareError); }
      const url = `https://drive.google.com/file/d/${id}/view`, f = $('pdfUrl');
      if (f && f.value !== url) { f.value = url; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); }
      try { render(); } catch (_) {}
      await sleep(150); bindNow(true); $('btnSave').click(); await sleep(500);
      step('إنشاء PDF ورفعه…'); const u = await D.gdUpload(id, name);
      if (!u || u.error) { alert('تعذّر رفع PDF الشهادة:\n' + ((u && u.error) || '')); return; }
      paint(); push(); say(`✔ صدرت الشهادة ورُفعت إلى Google Drive (${u.kb} ك.ب) — رمز QR يفتحها عند الجميع`);
      window.__gdLast = { id, url, kb: u.kb };
    } finally { gdBusy = false; if (btn) btn.textContent = lbl; }
  }
  async function gdDlg() {
    let ov = $('gdOv'); if (ov) ov.remove(); ov = document.createElement('div'); ov.id = 'gdOv';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;font:14px Tahoma,Arial,sans-serif;direction:rtl';
    const st = (D.gdStatus && await D.gdStatus()) || {};
    ov.innerHTML = `<div style="background:#fff;border-radius:12px;padding:18px 20px;width:min(620px,94vw);max-height:90vh;overflow:auto;line-height:1.8">
      <h3 style="margin:0 0 8px;color:#1f3a5f">☁ ربط الإصدار ببريد القسم (Google Drive)</h3>
      <div id="gdSt" style="padding:6px 10px;border-radius:8px;background:${st.connected ? '#e8f5e9;color:#1b5e20' : '#fff4e5;color:#8a4b00'}">${st.connected ? '✔ مربوط بـ <b dir="ltr">' + escH(st.email || 'حساب Google') + '</b> — «☁ إصدار ورفع إلى Drive» جاهز' : st.configured ? 'أُدخل معرّف التطبيق — بقي «تسجيل الدخول ببريد القسم»' : 'غير مربوط بعد'}</div>
      <div style="margin:8px 0;padding:8px 10px;border:1px dashed #9db3c9;border-radius:8px;background:#f5f9ff"><b>الأسهل:</b> الصق <b>«رمز إعداد Drive»</b> من حاسبة مربوطة (حاسبة القسم ← هذه النافذة ← «📋 رمز إعداد Drive») — بدل الخطوة ١:
        <input id="gdImp" dir="ltr" style="width:100%;font:inherit;padding:5px;margin-top:4px" placeholder="GD1.…"><button id="gdImpGo" type="button" style="margin-top:4px">تطبيق الرمز</button></div>
      <details ${st.configured ? '' : 'open'} style="margin:8px 0"><summary style="cursor:pointer;font-weight:700">١) معرّف التطبيق من Google Cloud (مرة واحدة)</summary>
        <ol style="margin:6px 0;padding-inline-start:22px;font-size:13px;color:#334">
          <li>ادخل <b dir="ltr">console.cloud.google.com</b> ببريد القسم ← أنشئ مشروعاً (مثلاً: شهادات الاستلام).</li>
          <li>APIs &amp; Services ← Library ← <b>Google Drive API</b> ← Enable.</li>
          <li>OAuth consent screen ← نوع المستخدم <b>Internal</b> (إن ظهر) ← اسم التطبيق وبريد القسم ← حفظ.</li>
          <li>Credentials ← Create credentials ← <b>OAuth client ID</b> ← النوع <b>Desktop app</b> ← انسخ <b>Client ID</b> و<b>Client secret</b> إلى الحقلين أدناه.</li></ol>
        <label style="display:block">Client ID<input id="gdId" dir="ltr" style="width:100%;font:inherit;padding:5px" placeholder="....apps.googleusercontent.com"></label>
        <label style="display:block">Client secret<input id="gdSec" type="password" dir="ltr" style="width:100%;font:inherit;padding:5px" autocomplete="off"></label>
        <button id="gdSave" style="margin-top:6px">حفظ معرّف التطبيق</button> <small style="color:#667">يُحفظ مشفّراً على هذه الحاسبة فقط.</small></details>
      <div style="margin:8px 0"><b>٢)</b> <button id="gdGo" ${st.configured ? '' : 'disabled'} style="background:#1f3a5f;color:#fff;border:0;border-radius:8px;padding:6px 14px">تسجيل الدخول ببريد القسم</button>
        <small style="color:#667">يفتح المتصفح: اختر بريد القسم ووافق — البرنامج يرى ملفات الشهادات التي يرفعها هو فقط.</small></div>
      <div id="gdMsg" style="color:#8b1a1a;min-height:1.4em"></div>
      <div style="display:flex;gap:8px;justify-content:flex-start;margin-top:6px">${st.connected ? '<button id="gdExp" type="button">📋 رمز إعداد Drive لحاسبة أخرى</button>' : ''}${st.connected ? '<button id="gdOff" style="color:#b42318">فصل البريد</button>' : ''}<span style="flex:1"></span><button id="gdX">إغلاق</button></div></div>`;
    document.body.appendChild(ov);
    const msg = t => { $('gdMsg').textContent = t || ''; };
    ov.addEventListener('click', async e => { const t = e.target;
      if (t === ov || t.id === 'gdX') { ov.remove(); return; }
      if (t.id === 'gdSave') { const r = await D.gdSetApp($('gdId').value, $('gdSec').value); if (r && r.error) msg(r.error); else gdDlg(); return; }
      if (t.id === 'gdGo') { t.disabled = true; t.textContent = '⏳ أكمل تسجيل الدخول في المتصفح…'; const r = await D.gdConnect('eng@anbar.iq'); if (r && r.error) { msg(r.error); t.disabled = false; t.textContent = 'تسجيل الدخول ببريد القسم'; } else gdDlg(); return; }
      if (t.id === 'gdImpGo') { const r = await D.gdImport($('gdImp').value); if (r && r.error) msg(r.error); else { await gdDlg(); const m2 = document.getElementById('gdMsg'); if (m2) { m2.style.color = '#1b5e20'; m2.textContent = '✔ طُبّق معرّف التطبيق الصحيح — اضغط «تسجيل الدخول ببريد القسم»'; } } return; }
      if (t.id === 'gdExp') { t.disabled = true; const r = await D.gdExport(); t.disabled = false; if (!r || r.error) { msg((r && r.error) || 'تعذّر'); return; }
        msg(''); const box = document.createElement('div'); box.style.cssText = 'margin-top:6px'; box.innerHTML = '<small>انسخه وألصقه في الحاسبة الأخرى (لا تنشره — يحمل معرّف تطبيق القسم وسرّه مشفّرين):</small><input readonly dir="ltr" style="width:100%;font:inherit;padding:5px">'; box.querySelector('input').value = r.code; t.after(box); box.querySelector('input').select(); try { await navigator.clipboard.writeText(r.code); } catch (_) {} return; }
      if (t.id === 'gdOff') { if (confirm('فصل بريد القسم عن هذه الحاسبة؟ (الملفات المرفوعة تبقى في Drive)')) { await D.gdDisconnect(); gdDlg(); } }
    });
  }
  /* الزرّان بجانب «💾 حفظ PDF» */
  { const pdfB = $('btnPdf'); if (pdfB && D.gdStatus && !$('btnGd')) {
      const b = document.createElement('button'); b.id = 'btnGd'; b.className = 'primary'; b.type = 'button'; b.textContent = '☁ إصدار ورفع إلى Drive';
      b.title = 'يحجز رابطاً في Google Drive لبريد القسم، ويضعه في رمز QR، وينشئ PDF الشهادة ويرفعه على الرابط نفسه — فيفتح الرمز الملف المطبوع نفسه عند الجميع';
      const g = document.createElement('button'); g.id = 'btnGdSet'; g.type = 'button'; g.textContent = '⚙'; g.title = 'ربط بريد القسم (Google Drive)';
      pdfB.insertAdjacentElement('afterend', g); pdfB.insertAdjacentElement('afterend', b);
      b.addEventListener('click', e => { e.preventDefault(); gdIssue(); }); g.addEventListener('click', e => { e.preventDefault(); gdDlg(); }); } }
  window.AcqCheck = { problems, paint, bindNow, snap, gdIssue, gdDlg };
  /* ---------- 4) تصحيحان في الطباعة ----------
     • الترويسة: كانت تبدأ من حافة الورقة العليا (0 ملم) فتقصّ الطابعة أعلى «بسم الله الرحمن الرحيم» — تُنزَّل 1.5 ملم
       (على صفحة العرض وصفحة القياس معاً، فيبقى توزيع الصفحات صحيحاً).
     • التذييل السفلي: كانت خلفيته بيضاء فتقطع الشريط الأخضر تحته — صارت شفافة، ورُفع قليلاً (8 ملم) ليقع فوق الشريط فلا يُكتب عليه؛ وسطر التذييل (القسم والسنة ورقم الصفحة ورمز التحقق وعبارة «أصدرت هذه الشهادة…») أُلغي بطلب القسم — يبقى رمز QR وحده.
     • «توصيات اللجنة»: قيمتها الافتراضية القديمة «accept» (من نسخة كانت الخانة فيها قائمة اختيار) كانت تُطبع بالإنجليزية
       في الاستلام الأولي والأولي الجزئي إن لم تكتب اللجنة توصيتها — تُعامل فارغة (تُطبع نقاطاً للكتابة) في العرض والحفظ والطباعة. */
  try {
    if (document.getElementById('sheet') && !document.getElementById('acHdFix')) {
      const st = document.createElement('style'); st.id = 'acHdFix'; st.textContent = '.hd{margin-top:-8.5mm!important}.foot{background:transparent!important;bottom:8mm!important}.foot>div:first-child{visibility:hidden!important}'; (document.head || document.documentElement).appendChild(st);
      try { if (typeof window.render === 'function') window.render(); } catch (_) {}
    }
    const isAcc = v => /^\s*accept\s*$/i.test(String(v == null ? '' : v));
    if (typeof window.collect === 'function' && !window.collect.__accFix) {
      const c0 = window.collect, c1 = function () { const o = c0.apply(this, arguments); if (o && isAcc(o.rec)) o.rec = ''; return o; }; c1.__accFix = 1; window.collect = c1;
    }
    const clr = () => { const r = document.getElementById('rec'); if (r && isAcc(r.value)) { r.value = ''; try { if (typeof window.render === 'function') window.render(); } catch (_) {} } };
    clr(); setInterval(clr, 800);
  } catch (_) {}
  /* ---------- 5) تاريخ التوقيع وختم المحضر ----------
     حقل «تاريخ التوقيع وختم المحضر» في استمارة الشهادات الأربع: يُكتب تحت توقيع كل عضو في اللجنة وفي «وختم المحضر بتاريخ» بدل الفراغ.
     • الاستلام الأولي والأولي الجزئي: فارغ = تاريخ الاستلام الأولي (يوم دخول المشروع الصيانة).
     • الاستلام النهائي والنهائي الجزئي: يُكتب يوم ختم المحضر (فارغ = يبقى الفراغ للكتابة باليد).
     يُحفظ مع الشهادة (يُضاف الى حقولها FIELDS). */
  try {
    const fx = typeof FIELDS !== 'undefined' && Array.isArray(FIELDS) ? FIELDS : null;   // eslint-disable-line no-undef
    const anchor = document.getElementById('prelimDate') || document.getElementById('d7');
    if (fx && anchor && !document.getElementById('sigDate') && typeof window.render === 'function') {
      const initial = !!document.getElementById('prelimDate');
      const box = document.createElement('div'); box.className = 'f';
      box.innerHTML = `<label>تاريخ التوقيع وختم المحضر</label><input id="sigDate" type="date">`;
      const host = anchor.closest('.f') || anchor.parentElement; host.after(box);
      const hint = document.createElement('p'); hint.className = 'hint'; hint.id = 'sigDateHint';
      hint.textContent = initial ? 'يُكتب تحت تواقيع أعضاء اللجنة وفي «وختم المحضر بتاريخ». فارغ = تاريخ الاستلام الأولي (يوم دخول المشروع الصيانة).'
        : 'يُكتب تحت تواقيع أعضاء اللجنة وفي «وختم المحضر بتاريخ» (يوم ختم المحضر). فارغ = يبقى الفراغ للكتابة باليد.';
      box.after(hint);
      if (!fx.includes('sigDate')) fx.push('sigDate');
      const inp = document.getElementById('sigDate');
      const AR = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
      const fmt = v => { try { if (typeof fmtDate === 'function') return fmtDate(v); } catch (_) {} const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? AR(+m[3] + '/' + +m[2] + '/' + m[1]) : ''; };   // eslint-disable-line no-undef
      const dateOf = () => { const v = (inp.value || '').trim(); if (v) return v; const p = initial ? document.getElementById('prelimDate') : null; return p && p.value ? p.value : ''; };
      const fill = () => { const v = dateOf(); if (!v) return; const t = fmt(v);
        document.querySelectorAll('span.dt').forEach(el => { if (el.dataset.sd !== t) { el.dataset.sd = t; el.textContent = t; } });
        document.querySelectorAll('span.ok').forEach(el => { if (/وختم المحضر بتاريخ/.test(el.textContent) && el.dataset.sd !== t) { el.dataset.sd = t; el.textContent = 'وختم المحضر بتاريخ ' + t; } }); };
      const r0 = window.render; const r1 = function () { const x = r0.apply(this, arguments); try { fill(); } catch (_) {} return x; }; r1.__sigDate = 1; window.render = r1;
      inp.addEventListener('input', () => { try { window.render(); } catch (_) {} }); inp.addEventListener('change', () => { try { window.render(); } catch (_) {} });
      /* الشهادة المفتوحة عند التحميل (قبل إضافة الحقل): يُسترجع تاريخها المحفوظ */
      try { const sn = (document.getElementById('serial') || {}).value; if (sn && !inp.value) for (const k of Object.values(TYPES)) { const r = recsOf(k)[sn]; if (r && r.sigDate) { inp.value = r.sigDate; break; } } } catch (_) {}
      try { window.render(); } catch (_) {}
      new MutationObserver(() => { clearTimeout(fill.t); fill.t = setTimeout(() => { try { fill(); } catch (_) {} }, 50); }).observe(document.body, { childList: true, subtree: true });
    }
  } catch (_) {}
})();
