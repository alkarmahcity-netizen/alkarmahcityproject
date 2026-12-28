/* «📥 جلب السلف الواردة» (لجنة تدقيق السلف ad) و«📥 جلب أوامر التغيير الواردة» (أوامر التغيير co).
   يرسلها المهندس من «برنامج السلف وأوامر التغيير» الى تطبيق Apps Script للقسم (رابط ورمز التقارير الشهرية نفسيهما)،
   فتصل بريد القسم وتُحفظ في Drive، ويجلبها هذا الزر: PDF وExcel في مجلد «الوارد» بمجلد البيانات، و«إدخال في ملف المشروع»
   يضيف السلفة (أو أمر التغيير) بدوال الصفحة نفسها — العداد والتوقفات وسير المعاملات كما لو أُضيفت بالزر — ثم يؤشرها «أُدخلت» عند الجميع. و«🗑 حذف» يزيلها من الوارد عند الجميع (ملفاتها في Drive الى سلة المحذوفات).
   الشارة على الزر = الوارد الجديد الذي لم يُدخل بعد (يُفحص كل 10 دقائق وعند الفتح). */
(function () {
  'use strict';
  if (window.__anbarInbox) return; window.__anbarInbox = 1;
  const D = window.desktop; if (!D || !D.inPull) return;
  const SYS = (typeof newAdvance === 'function') ? 'ad' : (typeof newOrder === 'function') ? 'co' : '';
  if (!SYS) return;
  const isAd = SYS === 'ad', WHAT = isAd ? 'السلف' : 'أوامر التغيير', ONE = isAd ? 'سلفة' : 'أمر تغيير';
  const esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fa = v => { const n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return String(v == null ? '' : v) !== '' && isFinite(n) ? Math.round(n).toLocaleString('en-US') : ''; };
  const dmy = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? +m[3] + '/' + +m[2] + '/' + m[1] : String(s || ''); };
  const nn = s => String(s || '').replace(/[ً-ٰٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
  const say = (m, bad) => { try { if (typeof flash === 'function') return flash(m, bad); } catch (_) {} if (bad) alert(m); };

  const css = document.createElement('style');
  css.textContent = `#inbBtn{position:fixed;inset-inline-start:14px;bottom:14px;z-index:9000;background:#1f5e3a;color:#fff;border:0;border-radius:22px;padding:9px 16px;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 3px 12px rgba(0,0,0,.25)}
#inbBtn b{display:none;background:#d62828;color:#fff;border-radius:11px;padding:0 7px;margin-inline-start:6px;font-size:.9em}#inbBtn.has b{display:inline-block}
#inbBox{position:fixed;inset:5vh 4vw;z-index:9001;background:#fff;color:#1a1a1a;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.35);display:flex;flex-direction:column;overflow:hidden}
#inbBox header{display:flex;gap:10px;align-items:center;padding:12px 16px;background:#1f5e3a;color:#fff}#inbBox header h3{margin:0;flex:1;font-size:1.1em}
#inbBox header button{background:#fff2;color:#fff;border:1px solid #fff6;border-radius:8px;padding:5px 12px;font:inherit;cursor:pointer}
#inbList{overflow:auto;padding:12px 16px;flex:1}#inbList .it{border:1px solid #d9dee5;border-radius:10px;padding:10px 12px;margin-bottom:10px}
#inbList .it.new{border-color:#2e7d4f;background:#f2faf5}#inbList .t{font-weight:700}#inbList .m{color:#555;font-size:.92em;margin:3px 0}
#inbList .acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}#inbList .acts button{border:1px solid #b8c2cc;background:#fff;border-radius:7px;padding:4px 10px;font:inherit;cursor:pointer}
#inbList .acts button.go{background:#1f5e3a;color:#fff;border-color:#1f5e3a}#inbList .acts button.del{color:#b3261e;border-color:#e3b4b0;margin-inline-start:auto}#inbList .tag{display:inline-block;border-radius:9px;padding:0 8px;font-size:.85em;margin-inline-start:6px}
#inbList .tag.n{background:#d62828;color:#fff}#inbList .tag.d{background:#e6ece8;color:#1f5e3a}#inbList .empty{color:#666;text-align:center;padding:30px}
@media print{#inbBtn,#inbBox{display:none!important}}`;
  document.head.appendChild(css);
  const btn = document.createElement('button');
  btn.id = 'inbBtn'; btn.type = 'button'; btn.title = WHAT + ' التي أرسلها المهندسون من برنامج السلف وأوامر التغيير';
  btn.innerHTML = '📥 جلب ' + WHAT + ' الواردة<b></b>';
  document.body.appendChild(btn);
  const badge = n => { btn.classList.toggle('has', n > 0); btn.querySelector('b').textContent = n > 0 ? n : ''; };
  let notified = false;
  const onBadge = b => { const n = +(b && b[SYS]) || 0; badge(n);
    if (n > 0 && !notified) { notified = true; say('📥 وصلت إليك ' + (n === 1 ? ONE + ' جديدة' : n + ' ' + WHAT + ' جديدة') + ' — اضغط «جلب ' + WHAT + ' الواردة»'); } };
  try { D.onInBadge && D.onInBadge(onBadge); } catch (_) {}
  try { D.inBadge && D.inBadge().then(onBadge).catch(() => {}); } catch (_) {}

  let LIST = [];
  function card(r) {
    const tk = r.taken, sums = isAd
      ? [['التراكمي', r.cumulative], ['الصافي', r.net], ['مبلغ العقد مع أوامر التغيير', r.amount]]
      : [['المستحدثة', r.nw], ['المضافة', r.add], ['المحذوفة', r.del], ['الأثر المالي', r.effect], ['المدة الإضافية (يوم)', r.extraDays]];
    return `<div class="it ${tk ? '' : 'new'}" data-id="${esc(r.id)}">
      <div class="t">${esc(isAd && r.final === true ? 'السلفة النهائية' : ONE)} رقم ${esc(r.no)} — ${esc(r.project)}${tk ? `<span class="tag d">أُدخلت ${esc(dmy(new Date(tk.at).toISOString()))}${tk.by ? ' — ' + esc(tk.by) : ''}</span>` : '<span class="tag n">جديدة</span>'}${r.resent ? `<span class="tag d">أُعيد إرسالها ${r.resent}×</span>` : ''}</div>
      <div class="m">الشركة: ${esc(r.company || '—')} · العقد: ${esc(r.contractNo || '—')} · التاريخ: ${esc(dmy(r.date))} · المرسل: ${esc(r.sender || '—')}${r.phone ? ' ' + esc(r.phone) : ''} · وصلت: ${esc(dmy(new Date(r.updated || r.created || 0).toISOString()))}</div>
      <div class="m">${sums.filter(x => fa(x[1])).map(x => x[0] + ': <b>' + fa(x[1]) + '</b>').join(' · ')}</div>${r.note ? `<div class="m">ملاحظة: ${esc(r.note)}</div>` : ''}
      <div class="acts">${r.pdf ? '<button data-a="pdf">فتح PDF</button>' : ''}${r.xlsx ? '<button data-a="xlsx">فتح Excel</button>' : ''}
        <button class="go" data-a="imp">${tk ? 'إدخال مرة أخرى' : 'إدخال في ملف المشروع'}</button>${tk ? '' : '<button data-a="take">تأشير كمُدخلة (أُدخلت يدوياً)</button>'}${D.inDel ? '<button class="del" data-a="del" title="حذف من الوارد عند القسم وكل الحاسبات">🗑 حذف</button>' : ''}</div></div>`;
  }
  function render(msg) {
    const L = $('#inbList'); if (!L) return;
    const rows = LIST.slice().sort((a, b) => (!!a.taken - !!b.taken) || ((b.updated || 0) - (a.updated || 0)));
    L.innerHTML = (msg ? `<p class="m">${esc(msg)}</p>` : '') + (rows.length ? rows.map(card).join('') : `<div class="empty">لا توجد ${WHAT} واردة.</div>`);
  }
  const $ = s => document.querySelector(s);
  async function pull() {
    let box = $('#inbBox');
    if (!box) { box = document.createElement('div'); box.id = 'inbBox';
      box.innerHTML = `<header><h3>${WHAT} الواردة من المهندسين</h3><button data-a="re">تحديث</button><button data-a="x">إغلاق</button></header><div id="inbList"><div class="empty">جارٍ الجلب…</div></div>`;
      document.body.appendChild(box); }
    box.style.display = 'flex'; render('جارٍ الجلب…');
    const r = await D.inPull(SYS).catch(e => ({ error: String(e && e.message || e) }));
    if (r.error) { LIST = []; render('تعذّر الجلب: ' + r.error); return; }
    LIST = r.records || []; render(r.failed ? 'تعذّر تنزيل ' + r.failed + ' ملفاً — أعد التحديث لاحقاً.' : ''); badge(LIST.filter(x => !x.taken).length);
  }
  btn.addEventListener('click', pull);
  document.addEventListener('click', async e => {
    const b = e.target.closest('#inbBox [data-a]'); if (!b) return;
    const a = b.dataset.a; if (a === 'x') { $('#inbBox').style.display = 'none'; return; } if (a === 're') return pull();
    const id = b.closest('[data-id]') && b.closest('[data-id]').dataset.id, r = LIST.find(x => x.id === id); if (!r) return;
    if (a === 'pdf' || a === 'xlsx') { const o = await D.openFile(r[a]); if (o && o.ok === false) say(o.msg, true); return; }
    if (a === 'take') { if (!confirm('تأشير ' + ONE + ' رقم ' + r.no + ' «أُدخلت» دون إضافتها من هنا؟')) return; return mark(r); }
    if (a === 'del') return delRec(r, b);
    if (a === 'imp') { try { if (importRec(r) !== false) { await mark(r); $('#inbBox').style.display = 'none'; } } catch (err) { say('تعذّر الإدخال: ' + (err && err.message || err), true); } }
  });
  async function delRec(r, b) {
    const what = (isAd && r.final === true ? 'السلفة النهائية' : ONE) + ' رقم ' + r.no + ' — ' + (r.project || '');
    if (!confirm('حذف ' + what + ' من الوارد؟\n\nتُحذف من قائمة الوارد في كل حاسبات القسم، وتنتقل ملفاتها في Drive الى سلة المحذوفات.' +
      (r.taken ? '\nما أُدخل منها في ملف المشروع يبقى كما هو.' : '\nلم تُدخل في ملف المشروع بعد.'))) return;
    b.disabled = true;
    const x = await D.inDel({ id: r.id, kind: r.kind, no: r.no, project: r.project, sender: r.sender, final: r.final, updated: r.updated }).catch(e => ({ error: String(e && e.message || e) }));
    if (!x || x.error) { b.disabled = false; say('تعذّر الحذف: ' + (x && x.error || ''), true); return; }
    LIST = LIST.filter(y => y.id !== r.id); render(); badge(LIST.filter(y => !y.taken).length); say('✓ حُذفت ' + what + ' من الوارد');
  }
  async function mark(r) { const x = await D.inTake(r.id).catch(e => ({ error: String(e && e.message || e) }));
    if (x && x.error) { say('أُدخلت هنا، لكن تعذّر تأشيرها عند القسم: ' + x.error, true); return; }
    r.taken = x.taken || { at: Date.now() }; render(); badge(LIST.filter(y => !y.taken).length); }

  /* ملف المشروع: يُطابَق باسم المشروع ورقم العقد والشركة المنفذة.
     الثلاثة متطابقة => الملف نفسه. اثنان منها في ملف واحد فقط => يُسأل المستخدم. وإلا يُفتح ملف جديد ببيانات الإرسال. */
  const lat = s => String(s == null ? '' : s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const nm = s => nn(lat(s)).replace(/[^ء-يa-zA-Z0-9 ]/g, ' ').split(/\s+/).filter(w => w && !['شركه', 'مكتب', 'المقاول', 'مقاولات', 'للمقاولات', 'العامه', 'المحدوده', 'ذ', 'م', 'مشروع'].includes(w)).join(' ');
  const sameTxt = (a, b) => { a = nm(a); b = nm(b); return !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 6 && (a.includes(b) || b.includes(a)))); };
  const ckey = (...xs) => { const t = lat(xs.filter(Boolean).join(' ')), y = (/(?:19|20)\d{2}/.exec(t.replace(/^\D*\d+/, '')) || [])[0] || '', n = (/\d+/.exec(t) || [])[0] || '';
    return { n: n ? String(+n) : '', y }; };
  const sameCon = (a, b) => !!a.n && a.n === b.n && (!a.y || !b.y || a.y === b.y);
  const recCon = x => ckey(x.project.contractNo, x.project.contractYear || x.project.contractDate);
  function projectFile(r) {
    const rc = ckey(r.contractNo), score = x => (sameTxt(x.project.name, r.project) ? 1 : 0) + (sameCon(recCon(x), rc) ? 1 : 0) + (sameTxt(x.project.contractor, r.company) ? 1 : 0);
    const scored = DB.records.filter(x => x && x.project).map(x => ({ x, s: score(x) }));
    const full = scored.filter(o => o.s === 3); if (full.length >= 1) return full[0].x;
    const two = scored.filter(o => o.s === 2);
    if (two.length === 1) { const x = two[0].x, P = x.project;
      if (confirm(`لم يُعثر على مشروع يطابق الاسم ورقم العقد والشركة معاً.\nأقرب ملف (يطابق اثنين منها):\n«${P.name || '—'}» — عقد ${P.contractNo || '—'}${P.contractYear ? '/' + P.contractYear : ''} — ${P.contractor || '—'}\n\nالوارد: «${r.project}» — عقد ${r.contractNo || '—'} — ${r.company || '—'}\n\nموافق = الإدخال في هذا الملف، إلغاء = فتح ملف جديد`)) return x; }
    const x = newRecord();
    if (!isAd) x.orders[0].formNo = nextForm();
    Object.assign(x.project, { name: r.project || '', contractor: r.company || '', contractNo: rc.n || r.contractNo || '' });
    if (isAd && rc.y) x.project.contractYear = rc.y;
    DB.records.push(x); return x;
  }
  function importRec(r) {
    const rec = projectFile(r);
    curId = rec.id;
    const note = 'وارد من ' + (r.sender || 'المهندس') + ' — ' + dmy(new Date(r.updated || Date.now()).toISOString());
    if (isAd) {
      const ex = rec.advances.find(a => a.inboxId === r.id);
      let a = ex || rec.advances.find(a => !(+String(a.cumulative || '').replace(/[^\d.]/g, '')) && !a.inboxId);
      if (!a) { if (window.AnbarStops && !AnbarStops.allow(rec.project, 'ترويج سلفة')) return false; a = newAdvance(); rec.advances.push(a); }
      Object.assign(a, { date: r.date || a.date, cumulative: Math.round(+r.cumulative || 0), no: String(r.no || ''), label: r.final === true ? 'النهائية' : a.label, inboxId: r.id,
        note: [a.note && !/^وارد من /.test(a.note) ? a.note : '', note].filter(Boolean).join(' — ') });
      if (r.pdfUrl && !a.driveUrl) a.inboxPdf = r.pdfUrl;
      rec.printIdx = rec.advances.indexOf(a);
    } else {
      const ex = rec.orders.find(o => o.inboxId === r.id), empty = o => !(+o.del || +o.add || +o.nw || +o.extraDays) && !o.decNo && !o.inboxId;
      let o = ex || (rec.orders.length && empty(rec.orders[rec.orders.length - 1]) ? rec.orders[rec.orders.length - 1] : null);
      if (!o) {
        if (window.AnbarStops && !AnbarStops.allow(rec.project, 'ترويج أمر تغيير')) return false;
        if (typeof doneProj === 'function' && doneProj(rec) && !confirm('المشروع منجز في الموقف الشهري — هل تريد إضافة أمر التغيير الوارد رغم ذلك؟')) return false;
        o = Object.assign(newOrder(), { formNo: nextForm() }); rec.orders.push(o);
      }
      Object.assign(o, { date: r.date || o.date, del: Math.round(+r.del || 0), add: Math.round(+r.add || 0), nw: Math.round(+r.nw || 0), inboxId: r.id,
        reason: o.reason && !/^وارد من /.test(o.reason) ? o.reason : note });
      if (r.extraDays !== '' && r.extraDays != null && +r.extraDays) o.extraDays = Math.round(+r.extraDays);
      rec.printOrder = rec.orders.indexOf(o);
    }
    touch(); openRec(rec.id);
    say('✓ أُدخلت ' + ONE + ' رقم ' + r.no + ' في ملف «' + (rec.project.name || r.project) + '» — راجعها قبل الطباعة');
    return true;
  }
})();
