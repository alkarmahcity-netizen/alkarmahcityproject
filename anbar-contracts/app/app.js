'use strict';
/* واجهة نظام قسم العقود. البيانات في الذاكرة (DB) وتُحفظ كاملة عند كل تغيير عبر window.ct (Electron)،
   أو في localStorage عند فتح الصفحة في متصفح للتجربة. كل منطق القواعد في core.js. */
(function () {
  const C = window.Core;
  const $ = s => document.querySelector(s);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const money = v => (v === '' || v == null) ? '' : Math.round(C.num(v)).toLocaleString('en-US') + ' د.ع';
  const D = s => s ? '<span class="dir-ltr">' + esc(C.fmtAr(s)) + '</span>' : '';
  const sel = (map, v, blank) => (blank ? '<option value="">' + esc(blank) + '</option>' : '') + Object.entries(map).map(([k, l]) => '<option value="' + esc(k) + '"' + (String(v) === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('');
  const chip = st => { const s = st === 'legacy' ? { label: 'سجل مستورد', color: '#7a8494' } : C.STATUSES[st || 'pending']; return '<span class="chip" style="background:' + s.color + '">' + esc(s.label) + '</span>'; };
  const deep = o => JSON.parse(JSON.stringify(o));
  /* القواعد المحفوظة تُدمج فوق الافتراضية، فتظهر القواعد الجديدة في الإصدارات اللاحقة دون فقد ما عدّله القسم */
  /* السند (ref) لا يُحفظ: يأتي دائماً من المرجع القانوني (law.js) فيُصحَّح مع كل إصدار. وتاريخ نفاذ 2025 القديم (2025-07-01) يُصحَّح إلى 2026-02-15 */
  const noRefs = o => { if (Array.isArray(o) || !o || typeof o !== 'object') return o; const r = {}; for (const [k, v] of Object.entries(o)) if (k !== 'ref') r[k] = noRefs(v); return r; };
  const mergeRules = saved => { if (!saved) return deep(C.RULES_DEFAULT); const sv = noRefs(saved); if (sv.framework2025From === '2025-07-01') sv.framework2025From = C.RULES_DEFAULT.framework2025From; return deepMerge(deep(C.RULES_DEFAULT), sv); };
  function deepMerge(a, b) { const o = Object.assign({}, a); for (const [k, v] of Object.entries(b)) o[k] = (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') ? deepMerge(a[k], v) : v; return o; }

  /* ---------------- التخزين ---------------- */
  const LS = 'anbar-contracts-v1', LSS = 'anbar-contracts-settings-v1', LSA = 'anbar-contracts-audit-v1';
  const host = window.ct || {
    load: () => { let d = null, s = null; try { d = JSON.parse(localStorage.getItem(LS)); } catch (_) {} try { s = JSON.parse(localStorage.getItem(LSS)); } catch (_) {} return { data: d || { records: [], parties: [] }, settings: s, user: 'متصفح', device: 'تجربة', dataDir: 'localStorage', version: 'dev' }; },
    save: async (data, a) => { localStorage.setItem(LS, JSON.stringify(data)); if (a) { const l = JSON.parse(localStorage.getItem(LSA) || '[]'); l.push(Object.assign({ at: new Date().toISOString(), user: 'متصفح' }, a)); localStorage.setItem(LSA, JSON.stringify(l.slice(-500))); } return { ok: true }; },
    saveSettings: async s => { localStorage.setItem(LSS, JSON.stringify(s)); return { ok: true }; },
    audit: async () => JSON.parse(localStorage.getItem(LSA) || '[]').reverse(),
    openFolder: async () => {}, exportFile: async (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click(); return name; },
    pdf: async () => { window.print(); return null; }, saveBin: async (name, bin) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bin])); a.download = name; a.click(); (window.__saved = window.__saved || []).push({ name, size: bin.length }); return name; }, print: async () => window.print(),
    pickXlsx: async () => window.__xlsxFiles || [],   // للتجربة في المتصفح
    attachPick: async () => window.__pdfPick || null, attachOpen: async id => { (window.__opened = window.__opened || []).push(id); return ''; }, attachSave: async (id, name) => name,
    attachHas: async () => true, attachDel: async () => true, fontAdd: async () => window.__fontPick || null, fontList: async () => [], fontDel: async () => true, fontsUni: async () => ({ dirs: [], copied: [], total: 0 }),
    letters: async o => { (window.__ltCalls = window.__ltCalls || []).push(o || {}); return true; }, lettersOf: async () => window.__ltList || [], onLetters: () => {}
  };
  const boot = host.load();
  const CM = window.Committee;
  let CMROLE = null, STAFF = null;   // CMROLE: {k, code, name, remote} عند دخول لجنة؛ STAFF: {name, admin} عند دخول موظف بحساب
  if (boot.error) document.body.innerHTML = '<div class="empty">تعذّرت قراءة البيانات: ' + esc(boot.error) + '</div>';
  const DB = boot.data; let RULES = mergeRules(boot.settings);
  const TODAY = C.todayISO();
  const S = { lawQ: '', lawSrc: '', lawTopic: '', view: 'deadlines', cid: null, tab: 'info', q: '', st: '', bank: '', showWhy: {}, dlFw: '', year: '', fund: '', ben: '', co: '', typ: '', pq: '', prole: '', imp: null };
  const chipC = c => c.legacy ? chip('legacy') : chip(c.status);

  async function persist(audit) {
    if (CMROLE && CMROLE.remote) return true;   // حاسبة اللجنة لا تحفظ بيانات: كل شيء عند حاسبة الخادم
    if (audit && !audit.who) { const w = CMROLE ? 'لجنة: ' + CMROLE.name : STAFF ? STAFF.name : ''; if (w) audit.who = w; }
    const r = await host.save(DB, audit);
    if (!r || !r.ok) { toast('لم يُحفظ: ' + ((r && r.error) || 'خطأ غير معروف')); return false; }
    return true;
  }
  function touch(c) { c.updated = Date.now(); }
  function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 3200); }
  const byId = id => DB.records.find(r => r.id === id);
  const party = id => DB.parties.find(p => p.id === id);
  const supplierName = c => (party(c.supplierId) || {}).name || c.supplierName || '';
  const bankName = g => (party(g.bankId) || {}).name || g.bankName || '';

  /* ---------------- النوافذ الحوارية ---------------- */
  function openDlg(html, onMount) { $('#dlg').innerHTML = html; $('#modal').hidden = false; if (onMount) onMount($('#dlg')); const f = $('#dlg').querySelector('input,select,textarea'); if (f) f.focus(); }
  function closeDlg() { $('#modal').hidden = true; $('#dlg').innerHTML = ''; }
  $('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeDlg(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeDlg(); });
  const msgs = (errors, warnings, extra) => '<div class="msgs">' + (errors || []).map(m => '<div class="msg err">' + esc(m) + '</div>').join('') + (warnings || []).map(m => '<div class="msg warn">' + esc(m) + '</div>').join('') + (extra || []).map(m => '<div class="msg info">' + esc(m) + '</div>').join('') + '</div>';
  /* قراءة حقول نموذج إلى كائن: data-k="a.b" */
  function readForm(root) {
    const o = {};
    root.querySelectorAll('[data-k]').forEach(el => {
      const path = el.dataset.k.split('.'); let cur = o;
      for (let i = 0; i < path.length - 1; i++) cur = cur[path[i]] = cur[path[i]] || {};
      cur[path[path.length - 1]] = el.type === 'checkbox' ? el.checked : el.value.trim();
    });
    return o;
  }
  const inp = (k, label, v, type, extra) => '<label' + (extra && extra.wide ? ' class="wide"' : '') + '>' + esc(label) + (type === 'textarea' ? '<textarea data-k="' + k + '" rows="2">' + esc(v) + '</textarea>' : '<input data-k="' + k + '" type="' + (type || 'text') + '"' + (type === 'number' ? ' class="num" step="any"' : '') + (extra && extra.co ? ' data-co="1" autocomplete="off" placeholder="اكتب جزءاً من الاسم…"' : '') + ' value="' + esc(v) + '">' + (extra && extra.co ? '<div class="sugg" hidden></div>' : '')) + (extra && extra.hint ? '<span class="hint">' + extra.hint + '</span>' : '') + '</label>';
  const selF = (k, label, map, v, blank, extra) => '<label>' + esc(label) + '<select data-k="' + k + '">' + sel(map, v, blank) + '</select>' + (extra && extra.hint ? '<span class="hint">' + extra.hint + '</span>' : '') + '</label>';
  const calc = (label, v) => '<label>' + esc(label) + '<div class="calc">' + v + '</div></label>';
  /* أساس المباشرة حسب بنود العقد: الأساس وتواريخ الأحداث، وتاريخ المباشرة يُحسب منها (أو يُكتب يدوياً إن لم يُحدد الأساس) */
  const basisMap = Object.fromEntries(Object.entries(C.START_BASES).map(([k, b]) => [k, b.label]));
  const startFields = c => '<div class="startbox wide"><h3>المباشرة</h3><div class="form">' +
    selF('startBasis', 'أساس المباشرة (حسب بنود العقد)', basisMap, c.startBasis, '— غير محدد: يُكتب تاريخ المباشرة —') +
    inp('startDate', 'تاريخ المباشرة', C.startOf(c), 'date', { hint: '<span class="startHint"></span>' }) +
    inp('ratifyDate', 'تاريخ تصديق العقد', c.ratifyDate, 'date') + inp('siteDate', 'تاريخ تسليم الموقع', c.siteDate, 'date') +
    inp('engineerDate', 'تاريخ مباشرة المهندس المقيم', c.engineerDate, 'date') + '</div></div>';
  function syncStartUI(root, c) {
    if (!root) return; const el = root.querySelector('[data-k=startDate]'), hint = root.querySelector('.startHint'); if (!el) return;
    const f = Object.assign({}, c, readForm(root)), b = C.START_BASES[f.startBasis];
    root.querySelectorAll('[data-k=ratifyDate],[data-k=siteDate],[data-k=engineerDate]').forEach(x => x.closest('label').classList.toggle('on', !!b && x.dataset.k === b.field));
    if (b) { el.value = f[b.field] || ''; el.disabled = true; hint.textContent = f[b.field] ? 'من تاريخ ' + b.event : 'بانتظار ' + b.event + ': لم تبدأ مدة العقد'; hint.classList.toggle('wait', !f[b.field]); }
    else { el.disabled = false; hint.textContent = 'يُكتب يدوياً، أو حدّد أساس المباشرة'; hint.classList.remove('wait'); }
  }
  const partyMap = role => Object.fromEntries(DB.parties.filter(p => p.role === role).map(p => [p.id, p.name]));

  /* ---------------- التنقل ---------------- */
  function go(view, cid, tab) { S.view = view; if (cid !== undefined) S.cid = cid; if (tab) S.tab = tab; render(); $('#main').scrollTop = 0; }
  $('#nav').addEventListener('click', e => { if (CMROLE) return; const b = e.target.closest('button[data-view]'); if (b) go(b.dataset.view, null); });
  /* شريط الأنظمة: نظام العقود (هذه الصفحة) ونظام المخاطبات (صفحته تحت الشريط في النافذة نفسها، كالنظام الموحد) */
  let SYS = 'ct';
  function setSys(id) { SYS = id === 'lt' ? 'lt' : 'ct'; document.body.classList.toggle('sys-lt', SYS === 'lt'); document.querySelectorAll('#systems button').forEach(b => b.classList.toggle('on', b.dataset.sys === SYS)); }
  const headH = () => Math.ceil($('header.top').getBoundingClientRect().bottom);
  const footH = () => { const f = $('#foot'); return f ? Math.max(0, Math.ceil(window.innerHeight - f.getBoundingClientRect().top)) : 0; };   // التذييل يبقى ظاهراً تحت المخاطبات
  $('#systems').addEventListener('click', e => { if (CMROLE) return; const b = e.target.closest('button[data-sys]'); if (!b) return; if (host.system) host.system(b.dataset.sys, headH(), footH()); else setSys(b.dataset.sys); });
  if (host.onSystem) host.onSystem(id => { setSys(id); if (id === 'ct' && S.view === 'contract' && S.tab === 'lt') render(); });
  window.addEventListener('resize', () => { if (SYS === 'lt' && host.system) host.system('lt', headH(), footH()); });
  $('#today').innerHTML = 'اليوم: ' + D(TODAY);
  $('#user').textContent = (boot.user || '') + (boot.device ? ' — ' + boot.device : '');

  function render() {
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.view === S.view || ((S.view === 'contract' || S.view === 'committee') && b.dataset.view === 'contracts') || (S.view === 'company' && b.dataset.view === 'companies')));
    const v = { deadlines: viewDeadlines, contracts: viewContracts, contract: viewContract, committee: viewCommittee, guarantees: viewGuarantees, parties: viewParties, law: viewLaw, settings: viewSettings, backup: viewBackup, companies: viewCompanies, company: viewCompany }[S.view] || viewDeadlines;
    draftSnapAll();
    if (CMROLE) { const ok = S.view === 'committee' && S.minK === CMROLE.k && cmItems().some(c => c.id === S.cid); if (!ok) S.view = 'cmHome'; }
    else if (S.view === 'cmHome') S.view = 'deadlines';
    $('#main').innerHTML = (S.view === 'cmHome' ? viewCmHome : v)();
    const after = AFTER[S.view]; if (after) after();
    draftApply();
  }
  const AFTER = {}, ACT = {};
  /* مسودات النماذج: ما يُكتب في «الإدراج والمناقصة» أو «بيانات العقد» قبل «حفظ» لا يضيع عند إعادة رسم الصفحة
     (إضافة عطاء أو مرفق، تبديل تبويب، الانتقال لعقد آخر، تحديث وصل من حاسبة أخرى، أو إغلاق البرنامج):
     يُحفظ على هذه الحاسبة ويُعاد إلى الحقول مع تنبيه، حتى يُضغط «حفظ» أو «تجاهل التعديلات». */
  const DRAFT_FORMS = ['tdform', 'cform'], DRAFT_KEY = 'anbar-contracts-drafts-v1';
  let DRAFTS = {}; try { DRAFTS = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch (e) { DRAFTS = {}; }
  const draftStore = () => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(DRAFTS)); } catch (e) { /* التخزين ممتلئ: تبقى المسودة في الذاكرة */ } };
  const fval = el => el.type === 'checkbox' ? el.checked : el.value;
  const draftForms = () => DRAFT_FORMS.map(f => document.getElementById(f)).filter(f => f && f.dataset.dcid);
  function draftSnap(form) {
    const id = form.dataset.dcid + ':' + form.id, v = {};
    form.querySelectorAll('[data-k]').forEach(el => { if ('_orig' in el && !el.disabled && fval(el) !== el._orig) v[el.dataset.k] = fval(el); });
    const had = !!DRAFTS[id];
    if (Object.keys(v).length) DRAFTS[id] = { at: had ? DRAFTS[id].at : new Date().toISOString(), v }; else delete DRAFTS[id];
    if (had || DRAFTS[id]) draftStore();
    return !!DRAFTS[id];
  }
  function draftSnapAll() { draftForms().forEach(draftSnap); }
  function draftBar(form, on) {
    let b = form.querySelector(':scope > .draftbar');
    if (!on) { if (b) b.remove(); return; }
    const d = DRAFTS[form.dataset.dcid + ':' + form.id], t = d && d.at ? new Date(d.at) : null;
    if (!b) { b = document.createElement('div'); b.className = 'draftbar'; form.prepend(b); }
    b.innerHTML = '<b>تعديلات لم تُحفظ بعد</b><span>' + (t ? 'منذ ' + t.toLocaleString('ar-IQ-u-nu-latn', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' — ' : '') + 'محفوظة مؤقتاً على هذه الحاسبة، اضغط «حفظ» لاعتمادها</span><span class="sp"></span><button class="btn sm ghost" data-act="draftDrop" data-f="' + form.id + '">تجاهل التعديلات</button>';
  }
  function draftApply() {
    if (S.view !== 'contract' || !S.cid) return;
    const c = byId(S.cid);
    DRAFT_FORMS.forEach(f => {
      const form = document.getElementById(f); if (!form) return;
      const els = [...form.querySelectorAll('[data-k]')]; if (!els.length || els.every(el => el.disabled)) return;   // عقد مقفل: لا تحرير
      form.dataset.dcid = S.cid; els.forEach(el => { el._orig = fval(el); });
      const d = DRAFTS[S.cid + ':' + f]; if (!d) return;
      let n = 0;
      for (const [k, v] of Object.entries(d.v || {})) {
        const el = form.querySelector('[data-k="' + k + '"]'); if (!el || el.disabled) continue;
        if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
        n++; const det = el.closest('details'); if (det) det.open = true;
      }
      if (!n) { delete DRAFTS[S.cid + ':' + f]; draftStore(); return; }
      const ds = form.querySelector('#distSel'), di = form.querySelector('[data-k="listing.district"]');
      if (ds && di) { const v = di.value.trim(), known = DISTRICTS.includes(v); ds.value = !v ? '' : known ? v : '__o'; di.hidden = !v || known; }
      const ls = form.querySelector('#lsSrc'), lo = form.querySelector('#lsOther'); if (ls && lo) lo.hidden = ls.value !== 'other';
      if (f === 'cform' && c) syncStartUI(form, c);
      draftBar(form, draftSnap(form));
    });
  }
  function draftClear(f) {
    const form = document.getElementById(f), cid = (form && form.dataset.dcid) || S.cid;
    delete DRAFTS[cid + ':' + f]; draftStore();
    if (form) { form.querySelectorAll('[data-k]').forEach(el => { el._orig = fval(el); }); draftBar(form, false); }
  }
  const draftHas = () => draftForms().some(f => DRAFTS[f.dataset.dcid + ':' + f.id]);
  ['input', 'change'].forEach(ev => document.addEventListener(ev, e => {
    const form = e.target.closest && e.target.closest('#tdform,#cform'); if (!form || !form.dataset.dcid) return;
    setTimeout(() => draftBar(form, draftSnap(form)), 0);   // بعد معالجات الحقل (مثل اختيار القضاء) حتى تُلتقط القيم التي تضبطها
  }));
  ACT.draftDrop = d => { if (!confirm('تجاهل التعديلات غير المحفوظة وإعادة الحقول إلى آخر حفظ؟')) return; draftClear(d.f); render(); toast('أُعيدت الحقول إلى آخر حفظ'); };
  /* تنظيف: مسودات عقود حُذفت */
  setTimeout(() => { let ch = false; for (const id of Object.keys(DRAFTS)) { if (!byId(id.split(':')[0])) { delete DRAFTS[id]; ch = true; } } if (ch) draftStore(); }, 3000);
  /* معالجة النقرات بسمة data-act */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    if (CMROLE && !CM_ACTS.has(el.dataset.act)) { e.preventDefault(); return; }
    const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); e.stopPropagation(); fn(el.dataset, el); }
  });
  document.addEventListener('input', e => { if (e.target.dataset && (e.target.dataset.mf || e.target.dataset.mb) && e.target.type !== 'checkbox') minInput(e.target); if (e.target.dataset && e.target.dataset.co) coSuggest(e.target); if (e.target.id === 'regFq') { const q = e.target.value.trim(); document.querySelectorAll('#regFresh tr[data-fq]').forEach(tr => { tr.hidden = !!q && !tr.dataset.fq.includes(q); }); return; } if (e.target.closest && e.target.closest('#cform') && /^(contractNo|signDate|award\.date)$/.test(e.target.dataset.k || '')) paintSeq(); if (e.target.closest && e.target.closest('#dform')) { clearTimeout(paintDoc.h); paintDoc.h = setTimeout(paintDoc, 250); return; } const id = e.target.id; if (id === 'q' || id === 'pq' || id === 'lawQ' || id === 'sbdQ') { S[id] = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#' + id); if (q) { q.focus(); q.setSelectionRange(pos, pos); } } });
  document.addEventListener('change', e => {
    if (e.target.id === 'stf') { S.st = e.target.value; render(); }
    if (e.target.id === 'bankf') { S.bank = e.target.value; render(); }
    if (e.target.id === 'dlfw') { S.dlFw = e.target.value; render(); }
    if (e.target.id === 'lawSrc') { S.lawSrc = e.target.value; render(); }
    if (e.target.id === 'sbdPick' && e.target.value) sbdSetDoc(e.target.value);
    if (e.target.id === 'sbdFw') { S.sbdFw = e.target.value; render(); }
    if (e.target.dataset.cl && e.target.closest('#clEd')) { clToggle(e.target.dataset.cl, e.target.checked); return; }
    if (e.target.dataset.mf || e.target.dataset.mb) { minInput(e.target); return; }   // شاشة اللجنة (ومنها اختيار الشركة من الاقتراحات)
    if (e.target.id === 'regFall') { document.querySelectorAll('#regFresh tr[data-fq]').forEach(tr => { if (!tr.hidden) tr.querySelector('[data-newreg]').checked = e.target.checked; }); return; }
    if (e.target.id === 'docAmSel') { S.docAmend = e.target.value; return paintDoc(); }
    if (e.target.id === 'distSel') { const i = e.target.parentElement.querySelector('[data-k="listing.district"]'), o = e.target.value === '__o'; i.hidden = !o; i.value = o ? '' : e.target.value; if (o) i.focus(); const cb = document.querySelector('[data-k="listing.has.district"]'); if (cb && !o) cb.checked = !!e.target.value; }
    if (e.target.id === 'lsSrc') { const o = $('#lsOther'); if (o) o.hidden = e.target.value !== 'other'; }
    if (e.target.id === 'syMode') syShow();
    if (e.target.id === 'lawTopic') { S.lawTopic = e.target.value; render(); }
    const F = { yrf: 'year', fundf: 'fund', benf: 'ben', prf: 'prole', typf: 'typ' }[e.target.id]; if (F) { S[F] = e.target.value; render(); }
    if (e.target.dataset.k && e.target.closest('#dform')) saveDoc(e.target.dataset.k);
    if (['startBasis', 'ratifyDate', 'siteDate', 'engineerDate', 'signDate'].includes(e.target.dataset.k)) syncStartUI(e.target.closest('#cform,#rvform'), byId(S.cid) || {});
  });

  /* ---------------- مركز المهل ---------------- */
  function allDeadlines() {
    const out = [];
    for (const c of DB.records) { if (S.dlFw && c.framework !== S.dlFw) continue; for (const d of C.contractDeadlines(c, RULES, TODAY)) { d.c = c; d.bucket = C.bucket(d, TODAY); out.push(d); } }
    return out.sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1);
  }
  function dlCard(d) {
    const n = C.diffDays(TODAY, d.due);
    const left = d.due == null || d.due === '' ? '' : n < 0 ? '<span class="left neg">متأخرة ' + (-n) + ' يوماً</span>' : n === 0 ? '<span class="left soon">اليوم</span>' : '<span class="left' + (n <= 7 ? ' soon' : '') + '">متبقٍ ' + n + ' يوماً</span>';
    const why = S.showWhy[d.id];
    return '<div class="dl"><div class="t">' + esc(d.title) + '</div><div class="c">' + esc(d.c.title) + (d.c.fileNo ? ' — اضبارة ' + esc(d.c.fileNo) : '') + (supplierName(d.c) ? ' — ' + esc(supplierName(d.c)) : '') + '</div>' +
      '<div class="d"><span>الاستحقاق: ' + D(d.due) + '</span>' + left + '</div>' + (d.action ? '<div class="a">' + esc(d.action) + '</div>' : '') +
      (why ? '<div class="why"><b>السند:</b> ' + esc(d.ref || 'مهلة يدوية') + (d.start ? '<br>تبدأ من: ' + D(d.start) : '') + '<br>الإطار الحاكم: ' + esc(d.c.framework || 'غير محدد') + '</div>' : '') +
      '<div class="row" style="margin-block-start:8px"><button class="btn sm" data-act="openC" data-id="' + d.c.id + '" data-tab="' + (d.subject === 'sbd' ? 'sbd' : d.subject === 'guarantee' ? 'guar' : d.subject === 'bid' || ['tenderClose', 'bidValidity', 'awardLetter', 'signWarn'].includes(d.kind) ? 'tender' : d.subject === 'amendment' ? 'amend' : 'dl') + '">فتح العقد</button><button class="btn sm ghost" data-act="why" data-id="' + esc(d.id) + '">لماذا؟</button>' +
      (d.manualId ? '<button class="btn sm ghost" data-act="dlMet" data-c="' + d.c.id + '" data-id="' + d.manualId + '">تحققت</button>' : '') + (d.sbdKey && d.state !== 'met' ? '<button class="btn sm ghost" data-act="sbdMet" data-c="' + d.c.id + '" data-key="' + d.sbdKey + '">تحققت</button>' : '') + '</div></div>';
  }
  function viewDeadlines() {
    const all = allDeadlines(), B = k => all.filter(d => d.bucket === k);
    const cs = DB.records;
    const live = cs.filter(c => !c.legacy && !['closed', 'cancelled'].includes(c.status));
    const gSoon = cs.reduce((s, c) => s + (c.guarantees || []).filter(g => !['released', 'liquidated'].includes(g.status) && g.expiryDate && C.diffDays(TODAY, g.expiryDate) <= C.num(RULES.guaranteeExpiry.before)).length, 0);
    const over = B('overdue'), week = B('week'), up = B('upcoming');
    if (!cs.length) return '<h1>مركز المهل</h1><div class="card empty">لا توجد عقود بعد.<br><br><button class="btn gold" data-act="newC">＋ عقد جديد</button> <button class="btn ghost" data-act="newT" title="يبدأ خط سير العقد من كتاب الإدراج، ثم الإعلان وبقية الإجراءات حتى الإغلاق">＋ إدراج مشروع</button> <button class="btn ghost" data-act="demo">تحميل أمثلة للتجربة</button></div>';
    return '<div class="row"><h1>مركز المهل</h1><span class="sp"></span><label class="row" style="gap:6px">الإطار <select id="dlfw" style="inline-size:auto">' + sel({ '2014': '2014', '2025': '2025' }, S.dlFw, 'الكل') + '</select></label><button class="btn ghost" data-act="newT" title="يبدأ خط سير العقد من كتاب الإدراج، ثم الإعلان وبقية الإجراءات حتى الإغلاق">＋ إدراج مشروع</button><button class="btn gold" data-act="newC">＋ عقد جديد</button></div>' +
      '<div class="kpis">' +
      '<div class="kpi"><div class="v">' + live.length + '</div><div class="l">عقود قائمة متابَعة (من ' + cs.length + ')</div></div>' +
      '<div class="kpi red"><div class="v">' + over.length + '</div><div class="l">مهل فائتة</div></div>' +
      '<div class="kpi amber"><div class="v">' + week.length + '</div><div class="l">مهل هذا الأسبوع</div></div>' +
      '<div class="kpi amber"><div class="v">' + gSoon + '</div><div class="l">ضمانات تنتهي خلال ' + esc(RULES.guaranteeExpiry.before) + ' يوماً أو منتهية</div></div>' +
      '<div class="kpi red"><div class="v">' + cs.filter(c => ['lagging', 'withdrawn'].includes(c.status)).length + '</div><div class="l">متلكئة أو مسحوبة</div></div>' +
      '<div class="kpi"><div class="v">' + cs.filter(c => c.status === 'stopped').length + '</div><div class="l">متوقفة</div></div>' +
      (cs.some(c => c.legacy) ? '<div class="kpi click" data-act="legacyList"><div class="v">' + cs.filter(c => c.legacy).length + '</div><div class="l">سجلات مستوردة تنتظر المراجعة (لا تُتابع مهلها)</div></div>' : '') + '</div>' +
      '<div class="cols">' +
      '<div class="col overdue"><h3><span>فائتة</span><span>' + over.length + '</span></h3>' + (over.map(dlCard).join('') || '<div class="empty">لا شيء</div>') + '</div>' +
      '<div class="col week"><h3><span>هذا الأسبوع</span><span>' + week.length + '</span></h3>' + (week.map(dlCard).join('') || '<div class="empty">لا شيء</div>') + '</div>' +
      '<div class="col upcoming"><h3><span>قادمة (٦٠ يوماً)</span><span>' + up.length + '</span></h3>' + (up.map(dlCard).join('') || '<div class="empty">لا شيء</div>') + '</div></div>';
  }
  ACT.why = d => { S.showWhy[d.id] = !S.showWhy[d.id]; render(); };
  ACT.openC = d => { const c = byId(d.id); go('contract', d.id, d.tab || (c && C.isPreAward && C.isPreAward(c) ? 'tender' : 'info')); };
  ACT.dlMet = async d => { const c = byId(d.c), m = (c.deadlines || []).find(x => x.id === d.id); if (!m) return; m.metDate = TODAY; touch(c); await persist({ action: 'تحقق مهلة يدوية', fileNo: c.fileNo, detail: m.title }); render(); };

  /* ---------------- قائمة العقود والتبويب ---------------- */
  const yearOfC = c => String((c.source && c.source.year) || (c.signDate || (c.award || {}).date || '').slice(0, 4) || '');
  const LIMIT = 400;
  function filtered() {
    const q = S.q.trim(), H = new Map();
    const list = DB.records.filter(c => (!S.st || (S.st === 'legacy' ? c.legacy : !c.legacy && c.status === S.st)) && (!S.year || yearOfC(c) === S.year) && (!S.co || c.supplierId === S.co) &&
      (!S.fund || c.funding === S.fund) && (!S.typ || (c.type || 'works') === S.typ) && (!S.ben || c.beneficiary === S.ben) && (!q || [c.fileNo, c.title, c.contractNo, supplierName(c), c.funding, c.beneficiary].join(' ').includes(q)));
    list.forEach(c => H.set(c.id, C.health(c, RULES, TODAY)));
    return list.sort((a, b) => (H.get(b.id).score - H.get(a.id).score) || (yearOfC(b) > yearOfC(a) ? 1 : yearOfC(b) < yearOfC(a) ? -1 : 0) || String(a.contractNo || a.fileNo).localeCompare(String(b.contractNo || b.fileNo), 'ar', { numeric: true })).map(c => (c._h = H.get(c.id), c));
  }
  const distinct = f => { const m = {}; DB.records.forEach(c => { const v = f(c); if (v) m[v] = (m[v] || 0) + 1; }); return m; };
  function viewContracts() {
    const list = filtered(), total = list.reduce((s, c) => s + C.currentAmount(c), 0), nLeg = DB.records.filter(c => c.legacy).length;
    const years = Object.keys(distinct(yearOfC)).sort().reverse(), funds = distinct(c => c.funding), bens = distinct(c => c.beneficiary), typN = distinct(c => c.type || 'works');
    const opt = (m, v, blank) => '<option value="">' + blank + '</option>' + Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<option value="' + esc(k) + '"' + (k === v ? ' selected' : '') + '>' + esc(k.length > 60 ? k.slice(0, 60) + '…' : k) + ' (' + n + ')</option>').join('');
    const stMap = Object.assign({ legacy: 'مستوردة لم تُراجع' + (nLeg ? ' (' + nLeg + ')' : '') }, Object.fromEntries(Object.entries(C.STATUSES).map(([k, v]) => [k, v.label])));
    return '<div class="row"><h1>العقود</h1><span class="sp"></span><button class="btn ghost" data-act="regLink" title="برقم العقد واسم الشركة الصريح، أو أحدهما مع اسم المشروع بنسبة ٩٠٪">ربط بمشاريع النظام الموحد</button><button class="btn ghost" data-act="importXlsx">استيراد سجل العقود (Excel)</button><button class="btn ghost" data-act="planImp" title="ملف نسب الإنجاز من قسم التخطيط / الهندسي: يملأ الإنجاز الفني والمخطط والمالي والانحراف وحالة المشروع، ويقترح الاستلام الأولي للمنجز">استيراد ملف التخطيط (نسب الإنجاز)</button><button class="btn ghost" data-act="finImp" title="ملف Excel من برنامج الشؤون المالية بالحقول التي يقبلها النظام الموحد: «الموقف الشامل» (المصروف الكلي والإنجاز المالي والكلفة المصادقة ومبلغ العقد) أو «تصحيح السلف» (السلف المرفوعة والمصروفة وغير المصروفة)">استيراد ملف المالية</button><button class="btn" data-act="xlsxReport" title="مصنف Excel: ملخص، العقود، الشركات ومعلوماتها، العطاءات، الضمانات، المهل — للعقود المعروضة حسب البحث والتصفية">تقرير Excel</button><button class="btn ghost" data-act="csv">تصدير CSV</button><button class="btn ghost" data-act="newT" title="يبدأ خط سير العقد من كتاب الإدراج، ثم الإعلان وبقية الإجراءات حتى الإغلاق">＋ إدراج مشروع</button><button class="btn gold" data-act="newC">＋ عقد جديد</button></div>' +
      '<div class="row filters"><input id="q" placeholder="بحث: اضبارة، مشروع، رقم عقد، شركة، تخصيص، جهة" style="inline-size:280px" value="' + esc(S.q) + '">' +
      '<select id="stf">' + sel(stMap, S.st, 'كل الحالات') + '</select>' +
      '<select id="yrf"><option value="">كل السنوات</option>' + years.map(y => '<option' + (y === S.year ? ' selected' : '') + '>' + esc(y) + '</option>').join('') + '</select>' +
      '<select id="typf"><option value="">كل صيغ العقود</option>' + Object.entries(C.CONTRACT_TYPES).filter(([k]) => typN[k]).map(([k, l]) => '<option value="' + k + '"' + (k === S.typ ? ' selected' : '') + '>' + esc(l) + ' (' + typN[k] + ')</option>').join('') + '</select>' +
      '<select id="fundf" style="max-inline-size:260px">' + opt(funds, S.fund, 'كل التخصيصات') + '</select>' +
      '<select id="benf" style="max-inline-size:260px">' + opt(bens, S.ben, 'كل الجهات المستفيدة') + '</select>' +
      (S.co ? '<span class="chip" style="background:var(--navy)">الشركة: ' + esc((party(S.co) || {}).name || '') + ' <a href="#" data-act="clearCo" style="color:var(--gold2)">✕</a></span>' : '') +
      ((S.q || S.st || S.year || S.fund || S.ben || S.co || S.typ) ? '<button class="btn sm ghost" data-act="clearF">مسح التصفية</button>' : '') + '</div>' +
      '<div class="sumline">' + list.length + ' عقداً · المجموع ' + money(total) + (list.length > LIMIT ? ' · يُعرض أول ' + LIMIT + '، ضيّق بالبحث أو التصفية' : '') + '</div>' +
      '<div class="tw"><table class="t"><thead><tr><th class="n">ت</th><th class="n">المؤشر</th><th>رقم العقد</th><th>الاضبارة</th><th>المشروع</th><th>الشركة</th><th>المبلغ الحالي</th><th>المدة</th><th>تاريخ التوقيع</th><th>الجهة المستفيدة</th><th>الحالة</th></tr></thead><tbody>' +
      (list.slice(0, LIMIT).map((c, i) => { const h = c._h;
        return '<tr class="click" data-act="openC" data-id="' + c.id + '"><td class="n">' + (i + 1) + '</td><td class="n" title="' + esc(h.reasons.join(' · ') || 'لا ملاحظات') + '"><span class="dot ' + h.level + '"></span></td><td class="m">' + esc(c.contractNo) + '</td><td>' + esc(c.fileNo) + '</td><td>' + esc(c.title) + ((c.importNotes || []).length && c.legacy ? ' <span class="st partial" title="' + esc(c.importNotes.join(' · ')) + '">ملاحظة استيراد</span>' : '') + '</td><td>' + esc(supplierName(c)) + '</td><td class="m">' + money(C.currentAmount(c)) + '</td><td class="n">' + (C.num(c.duration) ? C.currentDuration(c) + ' يوم' : '—') + '</td><td>' + D(c.signDate) + '</td><td class="reasons">' + esc(c.beneficiary || '') + '</td><td>' + chipC(c) + '</td></tr>'; }).join('') ||
       '<tr><td colspan="11" class="empty">لا توجد نتائج</td></tr>') + '</tbody></table></div>';
  }
  ACT.clearCo = () => { S.co = ''; render(); };
  ACT.clearF = () => { Object.assign(S, { q: '', st: '', year: '', fund: '', ben: '', co: '', typ: '' }); render(); };
  /* تقرير Excel (reports.js): للعقود المعروضة بعد البحث والتصفية */
  ACT.xlsxReport = async () => {
    const L = filtered(), all = L.length === DB.records.length;
    const bin = Reports.workbook({ records: L, parties: DB.parties, rules: RULES, today: TODAY, filter: all ? '' : 'مصفّى: ' + L.length + ' من ' + DB.records.length });
    const p = await host.saveBin('تقرير العقود والشركات ' + TODAY + '.xlsx', bin); if (p) toast('حُفظ التقرير: ' + p);
  };
  ACT.xlsxCo = async () => {
    const bin = Reports.workbook({ records: DB.records, parties: DB.parties, rules: RULES, today: TODAY, title: 'الشركات', only: ['companies', 'contracts', 'bids'] });
    const p = await host.saveBin('تقرير الشركات ' + TODAY + '.xlsx', bin); if (p) toast('حُفظ التقرير: ' + p);
  };
  ACT.csv = async () => {
    const rows = [['ت', 'السنة', 'رقم العقد', 'رقم الاضبارة', 'المشروع', 'الشركة', 'الإطار', 'المبلغ الأصلي', 'المبلغ الحالي', 'المدة الأصلية', 'المدة الحالية', 'تاريخ الإحالة', 'رقم كتاب الإحالة', 'تاريخ التوقيع', 'صيغة العقد', 'أساس المباشرة', 'تاريخ المباشرة', 'تاريخ الإنجاز', 'التخصيص', 'الجهة المستفيدة', 'أسلوب التعاقد', 'الحالة', 'ملاحظات الاستيراد']];
    filtered().forEach((c, i) => rows.push([i + 1, yearOfC(c), c.contractNo, c.fileNo, c.title, supplierName(c), c.framework, C.num(c.amount), C.currentAmount(c), C.num(c.duration), C.currentDuration(c), (c.award || {}).date, (c.award || {}).letterNo, c.signDate, C.CONTRACT_TYPES[c.type || 'works'] || '', (C.START_BASES[c.startBasis] || {}).label || '', C.startOf(c) || (C.startWaiting(c) ? 'بانتظار ' + C.startWaiting(c) : ''), C.completionDate(c, TODAY), c.funding, c.beneficiary, C.METHODS[c.method] || '', c.legacy ? 'مستورد لم يُراجع' : C.STATUSES[c.status].label, (c.importNotes || []).join(' · ')]));
    const text = '﻿' + rows.map(r => r.map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const p = await host.exportFile('العقود_' + TODAY + '.csv', text); if (p) toast('صُدّر: ' + p);
  };

  /* --- استيراد سجل العقود السنوي (Excel) --- */
  ACT.importXlsx = async () => {
    const files = await host.pickXlsx(); if (!files || !files.length) return;
    S.imp = files.map(f => f.error ? { fileName: f.fileName, error: f.error } : Object.assign(Importer.parseBook(f.sheets, f.fileName, { rules: RULES }), { _sheets: f.sheets }));
    impPreview();
  };
  function impPreview() {
    const ok = S.imp.filter(b => !b.error), trial = { records: deep(DB.records), parties: deep(DB.parties) };
    const r = ok.length ? Importer.mergeInto(trial, ok) : { added: 0, updated: 0, kept: 0, partiesAdded: 0, partiesUpdated: 0 };
    const withNotes = ok.flatMap(b => b.contracts.filter(c => c.importNotes.length));
    openDlg('<h3>استيراد سجل العقود — معاينة قبل الحفظ</h3><div class="reasons">العقود المستوردة تدخل بعلامة «مستورد لم يُراجع»: لا تُحسب مهلها ولا تظهر في مركز المهل حتى تُحدَّد حالتها الفعلية من ملف العقد. إعادة استيراد الملف نفسه تحدّث ما لم يُراجع، ولا تمس ما رُوجع.</div>' +
      '<table class="t" style="margin-block:10px"><thead><tr><th>الملف</th><th>الورقة</th><th class="n">السنة</th><th class="n">العقود</th><th class="n">صفوف فارغة</th><th class="n">تواريخ صُحّحت</th><th class="n">بملاحظات</th><th>أوراق لم تُستورد</th></tr></thead><tbody>' +
      S.imp.map((b, i) => b.error ? '<tr><td>' + esc(b.fileName) + '</td><td colspan="7" style="color:var(--red)">' + esc(b.error) + '</td></tr>' :
        '<tr><td class="reasons">' + esc(b.fileName) + '</td><td>' + esc(b.sheet) + '</td><td class="n"><input class="num" data-iy="' + i + '" value="' + esc(b.year) + '" style="inline-size:70px"></td><td class="n">' + b.contracts.length + '</td><td class="n">' + b.skipped + '</td><td class="n">' + b.swapped + '</td><td class="n">' + b.issues + '</td><td class="reasons">' + esc(b.others.join('، ') || '—') + '</td></tr>').join('') + '</tbody></table>' +
      '<div class="kpis"><div class="kpi"><div class="v">' + r.added + '</div><div class="l">عقود جديدة</div></div><div class="kpi"><div class="v">' + r.updated + '</div><div class="l">تُحدَّث (مستوردة سابقاً)</div></div><div class="kpi"><div class="v">' + r.kept + '</div><div class="l">رُوجعت سابقاً فلا تُمس</div></div><div class="kpi"><div class="v">' + r.partiesAdded + '</div><div class="l">شركات جديدة</div></div><div class="kpi"><div class="v">' + r.partiesUpdated + '</div><div class="l">شركات موجودة أُضيفت لها بيانات</div></div></div>' +
      '<div class="msg info">تصحيح التواريخ: الخلايا التي حوّلها Excel إلى تاريخ قُرئ فيها اليوم شهراً. يُختار لكل صف ما يجعل الإحالة قبل التوقيع والتوقيع في سنة السجل، وما لم يتسق يُعلَّم «ملاحظة استيراد» ولا يُخمَّن.</div>' +
      (withNotes.length ? '<details><summary>الصفوف ذات الملاحظات (' + withNotes.length + ')</summary><div class="tw" style="max-block-size:260px"><table class="t"><thead><tr><th>السنة</th><th>رقم العقد</th><th class="n">الصف</th><th>المشروع</th><th>الملاحظة</th></tr></thead><tbody>' +
        withNotes.map(c => '<tr><td>' + c.source.year + '</td><td>' + esc(c.source.no) + '</td><td class="n">' + c.source.row + '</td><td>' + esc(c.title.slice(0, 70)) + '</td><td class="reasons">' + esc(c.importNotes.join(' · ')) + '</td></tr>').join('') + '</tbody></table></div></details>' : '') +
      '<div class="row" style="margin-block-start:12px"><button class="btn gold" data-act="impDo"' + (ok.length ? '' : ' disabled') + '>استيراد وحفظ</button><button class="btn ghost" data-act="impYear">إعادة القراءة بالسنوات المعدّلة</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  }
  ACT.impYear = () => {
    document.querySelectorAll('[data-iy]').forEach(el => { const b = S.imp[+el.dataset.iy], y = parseInt(el.value, 10); if (b && !b.error && y > 1990 && y < 2100 && y !== b.year) S.imp[+el.dataset.iy] = Object.assign(Importer.parseBook(b._sheets, b.fileName, { rules: RULES, year: y }), { _sheets: b._sheets }); });
    impPreview();
  };
  ACT.impDo = async () => {
    const ok = S.imp.filter(b => !b.error); ok.forEach(b => delete b._sheets);
    const r = Importer.mergeInto(DB, ok);
    await persist({ action: 'استيراد سجل العقود', detail: ok.map(b => b.year + ': ' + b.contracts.length).join('، ') + ' — جديدة ' + r.added + '، محدَّثة ' + r.updated + '، شركات جديدة ' + r.partiesAdded });
    S.imp = null; closeDlg(); Object.assign(S, { q: '', st: 'legacy', year: '', fund: '', ben: '', co: '', typ: '' }); go('contracts', null);
    toast('استُورد ' + r.added + ' عقداً جديداً و' + r.partiesAdded + ' شركة');
  };
  ACT.newC = async () => {
    const c = C.newContract(); c.buyer = 'ديوان محافظة الأنبار'; DB.records.push(c);
    await persist({ action: 'إنشاء ملف عقد', fileNo: '', detail: c.id }); go('contract', c.id, 'info');
  };

  ACT.newT = async () => {
    const c = C.newListing(); c.buyer = 'ديوان محافظة الأنبار'; c.method = 'open'; c.framework = C.Law.frameworkOf(TODAY, RULES.framework2025From); DB.records.push(c);
    await persist({ action: 'إدراج مشروع', fileNo: '', detail: c.id }); go('contract', c.id, 'tender');
  };

  /* ---------------- ملف العقد ---------------- */
  const TABS = [['tender', 'الإدراج والمناقصة'], ['sbd', 'الوثيقة القياسية'], ['info', 'البيانات'], ['guar', 'الضمانات'], ['amend', 'الملاحق'], ['dl', 'المهل'], ['law', 'الأحكام'], ['lt', 'المخاطبات'], ['doc', 'نموذج العقد'], ['life', 'شريط الحياة'], ['hist', 'سجل الحالات']];
  /* خط سير العقد: من الإدراج إلى الإغلاق، أعلى الملف في كل التبويبات */
  /* اسم زر الانتقال: يوضّح الفروع (سحب العمل للمرة الأولى/الثانية، إلغاء السحب، الإنهاء، إلغاء المناقصة قبل التوقيع) */
  function transLabel(c, to) {
    if (to === 'withdrawn') return 'سحب العمل (المرة ' + C.nthAr(C.withdrawCount(c) + 1) + ')';
    if (to === 'active' && c.status === 'withdrawn') return 'إلغاء سحب العمل';
    if (to === 'terminated') return 'إنهاء العقد (بالتراضي أو من طرف واحد)';
    if (to === 'cancelled' && c.status === 'pending') return 'إلغاء المناقصة قبل التوقيع';
    return C.STATUSES[to].label;
  }
  function journeyHtml(c) {
    const J = C.journey(c, TODAY);
    return '<div class="journey" aria-label="خط سير العقد"><div class="jhead"><b>خط سير العقد</b>' + (J.since ? '<span class="reasons">منذ ' + D(J.since) + ' · ' + J.days + ' يوماً</span>' : '') +
      (J.side ? '<span class="chip" style="background:' + J.sideColor + '">' + esc(J.sideLabel) + '</span>' : '') + '</div><ol class="jsteps">' +
      J.steps.map((x, i) => '<li class="js ' + x.state + ((J.branches || []).some(b => b.after === i) ? ' fork' : '') + '"' + (x.state === 'skip' ? ' title="لم يُسجَّل تاريخ هذه المرحلة"' : '') + '><span class="jn">' + (x.state === 'done' ? '✓' : i + 1) + '</span><span class="jl">' + esc(x.label) + '</span>' +
        '<span class="jd">' + (x.date ? D(x.date) : x.state === 'skip' ? 'غير مسجّل' : x.state === 'on' ? (J.side && i === J.cur ? esc(J.sideLabel) : 'الحالية') : '') + '</span>' + (x.ref ? '<span class="jr">' + esc(x.ref) + '</span>' : '') + (x.audit ? '<span class="jr" style="color:var(--amber, #b26a00);font-weight:700">⚑ ' + esc(x.audit) + '</span>' : '') + '</li>').join('') + '</ol>' +
      (J.branches || []).map(b => '<div class="jbr" data-after="' + b.after + '"><span class="jbt">⑂ ' + esc(b.title) + ':</span>' +
        b.items.map(it => '<span class="jbi" style="border-color:' + it.color + '"><b style="color:' + it.color + '">' + esc(it.label) + '</b>' + (it.date ? ' <span class="jd">' + D(it.date) + '</span>' : '') +
          (it.note ? '<span class="jr">' + esc(it.note) + '</span>' : '') + (it.k === 'cancelled' ? '<button class="btn sm noprint" data-act="ltForm" data-k="cancelSign">🖨 أمر الإلغاء</button>' : it.k === 'terminated' ? '<button class="btn sm noprint" data-act="ltForm" data-k="termination">🖨 أمر الإنهاء</button>' : it.k === 'withdrawn' && it.last ? '<button class="btn sm noprint" data-act="ltForm" data-k="withdraw">🖨 أمر السحب</button>' : '') + '</span>').join('<span class="jba">←</span>') + '</div>').join('') + '</div>';
  }
  /* --- بطاقة «ماذا أفعل الآن؟»: لكل مرحلة البيانات الناقصة (مطلوب يمنع الانتقال / مستحسن)، والكتاب الذي يُطبع، والخطوة التالية.
     الحقل الناقص يُبرز في مكانه بالتبويب، والنقر عليه ينقل إليه مباشرة */
  const getK = (o, k) => k.split('.').reduce((x, p) => x == null ? x : x[p], o);
  const hasPerf = c => (c.guarantees || []).some(g => g.type === 'performance' && !['released', 'liquidated'].includes(g.status));
  const NEED_SPECIAL = {
    bids: { label: 'العطاءات المقدمة (سجّل عطاءً واحداً على الأقل)', tab: 'tender', ok: c => (c.bids || []).length > 0 },
    rank1: { label: 'تحديد المرشح الأول (التسلسل 1 في جدول العطاءات أو حقل التوصية)', tab: 'tender', ok: c => !!((c.tender || {}).winner || (c.bids || []).some(b => C.num(b.rank) === 1 && !b.excluded)) },
    perf: { label: 'خطاب ضمان حسن التنفيذ', tab: 'guar', ok: hasPerf },
    supplier: { label: 'الشركة المتعاقدة', tab: 'info', k: 'supplierName', ok: c => !!supplierName(c) },
    source: { label: 'جهة الإدراج', tab: 'tender', k: 'listing.source', ok: c => !!C.listingSource(c) },
    fOpen: { label: 'قرار لجنة الفتح (PDF)', tab: 'tender', ok: c => !!(c.files || {}).openMin },
    fAnalysis: { label: 'قرار لجنة التحليل (PDF)', tab: 'tender', ok: c => !!(c.files || {}).analysis },
    fCentral: { label: 'قرار اللجنة المركزية (PDF)', tab: 'tender', ok: c => !!(c.files || {}).central }
  };
  /* [مفتاح الحقل أو الخاص، الاسم، التبويب، مطلوب؟] */
  const GUIDE = {
    listed: { to: 'tender', next: 'الإعلان عن المناقصة', tip: 'أكمل بيانات كتاب الإدراج، واكتب الكلفة التخمينية وموعد الغلق ليظهر إعلان المناقصة كاملاً، ثم اطبع الإعلان.',
      f: [['title', 'اسم المشروع', 'tender', 1], ['source', '', '', 1], ['listing.docNo', 'رقم كتاب الإدراج', 'tender', 1], ['listing.docDate', 'تاريخ كتاب الإدراج', 'tender', 1],
          ['funding', 'التخصيص', 'tender'], ['listing.district', 'القضاء', 'tender'], ['tender.no', 'رقم المناقصة', 'tender'], ['tender.estimate', 'الكلفة التخمينية', 'tender'], ['tender.closeDate', 'تاريخ الغلق', 'tender'], ['tender.validityDays', 'نفاذية العطاء', 'tender'], ['tender.bondAmount', 'التأمينات الأولية المطلوبة', 'tender']],
      forms: ['tender', 'committees'] },
    tender: { to: 'evaluation', next: 'فتح العطاءات وتحليلها', tip: 'بعد موعد الغلق تُفتح العطاءات: سجّل تاريخ الفتح، واطبع محضر الفتح، ثم انقل المرحلة.',
      f: [['tender.announceDate', 'تاريخ الإعلان', 'tender'], ['tender.closeDate', 'تاريخ الغلق', 'tender'], ['tender.validityDays', 'نفاذية العطاء', 'tender'], ['tender.estimate', 'الكلفة التخمينية', 'tender'], ['tender.bondAmount', 'التأمينات الأولية المطلوبة', 'tender'], ['tender.openDate', 'تاريخ فتح العطاءات', 'tender']],
      forms: ['tender', 'committees', 'openMin'] },
    evaluation: { to: 'review', next: 'رفع التوصية إلى اللجنة المركزية', tip: 'سجّل العطاءات وتأميناتها (يفحصها البرنامج)، وحدّد المرشح الأول بالتسلسل 1، ثم اطبع محضر التحليل.',
      f: [['bids'], ['rank1'], ['fOpen'], ['tender.analysisNo', 'رقم محضر التحليل', 'tender'], ['tender.analysisDate', 'تاريخ محضر التحليل', 'tender']],
      forms: ['openMin', 'analysis'] },
    review: { to: 'pending', next: 'قرار اللجنة المركزية والإحالة', tip: 'اطبع كتاب العرض على اللجنة المركزية، وبعد صدور قرارها انقل المرحلة وسجّل رقمه وتاريخه.',
      f: [['award.approvalDate', 'تاريخ قرار اللجنة المركزية', 'tender'], ['award.approvedTo', 'الشركة المصادق عليها', 'tender'], ['award.approvedAmount', 'مبلغ الإحالة المصادق', 'tender'], ['award.approvedDuration', 'المدة المصادقة', 'tender'], ['fAnalysis']],
      forms: ['central', 'centralMin'] },
    pending: { to: 'active', next: 'توقيع العقد ونفاذه', tip: 'اطبع كتاب الإحالة، ثم أكمل رقم العقد وتاريخ توقيعه وسجّل ضمان حسن التنفيذ، واطبع نموذج العقد من تبويب «نموذج العقد».',
      f: [['award.approvalDate', 'تاريخ قرار اللجنة المركزية', 'tender', 1], ['supplier', '', '', 1], ['contractNo', 'رقم العقد', 'info', 1], ['signDate', 'تاريخ توقيع العقد', 'info', 1], ['perf', '', '', 1], ['framework', 'الإطار الحاكم', 'info', 1],
          ['award.date', 'تاريخ الإحالة', 'info'], ['award.auditDate', 'تدقيق ديوان الرقابة المالية (قرار 398/2026)', 'tender'], ['fCentral'], ['award.notifyDate', 'تاريخ التبلغ بالإحالة', 'info'], ['amount', 'مبلغ العقد', 'info'], ['duration', 'مدة التنفيذ', 'info']],
      forms: ['referral', 'bidReturn', 'signWarn', 'cancelSign'], doc: 1 },
    active: { to: 'prelim', next: 'الاستلام الأولي', tip: 'تابع المهل في تبويب «المهل». عند التأخر اطبع كتاب الحث ثم الإنذار.', f: [['amount', 'مبلغ العقد', 'info'], ['duration', 'مدة التنفيذ', 'info']], forms: ['urge', 'warn', 'withdraw'] },
    lagging: { to: 'active', next: 'معالجة التلكؤ', tip: 'وجّه الحث ثم الإنذار عبر الكاتب العدل قبل أي إجراء آخر.', f: [], forms: ['urge', 'warn', 'withdraw', 'termination'] },
    stopped: { to: 'active', next: 'استئناف العمل', tip: '', f: [], forms: ['urge', 'warn'] },
    withdrawn: { to: 'completion', next: 'إكمال الأعمال', tip: 'اطبع أمر سحب العمل، ثم تابع مهل الاعتراض والذرعة في تبويب «المهل».', f: [], forms: ['withdraw', 'unwithdraw'] },
    prelim: { to: 'final', next: 'القبول النهائي', tip: 'بعد انتهاء مدة الصيانة تُصدر شهادة القبول النهائي ويُطلق ضمان حسن التنفيذ.', f: [], forms: [] },
    final: { to: 'closed', next: 'إغلاق الملف', tip: '', f: [], forms: [] }
  };
  function needsOf(c) {
    const G = GUIDE[c.status]; if (!G || c.legacy || C.isLocked(c)) return [];
    return G.f.map(([k, l, tab, req]) => { const X = NEED_SPECIAL[k];
      return X ? { k: X.k || k, special: !X.k && k, label: X.label, tab: X.tab, req: !!req, ok: X.ok(c) } : { k, label: l, tab, req: !!req, ok: !(getK(c, k) == null || String(getK(c, k)).trim() === '') }; });
  }
  function guideHtml(c) {
    const G = GUIDE[c.status]; if (!G || c.legacy || C.isLocked(c)) return '';
    const N = needsOf(c), miss = N.filter(n => !n.ok), reqMiss = miss.filter(n => n.req), can = C.allowedTransitions(c).includes(G.to);
    const forms = G.forms.filter(k => CD.FORMS[k]);
    const chip = n => '<button class="gchip ' + (n.req ? 'req' : 'rec') + '" data-act="goField" data-tab="' + n.tab + '" data-f="' + esc(n.k) + '"' + (n.special ? ' data-sp="' + n.special + '"' : '') + '>' + (n.req ? '● ' : '○ ') + esc(n.label) + '</button>';
    return '<div class="guide noprint"><div class="gh"><span class="gst">' + esc(C.STATUSES[c.status].label) + '</span><span>الخطوة التالية: <b>' + esc(G.next) + '</b></span></div>' +
      (G.tip ? '<div class="gtip">' + esc(G.tip) + '</div>' : '') + (c.planPrelim && ['prelim', 'final'].includes(c.status) ? '<div class="gtip" style="border-color:var(--amber, #b26a00)">⚑ رُحِّل إلى «مستلم أولياً» من ' + esc(c.planPrelim.srcName || 'ملف التخطيط') + ' (' + esc(c.planPrelim.file || '') + '، ' + D(c.planPrelim.at) + ') لأنه منجز والمصروف الكلي يساوي ' + (c.planPrelim.raised != null ? 'المرفوع الكلي و' : '') + 'مبلغ العقد. <b>القبول النهائي والإغلاق يحتاجان تدقيقاً</b>: تحقق من شهادة الاستلام الأولي ومدة الصيانة وتصفية الحساب قبل نقلهما.</div>' : '') + '<div class="gcols">' +
      '<div class="gc"><div class="gt"><span class="gn">١</span> أكمل البيانات</div>' + (miss.length ? '<div class="gchips">' + miss.map(chip).join('') + '</div>' +
        '<div class="reasons">' + (reqMiss.length ? '<b style="color:var(--red)">● مطلوب</b> قبل الانتقال · ' : '') + '○ مستحسن · انقر على الحقل للذهاب إليه</div>' : '<div class="gok">✓ البيانات المطلوبة لهذه المرحلة مكتملة' + (N.length ? ' (' + N.length + ')' : '') + '</div>') + '</div>' +
      '<div class="gc"><div class="gt"><span class="gn">٢</span> اطبع</div><div class="gchips">' + (forms.map(k => '<button class="btn sm" data-act="ltForm" data-k="' + k + '">' + esc(CD.FORMS[k].label) + '</button>').join('') + (G.doc ? '<button class="btn sm" data-act="tab" data-tab="doc">نموذج العقد</button>' : '')) + (forms.length || G.doc ? '' : '<span class="reasons">لا نماذج لهذه المرحلة · كتاب حر من «المخاطبات»</span>') + '</div></div>' +
      '<div class="gc"><div class="gt"><span class="gn">٣</span> انقل المرحلة</div>' + (can ? '<button class="btn ' + (reqMiss.length ? 'ghost' : 'gold') + '" data-act="trans" data-to="' + G.to + '">← ' + esc(C.STATUSES[G.to].label) + '</button>' + (reqMiss.length ? '<div class="reasons" style="color:var(--red)">أكمل ' + reqMiss.length + ' حقل مطلوب أولاً</div>' : '') : '<span class="reasons">—</span>') + '</div></div></div>';
  }
  /* إبراز الحقول الناقصة في التبويب الحالي، وفتح القسم المطوي الذي فيه حقل ناقص */
  function markNeeds(c) {
    for (const n of needsOf(c)) {
      if (n.ok || n.tab !== S.tab) continue;
      const el = document.querySelector('#main [data-k="' + n.k + '"]'), lb = el && el.closest('label'); if (!lb) continue;
      lb.classList.add('need', n.req ? 'req' : 'rec');
      if (!lb.querySelector('.needTag')) lb.insertAdjacentHTML('beforeend', '<span class="needTag">' + (n.req ? 'مطلوب للخطوة التالية' : 'مستحسن لهذه المرحلة') + '</span>');
      const dt = lb.closest('details'); if (dt) dt.open = true;
    }
  }
  ACT.goField = d => {
    if (d.sp === 'bids' || d.sp === 'rank1') { S.tab = 'tender'; render(); const t = $('#bidsCard'); if (t) t.scrollIntoView({ block: 'center' }); if (d.sp === 'bids' && !C.isLocked(byId(S.cid))) ACT.bidForm({}); return; }
    if (/^f[A-Z]/.test(d.sp || '')) { S.tab = 'tender'; render(); const t = $('#filesCard'); if (t) { t.scrollIntoView({ block: 'center' }); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); } return; }
    if (d.sp === 'perf') { S.tab = 'guar'; render(); if (!C.isLocked(byId(S.cid))) ACT.gForm({}); return; }
    S.tab = d.tab; render();
    const el = document.querySelector('#main [data-k="' + d.f + '"]'); if (!el) return;
    const dt = el.closest('details'); if (dt) dt.open = true;
    el.scrollIntoView({ block: 'center' }); el.focus(); const lb = el.closest('label'); if (lb) { lb.classList.remove('flash'); void lb.offsetWidth; lb.classList.add('flash'); }
  };

  /* --- البحث المتقارب عن الشركات (link.js): اقتراحات أثناء الكتابة من الأطراف المسجلة وعطاءات العقود السابقة --- */
  function coNames() {
    const P = DB.parties.filter(p => p.role === 'supplier').map(p => p.name), O = [];
    for (const r of DB.records) { (r.bids || []).forEach(b => O.push(b.company)); O.push(r.supplierName, (r.tender || {}).winner, (r.award || {}).approvedTo); }
    return [...new Set(P.concat(O).map(x => String(x || '').trim()).filter(Boolean))];
  }
  const coIsParty = n => DB.parties.some(p => p.role === 'supplier' && p.name === n);
  function coSuggest(el) {
    if (CMROLE) return;   // اللجنة لا ترى أسماء الشركات من بقية الملفات
    const box = el.parentElement.querySelector('.sugg'); if (!box) return;
    const v = el.value.trim(), L = v ? Link.suggest(v, coNames(), 8, 0.45) : [];
    if (!L.length || (L.length === 1 && L[0].name === v)) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = L.map((x, i) => '<div class="si' + (i === 0 ? ' on' : '') + '" data-v="' + esc(x.name) + '"><span>' + esc(x.name) + '</span><span class="reasons">' + (coIsParty(x.name) ? 'مسجلة في الأطراف' : 'من العطاءات') + ' · ' + Math.round(x.score * 100) + '٪</span></div>').join('');
    box.hidden = false;
  }
  function coPick(el, v) { el.value = v; const box = el.parentElement.querySelector('.sugg'); if (box) { box.hidden = true; box.innerHTML = ''; } el.dispatchEvent(new Event('change', { bubbles: true })); }
  document.addEventListener('mousedown', e => { const si = e.target.closest && e.target.closest('.sugg .si'); if (!si) return; e.preventDefault(); const el = si.closest('label').querySelector('[data-co]'); if (el) coPick(el, si.dataset.v); });
  document.addEventListener('keydown', e => {
    const el = e.target; if (!el.dataset || !el.dataset.co) return; const box = el.parentElement.querySelector('.sugg'); if (!box || box.hidden) return;
    const I = [...box.querySelectorAll('.si')], k = I.findIndex(x => x.classList.contains('on'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = (k + (e.key === 'ArrowDown' ? 1 : -1) + I.length) % I.length; I.forEach((x, i) => x.classList.toggle('on', i === n)); }
    else if (e.key === 'Enter' && k >= 0) { e.preventDefault(); coPick(el, I[k].dataset.v); }
    else if (e.key === 'Escape') box.hidden = true;
  });
  document.addEventListener('focusout', e => { const el = e.target; if (el.dataset && el.dataset.co) setTimeout(() => { const box = el.parentElement && el.parentElement.querySelector('.sugg'); if (box) box.hidden = true; }, 120); });
  /* «هل تقصد …؟»: اسم مكتوب يشبه شركة مسجلة ولا يطابقها. يُعرض مرة واحدة، والضغط ثانية يحفظ كما كُتب */
  /* تأشير الشركة: القائمة السوداء / قائمة المتلكئة في وزارة التخطيط (من الأطراف). المطابقة بالاسم أو الاسم البديل، ثم بالاسم الصريح */
  /* تأشير الشركة: القائمة السوداء / المتلكئة في وزارة التخطيط، ومؤشرات مسجل الشركات (تصفية، شطب، حجز…). المطابقة بالاسم أو الاسم البديل، ثم بالاسم الصريح */
  const regBad = p => (p && p.reg ? Registrar.issues(p.reg, p).filter(x => x.level === 'bad') : []);
  function coFlag(name) {
    const n = String(name || '').trim(); if (!n) return null;
    const P = DB.parties.filter(p => p.role === 'supplier' && (p.blacklisted || p.mopLag || p.reg)), k = Importer.companyKey(n);
    const p = P.find(x => [x.name].concat(x.aliases || []).some(a => a === n || Importer.companyKey(a) === k)) || P.find(x => [x.name].concat(x.aliases || []).some(a => Link.sameCompany(a, n)));
    if (!p) return null;
    const reg = p.reg ? Registrar.issues(p.reg, p) : [];
    return (p.blacklisted || p.mopLag || reg.length) ? { party: p, black: !!p.blacklisted, lag: !!p.mopLag, reg } : null;
  }
  const coFlagChip = name => { const f = coFlag(name); if (!f) return ''; const bad = f.reg.filter(x => x.level === 'bad');
    return (f.black ? ' <span class="chip" style="background:var(--red)" title="' + esc(f.party.name) + '">قائمة سوداء</span>' : '') + (f.lag ? ' <span class="chip" style="background:var(--amber)" title="' + esc(f.party.name) + '">متلكئة (التخطيط)</span>' : '') +
      (bad.length ? ' <span class="chip" style="background:var(--red)" title="مسجل الشركات">' + esc(bad.map(x => x.text).join('، ')) + '</span>' : ''); };
  function coFlagWarn(name, what) {
    const f = coFlag(name); if (!f) return [];
    const M = f.party.mop || {}, det = (M.entries || []).filter(e => Blacklist.active(e)).map(e => Blacklist.LISTS[e.list].label + ': ' + Blacklist.summary(e)).join(' — ');
    const who = '«' + String(name).trim() + '»' + (f.party.name !== String(name).trim() ? ' (مطابقة لـ «' + f.party.name + '»)' : '');
    const out = [];
    if (f.black) out.push(who + ' مؤشرة مدرجة في القائمة السوداء' + (det ? ': ' + det : '') + '. تحقق من موقفها الحالي في منصة وزارة التخطيط قبل ' + what + '.');
    if (f.lag) out.push(who + ' في قائمة الشركات المتلكئة لدى وزارة التخطيط' + (det && !f.black ? ': ' + det : '') + '. يُراعى ذلك قبل ' + what + '.');
    if (f.reg.length) out.push(who + ' في مسجل الشركات (تحديث ' + C.fmtAr(String(f.party.reg.at || '').slice(0, 10)) + '، إضبارة ' + (f.party.reg.fileNo || '—') + '): ' + f.reg.map(x => x.text).join('؛ ') + '. تحقق منها قبل ' + what + '.');
    return out;
  }
  function coDoubt(root, keys, msgEl) {
    if (msgEl.dataset.coAsked) return false;
    const names = coNames(), out = [];
    for (const k of keys) { const el = root.querySelector('[data-k="' + k + '"]'); if (!el || !el.value.trim()) continue; const m = Link.nearName(el.value, names.filter(n => n !== el.value.trim())); if (m && m.name !== el.value.trim()) out.push([k, el.value.trim(), m.name]); }
    if (!out.length) return false;
    msgEl.dataset.coAsked = '1';
    msgEl.innerHTML = '<div class="msgs">' + out.map(([k, v, n]) => '<div class="msg warn">«' + esc(v) + '» يشبه شركة مسجلة: <b>' + esc(n) + '</b> <button class="btn sm" data-act="coUse" data-f="' + esc(k) + '" data-v="' + esc(n) + '">نعم، استعمل هذا الاسم</button></div>').join('') + '<div class="msg info">إن كانت شركة أخرى فعلاً اضغط «حفظ» مرة أخرى</div></div>';
    return true;
  }
  ACT.coUse = (d, b) => { const root = b.closest('.dlg, #main, dialog') || document; const el = root.querySelector('[data-k="' + d.f + '"]') || document.querySelector('[data-k="' + d.f + '"]'); if (el) { el.value = d.v; el.closest('label').classList.add('flash'); } b.closest('.msg').remove(); };
  function viewContract() {
    const c = byId(S.cid); if (!c) { S.view = 'contracts'; return viewContracts(); }
    const h = C.health(c, RULES, TODAY), locked = C.isLocked(c);
    const nG = (c.guarantees || []).length, nA = (c.amendments || []).length, dls = C.contractDeadlines(c, RULES, TODAY), nMiss = dls.filter(d => d.state === 'missed').length;
    const count = { guar: nG, amend: nA, dl: dls.length, tender: (c.bids || []).length || null };
    const trans = locked ? '' : C.allowedTransitions(c).map(to => '<button class="btn sm' + (['cancelled', 'withdrawn', 'terminated'].includes(to) ? ' ghost' : '') + '" data-act="trans" data-to="' + to + '">← ' + esc(transLabel(c, to)) + '</button>').join('');
    return heroHtml(c, h, trans) +
      journeyHtml(c) + guideHtml(c) +
      (locked ? '<div class="locked">الملف مغلق منذ ' + D((c.closedAt || '').slice(0, 10)) + ' ولا يُعدَّل.</div>' : '') + legacyBanner(c) +
      '<div class="tabs">' + TABS.map(([k, l]) => '<button class="' + (S.tab === k ? 'on' : '') + '" data-act="tab" data-tab="' + k + '">' + l + (count[k] != null ? ' (' + count[k] + ')' : '') + (k === 'dl' && nMiss ? ' <b style="color:#ffb4ae">●</b>' : '') + '</button>').join('') + '</div>' +
      ({ info: tabInfo, sbd: tabSbd, tender: tabTender, guar: tabGuar, amend: tabAmend, dl: tabDl, law: tabLaw, lt: tabLetters, doc: tabDoc, life: tabLife, hist: tabHist }[S.tab] || tabInfo)(c, locked);
  }
  /* --- الأحكام النافذة على العقد (law.js و legalFacts): محسوبة بأرقامه ومن إطاره الحاكم والقانون المدني --- */
  const LAW = C.Law, LV = { info: '', warn: ' warn', bad: ' bad' };
  const civHtml = t => '<div class="civx">' + esc(t.x).replace(/\n/g, '<br>') + '</div>';
  const artHtml = a => { const T = a.src === 'civil' ? LAW.civilText(a.ref) : null;
    return '<div class="art"><div class="ah"><span class="src s' + a.src + '">' + esc(LAW.SOURCES[a.src].short) + '</span><b>' + esc(a.ref) + '</b> — ' + esc(a.t) + '</div><div>' + esc(a.x) + '</div>' +
      (T ? '<details class="civd"><summary>النص الرسمي للمادة (' + T.n + ')</summary><div class="reasons">' + esc(T.head) + '</div>' + civHtml(T) + '</details>' : '') + '</div>'; };
  function tabLaw(c) {
    const F = C.legalFacts(c, RULES, TODAY), fw = c.framework || C.suggestFramework(c, RULES);
    const arts = LAW.articlesFor(Object.assign({}, c, { framework: fw })), topics = [...new Set(arts.flatMap(a => a.k))];
    return '<div class="card"><div class="row"><h2 style="margin:0">الأحكام النافذة على هذا العقد</h2><span class="sp"></span><span class="reasons">' + esc(fw ? LAW.SOURCES[fw].name : 'الإطار غير محدد') + ' · ' + esc(LAW.SOURCES.civil.name) + '</span></div>' +
      '<div class="reasons" style="margin-block:4px 10px">محسوبة من بيانات العقد ومن إطاره الحاكم. مرجع استرشادي لا رأي قانوني ملزم؛ القرار للجنة والجهة المختصة.</div>' +
      '<div class="facts">' + F.map(f => '<div class="fact' + LV[f.lv] + '"><div class="ft">' + esc(f.t) + '</div><div>' + esc(f.x) + '</div>' + (f.ref ? '<div class="fr">السند: ' + esc(f.ref) + '</div>' : '') + '</div>').join('') + '</div></div>' +
      '<div class="card"><h2 style="margin-block-start:0">المواد ذات الصلة (' + arts.length + ')</h2>' +
      topics.map(k => '<details><summary>' + esc(LAW.TOPICS[k]) + ' (' + arts.filter(a => a.k.includes(k)).length + ')</summary>' + arts.filter(a => a.k.includes(k)).map(artHtml).join('') + '</details>').join('') + '</div>';
  }
  /* --- المرجع القانوني: مكتبة المواد بالبحث والتصفية --- */
  function viewLaw() {
    const full = S.lawSrc === 'civilFull', CI = LAW.civilInfo();
    const L = full ? [] : LAW.search(S.lawQ, { src: S.lawSrc, topic: S.lawTopic }), CF = full ? LAW.civilSearch(S.lawQ, 80) : [];
    return '<div class="row"><h1>المرجع القانوني</h1><span class="sp"></span><span class="reasons">' + LAW.ARTICLES.length + ' مادة وضابطة</span></div>' +
      '<div class="card"><div class="lawsrc">' + ['2014', '2025', 'civil'].map(k => '<div><span class="src s' + k + '">' + esc(LAW.SOURCES[k].short) + '</span> <b>' + esc(LAW.SOURCES[k].name) + '</b><div class="reasons">' + esc(LAW.SOURCES[k].note) + '</div></div>').join('') + '</div>' +
      '<div class="reasons" style="margin-block-start:8px">الإطار الحاكم للعقد من تاريخ إبرامه: قبل ' + D(RULES.framework2025From) + ' تعليمات 2/2014، ومن بعده تعليمات 1/2025. أرقام الضوابط مختلفة بين الإطارين (سحب العمل 23 في 2014 و17 في 2025، والإسراع 19 و16). مواد القانون المدني ملخصة ومعها نصها الرسمي، ويمكن البحث في نص القانون كاملاً باختيار «نص القانون المدني الكامل».</div></div>' +
      '<div class="row filters"><input id="lawQ" placeholder="بحث: سحب، توقف، غرامة، 870، كفالة …" style="inline-size:280px" value="' + esc(S.lawQ) + '">' +
      '<select id="lawSrc">' + sel(Object.assign(Object.fromEntries(Object.entries(LAW.SOURCES).map(([k, v]) => [k, v.short])), CI ? { civilFull: 'نص القانون المدني الكامل (' + CI.count + ' مادة)' } : {}, { sbdLib: 'الوثائق القياسية (' + Object.keys(SB.DOCS).length + ')' }), S.lawSrc, 'كل المصادر') + '</select>' +
      (full || S.lawSrc === 'sbdLib' ? '' : '<select id="lawTopic">' + sel(LAW.TOPICS, S.lawTopic, 'كل الموضوعات') + '</select>') + '<span class="reasons">' + (S.lawSrc === 'sbdLib' ? 'سبع وثائق قياسية: النص الكامل للشروط والنماذج والتوقيتات' : full ? (S.lawQ ? CF.length + (CF.length >= 80 ? '+' : '') + ' مادة' : 'اكتب رقم مادة أو كلمات للبحث') : L.length + ' نتيجة') + '</span></div>' +
      (S.lawSrc === 'sbdLib' ? viewSbdLib() : full ? '<div class="card"><div class="reasons">' + esc(CI.name + ' — ' + CI.pub + '. ' + CI.source + '. ') + 'المواد الملغاة لا تظهر (مثل 444–505 بقانون الإثبات 107 لسنة 1979).</div>' +
        CF.map(t => '<div class="art"><div class="ah"><span class="src scivil">المدني</span><b>المادة (' + t.n + ')</b> <span class="reasons">' + esc(t.head) + '</span></div>' + civHtml(t) + '</div>').join('') + (S.lawQ && !CF.length ? '<div class="empty">لا نتائج</div>' : '') + '</div>'
        : '<div class="card">' + (L.map(artHtml).join('') || '<div class="empty">لا نتائج</div>') + '</div>');
  }
  /* --- المخاطبات: كتب العقد ومطالعاته (نافذة المخاطبات بترويسة قسم العقود) --- */
  const LT_TYPES = { letter: 'كتاب رسمي', memo: 'مطالعة', order: 'أمر إداري', note: 'مذكرة' };
  const STAGE_OF = { listed: 'الإعلان', tender: 'الإعلان', evaluation: 'الفتح والتحليل', review: 'اللجنة المركزية للمصادقة على الإحالة', pending: 'الإحالة' };
  const cancelledFrom = c => c.status === 'cancelled' ? ((c.history || []).filter(h => h.to === 'cancelled').pop() || {}).from || '' : '';
  const stageOn = (c, l) => cancelledFrom(c) === 'pending' ? l === 'التوقيع' : (STAGE_OF[c.status] || 'التنفيذ') === l || (c.status === 'pending' && l === 'التوقيع');
  function tabLetters(c) {
    return '<div class="card"><div class="row"><h2 style="margin:0">المخاطبات والمطالعات</h2><span class="sp"></span>' +
      '<button class="btn gold sm" data-act="ltNew" data-t="letter">كتاب رسمي لهذا العقد</button><button class="btn sm" data-act="ltNew" data-t="memo">مطالعة لهذا العقد</button><button class="btn ghost sm" data-act="letters">كل المخاطبات</button></div>' +
      '<div class="fstages">' + CD.STAGE_FORMS.map(([l, ks]) => '<div class="fst' + (stageOn(c, l) ? ' on' : '') + '"><div class="fsl">' + esc(l) + '</div>' + ks.filter(k => CD.FORMS[k]).map(k => '<button class="btn sm' + (stageOn(c, l) ? '' : ' ghost') + '" data-act="ltForm" data-k="' + k + '">' + esc(CD.FORMS[k].label) + '</button>').join('') + '</div>').join('') + '</div>' +
      '<div class="reasons" style="margin-block:6px 10px">يُفتح الكتاب في نافذة المخاطبات وفيه اسم المشروع والشركة ورقم العقد وتاريخه، ويبقى مربوطاً بهذا العقد. الطباعة وPDF وWord و«صورة عنه الى» من النافذة نفسها.</div>' +
      '<div id="ltList"><div class="reasons">…</div></div></div>';
  }
  async function paintLetters() {
    const el = $('#ltList'), c = byId(S.cid); if (!el || !c) return;
    const L = (await host.lettersOf(c.id) || []).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    if (!$('#ltList')) return;
    $('#ltList').innerHTML = L.length ? '<div class="tw"><table class="t"><thead><tr><th class="n">ت</th><th>النوع</th><th>العدد</th><th>التاريخ</th><th>الموضوع</th><th>الحالة</th><th></th></tr></thead><tbody>' +
      L.map((x, i) => '<tr class="click" data-act="ltOpen" data-id="' + esc(x.id) + '"><td class="n">' + (i + 1) + '</td><td>' + esc(LT_TYPES[x.type] || x.type) + '</td><td>' + esc(x.no) + '</td><td>' + D(x.date) + '</td><td>' + esc(x.subject) + '</td><td>' + (x.status === 'out' || x.out ? 'صادر' : 'مسودة') + '</td><td><button class="btn sm ghost" data-act="ltOpen" data-id="' + esc(x.id) + '">فتح</button></td></tr>').join('') + '</tbody></table></div>'
      : '<div class="empty" style="padding:18px">لا كتب لهذا العقد بعد.</div>';
  }
  ACT.letters = () => host.letters({});
  ACT.ltOpen = d => host.letters({ open: d.id });
  ACT.ltNew = d => {
    const c = byId(S.cid), co = supplierName(c), no = c.contractNo || '';
    const ref = 'العقد المرقم (' + no + ')' + (c.signDate ? ' في ' + C.fmtAr(c.signDate) : '') + (co ? ' المبرم مع (' + co + ')' : '') + ' لتنفيذ مشروع (' + (c.title || '') + ')' + (c.fileNo ? ' — رقم الاضبارة (' + c.fileNo + ')' : '');
    host.letters({ newFor: { type: d.t, ctId: c.id, ctRef: no, fileNo: c.fileNo || '', subject: c.title || '', body: (d.t === 'memo' ? 'نعرض ' : 'إشارة إلى ') + ref + ' .\n' } });
  };
  /* --- نموذج العقد: لوحة إدخال (35%) ومعاينة A4 حية (65%) من نموذج عقد تنفيذ عمل (contractdoc.js) ---
     بيانات الشركة (البطاقة الموحدة، هوية التصنيف، العنوان، الحساب) تُحفظ في سجلها بالأطراف فتُستعمل لعقودها التالية،
     وبيانات هذا العقد (الوكيل، الشريك، عقد المشاركة) في c.doc، وقيم النموذج العامة (المحافظ، حساب المحافظة) في الإعدادات. */
  const CD = window.ContractDoc;
  const docG = () => CD.deepMerge(CD.DOC_DEFAULT, RULES.contractDoc || {});
  const docCtx = c => ({ party: party(c.supplierId) || (c.supplierName ? { name: c.supplierName } : null), partner: (c.doc || {}).partnerId ? party(c.doc.partnerId) || null : null, doc: RULES.contractDoc || {} });
  const ROADS_RX = /تبليط|طريق|طرق|شارع|شوارع|اسفلت|إسفلت|مقرنص/;
  function tabDoc(c) {
    const x = docCtx(c), p = x.party, pt = x.partner, d = c.doc || {}, a = d.agent || {}, pp = d.partnership || {}, G = docG();
    const coFields = (pre, q) => { const r = (q && q.reg) || {};
      return inp(pre + '.manager', 'المدير المفوض (كما يُكتب في العقد)', CD.manager(q)) + inp(pre + '.phone', 'الهاتف', CD.phone(q)) +
        inp(pre + '.unifiedId', 'رقم البطاقة الموحدة', r.unifiedId) + inp(pre + '.classId', 'رقم هوية التصنيف', r.classId) +
        inp(pre + '.classIssueA', 'تاريخ إصدار الهوية (أ)', r.classIssueA, 'date') + inp(pre + '.classIssueK', 'تاريخ إصدار الهوية (ك)', r.classIssueK, 'date') +
        inp(pre + '.issuer', 'جهة الإصدار', r.issuer || 'وزارة التخطيط') + inp(pre + '.address', 'عنوان الشركة', r.address) + inp(pre + '.managerAddress', 'عنوان المدير المفوض', r.managerAddress) +
        inp(pre + '.account', 'رقم حساب الشركة', r.account) + inp(pre + '.bank', 'المصرف / الفرع', r.bank) + inp(pre + '.email', 'البريد الإلكتروني للشركة (معلومات الاتصال في العقد)', r.email); };
    const STY = CD.STYLES, gSt = CD.docStyle({}, { doc: G });
    const warn = [];
    const st26 = ['m26', 'm26md'].includes(CD.docStyle(c, { doc: G })) && c.framework !== '2014';   // نموذج ٢٠٢٦: للأشغال والتجهيز والاستشارية والإشراف والخدمات نصّها
    if (c.type && c.type !== 'works' && !st26) warn.push('هذا النموذج لعقود تنفيذ الأعمال (المقاولات)، وصيغة هذا العقد: ' + C.CONTRACT_TYPES[c.type] + '. نموذج عقود ٢٠٢٦ فيه نص خاص بها: اختره من «نموذج العقد وترويسته».');
    if (!c.framework) warn.push('الإطار الحاكم غير محدد: يُطبع النموذج على تعليمات 2/2014. حدّده في «البيانات».');
    const roads = d.roads != null ? (d.roads ? '1' : '0') : '';
    return '<div class="docwrap"><div class="docin card" id="dform">' +
      '<div class="row"><button class="btn gold sm" data-act="docPrint">طباعة</button><button class="btn sm" data-act="docPdf">PDF</button><button class="btn sm" data-act="docWord">Word</button><button class="btn sm" data-act="docGd" title="يحجز رابطاً في Google Drive لبريد القسم ويضعه في رمز QR آخر العقد، وينشئ PDF العقد ويرفعه على الرابط نفسه">☁ إصدار ورفع إلى Drive</button><button class="btn ghost sm" data-act="gdSet" title="ربط بريد القسم (Google Drive)">⚙</button><span class="sp"></span><button class="btn ghost sm" data-act="docRef" title="كتاب إحالة في نافذة المخاطبات بترويسة قسم العقود">كتاب الإحالة</button></div>' +
      ((c.amendments || []).length ? '<div class="row amsel"><b>المستند:</b><select id="docAmSel"><option value="">العقد</option>' + (c.amendments || []).slice().sort((x, y) => (x.date || '9') < (y.date || '9') ? -1 : 1).map(m => '<option value="' + m.id + '"' + (m.id === docAm(c) ? ' selected' : '') + '>ملحق رقم ' + esc(m.no || '—') + ' — ' + esc(C.AMEND_REASONS[m.reason] || '') + (m.status === 'signed' ? '' : ' (مسودة)') + '</option>').join('') + '</select><span class="reasons">خطاب الملحق بترويسة العقد ونمطه، يُطبع ويوقّعه الطرفان</span></div>' : '') +
      '<div class="reasons" style="margin-block:6px">نص النموذج من عقود صادرة من القسم (النمط من «بنود هذا العقد»). رقم العقد والمبلغ والمدة والتخصيص وكتاب الإحالة وأساس المباشرة من «البيانات». ما لم يُعرف يُطبع نقاطاً ليُكتب باليد.</div>' +
      '<div id="docMiss"></div>' + (warn.length ? msgs(null, warn) : '') +
      '<h3>الطرف الثاني' + (p ? ': ' + esc(p.name) : '') + '</h3>' + (p && p.id ? '<div class="form">' + coFields('p', p) + '</div><div class="hint">تُحفظ في سجل الشركة بالأطراف وتُستعمل لعقودها التالية</div>'
        : '<div class="msg warn">اختر الشركة من قائمة الأطراف في «البيانات» لتُكتب بياناتها في العقد وتُحفظ لها.</div>') +
      '<div class="form">' + inp('doc.agent.name', 'وكيل المدير المفوض (إن وقّع بالوكالة)', a.name) + inp('doc.agent.poaNo', 'رقم الوكالة', a.poaNo) + inp('doc.agent.poaDate', 'تاريخ الوكالة', a.poaDate, 'date') + '</div>' +
      '<h3>الشريك (عقد مشاركة)</h3><div class="form">' + selF('doc.partnerId', 'الشركة الشريكة', partyMap('supplier'), d.partnerId, '— لا شريك —') +
      (pt ? coFields('q', pt) + inp('doc.partnership.general', 'العدد العمومي', pp.general) + inp('doc.partnership.record', 'السجل', pp.record) + inp('doc.partnership.date', 'تاريخ عقد المشاركة', pp.date, 'date') + inp('doc.partnership.notary', 'دائرة كاتب العدل', pp.notary, 'text', { hint: 'مثال: كاتب العدل في الرمادي' }) : '') + '</div>' +
      fmtFields(d.fmt || {}) +
      '<h3>بنود هذا العقد</h3><div class="form">' + selF('doc.style', 'نموذج العقد وترويسته', STY, d.style || '', 'العام: ' + STY[gSt]) +
      '<label>الفارشات الليزرية (طرق وتبليط)<select data-k="doc.roads"><option value="">تلقائي من اسم المشروع (' + (ROADS_RX.test(c.title || '') ? 'نعم' : 'لا') + ')</option><option value="1"' + (roads === '1' ? ' selected' : '') + '>نعم</option><option value="0"' + (roads === '0' ? ' selected' : '') + '>لا</option></select></label>' +
      inp('doc.afforestAmount', 'استقطاع التشجير (د.ع)', d.afforestAmount, 'number', { hint: c.afforest ? 'فارغ = ' + G.afforestAmount.toLocaleString('en-US') : 'التشجير «لا» في البيانات: البند لا يظهر' }) +
      inp('doc.startWithin', 'المباشرة خلال (يوم)', d.startWithin, 'number', { hint: 'فارغ = ' + G.startWithin + ' أيام من تاريخ ' + (CD.BASIS_EVENT[c.startBasis] || 'تصديق العقد') }) +
      inp('doc.committeeOrder', 'الأمر الإداري للجنة مراجعة قرارات الإحالة (لكتاب الإحالة)', d.committeeOrder) + inp('doc.site', 'موقع المشروع (لكتاب الإحالة)', d.site) +
      inp('doc.driveUrl', 'رابط العقد في Google Drive (رمز QR آخر العقد)', d.driveUrl, 'text', { hint: 'يُملأ تلقائياً بـ«☁ إصدار ورفع إلى Drive»، أو الصق رابطاً' }) +
      inp('doc.boqPages', 'صفحات جدول الكميات (نموذج ٢٠٢٦)', d.boqPages, 'number') + inp('doc.boqItems', 'عدد فقراته', d.boqItems, 'number', { hint: 'يُكتب في الأحكام العامة: «جدول الكميات المسعر المؤلف من (…) صفحات والمتضمن (…) فقرة»' }) +
      inp('doc.extraObligations', 'التزامات إضافية على الطرف الثاني (سطر لكل التزام)', d.extraObligations, 'textarea', { wide: true }) + '</div>' +
      '<h3>تحرير البنود <span class="reasons">(حذف بند أو فقرة، تعديل نص، إضافة فقرة أو بند)</span></h3><div id="clEd">' + clEdHtml(c) + '</div>' +
      '<details><summary><b>قيم النموذج العامة</b> <span class="reasons">(لكل العقود)</span></summary><div class="form" style="margin-block-start:8px">' +
      inp('g.firstParty.name', 'اسم المحافظ (الطرف الأول)', G.firstParty.name) + inp('g.firstParty.hon', 'اللقب', G.firstParty.hon) + inp('g.firstParty.title', 'العنوان الوظيفي', G.firstParty.title) +
      inp('g.firstAccount', 'رقم حساب المحافظة', G.firstAccount) + selF('g.signInternal', 'تواقيع قسم العقود في العقد (مدير القسم ومدير الشعبة)', { '': 'لا تُطبع (افتراضي)', '1': 'تُطبع تحت تواقيع الطرفين' }, G.signInternal ? '1' : '') + inp('g.signOfficer', 'مدير شعبة التعاقدات', G.signOfficer) + inp('g.signOfficerTitle', 'عنوانه', G.signOfficerTitle) +
      inp('g.contractsManager.name', 'مدير قسم العقود', G.contractsManager.name) + inp('g.signGapCm', 'المسافة بين المتن وتواقيع الطرفين (سم)', G.signGapCm, 'number') +
      inp('g.archiveFee', 'رسم أرشفة العقد (د.ع)', G.archiveFee, 'number') + inp('g.auditMin', 'حد ذكر تدقيق ديوان الرقابة المالية في كتاب الإحالة (د.ع)', G.auditMin, 'number', { hint: 'قرار مجلس الوزراء 398/2026: تُذكر العبارة إذا زاد مبلغ الإحالة على هذا الحد، ويمكن فرضها أو حذفها في نافذة كتاب الإحالة' }) + inp('g.email', 'بريد قسم العقود', G.email) +
      selF('g.style', 'نموذج العقد وترويسته لكل العقود', STY, gSt) + inp('g.firstAddress', 'عنوان الطرف الأول', G.firstAddress) + inp('g.programFine', 'غرامة تأخير تقديم المنهاج عن كل يوم (د.ع)', G.programFine, 'number') +
      inp('g.centralOrders', 'أوامر تشكيل اللجنة المركزية للمصادقة على الإحالة (لكتاب الإحالة ومحضرها)', G.centralOrders, 'textarea', { wide: true, hint: 'سطر لكل أمر: الرقم في التاريخ، مثل 1234 في 2026/1/15. الأول أمر التشكيل وما بعده ملحقاته' }) +
      inp('g.centralMembers', 'أعضاء اللجنة المركزية (لمحضر الاجتماع)', G.centralMembers, 'textarea', { wide: true, hint: 'سطر لكل عضو: الاسم / العنوان الوظيفي / الصفة، الرئيس أولاً' }) + '</div></details>' +
      '</div><div class="docprev"><div id="docPrev"></div></div></div>';
  }
  /* ---- تحرير البنود: c.doc.cl (انظر contractdoc.js applyClauses) ---- */

  /* ---- الخطوط: المثبتة على الحاسبة (queryLocalFonts) والمضافة من ملف (مجلد البيانات/fonts) ----
     الاسم المكتوب يُطابَق مع الاسم الفعلي للخط المثبت (دون اعتبار المسافات والحروف الكبيرة)، ويُنبَّه إن لم يوجد فيُطبع بخط بديل */
  const FONTS = { local: null, added: [], uni: null };
  /* خطوط مضمَّنة في البرنامج (fonts-embed.css، الخطوط العربية المفتوحة في النظام الموحد): متاحة في كل حاسبة دون تثبيت */
  const EMB_FONTS = ['Noto Naskh Arabic', 'Amiri', 'Scheherazade New', 'Lateef', 'Markazi Text', 'Noto Kufi Arabic', 'Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'Reem Kufi', 'El Messiri', 'Aref Ruqaa', 'Lalezar'];
  const fkey = n => String(n || '').toLowerCase().replace(/[^a-z0-9؀-ۿ]/g, '');
  function ttfFamily(u8) {
    try { const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let base = 0;
      if (dv.getUint32(0) === 0x74746366) base = dv.getUint32(12);   // ttcf: الخط الأول
      const n = dv.getUint16(base + 4); let nm = -1;
      for (let i = 0; i < n; i++) { const r = base + 12 + i * 16; if (dv.getUint32(r) === 0x6e616d65) { nm = dv.getUint32(r + 8); break; } }
      if (nm < 0) return ''; const cnt = dv.getUint16(nm + 2), so = nm + dv.getUint16(nm + 4), got = {};
      for (let i = 0; i < cnt; i++) { const r = nm + 6 + i * 12, pid = dv.getUint16(r), lid = dv.getUint16(r + 4), id = dv.getUint16(r + 6), len = dv.getUint16(r + 8), off = so + dv.getUint16(r + 10);
        if (id !== 1 && id !== 16) continue; let t = '';
        if (pid === 3 || pid === 0) for (let j = 0; j < len; j += 2) t += String.fromCharCode(dv.getUint16(off + j)); else if (pid === 1) for (let j = 0; j < len; j++) t += String.fromCharCode(dv.getUint8(off + j)); else continue;
        const sc = (id === 16 ? 2 : 0) + (pid === 3 && lid === 0x409 ? 1 : 0); if (t.trim() && (got.sc == null || sc > got.sc)) Object.assign(got, { sc, t: t.trim() }); }
      return got.t || ''; } catch (_) { return ''; }
  }
  async function loadFonts() {
    try { if (window.queryLocalFonts && !FONTS.local) FONTS.local = [...new Set((await window.queryLocalFonts()).map(f => f.family))]; } catch (_) { FONTS.local = null; }
    try { const L = (host.fontList && await host.fontList()) || [];
      for (const f of L) { if (FONTS.added.some(x => x.file === f.file)) continue; const u8 = Uint8Array.from(atob(f.b64), ch => ch.charCodeAt(0)), family = ttfFamily(u8) || f.file.replace(/\.[^.]+$/, '');
        try { const ff = new FontFace(family, u8.buffer); await ff.load(); document.fonts.add(ff); FONTS.added.push({ file: f.file, family }); } catch (_) {} } } catch (_) {}
  }
  const fontAll = () => [...new Set((FONTS.local || []).concat(FONTS.added.map(x => x.family), EMB_FONTS))];
  function fontName(n) { n = String(n || '').trim(); if (!n) return ''; const all = fontAll(); if (!all.length || all.includes(n)) return n;
    const k = fkey(n), hit = all.find(f => fkey(f) === k) || all.find(f => fkey(f).includes(k) || (k.length > 5 && k.includes(fkey(f)) && fkey(f).length > 5)); return hit || n; }
  function fontState(n) { n = String(n || '').trim(); if (!n) return ''; if (!FONTS.local && !FONTS.added.length && !EMB_FONTS.includes(n)) return '';
    const r = fontName(n), all = fontAll(); if (!all.includes(r)) return '<span style="color:var(--red)">⚠ غير مثبت على هذه الحاسبة: يُطبع بخط بديل. ثبّته في Windows أو أضفه من ملف</span>';
    return '<span style="color:var(--green)">✓ ' + (r !== n ? 'مثبت باسم «' + esc(r) + '»' : FONTS.added.some(x => x.family === r) ? 'مضاف إلى البرنامج' : (FONTS.local || []).includes(r) ? 'مثبت' : 'مضمَّن في البرنامج') + '</span>'; }
  const fmtResolved = F => { if (!F) return F; const o = Object.assign({}, F); ['titleFont', 'bodyFont', 'signFont'].forEach(k => { if (o[k]) o[k] = fontName(o[k]); }); return o; };
  function fontOptions() { const all = fontAll(); const pref = CD.FMT_FONTS.map(fontName).filter(f => all.includes(f));
    return [...new Set(pref.concat(FONTS.added.map(x => x.family), all.slice().sort()))]; }
  function paintFontStats() { document.querySelectorAll('[data-fst]').forEach(el => { const i = el.parentElement.querySelector('input'); el.innerHTML = fontState(i && i.value); }); }
  ACT.fontAdd = async () => { const r = await host.fontAdd(); if (!r) return; if (r.error) return toast(r.error); await loadFonts(); const f = FONTS.added.find(x => x.file === r.file); render(); toast(f ? 'أُضيف الخط «' + f.family + '»: اختره من القائمة' : 'تعذّر تحميل الخط'); };
  /* استيراد خطوط النظام الموحد: يُحاول تلقائياً عند التشغيل (صامتاً)، والزر يطلب اختيار مجلده إن لم يُعثر عليه */
  async function uniFonts(pick) { if (!host.fontsUni) return null; try { const r = await host.fontsUni(pick); FONTS.uni = r; if (r && r.copied && r.copied.length) await loadFonts(); return r; } catch (_) { return null; } }
  ACT.fontsUni = async () => { const r = await uniFonts(true); if (!r) return; render();
    toast(!r.dirs.length ? 'لم يُعثر على خطوط النظام الموحد: اختر مجلده (الذي فيه برنامجه) أو مجلد الخطوط' : r.copied.length ? 'ثُبّت ' + r.copied.length + ' خطاً من النظام الموحد: ' + FONTS.added.filter(x => r.copied.includes(x.file)).map(x => x.family).join('، ') : 'خطوط النظام الموحد مثبتة كلها مسبقاً (' + r.total + ' خطاً)'); };
  ACT.fontDel = async d => { const f = FONTS.added.find(x => x.file === d.f); if (!f || !confirm('حذف الخط المضاف «' + f.family + '» من البرنامج؟')) return; await host.fontDel(d.f); FONTS.added = FONTS.added.filter(x => x !== f); render(); toast('حُذف الخط (يبقى ظاهراً حتى إعادة تشغيل البرنامج)'); };
  /* تنسيق الطباعة: خطوط العنوان والبنود والتواقيع وأحجامها، وتنزيل التواقيع أو تصعيدها على الورقة */
  function fmtFields(F) {
    const font = (k, l) => '<label>' + esc(l) + '<input data-k="doc.fmt.' + k + '" list="ctFonts" placeholder="' + (k === 'signFont' ? CD.SIGN_FONT + ' (الافتراضي)' : 'الافتراضي') + '" value="' + esc(F[k] || '') + '"><span class="hint fst" data-fst="' + k + '"></span></label>';
    const size = (k, l) => inp('doc.fmt.' + k, l, F[k], 'number', { hint: 'فارغ = حجم النموذج' });
    return '<h3>تنسيق الطباعة</h3><datalist id="ctFonts">' + fontOptions().map(f => '<option value="' + esc(f) + '">').join('') + '</datalist>' +
      '<div class="row" style="margin-block-end:6px"><span class="reasons">القائمة من الخطوط المثبتة على هذه الحاسبة والخطوط المضمَّنة في البرنامج وخطوط النظام الموحد. الخط غير المثبت يُطبع بخط بديل.</span><span class="sp"></span><button class="btn sm ghost" data-act="fontsUni" title="ينسخ خطوط النظام الموحد (PT Bold Heading والثلث وSimplified Arabic وغيرها) من مجلده على هذه الحاسبة إلى البرنامج">⤓ خطوط النظام الموحد</button><button class="btn sm ghost" data-act="fontAdd" title="مثل PT Bold Heading: يُحمَّل في البرنامج فيظهر في المعاينة والطباعة وPDF">＋ إضافة خط من ملف</button></div>' +
      (FONTS.added.length ? '<div class="reasons" style="margin-block-end:6px">خطوط مضافة: ' + FONTS.added.map(x => '<bdi>' + esc(x.family) + '</bdi> <button class="btn sm ghost" data-act="fontDel" data-f="' + esc(x.file) + '" title="حذف الخط المضاف">✕</button>').join('، ') + '</div>' : '') + '<div class="form">' +
      font('titleFont', 'خط العنوان') + size('titleSize', 'حجم العنوان (نقطة)') + font('bodyFont', 'خط البنود') + size('bodySize', 'حجم البنود (نقطة)') +
      font('signFont', 'خط التواقيع') + size('signSize', 'حجم التواقيع (نقطة)') +
      '<label class="wide">موضع التواقيع على الورقة (مم)<span class="row"><button class="btn ghost sm" data-act="signMove" data-d="-5" title="تصعيد ٥ مم">▲ تصعيد</button><input data-k="doc.fmt.signShift" type="number" class="num" step="1" value="' + esc(F.signShift || '') + '" style="max-width:80px"><button class="btn ghost sm" data-act="signMove" data-d="5" title="تنزيل ٥ مم">▼ تنزيل</button></span><span class="hint">موجب = تنزيل، سالب = تصعيد (حتى إلغاء المسافة فوق التواقيع)</span></label>' +
      '</div>';
  }
  ACT.signMove = d => { const i = $('[data-k="doc.fmt.signShift"]'); if (!i) return; i.value = String(Math.max(-60, Math.min(150, C.num(i.value) + C.num(d.d)))); saveDoc('doc.fmt.signShift'); paintDoc(); };
  const clOf = c => { c.doc = c.doc || {}; if (!c.doc.style) c.doc.style = CD.docStyle(c, { doc: RULES.contractDoc });   /* التحرير مرتبط بترتيب بنود النمط */ const o = c.doc.cl = c.doc.cl || {}; o.off = o.off || []; o.txt = o.txt || {}; o.more = o.more || {}; o.add = o.add || []; return o; };
  const clOutline = c => { const x = docCtx(c); return CD.clauseOutline(c, { party: x.party, partner: x.partner, doc: RULES.contractDoc }); };
  function clEdHtml(c) {
    const O = clOutline(c), cl = (c.doc || {}).cl || {}; let n = 0;
    const cut = (t, m) => { t = String(t || ''); return t.length > m ? t.slice(0, m) + '…' : t; };
    const changed = (cl.off || []).length + Object.keys(cl.txt || {}).length + Object.values(cl.more || {}).reduce((s, a) => s + a.length, 0) + (cl.add || []).length;
    return '<div class="reasons">افتح البند لترى فقراته. ألغِ العلامة لحذف البند أو الفقرة من العقد، وتُعاد أرقام البنود والفقرات والإحالات بينها تلقائياً. ✎ يعدّل نص الفقرة (النص المعدّل لا يتحدث بعدها مع بيانات العقد).</div>' +
      '<div class="cled">' + O.map(k => {
        const ord = k.off ? '' : CD.ORD[n++] || String(n);
        const items = k.items.map((it, i) => '<li class="' + (it.off ? 'off' : '') + (it.edited ? ' ed' : '') + '"><label><input type="checkbox" data-cl="' + it.key + '"' + (it.off ? '' : ' checked') + (k.off ? ' disabled' : '') + '>' +
            '<span>' + esc(cut(it.edited ? it.now : it.text, 170)) + (it.kids ? ' <i class="reasons">(+' + it.kids + ' فروع)</i>' : '') + '</span></label>' +
            (it.edited ? '<span class="pill">معدّل</span>' : '') + (it.editable ? '<button class="btn ghost xs" data-act="clTxt" data-k="' + it.key + '" title="تعديل نص الفقرة">✎</button>' : '') + '</li>').join('') +
          k.more.map((t, i) => '<li class="new"><label><span>' + esc(cut(t, 170)) + '</span></label><span class="pill">مضافة</span><button class="btn ghost xs" data-act="clMore" data-k="' + k.key + '" data-i="' + i + '" title="تعديل">✎</button><button class="btn ghost xs" data-act="clMoreDel" data-k="' + k.key + '" data-i="' + i + '" title="حذف الفقرة">✕</button></li>').join('');
        const nIt = k.items.filter(i => !i.off).length + k.more.length;
        return '<details class="clk' + (k.off ? ' off' : '') + (k.added ? ' new' : '') + '" data-key="' + k.key + '"' + (S.clOpen && S.clOpen[k.key] && !k.off ? ' open' : '') + '><summary class="clh"><input type="checkbox" data-cl="' + k.key + '"' + (k.off ? '' : ' checked') + ' title="' + (k.off ? 'إرجاع البند' : 'حذف البند من العقد') + '">' +
          '<span class="clt"><b>' + (k.off ? 'محذوف' : 'البند ' + esc(ord)) + ':</b> ' + esc(k.title) + (k.off ? '' : ' <span class="reasons">(' + nIt + ' فقرات)</span>') + '</span><span class="sp"></span>' +
          (k.added ? '<button class="btn ghost xs" data-act="clAdd" data-k="' + k.key + '">✎ تعديل</button><button class="btn ghost xs" data-act="clDel" data-k="' + k.key + '" title="حذف البند المضاف">✕</button>'
            : '<button class="btn ghost xs" data-act="clMore" data-k="' + k.key + '" title="إضافة فقرة في آخر هذا البند">＋ فقرة</button>') + '</summary>' +
          (k.off ? '' : '<ol>' + items + '</ol>') + '</details>';
      }).join('') + '</div>' +
      '<div class="row" style="margin-block-start:6px"><button class="btn sm" data-act="clAdd">＋ إضافة بند</button>' + (changed ? '<span class="sp"></span><button class="btn ghost sm" data-act="clReset">↺ استعادة بنود النموذج</button>' : '') + '</div>';
  }
  async function clSave(c, detail) {
    const o = (c.doc || {}).cl;
    if (o) { Object.keys(o.more || {}).forEach(k => { if (!o.more[k].length) delete o.more[k]; }); Object.keys(o).forEach(k => { const v = o[k]; if (Array.isArray(v) ? !v.length : !Object.keys(v || {}).length) delete o[k]; }); if (!Object.keys(o).length) delete c.doc.cl; }
    touch(c); await persist({ action: 'بنود العقد', fileNo: c.fileNo || c.contractNo, detail });
    const box = $('#clEd'); if (box) { const y = box.closest('.docin') ? box.closest('.docin').scrollTop : 0; box.innerHTML = clEdHtml(c); if (box.closest('.docin')) box.closest('.docin').scrollTop = y; }
    paintDoc();
  }
  document.addEventListener('toggle', e => { const d = e.target; if (d.classList && d.classList.contains('clk')) { S.clOpen = S.clOpen || {}; S.clOpen[d.dataset.key] = d.open; } }, true);
  const clFind = (c, key) => { for (const k of clOutline(c)) { if (k.key === key) return { k }; const it = k.items.find(i => i.key === key); if (it) return { k, it }; } return {}; };
  function clToggle(key, on) {
    const c = byId(S.cid); if (!c || C.isLocked(c)) return; const o = clOf(c), f = clFind(c, key);
    o.off = o.off.filter(k => k !== key); if (!on) o.off.push(key);
    clSave(c, (on ? 'إرجاع ' : 'حذف ') + (f.it ? 'فقرة من ' : 'بند ') + ((f.k || {}).title || key));
  }
  ACT.clTxt = d => {
    const c = byId(S.cid), f = clFind(c, d.k); if (!f.it) return;
    openDlg('<h3>تعديل نص الفقرة</h3><div class="reasons">' + esc(f.k.title) + '</div><div class="form"><label class="wide">النص<textarea id="clT" rows="7">' + esc(f.it.edited ? f.it.now : f.it.text) + '</textarea></label></div>' +
      '<div class="reasons">النص الأصلي: ' + esc(f.it.text) + '</div><div class="row"><button class="btn gold" id="clOk">حفظ</button>' + (f.it.edited ? '<button class="btn ghost" id="clOrig">استعادة النص الأصلي</button>' : '') + '<button class="btn ghost" id="clNo">إلغاء</button></div>', dlg => {
      dlg.querySelector('#clNo').onclick = closeDlg;
      dlg.querySelector('#clOk').onclick = () => { const t = dlg.querySelector('#clT').value.trim(), o = clOf(c); if (!t || t === f.it.text) delete o.txt[d.k]; else o.txt[d.k] = t; closeDlg(); clSave(c, 'تعديل نص فقرة في ' + f.k.title); };
      const b = dlg.querySelector('#clOrig'); if (b) b.onclick = () => { delete clOf(c).txt[d.k]; closeDlg(); clSave(c, 'استعادة نص فقرة في ' + f.k.title); };
    });
  };
  ACT.clMore = d => {
    const c = byId(S.cid), f = clFind(c, d.k), o = clOf(c), i = d.i == null ? -1 : +d.i, cur = i >= 0 ? (o.more[d.k] || [])[i] || '' : '';
    openDlg('<h3>' + (i >= 0 ? 'تعديل فقرة مضافة' : 'إضافة فقرة') + ' في: ' + esc((f.k || {}).title || '') + '</h3><div class="reasons">تُضاف في آخر البند وتُرقَّم تلقائياً. أكثر من فقرة: سطر لكل فقرة.</div>' +
      '<div class="form"><label class="wide">النص<textarea id="clT" rows="6">' + esc(cur) + '</textarea></label></div><div class="row"><button class="btn gold" id="clOk">حفظ</button><button class="btn ghost" id="clNo">إلغاء</button></div>', dlg => {
      dlg.querySelector('#clNo').onclick = closeDlg;
      dlg.querySelector('#clOk').onclick = () => {
        const L = dlg.querySelector('#clT').value.split('\n').map(x => x.trim()).filter(Boolean), a = o.more[d.k] = o.more[d.k] || [];
        if (i >= 0) a.splice(i, 1, ...L); else a.push(...L); closeDlg(); clSave(c, 'فقرة في ' + ((f.k || {}).title || ''));
      };
    });
  };
  ACT.clMoreDel = d => { const c = byId(S.cid), o = clOf(c), a = o.more[d.k] || []; if (!confirm('حذف الفقرة المضافة؟')) return; a.splice(+d.i, 1); clSave(c, 'حذف فقرة مضافة'); };
  ACT.clDel = d => { const c = byId(S.cid), o = clOf(c), a = o.add.find(x => x.id === d.k); if (!a || !confirm('حذف البند المضاف «' + a.title + '»؟')) return; o.add = o.add.filter(x => x !== a); o.off = o.off.filter(k => k !== a.id && k.indexOf(a.id + ':') !== 0); clSave(c, 'حذف بند مضاف: ' + a.title); };
  ACT.clReset = () => { const c = byId(S.cid); if (!confirm('استعادة بنود النموذج كما هي؟ تُلغى كل الحذوفات والتعديلات والإضافات على بنود هذا العقد.')) return; delete c.doc.cl; clSave(c, 'استعادة بنود النموذج'); };
  ACT.clAdd = d => {
    const c = byId(S.cid), o = clOf(c), cur = d.k ? o.add.find(x => x.id === d.k) : null, O = clOutline(c).filter(k => !k.off && k.key !== (cur || {}).id);
    const last = O.filter(k => !k.added).slice(-1)[0], def = cur ? cur.after : (O.find(k => /سريان|نفاذ/.test(k.title)) ? (O[O.findIndex(k => /سريان|نفاذ/.test(k.title)) - 1] || {}).key || 'start' : last ? last.key : 'end');
    let n = 0; const pos = '<option value="start">في أول العقد (قبل البند الأول)</option>' + O.map(k => '<option value="' + k.key + '"' + (k.key === def ? ' selected' : '') + '>بعد البند ' + (CD.ORD[n++] || n) + ': ' + esc(k.title) + '</option>').join('') + '<option value="end"' + (def === 'end' ? ' selected' : '') + '>في آخر البنود</option>';
    openDlg('<h3>' + (cur ? 'تعديل بند مضاف' : 'إضافة بند إلى العقد') + '</h3><div class="reasons">يأخذ البند رقمه من مكانه، وتُعاد أرقام البنود التالية. اكتب كل فقرة في سطر.</div>' +
      '<div class="form">' + (cur ? '' : '<label class="wide">من نماذج عقود الديوان (اختياري)<select id="clLib"><option value="">— بند جديد يُكتب يدوياً —</option>' + CD.CLAUSE_LIB.map((l, i) => '<option value="' + i + '">' + esc(l.title) + '</option>').join('') + '</select></label>') +
      '<label class="wide">عنوان البند<input id="clTi" value="' + esc(cur ? cur.title : '') + '" placeholder="مثال: التحميلات الإدارية."></label>' +
      '<label class="wide">مكانه<select id="clPos">' + pos + '</select></label>' +
      '<label class="wide">الفقرات (سطر لكل فقرة)<textarea id="clIt" rows="9">' + esc(cur ? cur.items.join('\n') : '') + '</textarea></label></div>' +
      '<div id="clErr" class="reasons" style="color:var(--red)"></div><div class="row"><button class="btn gold" id="clOk">' + (cur ? 'حفظ' : 'إضافة البند') + '</button><button class="btn ghost" id="clNo">إلغاء</button></div>', dlg => {
      dlg.querySelector('#clNo').onclick = closeDlg;
      const lib = dlg.querySelector('#clLib'); if (lib) lib.onchange = () => { const l = CD.CLAUSE_LIB[lib.value]; if (!l) return; dlg.querySelector('#clTi').value = l.title; dlg.querySelector('#clIt').value = l.items.join('\n'); };
      dlg.querySelector('#clOk').onclick = () => {
        const title = dlg.querySelector('#clTi').value.trim(), items = dlg.querySelector('#clIt').value.split('\n').map(x => x.trim()).filter(Boolean), after = dlg.querySelector('#clPos').value;
        if (!title) { dlg.querySelector('#clErr').textContent = 'اكتب عنوان البند'; return; }
        if (cur) Object.assign(cur, { title, items, after }); else o.add.push({ id: 'u' + Date.now().toString(36), title, items, after });
        closeDlg(); clSave(c, (cur ? 'تعديل بند مضاف: ' : 'إضافة بند: ') + title);
      };
    });
  };
  /* القيم الحالية من اللوحة دون حفظ: للمعاينة الحية */
  function docDraft() {
    const c = byId(S.cid), f = readForm($('#dform')), x = docCtx(c);
    const num = v => v === '' || v == null ? undefined : C.num(v);
    const d = Object.assign({}, c.doc, f.doc || {}); d.agent = Object.assign({}, (c.doc || {}).agent, (f.doc || {}).agent); d.partnership = Object.assign({}, (c.doc || {}).partnership, (f.doc || {}).partnership);
    d.roads = d.roads === '1' ? true : d.roads === '0' ? false : null; d.afforestAmount = num(d.afforestAmount); d.startWithin = num(d.startWithin);
    const withReg = (q, r) => q && r ? Object.assign({}, q, { reg: Object.assign({}, q.reg, r) }) : q;
    const pt = d.partnerId ? party(d.partnerId) || null : null;
    if (!d.style) { if (d.cl && (c.doc || {}).style) d.style = c.doc.style; else delete d.style; }   // البنود المحررة تثبّت نمطها
    const g = f.g ? Object.assign({}, f.g, { archiveFee: num(f.g.archiveFee), signGapCm: num(f.g.signGapCm), programFine: num(f.g.programFine), signInternal: f.g.signInternal === '1' }) : null;
    return { c: Object.assign({}, c, { doc: d }), party: withReg(x.party, f.p), partner: pt && pt.id === (c.doc || {}).partnerId ? withReg(pt, f.q) : pt, g, f };
  }
  /* المستند المعروض في تبويب العقد: العقد نفسه أو أحد ملاحقه (خطاب الملحق للتوقيع) */
  function docAm(c) { return c && S.docAmend && (c.amendments || []).some(a => a.id === S.docAmend) ? S.docAmend : ''; }
  function docBlocks(r, G) {
    const id = docAm(byId(S.cid)), a = id && (r.c.amendments || []).find(x => x.id === id), ctx = { party: r.party, partner: r.partner, doc: G };
    return a ? CD.amendBlocks(r.c, a, ctx) : CD.blocks(r.c, ctx);
  }
  function docName(c) { const id = docAm(c), a = id && c.amendments.find(x => x.id === id), n = (c.contractNo || c.title || '').replace(/\//g, '-');
    return a ? 'ملحق ' + String(a.no || '').replace(/\//g, '-') + ' عقد ' + n : 'عقد ' + n; }
  function paintDoc() {
    const box = $('#docPrev'); if (!box) return;
    paintFontStats();
    const r = docDraft(), G = r.g ? CD.deepMerge(RULES.contractDoc || {}, r.g) : RULES.contractDoc;
    const B = docBlocks(r, G);
    const miss = CD.missing(r.c, r.party, r.partner);
    $('#docMiss').innerHTML = miss.length ? '<div class="msg warn">ينقص (يُطبع نقاطاً): ' + esc(miss.join('، ')) + '</div>' : '<div class="msg info">البيانات مكتملة</div>';
    /* تقسيم الصفحات: تُضاف الكتل إلى الصفحة حتى تمتلئ ثم تبدأ صفحة جديدة */
    box.innerHTML = ''; const pages = [];
    const lh = B[0] && B[0].t === 'title2' && window.CtLH;   // نموذج الترويسة الرسمية: ترويسة قسم العقود والعدد والتاريخ في كل صفحة، وشريط التذييل
    const md = B[0] && B[0].t === 'title3' && window.CtLH;   // النموذج الجديد: إطار، وترويسة بخط الثلث (الجهة والبسملة) والشعار ومربع العدد والتاريخ ورمز QR، وعلامة مائية، ورقم الصفحة في التذييل
    const url = driveLink(r.c.doc && r.c.doc.driveUrl), qr = md && url ? qrSvg(url) : '';
    const mdHead = md ? '<img class="wm" alt="" src="' + CtLH.wm + '"><div class="mdh"><div class="org"><img alt="جمهورية العراق — محافظة الأنبار — قسم العقود" src="' + CtLH.org + '"></div>' +
      '<div class="lg"><img class="bs" alt="بسم الله الرحمن الرحيم" src="' + CtLH.basm + '"><img alt="" src="' + CtLH.logo + '"></div><div class="mt"><table><tr><th>العدد</th><td>' + esc(B[0].no) + '</td></tr><tr><th>التاريخ</th><td>' + esc(B[0].date) + '</td></tr></table>' +
      (qr ? '<div class="q">' + qr + '<span>امسح للتحقق</span></div>' : '') + '</div></div><div class="mdl"><i></i></div>' : '';
    const p26 = B[0] && B[0].t === 'title26';   // نموذج ٢٠٢٦: إطار سميك ورفيع دون ترويسة، وصفحة أخيرة لتوقيع الطرفين
    const newPage = () => { const pg = document.createElement('div'); pg.className = 'cd-page' + (lh ? ' lh' : md ? ' md' : p26 ? ' p26' : '');
      pg.innerHTML = (lh ? '<img class="lht" alt="" src="' + CtLH.head + '"><div class="cd-meta"><div>العـــدد :</div><div>التاريـخ :&nbsp;&nbsp;&nbsp; /&nbsp;&nbsp;&nbsp; /&nbsp; ٢٠</div></div><img class="lhb" alt="" src="' + CtLH.foot + '">' : '') + mdHead + '<div class="cd-body"></div><div class="cd-foot"></div>';
      box.appendChild(pg); pages.push(pg); return pg.querySelector('.cd-body'); };
    let body = newPage();
    const els = B.map(b => { const t = document.createElement('div'); t.innerHTML = CD.blockHtml(b); return t.firstChild; }).filter(Boolean);
    const F = Object.assign({}, (r.c.doc || {}).fmt || {}), FS = C.num(F.signShift); if (!String(F.signFont || '').trim()) F.signFont = CD.SIGN_FONT;   // التواقيع بخط PT Bold Heading ما لم يُختر غيره
    const fmtEl = el => {   // تنسيق الطباعة: الخط والحجم (السطر الأكبر بالحجم المختار وبقية الأسطر بالنسبة نفسها) وإزاحة التواقيع
      const k = /cd-title/.test(el.className) ? 'title' : /cd-sign/.test(el.className) ? 'sign' : 'body', font = fontName(F[k + 'Font']), size = C.num(F[k + 'Size']);
      const all = [el, ...el.querySelectorAll('*')];
      if (font) all.forEach(x => { x.style.fontFamily = '"' + font.replace(/"/g, '') + '", "Simplified Arabic", Arial, sans-serif'; });
      if (size > 0) { const cs = all.map(x => parseFloat(getComputedStyle(x).fontSize) || 0), m = Math.max(...cs); if (m) all.forEach((x, i) => { x.style.fontSize = (cs[i] * size * 96 / 72 / m) + 'px'; }); }
      if (k === 'sign' && FS > 0) el.style.paddingBlockStart = FS + 'mm';   // تنزيل: حشوة فوق التواقيع (لا تنطوي مع هوامش ما قبلها)
      if (k === 'sign' && FS < 0) { const f = el.firstElementChild, gap = Math.max(parseFloat(getComputedStyle(el).marginTop) || 0, f ? parseFloat(getComputedStyle(f).marginTop) || 0 : 0);
        if (f) f.style.marginBlockStart = '0'; el.style.marginBlockStart = Math.max(0, gap + FS * 96 / 25.4) + 'px'; }   // تصعيد: تقليص المسافة فوق التواقيع حتى الصفر
    };
    for (const el of els) {
      body.appendChild(el); fmtEl(el);
      if (el.classList.contains('cd-sign26') && body.scrollHeight > body.clientHeight + 1) {   // نموذج ٢٠٢٦: التواقيع لا تنفصل عن البند الأخير
        body.removeChild(el); const kids = [...body.children], hi = kids.map(x => x.classList.contains('cd-h')).lastIndexOf(true);
        const carry = hi > 0 ? kids.slice(hi) : []; const nb = newPage(); carry.forEach(x => nb.appendChild(x)); nb.appendChild(el); body = nb; continue;
      }
      if (body.scrollHeight > body.clientHeight + 1 && body.children.length > 1) {
        body.removeChild(el); const carry = [];   // العنوان وعنوانه الفرعي (البند ثم أ-) ينتقلان مع أول فقرة بعدهما
        while (body.children.length > carry.length + 1 && body.children[body.children.length - 1 - carry.length] && /cd-h|cd-sub/.test(body.children[body.children.length - 1 - carry.length].className)) carry.unshift(body.children[body.children.length - 1 - carry.length]);
        const moveHead = carry.length > 0;
        const nb = newPage(); carry.forEach(x => nb.appendChild(x)); nb.appendChild(el); body = nb;
        if (!moveHead && /cd-sign/.test(el.className) && !FS) el.style.marginBlockStart = '6mm';   // التواقيع في أول الصفحة: لا حاجة لمسافة المتن
      }
    }
    /* رمز QR لرابط العقد في Drive: بعد التواقيع إن اتسعت الصفحة الأخيرة، وإلا في زاويتها السفلى، ولا يُضيف صفحة إلا إن امتلأت تماماً */
    if (url && !md) {   // في النموذج الجديد يكون الرمز في الترويسة
      const q = document.createElement('div'); q.className = 'cd-qr'; q.innerHTML = '<span>امسح الرمز لفتح نسخة العقد<br>Google Drive</span>' + qrSvg(url);
      const mm = 96 / 25.4, last = body.lastElementChild, free = body.clientHeight - (last ? last.offsetTop + last.offsetHeight : 0);
      if (free >= 30 * mm) body.appendChild(q);
      else if (free >= 6 * mm) { q.classList.add('corner'); body.parentNode.appendChild(q); }
      else newPage().appendChild(q);
    }
    if (md) { pages.forEach((pg, i) => { pg.querySelector('.cd-foot').innerHTML = '<b>الصفحة ' + (i + 1) + ' من ' + pages.length + '</b>'; }); return; }
    pages.forEach((pg, i) => { pg.querySelector('.cd-foot').textContent = lh || p26 ? 'الصفحة ' + (i + 1) + ' من ' + pages.length : '(صفحة ' + C.num(i + 1).toLocaleString('ar-EG') + ' من ' + pages.length.toLocaleString('ar-EG') + ')'; });
  }
  /* الحفظ عند كل تغيير: الشركة والشريك في الأطراف، والعقد في c.doc، والعامة في الإعدادات */
  async function saveDoc(k) {
    const r = docDraft(), c = byId(S.cid), f = r.f;
    const put = (q, v) => { if (!q || !q.id || !v) return false; const P = party(q.id); const before = JSON.stringify(P.reg || {}); P.reg = Object.assign({}, P.reg, v); if (JSON.stringify(P.reg) === before) return false; P.updated = Date.now(); return true; };
    if (/^g\./.test(k)) { RULES.contractDoc = CD.deepMerge(RULES.contractDoc || {}, r.g); const res = await host.saveSettings(RULES); if (!res.ok) toast('لم تُحفظ قيم النموذج: ' + res.error); if (k === 'g.style') render(); return; }
    if (k === 'doc.style') {   // البنود المحررة مرتبطة بترتيب النمط: تغيير النمط يعيد البنود إلى النموذج
      const cl = (c.doc || {}).cl, fam = s => s === 'classic' ? s : s === 'm26' || s === 'm26md' ? 'm26' : 'ct', was = CD.docStyle(c, { doc: RULES.contractDoc }), now = CD.docStyle({ doc: { style: (f.doc || {}).style } }, { doc: RULES.contractDoc });
      if (cl && fam(was) === fam(now)) { r.c.doc.style = (f.doc || {}).style || now; }   // الترويسة الرسمية والنموذج الجديد ببنود واحدة: يبقى التحرير
      else if (cl && !confirm('تغيير نمط العقد يُلغي تحرير البنود في هذا العقد (الحذف والتعديل والإضافة). متابعة؟')) { render(); return; }
      else { delete r.c.doc.cl; const v = (f.doc || {}).style; if (v) r.c.doc.style = v; else delete r.c.doc.style; }
    }
    const chP = put(r.party, f.p), chQ = put(r.partner, f.q);
    const d = r.c.doc; if (d.roads == null) delete d.roads; c.doc = d; touch(c);
    await persist({ action: 'نموذج العقد', fileNo: c.fileNo || c.contractNo, detail: k + (chP || chQ ? ' (وبيانات الشركة)' : '') });
    if (k === 'doc.partnerId' || k === 'doc.style') render();
  }
  /* رمز QR ورابط Google Drive (مكتبة qrcode.js والربط من النظام الموحد) */
  function driveLink(v) { v = String(v || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim(); if (!v) return ''; const m = v.match(/https?:\/\/[^\s"'<>]+/i); if (m) return m[0]; if (/^(drive|docs)\.google\.com\//i.test(v)) return 'https://' + v.split(/\s/)[0]; return ''; }
  function qrSvg(text) { try { if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; const q = qrcode(0, 'L'); q.addData(text, 'Byte'); q.make(); return q.createSvgTag({ cellSize: 3, margin: 4, scalable: true }); } catch (_) { return ''; } }
  const gdId = u => (/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/.exec(String(u || '')) || [])[1] || '';
  ACT.docGd = async (_d, btn) => {
    if (docAm(byId(S.cid))) { S.docAmend = ''; const sel = $('#docAmSel'); if (sel) sel.value = ''; paintDoc(); }   // الرفع إلى Drive للعقد نفسه لا للملحق
    if (!host.gdStatus) { toast('الرفع إلى Google Drive متاح في برنامج Windows'); return; }
    const st = await host.gdStatus(); if (!st || !st.connected) { ACT.gdSet(); return; }
    const c = byId(S.cid), name = ('عقد ' + (c.contractNo || '').replace(/\//g, '-') + ' — ' + (c.title || '')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) + '.pdf';
    const lbl = btn ? btn.textContent : ''; const step = t => { const b = document.querySelector('[data-act=docGd]'); if (b) b.textContent = '⏳ ' + t; };
    try {
      let id = gdId((c.doc || {}).driveUrl); if (id && !(await host.gdOwns(id))) id = '';   // رابط وُضع يدوياً: يُحجز رابط جديد
      if (!id) { step('حجز رابط في Drive…'); const r = await host.gdReserve(name); if (!r || r.error) { alert('تعذّر الحجز في Google Drive:\n' + ((r && r.error) || '')); return; } id = r.id; if (!r.shared) alert('⚠ ' + r.shareError); }
      const url = 'https://drive.google.com/file/d/' + id + '/view';
      if ((c.doc || {}).driveUrl !== url) { c.doc = Object.assign({}, c.doc, { driveUrl: url }); touch(c); await persist({ action: 'رابط العقد في Google Drive', fileNo: c.fileNo || c.contractNo, detail: url }); render(); await new Promise(r => setTimeout(r, 400)); }
      step('إنشاء PDF ورفعه…'); const u = await docPrintMode(() => host.gdUpload(id, name));
      if (!u || u.error) { alert('تعذّر رفع PDF:\n' + ((u && u.error) || '')); return; }
      toast('✔ رُفع العقد إلى Google Drive (' + u.kb + ' ك.ب) — رمز QR آخر العقد يفتحه عند الجميع');
    } finally { const b = document.querySelector('[data-act=docGd]'); if (b) b.textContent = lbl || '☁ إصدار ورفع إلى Drive'; }
  };
  /* ربط بريد القسم بـ Google Drive: الربط واحد للعقود والمخاطبات على هذه الحاسبة */
  ACT.gdSet = async () => {
    if (!host.gdStatus) { toast('متاح في برنامج Windows'); return; }
    const st = (await host.gdStatus()) || {};
    openDlg('<h3>ربط بريد القسم بـ Google Drive</h3>' +
      '<div class="msg ' + (st.connected ? 'info' : 'warn') + '">' + (st.connected ? '✔ مربوط بـ <b dir="ltr">' + esc(st.email || 'حساب Google') + '</b> — الربط واحد للعقود والمخاطبات على هذه الحاسبة' : st.configured ? 'معرّف التطبيق محفوظ: سجّل الدخول ببريد القسم' : 'غير مربوط') + '</div>' +
      '<div class="reasons" style="margin-block:6px">يرى البرنامج في Drive الملفات التي يرفعها هو فقط. كل ملف يُشارَك «أي شخص لديه الرابط ← عارض» ليفتحه رمز QR عند الجميع.</div>' +
      '<div class="form"><label class="wide">الأسهل: «رمز إعداد Drive» من حاسبة مربوطة (النظام الموحد أو برنامج العقود ← ☁ ← «رمز إعداد Drive»)<input id="gdImp" dir="ltr" placeholder="GD1.…"></label></div>' +
      '<div class="row"><button class="btn sm" data-act="gdDo" data-k="imp">تطبيق الرمز</button></div>' +
      '<details' + (st.configured ? '' : ' open') + '><summary><b>أو معرّف التطبيق من Google Cloud (مرة واحدة)</b></summary><ol class="reasons"><li>console.cloud.google.com ببريد القسم ← مشروع جديد.</li><li>APIs &amp; Services ← Library ← Google Drive API ← Enable.</li><li>OAuth consent screen ← Internal.</li><li>Credentials ← OAuth client ID ← Desktop app ← انسخ Client ID و Client secret.</li></ol>' +
      '<div class="form"><label>Client ID<input id="gdId" dir="ltr"></label><label>Client secret<input id="gdSec" type="password" dir="ltr" autocomplete="off"></label></div><div class="row"><button class="btn sm" data-act="gdDo" data-k="app">حفظ معرّف التطبيق</button></div></details>' +
      '<div id="gdMsg" class="reasons" style="color:var(--red);min-block-size:1.4em"></div>' +
      '<div class="row"><button class="btn gold" data-act="gdDo" data-k="go"' + (st.configured ? '' : ' disabled') + '>تسجيل الدخول ببريد القسم</button>' + (st.connected ? '<button class="btn ghost" data-act="gdDo" data-k="exp">رمز إعداد Drive لحاسبة أخرى</button><button class="btn ghost" data-act="gdDo" data-k="off">فصل</button>' : '') + '<span class="sp"></span><button class="btn ghost" data-act="close">إغلاق</button></div><div id="gdOut"></div>');
  };
  ACT.gdDo = async d => {
    const msg = t => { const m = $('#gdMsg'); if (m) m.textContent = t || ''; };
    if (d.k === 'imp') { const r = await host.gdImport($('#gdImp').value); if (r && r.error) return msg(r.error); return ACT.gdSet(); }
    if (d.k === 'app') { const r = await host.gdSetApp($('#gdId').value.trim(), $('#gdSec').value.trim()); if (r && r.error) return msg(r.error); return ACT.gdSet(); }
    if (d.k === 'go') { msg('أكمل تسجيل الدخول في المتصفح…'); const r = await host.gdConnect('cont@anbar.iq'); if (r && r.error) return msg(r.error); return ACT.gdSet(); }
    if (d.k === 'off') { if (!confirm('فصل بريد القسم عن هذه الحاسبة؟ (الملفات المرفوعة تبقى في Drive)')) return; await host.gdDisconnect(); return ACT.gdSet(); }
    if (d.k === 'exp') { const r = await host.gdExport(); if (!r || r.error) return msg((r && r.error) || 'تعذّر'); $('#gdOut').innerHTML = '<div class="reasons">انسخه وألصقه في الحاسبة الأخرى (لا تنشره):</div><input readonly dir="ltr" style="inline-size:100%" value="' + esc(r.code) + '">'; }
  };
  ACT.docPrint = async () => { await docPrintMode(() => host.print()); };
  ACT.docPdf = async () => { const c = byId(S.cid); const p = await docPrintMode(() => host.pdf(docName(c), { portrait: true })); if (p) toast('حُفظ: ' + p); };
  async function docPrintMode(fn) {
    const st = document.createElement('style'); st.textContent = '@page { size: A4 portrait; margin: 0; }'; document.head.appendChild(st); document.body.classList.add('printdoc');
    try { return await fn(); } finally { document.body.classList.remove('printdoc'); st.remove(); }
  }
  ACT.docWord = async () => {
    const r = docDraft(), c = byId(S.cid), G = r.g ? CD.deepMerge(RULES.contractDoc || {}, r.g) : RULES.contractDoc;
    const bin = CD.docx(docBlocks(r, G), { lh: window.CtLH ? CtLH.bytes() : null, fmt: fmtResolved((r.c.doc || {}).fmt) });
    const p = await host.saveBin(docName(c) + '.docx', bin); if (p) toast('حُفظ: ' + p);
  };
  ACT.docRef = () => ACT.ltForm({ k: 'referral' });
  /* نماذج قسم العقود (كتاب الإحالة، أمر الفسخ الرضائي، أمر إلغاء سحب العمل): نافذة بأرقام الكتب وتواريخها، تُحفظ في c.doc.forms،
     ثم يُفتح الكتاب في نافذة المخاطبات بترويسة القسم و«صورة عنه الى» */
  ACT.ltForm = d => {
    if (MIN_KINDS[d.k]) return ACT.minOpen({ f: d.k });   // محضرا الفتح والتحليل: تملؤهما اللجنة في شاشة اللجنة
    const c = byId(S.cid), F = CD.FORMS[d.k], v = Object.assign({}, CD.FORM_DEFAULTS(c)[d.k], ((c.doc || {}).forms || {})[d.k]), G = docG();
    openDlg('<h3>' + esc(F.label) + ': ' + esc(c.title || '') + '</h3><div class="reasons">يُكتب النص من ملف العقد (الشركة والمشروع والعقد والمبلغ والمدة). ما يُترك فارغاً يُطبع نقاطاً.</div>' +
      '<div class="form" id="lfform" style="margin-block-start:10px">' + F.fields.map(([k, l, t, opts]) => t === 'select' ? selF(k, l, opts, v[k]) : inp(k, l, v[k], t, { wide: t === 'textarea' })).join('') +
      inp('signHon', 'لقب الموقّع', v.signHon != null ? v.signHon : G.firstParty.hon) + inp('signName', 'الموقّع', v.signName || G.firstParty.name) + inp('signTitle', 'عنوانه الوظيفي', v.signTitle || G.firstParty.title) + '</div>' +
      '<div class="row"><button class="btn gold" data-act="ltFormDo" data-k="' + d.k + '">فتح في المخاطبات</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.ltFormDo = async d => {
    const c = byId(S.cid), f = readForm($('#lfform')), x = docCtx(c);
    c.doc = Object.assign({}, c.doc); c.doc.forms = Object.assign({}, c.doc.forms, { [d.k]: f }); touch(c);
    await persist({ action: CD.FORMS[d.k].label, fileNo: c.fileNo || c.contractNo, detail: c.title });
    const L = CD.formLetter(d.k, c, { party: x.party, partner: x.partner, doc: RULES.contractDoc || {} }, f);
    host.letters({ newFor: Object.assign({ ctId: c.id, ctRef: c.contractNo || '', fileNo: c.fileNo || '' }, L) });
    closeDlg(); toast('فُتح «' + CD.FORMS[d.k].label + '» في نافذة المخاطبات');
  };
  host.onLetters(() => { if (S.view === 'contract' && S.tab === 'lt') paintLetters(); });
  function legacyBanner(c) {
    const src = c.source || {}, notes = c.importNotes || [], fixes = c.importFixes || [];
    if (!c.legacy && !notes.length && !fixes.length) return '';
    return '<div class="card legacy">' + (c.legacy ? '<div class="row">' + (src.kind === 'registry' ? '<b>ملف أُنشئ من مشروع النظام الموحد (الاضبارة ' + esc(src.fileNo) + ')</b><span class="reasons">مشروع قديم' + (src.status ? ' · حالته في الموحد: ' + esc(src.status) : '') + '. أكمل بياناته من الاضبارة، ثم «مراجعة» لتحديد حالته، ثم الملاحق والإغلاق</span>' : '<b>سجل مستورد من سجل العقود لسنة ' + esc(src.year) + '</b><span class="reasons">الملف ' + esc(src.file) + ' · الورقة ' + esc(src.sheet) + ' · الصف ' + esc(src.row) + '</span>') + '<span class="sp"></span><button class="btn gold sm" data-act="review">مراجعة وتحديد الحالة الفعلية</button></div><div class="reasons">لا تُحسب مهله ولا يظهر في مركز المهل حتى تحدد حالته الفعلية (نافذ، مستلم أولياً، مغلق...). أكمل رقم الاضبارة ليرتبط بالنظام الموحد.</div>' : '<b>ملاحظات الاستيراد</b> <span class="reasons">(سجل ' + esc(src.year) + '، الصف ' + esc(src.row) + ')</span>') +
      notes.map(n => '<div class="msg warn">' + esc(n) + '</div>').join('') + (fixes.length ? '<details><summary class="reasons">تصحيحات آلية (' + fixes.length + ')</summary>' + fixes.map(n => '<div class="reasons">' + esc(n) + '</div>').join('') + '</details>' : '') + '</div>';
  }
  ACT.review = () => {
    const c = byId(S.cid), opts = Object.fromEntries(Object.entries(C.STATUSES).map(([k, v]) => [k, v.label]));
    openDlg('<h3>مراجعة السجل المستورد: ' + esc(c.contractNo) + '</h3><div class="reasons">حدد الحالة الفعلية للعقد اليوم. تُسجَّل في سجل الحالات، وتبدأ متابعة مهله. راجع قبلها التواريخ والمبلغ والإطار في «البيانات».</div>' +
      '<div class="form" id="rvform" style="margin-block-start:10px">' + selF('status', 'الحالة الفعلية', opts, 'active') + startFields(c) +
      inp('docNo', 'رقم آخر كتاب / شهادة', '') + inp('docDate', 'تاريخه', '', 'date', { hint: 'للاستلام الأولي أو النهائي: تاريخ الشهادة' }) + inp('prelimDate', 'تاريخ الاستلام الأولي (للمستلم نهائياً)', '', 'date') + inp('note', 'ملاحظة', '', 'textarea', { wide: true }) + '</div>' +
      '<div id="rvmsg"></div><div class="row"><button class="btn gold" data-act="reviewDo">اعتماد الحالة وبدء المتابعة</button><button class="btn ghost" data-act="close">إلغاء</button></div>', d => syncStartUI(d.querySelector('#rvform'), c));
  };
  ACT.reviewDo = async () => {
    const c = byId(S.cid), f = readForm($('#rvform')), errs = [];
    if (['prelim', 'final'].includes(f.status) && !f.docDate) errs.push('تاريخ شهادة الاستلام مطلوب');
    if (f.status === 'closed' && (c.actualSpent == null || c.actualSpent === '' || !c.settlement)) errs.push('للإغلاق أدخل المصروف الفعلي ونتيجة التصفية في «البيانات» أولاً');
    const nb = Object.assign({}, c, f); if (!C.START_BASES[nb.startBasis] && !f.startDate) nb.startDate = c.startDate;
    if (f.status === 'active' && !C.startOf(nb) && !C.startWaiting(nb)) errs.push('تاريخ المباشرة مطلوب للعقد النافذ (تُحسب منه مدة الإنجاز)، أو حدّد أساس المباشرة حسب بنود العقد');
    if (errs.length) { $('#rvmsg').innerHTML = msgs(errs); return; }
    C.reviewLegacy(c, f.status, f, boot.user); touch(c);
    await persist({ action: 'مراجعة سجل مستورد', fileNo: c.fileNo || c.contractNo, detail: C.STATUSES[f.status].label });
    closeDlg(); render(); toast('بدأت متابعة العقد: ' + C.STATUSES[f.status].label);
  };
  ACT.legacyList = () => { Object.assign(S, { q: '', st: 'legacy', year: '', fund: '', ben: '', co: '', typ: '' }); go('contracts', null); };
  ACT.tab = d => { S.tab = d.tab; render(); };
  ACT.back = () => { const b = S.backTo; S.backTo = null; go(b || 'contracts', null); };
  ACT.printC = () => host.print();
  AFTER.contract = () => { const c = byId(S.cid); syncStartUI($('#cform'), c || {}); if (c) markNeeds(c); if (S.tab === 'lt') paintLetters(); if (S.tab === 'doc') paintDoc(); if (c && C.isLocked(c)) document.querySelectorAll('#main [data-k], #clEd input, #clEd button').forEach(el => { el.disabled = true; }); };

  /* ---------------- الربط مع مشاريع النظام الموحد (link.js) ---------------- */
  const pctOf = v => { const n = C.num(v); return v === '' || v == null ? '—' : Math.round(n <= 1.5 ? n * 100 : n) + '٪'; };
  function linkCard(c) {
    const L = c.link || {};
    if (c.linkOff) return '<div class="card linkc"><b>النظام الموحد:</b> <span class="reasons">أُلغي ربط هذا العقد يدوياً، فلا يُربط تلقائياً.</span> <button class="btn ghost sm" data-act="linkOn">السماح بالربط</button></div>';
    if (!L.fileNo) return '<div class="card linkc"><b>النظام الموحد:</b> <span class="reasons">غير مرتبط بمشروع. يُربط من «العقود» ← «ربط بمشاريع النظام الموحد»: برقم العقد واسم الشركة، أو أحدهما مع اسم المشروع بنسبة ٩٠٪ فأكثر.</span></div>';
    const f = (l, v) => '<div><b>' + l + '</b>' + (v == null || v === '' ? '—' : esc(v)) + '</div>';
    return '<div class="card linkc"><div class="row"><b>مشروع النظام الموحد</b><span class="reasons">ربط بـ: ' + esc(L.how || '') + (L.at ? ' · آخر تحديث ' + D(L.at) : '') + '</span><span class="sp"></span><button class="btn ghost sm" data-act="unlink">إلغاء الربط</button></div>' +
      (c.fileNo && String(c.fileNo) !== String(L.fileNo) ? '<div class="msg warn">رقم الاضبارة في العقد ' + esc(c.fileNo) + ' وفي النظام الموحد ' + esc(L.fileNo) + '.</div>' : '') +
      '<div class="lgrid">' + f('الاضبارة', L.fileNo) + f('المشروع', L.name) + f('الشركة', L.contractor) + f('رقم العقد', L.contractNo ? L.contractNo + (L.year ? ' / ' + L.year : '') : '') + f('القضاء', L.district) +
      f('الحالة', L.status) + f('الإنجاز الفعلي / المخطط', pctOf(L.actualPct) + ' / ' + pctOf(L.planPct)) + f('المباشرة', L.start ? D(L.start) : '') + f('الإنجاز المخطط', L.planEnd ? D(L.planEnd) : '') +
      f('الكلفة الكلية', L.total ? C.num(L.total).toLocaleString('en-US') + ' د.ع' : '') + '</div></div>';
  }
  ACT.unlink = async () => { const c = byId(S.cid); if (!confirm('إلغاء ربط العقد بمشروع النظام الموحد؟ لن يُربط تلقائياً بعدها حتى تسمح بذلك.')) return; delete c.link; c.linkOff = true; touch(c); await persist({ action: 'إلغاء الربط مع النظام الموحد', fileNo: c.fileNo }); render(); };
  ACT.linkOn = async () => { const c = byId(S.cid); delete c.linkOff; touch(c); await persist({ action: 'السماح بالربط مع النظام الموحد', fileNo: c.fileNo }); render(); };
  ACT.regLink = async d => {
    if (!host.registry) { toast('الربط متاح في برنامج Windows'); return; }
    const R = await host.registry(d && d.pick === '1'); if (!R) return;
    if (R.error) {
      openDlg('<h3>ربط بمشاريع النظام الموحد</h3><div class="msg warn">' + (R.error === 'missing' ? 'لم يُعثر على سجل مشاريع النظام الموحد في هذه الحاسبة:<div dir="ltr" style="text-align:left">' + esc(R.file) + '</div>يُنشأ عند تحديث الموقف العام في النظام الموحد على الحاسبة نفسها. أو اختر نسخة منه (registry.json) منقولة من حاسبة القسم.' : 'تعذّرت قراءة ' + esc(R.file) + ': ' + esc(R.error)) + '</div>' +
        '<div class="row"><button class="btn gold" data-act="regLink" data-pick="1">اختيار ملف registry.json</button><button class="btn ghost" data-act="close">إغلاق</button></div>'); return;
    }
    const M = Link.match(DB.records, R.projects, { companyOf: supplierName });
    const rows = DB.records.map(c => { const m = M.get(c.id), cur = c.link && c.link.fileNo != null ? String(c.link.fileNo) : '';
      if (c.linkOff) return { c, m, act: 'off' };
      if (m.status === 'linked') { const nf = String(m.project.fileNo); return { c, m, act: !cur ? 'new' : cur === nf ? 'same' : 'change' }; }
      return { c, m, act: m.status === 'ambiguous' ? 'amb' : cur ? 'keep' : 'none' }; });
    const used = new Set(); DB.records.forEach(c => { if (c.link && c.link.fileNo != null) used.add(String(c.link.fileNo)); if (c.fileNo) used.add(String(c.fileNo)); });
    rows.forEach(r => { if (r.m && r.m.project) used.add(String(r.m.project.fileNo)); if (r.act === 'amb') r.m.cands.forEach(x => used.add(String(x.p.fileNo))); });
    const fresh = R.projects.filter(p => p.fileNo != null && p.fileNo !== '' && !used.has(String(p.fileNo)));   // مشاريع الموحد التي ليس لها ملف عقد (المشاريع القديمة)
    S.reg = { R, rows, fresh };
    const n = k => rows.filter(r => r.act === k).length, pj = p => esc(p.fileNo) + ' — ' + esc(String(p.name || '').slice(0, 70)) + ' <span class="reasons">(' + esc(p.contractor || '') + (p.contractNo ? '، عقد ' + esc(p.contractNo) : '') + ')</span>';
    const show = rows.filter(r => ['new', 'change', 'amb'].includes(r.act));
    openDlg('<h3>ربط العقود بمشاريع النظام الموحد — معاينة قبل الحفظ</h3><div class="reasons">' + esc(R.file) + ' · ' + R.projects.length + ' مشروعاً. يُربط العقد برقم العقد واسم الشركة الصريح، أو بأحدهما مع اسم المشروع بنسبة ٩٠٪ فأكثر. العقد بلا رقم اضبارة يأخذ رقمها من النظام الموحد.</div>' +
      '<div class="kpis"><div class="kpi"><div class="v">' + n('new') + '</div><div class="l">ربط جديد</div></div><div class="kpi"><div class="v">' + n('change') + '</div><div class="l">يتغير مشروعه</div></div><div class="kpi"><div class="v">' + n('same') + '</div><div class="l">مرتبط (تُحدَّث بياناته)</div></div><div class="kpi"><div class="v">' + n('amb') + '</div><div class="l">أكثر من مشروع: اختر</div></div><div class="kpi"><div class="v">' + (n('none') + n('keep')) + '</div><div class="l">بلا مطابقة</div></div></div>' +
      (show.length ? '<div class="tw" style="max-block-size:360px"><table class="t"><thead><tr><th>رقم العقد</th><th>المشروع في العقود</th><th>الشركة</th><th>مشروع النظام الموحد</th><th>المطابقة</th></tr></thead><tbody>' +
        show.map(r => '<tr><td>' + esc(r.c.contractNo || '') + '</td><td>' + esc(String(r.c.title || '').slice(0, 70)) + '</td><td>' + esc(supplierName(r.c)) + '</td><td>' +
          (r.act === 'amb' ? '<select data-amb="' + r.c.id + '"><option value="">— لا ربط —</option>' + r.m.cands.map(x => '<option value="' + esc(x.p.fileNo) + '">' + esc(x.p.fileNo + ' — ' + String(x.p.name || '').slice(0, 60) + ' (' + (x.p.contractor || '') + ')') + '</option>').join('') + '</select>' : pj(r.m.project)) +
          '</td><td class="reasons">' + esc(r.act === 'amb' ? r.m.cands.map(x => x.how).join(' | ') : r.m.how) + (r.act === 'change' ? ' · كان ' + esc(r.c.link.fileNo) : '') + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="empty">لا ربط جديد</div>') +
      (fresh.length ? '<details class="sec" id="regFresh" style="margin-block-start:10px"><summary><b>مشاريع في النظام الموحد ليس لها ملف عقد (' + fresh.length + ')</b> <span class="reasons">— للمشاريع القديمة التي تحتاج ملاحق أو إغلاقاً: حدّدها ليُنشأ لكل منها ملف عقد «مستورد» مربوط بها، يُراجَع ثم تُضاف ملاحقه ويُغلق</span></summary>' +
        '<div class="row"><input id="regFq" placeholder="بحث بالاسم أو الشركة أو الاضبارة" style="flex:1"><label class="chk"><input type="checkbox" id="regFall"> تحديد الظاهر</label></div>' +
        '<div class="tw" style="max-block-size:300px"><table class="t"><thead><tr><th class="n"></th><th>الاضبارة</th><th>المشروع</th><th>الشركة</th><th>العقد</th><th>القضاء</th><th>الحالة في الموحد</th></tr></thead><tbody>' +
        fresh.map(p => '<tr data-fq="' + esc([p.fileNo, p.name, p.contractor, p.contractNo].join(' ')) + '"><td class="n"><input type="checkbox" data-newreg="' + esc(p.fileNo) + '"></td><td>' + esc(p.fileNo) + '</td><td>' + esc(String(p.name || '').slice(0, 80)) + '</td><td>' + esc(p.contractor || '') + '</td><td>' + esc(p.contractNo ? p.contractNo + (p.year ? ' / ' + p.year : '') : '') + '</td><td>' + esc(p.district || '') + '</td><td>' + esc(p.status || '') + '</td></tr>').join('') +
        '</tbody></table></div></details>' : '') +
      '<div class="row" style="margin-block-start:12px"><button class="btn gold" data-act="regLinkDo">ربط وحفظ</button><button class="btn ghost" data-act="regLink" data-pick="1">ملف آخر…</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  /* --- استيراد ملف التخطيط (planxlsx.js): نسب الإنجاز وحالة المشروع، بمعاينة قبل الحفظ.
     المطابقة برقم العقد والشركة واسم المشروع (link.js). الخلية الفارغة لا تمسح قيمة، وتغيير الحالة لما يُحدَّد فقط */
  const PK = PlanXlsx.KIND_LABEL;
  const pc = v => v == null || v === '' ? '—' : (Math.round(C.num(v) * 10) / 10) + '٪';
  ACT.planImp = async () => {
    const files = await host.pickXlsx('اختر ملف التخطيط (نسب الإنجاز)', { visibleOnly: true, single: true }); if (!files || !files.length) return;
    const f = files[0], P = f.error ? { error: f.error } : PlanXlsx.parse(f.sheets, f.fileName);
    if (P.error) { openDlg('<h3>استيراد ملف التخطيط</h3><div class="msg err">' + esc(f.fileName + ': ' + P.error) + '</div><div class="row"><button class="btn ghost" data-act="close">إغلاق</button></div>'); return; }
    const M = Link.match(DB.records.filter(c => c.status !== 'cancelled'), P.projects, { companyOf: supplierName });
    const rows = [];
    for (const [id, m] of M) {
      const c = byId(id);
      if (m.status === 'linked') { const snap = PlanXlsx.snapshot(m.project); rows.push({ c, m, p: m.project, act: c.progress && PlanXlsx.same(c.progress, snap) ? 'same' : 'upd', pr: PlanXlsx.proposal(c, m.project, TODAY) }); }
      else if (m.status === 'ambiguous') rows.push({ c, m, act: 'amb' });
    }
    S.plan = { P, rows, fileName: f.fileName };
    const n = k => rows.filter(r => r.act === k).length, props = rows.filter(r => r.pr && r.pr.to).length, show = rows.filter(r => r.act !== 'same' || (r.pr && r.pr.to));
    const unmatched = DB.records.filter(c => ['active', 'stopped', 'lagging'].includes(c.status) && (M.get(c.id) || {}).status === 'none').length;
    openDlg('<h3>استيراد ملف التخطيط — معاينة قبل الحفظ</h3><div class="reasons">' + esc(f.fileName) + ' · ' + P.sheets.map(x => '«' + esc(x.name) + '»').join(' و') + ' · ' + P.projects.length + ' عقداً في الملف. يُطابق العقد برقم العقد واسم الشركة، أو بأحدهما مع اسم المشروع. الخلية الفارغة لا تمسح قيمة مسجّلة.</div>' +
      '<div class="kpis"><div class="kpi"><div class="v">' + n('upd') + '</div><div class="l">تُحدَّث نسب إنجازها</div></div><div class="kpi"><div class="v">' + props + '</div><div class="l">تغيير حالة مقترح</div></div><div class="kpi"><div class="v">' + n('same') + '</div><div class="l">بلا تغيير</div></div><div class="kpi"><div class="v">' + n('amb') + '</div><div class="l">تحتاج اختياراً</div></div><div class="kpi"><div class="v">' + unmatched + '</div><div class="l">عقود جارية لم توجد في الملف</div></div></div>' +
      (show.length ? '<div class="tw" style="max-block-size:380px"><table class="t" id="planT"><thead><tr><th>رقم العقد</th><th>المشروع</th><th>الإنجاز الفني / المخطط</th><th>الحالة في التخطيط</th><th>الحالة في البرنامج</th><th>تغيير الحالة</th></tr></thead><tbody>' +
        show.map(r => { const c = r.c, o = c.progress || {};
          if (r.act === 'amb') return '<tr><td>' + esc(c.contractNo || '') + '</td><td>' + esc(String(c.title || '').slice(0, 60)) + '</td><td colspan="4"><select data-pamb="' + c.id + '"><option value="">— لا تحديث —</option>' + r.m.cands.map(x => '<option value="' + esc(x.p.fileNo) + '">' + esc(x.p.sheet + ' ص' + x.p.row + ' — ' + String(x.p.name).slice(0, 50) + ' (' + (x.p.contractor || '') + ') ' + pc(x.p.actualPct)) + '</option>').join('') + '</select></td></tr>';
          const p = r.p, ch = o.actualPct !== p.actualPct || o.planPct !== p.planPct;
          return '<tr><td>' + esc(c.contractNo || '') + '</td><td>' + esc(String(c.title || '').slice(0, 60)) + '<div class="reasons">' + esc(r.m.how) + ' · ' + esc(p.sheet) + ' ص' + p.row + '</div></td>' +
            '<td>' + (ch && o.actualPct != null ? '<s class="reasons">' + pc(o.actualPct) + ' / ' + pc(o.planPct) + '</s> ' : '') + '<b>' + pc(p.actualPct) + '</b> / ' + pc(p.planPct) + (p.devPct > 0 ? ' <span class="reasons"' + (p.devPct >= 20 ? ' style="color:var(--red)"' : '') + '>انحراف ' + pc(p.devPct) + '</span>' : '') + '</td>' +
            '<td>' + esc(p.status || '—') + (PlanXlsx.paidFull(p) ? '<div class="reasons" style="color:var(--green)">مسدَّد بالكامل</div>' : '') + '</td><td>' + esc(C.STATUSES[c.status].label) + (c.legacy ? ' <span class="reasons">(مستورد غير مراجع)</span>' : '') + '</td><td>' +
            (r.pr && r.pr.to ? '<label class="chk"><input type="checkbox" data-pto="' + c.id + '"' + (r.pr.unchecked ? '' : ' checked') + '><span class="box"></span> ← ' + esc(r.pr.label) + '</label>' : r.pr && r.pr.note ? '<span class="reasons">' + esc(r.pr.note) + '</span>' : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">لا تحديث: نسب الإنجاز مطابقة لما سُجّل سابقاً</div>') +
      '<div class="row" style="margin-block-start:12px"><button class="btn gold" data-act="planImpDo">استيراد وحفظ</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.planImpDo = async () => {
    const G = S.plan; if (!G) return; let upd = 0, moved = 0; const pick = {}, go = new Set([...document.querySelectorAll('[data-pto]:checked')].map(el => el.dataset.pto));
    document.querySelectorAll('[data-pamb]').forEach(el => { if (el.value) pick[el.dataset.pamb] = el.value; });
    for (const r of G.rows) {
      let p = r.p, how = r.m.how;
      if (r.act === 'amb') { const x = pick[r.c.id] && r.m.cands.find(k => String(k.p.fileNo) === pick[r.c.id]); if (!x) continue; p = x.p; how = x.how + ' (اختيار)'; }
      const c = r.c, snap = Object.assign(PlanXlsx.snapshot(p), { how, file: G.fileName, at: TODAY });
      if (!c.progress || !PlanXlsx.same(c.progress, snap)) {
        const log = (c.progressLog || []).filter(x => x.at !== TODAY); log.push({ at: TODAY, actualPct: p.actualPct, planPct: p.planPct, finPct: p.finPct, status: p.status });
        c.progress = snap; c.progressLog = log.slice(-60); upd++; touch(c);
      }
      const pr = r.act === 'amb' ? PlanXlsx.proposal(c, p, TODAY) : r.pr;
      if (pr && pr.to && go.has(c.id) && (pr.legacy ? c.legacy : C.allowedTransitions(c).includes(pr.to))) {
        if (pr.legacy) C.reviewLegacy(c, pr.to, Object.assign({ src: 'plan' }, pr.data), boot.user); else C.applyTransition(c, pr.to, Object.assign({ src: 'plan' }, pr.data), boot.user);
        if (pr.auto) c.planPrelim = { at: TODAY, file: G.fileName, sheet: p.sheet, row: p.row, spent: p.spent, raised: p.raised, amount: p.amount };   // النهائي والإغلاق يحتاجان تدقيقاً
        touch(c); moved++; }
    }
    await persist({ action: 'استيراد ملف التخطيط', detail: G.fileName + ' — تحديث نسب ' + upd + '، تغيير حالة ' + moved });
    S.plan = null; closeDlg(); render(); toast('حُدِّثت نسب الإنجاز لـ' + upd + ' عقداً' + (moved ? '، وتغيّرت حالة ' + moved : ''));
  };
  /* --- استيراد ملف المالية (finxlsx.js) بالحقول التي يقبلها النظام الموحد، بمعاينة قبل الحفظ ومطابقة link.js.
     الخلية الفارغة لا تمسح قيمة. المنجز (في ملف التخطيط أو المالية) والمصروف = المرفوع = مبلغ العقد: ترحيل إلى «مستلم أولياً»، والنهائي والإغلاق للتدقيق */
  const mny = v => v == null || v === '' ? '—' : Math.round(C.num(v)).toLocaleString('en-US');
  function finProposal(c, it) {
    const P0 = c.progress || {}, kind = P0.kind || PlanXlsx.kindOf(it.status); if (kind !== 'done') return null;
    const p = { kind, status: P0.status || it.status, end: P0.end || '', amount: FinXlsx.contractAmount(it) || P0.amount || C.currentAmount(c), spent: it.spent != null ? it.spent : it.paidAdv, raised: it.raised, hasRaised: it.raised != null, sheet: it.sheet, row: it.row, srcName: 'ملف المالية' };
    const pr = PlanXlsx.proposal(c, p, TODAY); return pr && pr.auto ? pr : null;
  }
  ACT.finImp = async () => {
    const files = await host.pickXlsx('اختر ملف المالية (الموقف الشامل أو تصحيح السلف)', { visibleOnly: true, single: true }); if (!files || !files.length) return;
    const f = files[0], P = f.error ? { error: f.error } : FinXlsx.parse(f.sheets, f.fileName);
    if (P.error) { openDlg('<h3>استيراد ملف المالية</h3><div class="msg err">' + esc(f.fileName + ': ' + P.error) + '</div><div class="row"><button class="btn ghost" data-act="close">إغلاق</button></div>'); return; }
    const M = Link.match(DB.records.filter(c => c.status !== 'cancelled'), P.items, { companyOf: supplierName }), rows = [];
    for (const [id, m] of M) { const c = byId(id);
      if (m.status === 'linked') { const snap = FinXlsx.snapshot(m.project); rows.push({ c, m, it: m.project, act: c.finance && FinXlsx.same(c.finance, snap) ? 'same' : 'upd', pr: finProposal(c, m.project) }); }
      else if (m.status === 'ambiguous') rows.push({ c, m, act: 'amb' }); }
    S.fin = { P, rows, fileName: f.fileName };
    const n = k => rows.filter(r => r.act === k).length, props = rows.filter(r => r.pr).length, show = rows.filter(r => r.act !== 'same' || r.pr);
    const used = new Set(rows.filter(r => r.it).map(r => r.it.fileNo)), un = P.items.filter(it => !used.has(it.fileNo)).length;
    openDlg('<h3>استيراد ملف المالية — معاينة قبل الحفظ</h3><div class="reasons">' + esc(f.fileName) + ' · ' + P.sheets.map(x => '«' + esc(x.name) + '»').join(' و') + ' · ' + P.items.length + ' مشروعاً بمبالغ. الحقول كما يقبلها النظام الموحد. يُطابق العقد برقم العقد واسم الشركة، أو بأحدهما مع اسم المشروع. الخلية الفارغة لا تمسح قيمة مسجّلة.</div>' +
      '<div class="kpis"><div class="kpi"><div class="v">' + n('upd') + '</div><div class="l">تُحدَّث أرقامها المالية</div></div><div class="kpi"><div class="v">' + props + '</div><div class="l">ترحيل إلى مستلم أولياً</div></div><div class="kpi"><div class="v">' + n('same') + '</div><div class="l">بلا تغيير</div></div><div class="kpi"><div class="v">' + n('amb') + '</div><div class="l">تحتاج اختياراً</div></div><div class="kpi"><div class="v">' + un + '</div><div class="l">صفوف بلا عقد مطابق</div></div></div>' +
      (show.length ? '<div class="tw" style="max-block-size:380px"><table class="t" id="finT"><thead><tr><th>رقم العقد</th><th>المشروع</th><th>مبلغ العقد</th><th>المصروف الكلي</th><th>السلف</th><th>الإنجاز المالي</th><th>الترحيل</th></tr></thead><tbody>' +
        show.map(r => { const c = r.c;
          if (r.act === 'amb') return '<tr><td>' + esc(c.contractNo || '') + '</td><td>' + esc(String(c.title || '').slice(0, 60)) + '</td><td colspan="5"><select data-famb="' + c.id + '"><option value="">— لا تحديث —</option>' + r.m.cands.map(x => '<option value="' + esc(x.p.fileNo) + '">' + esc(x.p.sheet + ' ص' + x.p.row + ' — ' + String(x.p.name).slice(0, 50) + ' (' + (x.p.contractor || '') + ') ' + mny(x.p.spent)) + '</option>').join('') + '</select></td></tr>';
          const it = r.it, o = c.finance || {};
          return '<tr><td>' + esc(c.contractNo || '') + '</td><td>' + esc(String(c.title || '').slice(0, 60)) + '<div class="reasons">' + esc(r.m.how) + ' · ' + esc(it.sheet) + ' ص' + it.row + (it.rows > 1 ? ' (' + it.rows + ' صفوف)' : '') + '</div></td>' +
            '<td class="n">' + mny(FinXlsx.contractAmount(it)) + '</td><td class="n">' + (o.spent != null && o.spent !== it.spent ? '<s class="reasons">' + mny(o.spent) + '</s> ' : '') + '<b>' + mny(it.spent) + '</b></td><td class="n"><div>مرفوعة <b>' + mny(it.raised) + '</b></div><div>مصروفة <b>' + mny(it.paidAdv) + '</b></div>' + (it.pending ? '<div class="reasons">غير مصروفة ' + mny(it.pending) + '</div>' : '') + '</td><td class="n">' + pc(it.finPct) + '</td><td>' +
            (r.pr ? '<label class="chk"><input type="checkbox" data-fto="' + c.id + '" checked><span class="box"></span> ← ' + esc(r.pr.label) + '</label>' : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">لا تحديث: الأرقام المالية مطابقة لما سُجّل سابقاً</div>') +
      '<div class="row" style="margin-block-start:12px"><button class="btn gold" data-act="finImpDo">استيراد وحفظ</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.finImpDo = async () => {
    const G = S.fin; if (!G) return; let upd = 0, moved = 0; const pick = {}, go = new Set([...document.querySelectorAll('[data-fto]:checked')].map(el => el.dataset.fto));
    document.querySelectorAll('[data-famb]').forEach(el => { if (el.value) pick[el.dataset.famb] = el.value; });
    for (const r of G.rows) {
      let it = r.it, how = r.m.how;
      if (r.act === 'amb') { const x = pick[r.c.id] && r.m.cands.find(k => String(k.p.fileNo) === pick[r.c.id]); if (!x) continue; it = x.p; how = x.how + ' (اختيار)'; }
      const c = r.c, snap = Object.assign({}, c.finance || {}, FinXlsx.snapshot(it), { how, file: G.fileName, at: TODAY });
      if (!c.finance || !FinXlsx.same(c.finance, snap)) {
        const log = (c.financeLog || []).filter(x => x.at !== TODAY); log.push({ at: TODAY, spent: it.spent, raised: it.raised, paidAdv: it.paidAdv, finPct: it.finPct });
        c.finance = snap; c.financeLog = log.slice(-60); upd++; touch(c);
      }
      const pr = r.act === 'amb' ? finProposal(c, it) : r.pr;
      if (pr && go.has(c.id) && (pr.legacy ? c.legacy : C.allowedTransitions(c).includes(pr.to))) {
        if (pr.legacy) C.reviewLegacy(c, pr.to, Object.assign({ src: 'finance' }, pr.data), boot.user); else C.applyTransition(c, pr.to, Object.assign({ src: 'finance' }, pr.data), boot.user);
        c.planPrelim = { at: TODAY, file: G.fileName, srcName: 'ملف المالية', sheet: it.sheet, row: it.row, spent: it.spent, raised: it.raised, amount: FinXlsx.contractAmount(it) }; touch(c); moved++; }
    }
    await persist({ action: 'استيراد ملف المالية', detail: G.fileName + ' — تحديث ' + upd + '، ترحيل إلى مستلم أولياً ' + moved });
    S.fin = null; closeDlg(); render(); toast('حُدِّثت الأرقام المالية لـ' + upd + ' عقداً' + (moved ? '، ورُحِّل ' + moved + ' إلى مستلم أولياً' : ''));
  };
  /* بطاقة الموقف المالي في ملف العقد */
  function finCard(c) {
    const F = c.finance; if (!F) return '';
    const f = (l, v, st) => v === '' || v == null || v === '—' ? '' : '<div><span class="reasons">' + l + '</span><b' + (st ? ' style="' + st + '"' : '') + '>' + esc(v) + '</b></div>';
    const A = FinXlsx.contractAmount(F), L = (c.financeLog || []).slice(-6);
    return '<div class="card linkc finc"><div class="row"><b>الموقف المالي (ملف المالية)</b><span class="reasons">' + esc(F.file || '') + (F.at ? ' · استيراد ' + D(F.at) : '') + ' · ' + esc(F.sheet || '') + ' ص' + esc(F.row || '') + '</span></div>' +
      '<div class="lgrid">' + f('مبلغ العقد', F.amount != null ? mny(F.amount) : '') + f('بعد التغيير', F.amountAfter != null ? mny(F.amountAfter) : '') + f('الكلفة المصادقة', F.appr != null ? mny(F.appr) : '') +
      f('مجموع المصروف الكلي', F.spent != null ? mny(F.spent) : '', A && F.spent != null && Math.abs(F.spent - A) <= 1 ? 'color:var(--green)' : '') + f('السلف المرفوعة', F.raised != null ? mny(F.raised) : '') + f('السلف المصروفة', F.paidAdv != null ? mny(F.paidAdv) : '') +
      f('غير المصروفة (بانتظار الصرف)', F.pending ? mny(F.pending) : '', 'color:var(--amber, #b26a00)') + f('رقم السلفة', F.advNo) + f('المستلم من المصرف', F.bank != null ? mny(F.bank) : '') +
      f('الإنجاز المالي', F.finPct != null ? pc(F.finPct) : '') + f('الإنجاز الفعلي', F.actPct != null ? pc(F.actPct) : '') + f('الحالة في المالية', F.status) + f('الخطة', F.plan) + f('المصدر', F.src) + f('اضبارة المالية', F.finFileNo) + '</div>' +
      (L.length > 1 ? '<div class="reasons">التطور: ' + L.map(x => D(x.at) + ' ' + mny(x.spent)).join(' ← ') + '</div>' : '') + '</div>';
  }
  /* بطاقة موقف الإنجاز من ملف التخطيط في ملف العقد */
  function planCard(c) {
    const P = c.progress; if (!P) return '';
    const f = (l, v, st) => v === '' || v == null ? '' : '<div><span class="reasons">' + l + '</span><b' + (st ? ' style="' + st + '"' : '') + '>' + esc(v) + '</b></div>';
    const L = (c.progressLog || []).slice(-6);
    return '<div class="card linkc planc"><div class="row"><b>موقف الإنجاز (ملف التخطيط)</b><span class="reasons">' + esc(P.file || '') + (P.at ? ' · استيراد ' + D(P.at) : '') + ' · ' + esc(P.sheet || '') + ' ص' + esc(P.row || '') + '</span></div>' +
      '<div class="lgrid">' + f('الإنجاز الفني', pc(P.actualPct)) + f('الإنجاز المخطط', pc(P.planPct)) + f('الانحراف', P.devPct != null ? pc(P.devPct) : '', P.devPct >= 20 ? 'color:var(--red)' : '') + f('الإنجاز المالي', P.finPct != null ? pc(P.finPct) : '') +
      f('حالة المشروع في التخطيط', P.status) + f('موقف اللجان', P.committee) + f('مدة التوقف', P.stopDays ? P.stopDays + ' يوماً' : '') + f('المدد الإضافية', P.extra ? P.extra + ' يوماً' : '') +
      f('تاريخ الإنجاز', P.end ? D(P.end) : P.endNote) + f('المهندس المقيم', P.engineer) + f('الإجراءات والملاحظات', P.notes) + '</div>' +
      (L.length > 1 ? '<div class="reasons">التطور: ' + L.map(x => D(x.at) + ' ' + pc(x.actualPct)).join(' ← ') + '</div>' : '') + '</div>';
  }
  ACT.regLinkDo = async () => {
    const G = S.reg; if (!G) return; const choose = {};
    document.querySelectorAll('[data-amb]').forEach(el => { if (el.value) choose[el.dataset.amb] = el.value; });
    let linked = 0, filled = 0, refreshed = 0, made = 0;
    const pick = new Set([...document.querySelectorAll('[data-newreg]:checked')].map(el => el.dataset.newreg));
    for (const p of (G.fresh || []).filter(x => pick.has(String(x.fileNo)))) {
      const c = Link.toContract(p, { uid: C.uid(), today: TODAY });
      const co = c.supplierName && DB.parties.find(x => x.role === 'supplier' && (x.name === c.supplierName || Link.sameCompany(x.name, c.supplierName)));
      if (co) { c.supplierId = co.id; c.supplierName = ''; }
      c.framework = C.suggestFramework(Object.assign({}, c, { signDate: c.startDate }), RULES) || '';
      DB.records.push(c); made++;
    }
    for (const r of G.rows) {
      let p = null, how = '', sim = 0;
      if (['new', 'change', 'same'].includes(r.act)) { p = r.m.project; how = r.m.how; sim = r.m.sim; }
      else if (r.act === 'amb' && choose[r.c.id]) { const x = r.m.cands.find(k => String(k.p.fileNo) === choose[r.c.id]); if (x) { p = x.p; how = x.how + ' (اختيار)'; sim = x.sim; } }
      else if (r.act === 'keep') { p = G.R.projects.find(q => String(q.fileNo) === String(r.c.link.fileNo)) || null; how = r.c.link.how; }
      if (!p) continue;
      const nl = Object.assign(Link.snapshot(p), { how });
      const old = Object.assign({}, r.c.link); delete old.at;
      if (JSON.stringify(old) === JSON.stringify(nl)) continue;
      r.c.link = Object.assign(nl, { at: TODAY }); if (r.act === 'same' || r.act === 'keep') refreshed++; else linked++;
      if (!r.c.fileNo && nl.fileNo) { r.c.fileNo = nl.fileNo; filled++; }
      touch(r.c);
    }
    await persist({ action: 'ربط بمشاريع النظام الموحد', detail: 'ربط ' + linked + '، تحديث ' + refreshed + '، أرقام اضبارة ' + filled + (made ? '، ملفات عقود جديدة من الموحد ' + made : '') });
    S.reg = null; closeDlg(); render(); toast('رُبط ' + linked + ' عقداً، وحُدِّث ' + refreshed + (filled ? '، وأُكمل رقم الاضبارة لـ' + filled : '') + (made ? '، وأُنشئ ' + made + ' ملف عقد من الموحد (في «المستوردة»: راجعها لتبدأ متابعتها)' : ''));
  };
  /* --- الوثيقة القياسية: قلب العقد (sbd.js للقواعد والمهل، standards.js للنص الكامل) ---
     اختيار الوثيقة واقتراحها، وأولوية وثائق العقد، وبيانات العقد (ورقة البيانات والشروط الخاصة) حقولاً للملف، ومهل الشروط العامة من أحداث العقد،
     ومتصفح الشروط العامة والخاصة وورقة البيانات، ونماذج الوثيقة مملوءة من العقد تُفتح في المخاطبات، والتعارض مع التعليمات، وتقييم المستشارين. */
  const SB = C.Sbd, STD = (window.Standards || { DOCS: {} }).DOCS;
  const SB_PARTS = [['data', 'بيانات العقد'], ['dl', 'مهل الوثيقة'], ['gcc', 'الشروط العامة'], ['scc', 'الشروط الخاصة'], ['bds', 'ورقة البيانات'], ['itb', 'التعليمات لمقدمي العطاء'], ['forms', 'النماذج'], ['tl', 'التوقيتات'], ['struct', 'البنية'], ['notes', 'التعارض والملاحظات']];
  const SB_CONSULT = [['qcbs', 'التقييم (الجودة والكلفة)'], ['cforms', 'استمارات التقرير'], ['struct', 'البنية'], ['notes', 'الملاحظات']];
  const SRC_L = { BDS: 'ورقة البيانات', SCC: 'الشروط الخاصة', GCC: 'الشروط العامة', ITB: 'التعليمات', RFP: 'طلب العروض' };
  const sbdMap = () => Object.fromEntries(Object.entries(SB.DOCS).map(([k, d]) => [k, d.short]));
  const hit = (q, ...xs) => !q || xs.some(x => String(x || '').includes(q));
  function sbdPart(id, c, part, locked) {
    const X = STD[id] || {}, q = (S.sbdQ || '').trim(), qbox = '<div class="row filters"><input id="sbdQ" placeholder="بحث في نص الوثيقة: ضمان، سلفة، 14/7، صيانة …" style="inline-size:300px" value="' + esc(S.sbdQ || '') + '"></div>';
    const list = (arr, f) => { const L = (arr || []).filter(f); return L.length ? L : null; };
    if (part === 'data') {
      /* الإطار الحاكم هو المقياس: لكل بيانة القيمة النافذة ومصدرها (التعليمات، أو العقد، أو نص الوثيقة) */
      const F = c ? c.framework || C.suggestFramework(c, RULES) || '2025' : S.sbdFw || '2025', G = SB.govern(c, id, RULES, F), BY = { ins: 'التعليمات', contract: 'العقد', sbd: 'الوثيقة' };
      return (c ? '' : '<div class="row filters"><label>الإطار الحاكم <select id="sbdFw">' + sel({ '2025': 'تعليمات 1/2025', '2014': 'تعليمات 2/2014' }, F) + '</select></label></div>') +
        '<div class="reasons">الإطار الحاكم هو المقياس: ما نظمته ' + (F === '2014' ? 'تعليمات 2/2014' : 'تعليمات 1/2025') + ' وضوابطها يُطبق بنصها ولو خالفته الوثيقة (عمود «النافذ»)، وما لا نص فيه فيها يُؤخذ من الوثيقة القياسية وما يُدخل للعقد من ورقة البيانات والشروط الخاصة. الفارغ يأخذ قيمة الوثيقة، والمربوط يكتب في حقل الملف نفسه فتتبعه المهل والأحكام.</div>' +
        '<div class="tw" id="sbdform" style="margin-block-start:8px"><table class="t"><thead><tr><th class="n">ت</th><th>البيانة</th><th>قيمة العقد</th><th>قيمة الوثيقة</th><th>النافذ</th><th>الحاكم</th><th>البند</th></tr></thead><tbody>' +
        G.map((g, i) => { const p = g.p, own = g.own;
          return '<tr' + (g.bad ? ' class="badrow"' : '') + '><td class="n">' + (i + 1) + '</td><td>' + esc(p.label) + (p.field ? ' <span class="tag">مربوط بالملف</span>' : '') + '</td><td>' + (c && !locked ? '<input data-k="' + p.key + '" ' + (p.u === 't' ? '' : 'type="number" class="num" ') + 'value="' + esc(own == null ? '' : own) + '" placeholder="' + esc(p.def) + '" style="inline-size:' + (p.u === 't' ? '220' : '90') + 'px"> <span class="reasons">' + esc(SB.U[p.u]) + '</span>' : esc(g.sbd)) + '</td><td>' + esc(SB.fmtVal(p, p.def)) + '</td>' +
            '<td><b>' + esc(g.eff) + '</b>' + (g.x ? '<div class="reasons">' + esc(g.x) + '</div>' : '') + '</td><td><span class="by by-' + g.by + '">' + esc(BY[g.by] || '') + '</span>' + (g.by === 'ins' && g.differs ? '<div class="reasons">مقدمة على الوثيقة</div>' : '') + '</td><td class="reasons">' + esc(g.by === 'ins' ? g.ref + ' · الوثيقة: ' + p.ref : p.ref + ' (' + (SRC_L[p.src] || p.src) + ')') + '</td></tr>'; }).join('') +
        '</tbody></table></div>' + (c && !locked ? '<div class="row" style="margin-block-start:8px"><button class="btn gold" data-act="sbdSave">حفظ بيانات العقد</button></div>' : '');
    }
    if (part === 'dl') {
      if (!c) return '<div class="empty">تُحسب مهل الوثيقة داخل ملف العقد.</div>';
      const E = C.sbdEvents(c, RULES, TODAY), P = SB.deadlinePlan(c, E, C.sbdAdd(RULES)), ev = c.sbdEv || {}, dn = c.sbdDone || {};
      return '<div class="reasons">مهل الشروط العامة محسوبة من أحداث العقد. الأحداث المؤشرة بحقل تاريخ يسجلها القسم عند وقوعها (طلب الاستلام، كشف السلفة، المطالبة…)، و«تحققت» يُسجَّل بتاريخ التنفيذ. المحسوبة تظهر أيضاً في «المهل» و«مركز المهل».</div>' +
        '<div class="tw" id="sbdevform" style="margin-block-start:8px"><table class="t"><thead><tr><th class="n">ت</th><th>المهلة</th><th>تبدأ من</th><th>المدة</th><th>الاستحقاق</th><th>تحققت في</th><th>البند</th><th>الإجراء</th></tr></thead><tbody>' +
        P.map((d, i) => '<tr' + (d.need ? ' class="dim"' : '') + '><td class="n">' + (i + 1) + '</td><td>' + esc(d.title) + (d.need ? '<div class="reasons">لا تنطبق: البيانة «' + esc((SB.params(id).find(p => p.key === d.need) || {}).label || d.need) + '» غير محددة</div>' : '') + '</td><td>' + esc(d.fromLabel) + '<br>' +
          (d.user && !locked ? '<input type="date" data-ev="' + d.from + '" value="' + esc(ev[d.from] || '') + '">' : D(d.fromDate) || '<span class="reasons">لم يقع بعد</span>') + '</td><td>' + esc(d.period) + '</td><td>' + (D(d.due) || '—') + '</td><td>' +
          (locked ? D(d.done) : '<input type="date" data-done="' + d.key + '" value="' + esc(dn[d.key] || '') + '"' + (d.done && !dn[d.key] ? ' placeholder="' + esc(d.done) + '"' : '') + '>' + (d.done && !dn[d.key] ? '<div class="reasons">من الملف: ' + D(d.done) + '</div>' : '')) + '</td><td class="reasons">' + esc(d.ref) + '</td><td class="reasons">' + esc(d.action) + '</td></tr>').join('') +
        '</tbody></table></div>' + (locked ? '' : '<div class="row" style="margin-block-start:8px"><button class="btn gold" data-act="sbdEvSave">حفظ الأحداث والتحقق</button><span class="reasons">ولإضافة مهلة أخرى من نص الوثيقة: تبويب «التوقيتات».</span></div>');
    }
    if (part === 'gcc') { const L = list(X.gcc, g => hit(q, g.no, g.title, g.summary));
      return qbox + '<div class="reasons">' + (X.gcc || []).length + ' بنداً. الشروط الخاصة تسود على العامة، وورقة البيانات على التعليمات، وتُقدَّم التعليمات النافذة على الوثيقة عند التعارض (إعمام 8035/2026).</div>' +
        (L || []).map(g => '<div class="art"><div class="ah"><span class="src ssbd">عامة</span><b>' + esc(g.no) + '</b> — ' + esc(g.title) + '</div><div>' + esc(g.summary) + '</div>' +
          ((g.times || []).length || (g.pcts || []).length ? '<div class="reasons">' + esc([].concat(g.times || [], g.pcts || []).map(t => typeof t === 'string' ? t : Object.values(t).filter(Boolean).join(' ')).join(' · ')) + '</div>' : '') + '</div>').join('') + (L ? '' : '<div class="empty">لا نتائج</div>'); }
    if (part === 'scc' || part === 'bds') { const arr = part === 'scc' ? X.scc : X.bds, L = list(arr, b => hit(q, b.gcc, b.ref, b.label, b.value, b.note));
      return qbox + '<div class="reasons">' + (part === 'scc' ? 'بنود الشروط الخاصة (بيانات العقد) كما في الوثيقة: ما بين قوسين يملؤه صاحب العمل لكل عقد. القيم المؤثرة في المهل تُدخل من «بيانات العقد».' : 'ورقة بيانات العطاء: تُكمل التعليمات لمقدمي العطاء وتسود عليها.') + '</div>' +
        '<div class="tw"><table class="t"><thead><tr><th class="n">ت</th><th>البند</th><th>البيان</th><th>النوع</th><th>قيمة الوثيقة</th></tr></thead><tbody>' +
        (L || []).map((b, i) => '<tr><td class="n">' + (i + 1) + '</td><td class="reasons">' + esc(b.gcc || b.ref || '') + '</td><td>' + esc(b.label) + (b.note ? '<div class="reasons">' + esc(b.note) + '</div>' : '') + '</td><td class="reasons">' + esc({ text: 'نص', days: 'أيام', date: 'تاريخ', pct: 'نسبة', amount: 'مبلغ', bool: 'نعم/لا', choice: 'خيار' }[b.kind] || b.kind || '') + '</td><td>' + esc(b.value == null ? '—' : b.value) + '</td></tr>').join('') +
        '</tbody></table></div>' + ((arr || []).length ? '' : '<div class="empty">هذا القسم غير مرفق في نسخة الوثيقة المزودة.</div>'); }
    if (part === 'itb') { const L = list(X.itb, b => hit(q, b.no, b.title, b.summary));
      return qbox + (L || []).map(b => '<div class="art"><div class="ah"><span class="src ssbd">تعليمات</span><b>' + esc(b.no) + '</b> — ' + esc(b.title) + '</div><div>' + esc(b.summary) + '</div></div>').join('') + (L ? '' : '<div class="empty">لا نتائج</div>'); }
    if (part === 'forms') {
      return '<div class="reasons">نماذج الوثيقة كما وردت فيها. «فتح مملوءاً» يملأ العناصر النائبة من بيانات العقد (الجهة، المشروع، الشركة، المبلغ، المدة، رقم المناقصة، التاريخ) ويترك الباقي نقاطاً، ثم يفتحه في نافذة المخاطبات مربوطاً بالعقد. ما يصدر عن جهة التعاقد يُطبع بترويسة القسم إلزاماً؛ وما يملؤه الطرف الثاني أو مصرفه (تعهد، عطاء، ضمان، استمارة) يُفتح بلا ترويسة، ويمكن إبقاؤها من خيار «ترويسة القسم» في الكتاب.</div>' +
        (X.forms || []).map((f, i) => { const R = c ? SB.fillText(f.text, c, { today: C.fmtAr(TODAY), tenderNo: (c.award || {}).tenderNo, contractor: supplierName(c), form: f.name }) : null, who = SB.formIssuer(f.name);
          return '<div class="art"><div class="ah"><span class="src ssbd">' + esc(f.section || 'نموذج') + '</span><b>' + esc(f.name) + '</b> <span class="tag iss-' + who + '">' + esc(SB.ISSUERS[who]) + '</span></div><div class="reasons">' + esc(f.purpose || '') + '</div>' +
            '<div class="row" style="margin-block-start:6px">' + (c && f.text ? '<button class="btn sm gold" data-act="sbdForm" data-i="' + i + '">' + (who === 'party' ? 'فتح النموذج مملوءاً (بلا ترويسة)' : SB.isLetterForm(f.name) || /محضر|تقرير|مطالعة/.test(f.name) ? 'فتح كتاباً مملوءاً' : 'فتح بترويسة القسم مملوءاً') + '</button><span class="reasons">يملأ ' + R.filled + ' ويترك ' + R.blank + '</span>' : '') + '</div>' +
            (f.text ? '<details class="civd"><summary>نص النموذج</summary><div class="civx">' + esc(R ? R.text : f.text).replace(/\n/g, '<br>') + '</div></details>' : '') + '</div>'; }).join('') +
        ((X.forms_missing || []).length ? '<div class="fact warn"><div class="ft">نماذج غير مرفقة في الوثيقة</div><div>' + esc((X.forms_missing || []).join('؛ ')) + '</div></div>' : '');
    }
    if (part === 'tl') { const ST = { tender: 'الإعلان والعطاءات', evaluation: 'التقييم', award: 'الإحالة', signing: 'التوقيع والضمانات', execution: 'التنفيذ', delivery: 'التسليم', acceptance: 'القبول', completion: 'الإنجاز', defects: 'الصيانة', warranty: 'الضمان', final: 'الختام' };
      const L = (X.timeline || []).map((t, i) => Object.assign({ i }, t)).filter(t => hit(q, t.what, t.from, t.ref));
      return qbox + '<div class="reasons">كل التوقيتات الواردة في الوثيقة بمراحلها. «＋ مهلة» يضيفها مهلةً يدوية لهذا العقد بمدتها وسندها.</div>' +
        '<div class="tw"><table class="t"><thead><tr><th class="n">ت</th><th>المرحلة</th><th>الإجراء</th><th>المدة</th><th>تبدأ من</th><th>البند</th><th></th></tr></thead><tbody>' +
        L.map((t, k) => '<tr><td class="n">' + (k + 1) + '</td><td class="reasons">' + esc(ST[t.stage] || t.stage || '') + '</td><td>' + esc(t.what) + '</td><td>' + esc([t.value, t.unit].filter(Boolean).join(' ')) + '</td><td class="reasons">' + esc(t.from || '') + '</td><td class="reasons">' + esc(t.ref || '') + '</td><td>' + (c && !locked ? '<button class="btn sm ghost" data-act="sbdTl" data-i="' + t.i + '">＋ مهلة</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>'; }
    if (part === 'struct') {
      return '<div class="card sub"><b>نطاق الوثيقة</b><div>' + esc(SB.DOCS[id].scope) + '</div>' + (X.scope ? '<details class="civd"><summary>نص الوثيقة</summary><div class="civx">' + esc(typeof X.scope === 'string' ? X.scope : JSON.stringify(X.scope)).replace(/\n/g, '<br>') + '</div></details>' : '') + '</div>' +
        (X.structure || []).map(p => '<h3>' + esc(p.part) + '</h3><div class="tw"><table class="t"><tbody>' + (p.sections || []).map(s => '<tr' + (s.present_in_file === false ? ' class="dim"' : '') + '><td style="white-space:nowrap"><b>' + esc(s.no) + '</b></td><td>' + esc(s.title) + (s.present_in_file === false ? ' <span class="tag">غير مرفق</span>' : '') + '</td><td class="reasons">' + esc(s.purpose || '') + '</td></tr>').join('') + '</tbody></table></div>').join('') +
        ((X.sections || []).length ? '<div class="tw"><table class="t"><tbody>' + X.sections.map(s => '<tr><td>' + esc(typeof s === 'string' ? s : (s.no || '') + ' ' + (s.title || '')) + '</td><td class="reasons">' + esc(typeof s === 'string' ? '' : s.purpose || s.summary || '') + '</td></tr>').join('') + '</tbody></table></div>' : '');
    }
    if (part === 'notes') { const F = c ? c.framework || C.suggestFramework(c, RULES) : '2025', K = c ? SB.conflicts(c, RULES, F) : [];
      return (K.length ? '<h3>ما تقدّمه التعليمات على الوثيقة (الإطار الحاكم هو المقياس — إعمام 8035/2026)</h3><div class="tw"><table class="t"><thead><tr><th class="n">ت</th><th>الموضوع</th><th>الوثيقة القياسية</th><th>التعليمات (النافذ)</th><th>السند</th></tr></thead><tbody>' +
        K.map((x, i) => '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(x.t) + '</td><td>' + esc(x.sbd) + '</td><td><b>' + esc(x.ins) + '</b></td><td class="reasons">' + esc(x.ref) + '</td></tr>').join('') + '</tbody></table></div>' : '') +
        '<h3>ملاحظات على الوثيقة</h3><div class="facts">' + (SB.DOC_NOTES[id] || []).map(n => '<div class="fact warn"><div>' + esc(n) + '</div></div>').join('') +
        (X.notes || []).map(n => '<div class="fact"><div>' + esc(n) + '</div></div>').join('') + '</div>';
    }
    if (part === 'qcbs') {
      const V = c ? SB.values(c, id) : { tw: 80, fw: 20, minTech: 70 }, Q = (c && c.qcbs) || { offers: [] }, R = SB.qcbs(Q.offers || [], V.tw, V.fw, V.minTech);
      return '<div class="reasons">طريقة الجودة والكلفة: الدرجة المالية = أقل سعر ÷ سعر العرض × 100، والمجموع = الفنية × ' + V.tw + '٪ + المالية × ' + V.fw + '٪. لا يُفتح العرض المالي لمن لم يبلغ الحد الأدنى الفني (' + V.minTech + '). الأوزان من «بيانات العقد».</div>' +
        (c ? '<div class="tw" id="qform" style="margin-block-start:8px"><table class="t"><thead><tr><th class="n">ت</th><th>الاستشاري</th><th>الدرجة الفنية (من 100)</th><th>السعر (د.ع)</th><th>المالية</th><th>المجموع</th><th>التسلسل</th></tr></thead><tbody>' +
          R.rows.concat([{ name: '', tech: '', price: '' }]).map((o, i) => '<tr><td class="n">' + (i + 1) + '</td><td><input data-q="name" data-i="' + i + '" value="' + esc(o.name) + '"></td><td><input data-q="tech" data-i="' + i + '" type="number" class="num" value="' + esc(o.tech) + '" style="inline-size:80px"></td><td><input data-q="price" data-i="' + i + '" type="number" class="num" value="' + esc(o.price) + '" style="inline-size:140px"></td><td class="n">' + (o.name ? (o.pass ? o.fin : '<span class="reasons">لم يتأهل</span>') : '') + '</td><td class="n"><b>' + (o.total || '') + '</b></td><td class="n">' + (o.rank ? (o.rank === 1 ? '<b style="color:var(--green,#2e7d32)">الأول</b>' : o.rank) : '') + '</td></tr>').join('') +
          '</tbody></table></div>' + (locked ? '' : '<div class="row" style="margin-block-start:8px"><button class="btn gold" data-act="qSave">حفظ واحتساب</button>' + (R.winner ? '<span class="reasons">الأعلى: ' + esc(R.winner.name) + ' (' + R.winner.total + ')</span>' : '') + '</div>') : '') +
        '<h3>معايير التقييم في النموذج</h3>' + (X.scoring || []).map(s => '<div class="art"><div>' + esc(typeof s === 'string' ? s : Object.values(s).filter(v => typeof v !== 'object').join(' — ')) + '</div></div>').join('');
    }
    if (part === 'cforms') return (X.forms || []).map(f => '<div class="art"><div class="ah"><b>' + esc(f.name || f.title || '') + '</b></div><div class="reasons">' + esc(f.purpose || '') + '</div>' +
      (f.columns ? '<div class="tw"><table class="t"><thead><tr>' + f.columns.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + (f.rows || []).map(r => '<tr>' + (Array.isArray(r) ? r : [r]).map(v => '<td>' + esc(typeof v === 'object' ? JSON.stringify(v) : v) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '') +
      (f.text ? '<details class="civd"><summary>النص</summary><div class="civx">' + esc(f.text).replace(/\n/g, '<br>') + '</div></details>' : '') + '</div>').join('');
    return '';
  }
  function sbdBody(id, c, locked) {
    const parts = (SB.DOCS[id].kind === 'consult' ? SB_CONSULT : SB_PARTS).filter(p => c || p[0] !== 'dl'), part = parts.some(p => p[0] === S.sbdPart) ? S.sbdPart : parts[0][0];
    return '<div class="pills">' + parts.map(([k, l]) => '<button class="' + (part === k ? 'on' : '') + '" data-act="sbdPart" data-p="' + k + '">' + esc(l) + '</button>').join('') + '</div><div class="sbdp">' + sbdPart(id, c, part, locked) + '</div>';
  }
  function sbdHead(id, c) {
    const d = SB.DOCS[id], X = STD[id] || {}, sz = c ? SB.sizeNote(c, id) : '';
    const H = c ? SB.hierarchy(c, c.framework || C.suggestFramework(c, RULES)) : null;
    return '<div class="sbdh"><div><div class="ttl">' + esc(d.name) + '</div><div class="reasons">' + esc(d.scope) + '</div>' + (sz ? '<div class="warnline">' + esc(sz) + '</div>' : '') +
      (H ? '<div class="prec gov"><div class="reasons">سلّم الحكم: الإطار الحاكم هو المقياس</div><ol>' + H.map(h => '<li>' + esc(h) + '</li>').join('') + '</ol></div>' : '') + '</div>' +
      (d.precedence.length ? '<div class="prec"><div class="reasons">أولوية وثائق العقد (' + esc(d.precRef) + ')</div><ol>' + d.precedence.map(p => '<li>' + esc(p) + '</li>').join('') + '</ol></div>' : '') +
      '<div class="sbdn reasons">' + [['gcc', 'بنداً عاماً'], ['scc', 'بنداً خاصاً'], ['bds', 'بيانة'], ['forms', 'نموذجاً'], ['timeline', 'توقيتاً']].filter(([k]) => (X[k] || []).length).map(([k, l]) => (X[k] || []).length + ' ' + l).join(' · ') + '</div></div>';
  }
  function tabSbd(c, locked) {
    const id = SB.docOf(c), sg = SB.suggest(c);
    const pick = '<div class="row"><h2 style="margin:0">الوثيقة القياسية الحاكمة للعقد</h2><span class="sp"></span>' + (locked ? '' : '<select id="sbdPick">' + sel(Object.fromEntries(Object.entries(sbdMap()).map(([k, l]) => [k, l + (k === sg ? ' (المقترح)' : '')])), id, '— حدّد —') + '</select>' +
      (id !== sg || SB.docAuto(c) ? '<button class="btn sm" data-act="sbdSet" data-id="' + sg + '">اعتماد المقترح: ' + esc(SB.DOCS[sg].short) + '</button>' : '')) + '</div>';
    const auto = SB.docAuto(c) ? '<div class="fact warn" style="margin-block-start:10px"><div class="ft">الوثيقة مقترحة تلقائياً</div><div>العقد تحكمه تعليمات 1/2025 ولم تُحدَّد له وثيقة: تُطبق الوثيقة المقترحة لصيغة العقد وقيمته فيما لا نص فيه في التعليمات. اعتمدها أو اختر غيرها من القائمة.</div>' + (locked ? '' : '<div class="row" style="margin-block-start:6px"><button class="btn sm gold" data-act="sbdSet" data-id="' + sg + '">اعتماد ' + esc(SB.DOCS[sg].short) + '</button></div>') + '</div>' : '';
    if (!id) return '<div class="card">' + pick + '<div class="fact warn" style="margin-block-start:10px"><div class="ft">لم تُحدَّد الوثيقة القياسية</div><div>الوثيقة القياسية عمود العقد وترتيبه: منها أولوية الوثائق، وبيانات العقد، ومهل الشروط العامة، ونماذج الإحالة والعقد والضمانات. المقترح لصيغة العقد (' + esc(C.CONTRACT_TYPES[c.type] || '') + ') وقيمته: <b>' + esc(SB.DOCS[sg].name) + '</b>.</div></div>' + sbdHead(sg, c) + '</div>';
    return '<div class="card">' + pick + auto + sbdHead(id, c) + '</div><div class="card">' + sbdBody(id, c, locked) + '</div>';
  }
  /* مكتبة الوثائق القياسية (من «المرجع القانوني») */
  function viewSbdLib() {
    const id = SB.DOCS[S.sbdLib] ? S.sbdLib : 'works_public';
    return '<div class="card"><div class="pills">' + Object.entries(SB.DOCS).map(([k, d]) => '<button class="' + (k === id ? 'on' : '') + '" data-act="sbdLib" data-id="' + k + '">' + esc(d.short) + '</button>').join('') + '</div>' + sbdHead(id, null) + '</div><div class="card">' + sbdBody(id, null, true) + '</div>';
  }
  ACT.sbdLib = d => { S.sbdLib = d.id; render(); };
  ACT.sbdPart = d => { S.sbdPart = d.p; render(); };
  async function sbdSetDoc(id) {
    const c = byId(S.cid); c.sbd = id;
    // الوثيقة تعطي شروط العقد: تُحدَّث «وثيقة الشروط» القديمة لتطابقها
    const back = Object.entries(SB.FROM_CONDITIONS).find(([, v]) => v === id); if (back) c.conditions = back[0]; else if (/^sbd_/.test(c.conditions || '')) c.conditions = 'other';
    touch(c); await persist({ action: 'تحديد الوثيقة القياسية', fileNo: c.fileNo, detail: SB.DOCS[id] ? SB.DOCS[id].short : '' }); render(); toast('الوثيقة: ' + (SB.DOCS[id] ? SB.DOCS[id].short : '—'));
  }
  ACT.sbdSet = d => sbdSetDoc(d.id);
  ACT.sbdSave = async () => {
    const c = byId(S.cid), id = SB.docOf(c);
    $('#sbdform').querySelectorAll('[data-k]').forEach(el => SB.setValue(c, id, el.dataset.k, el.value.trim()));
    touch(c); await persist({ action: 'حفظ بيانات العقد من الوثيقة القياسية', fileNo: c.fileNo }); render(); toast('حُفظ');
  };
  ACT.sbdEvSave = async () => {
    const c = byId(S.cid), ev = Object.assign({}, c.sbdEv), dn = Object.assign({}, c.sbdDone), root = $('#sbdevform');
    root.querySelectorAll('[data-ev]').forEach(el => { if (el.value) ev[el.dataset.ev] = el.value; else delete ev[el.dataset.ev]; });
    root.querySelectorAll('[data-done]').forEach(el => { if (el.value) dn[el.dataset.done] = el.value; else delete dn[el.dataset.done]; });
    c.sbdEv = ev; c.sbdDone = dn; touch(c); await persist({ action: 'أحداث الوثيقة القياسية', fileNo: c.fileNo }); render(); toast('حُفظ');
  };
  ACT.sbdMet = async d => { const c = byId(d.c); c.sbdDone = Object.assign({}, c.sbdDone, { [d.key]: TODAY }); touch(c); await persist({ action: 'تحقق مهلة الوثيقة', fileNo: c.fileNo, detail: d.key }); render(); };
  ACT.sbdForm = d => {
    const c = byId(S.cid), id = SB.docOf(c), f = (STD[id].forms || [])[+d.i]; if (!f) return;
    const R = SB.fillText(f.text, c, { today: C.fmtAr(TODAY), tenderNo: (c.award || {}).tenderNo, contractor: supplierName(c), form: f.name }), no = c.contractNo || '';
    const isMemo = /محضر|تقرير|مطالعة/.test(f.name);
    // الكتب (إشعار الإحالة، الدعوة، الإعلان) كتابٌ عادي؛ وبقية النماذج (الاتفاقية، الضمانات، الاستمارات، الجداول) «نموذج وثيقة» بترويسة القسم:
    // العنوان في الوسط بلا «الى» و«م /» والختام وتوقيع المدير، لأن النموذج يحمل مواضع تواقيعه
    // الترويسة: إلزامية لما يصدر عن جهة التعاقد؛ واختيارية للعقد (تبقى افتراضاً) ولنماذج الطرف الثاني (تُرفع افتراضاً)
    const who = SB.formIssuer(f.name), head = who === 'employer' ? {} : { headOpt: true, noHead: who === 'party' };
    if (!isMemo && (who !== 'employer' || !SB.isLetterForm(f.name))) { const D = SB.asDocForm(R.text, f.name);
      return host.letters({ newFor: Object.assign({ type: 'letter', docForm: true, ctId: c.id, ctRef: no, fileNo: c.fileNo || '', subject: D.title, body: D.body }, head) }); }
    const Lt = SB.asLetter(R.text, f.name), subj = Lt.subject && !/…/.test(Lt.subject) ? Lt.subject : f.name.replace(/^[\d.\-\s]+/, '') + ' — ' + (c.title || '');
    host.letters({ newFor: Object.assign({ type: isMemo ? 'memo' : 'letter', ctId: c.id, ctRef: no, fileNo: c.fileNo || '', subject: subj, body: Lt.body }, Lt.to ? { to: Lt.to } : {}) });
  };
  ACT.sbdTl = d => {
    const c = byId(S.cid), t = (STD[SB.docOf(c)].timeline || [])[+d.i]; if (!t) return;
    const n = parseInt(String(t.value || '').replace(/[^\d]/g, ''), 10), months = /شهر/.test(t.unit || ''), work = /عمل/.test(t.unit || '');
    openDlg('<h3>مهلة من الوثيقة القياسية</h3><div class="reasons">' + esc(t.what) + ' — ' + esc([t.value, t.unit].filter(Boolean).join(' ')) + ' من ' + esc(t.from || '') + '</div><div class="form" id="dlform" style="margin-block-start:10px">' +
      inp('title', 'موضوع المهلة', t.what) + inp('start', 'تاريخ البدء (' + (t.from || 'الحدث') + ')', TODAY, 'date') + inp('days', 'عدد الأيام', n ? (months ? n * 30 : n) : '', 'number', { hint: months ? 'الوثيقة بالأشهر: حُوِّلت تقريباً — يمكن كتابة تاريخ الاستحقاق مباشرة' : '' }) +
      '<label>نوع الأيام<select data-k="work"><option value="">تقويمية</option><option value="1"' + (work ? ' selected' : '') + '>أيام عمل</option></select></label>' +
      inp('due', 'أو تاريخ الاستحقاق مباشرة', '', 'date') + inp('ref', 'السند', 'الوثيقة القياسية (' + SB.DOCS[SB.docOf(c)].short + ') — ' + (t.ref || '')) + inp('note', 'الإجراء المطلوب', '', 'textarea', { wide: true }) + '</div>' +
      '<div id="dlmsg"></div><div class="row"><button class="btn gold" data-act="dlSave">حفظ</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.qSave = async () => {
    const c = byId(S.cid), rows = {};
    $('#qform').querySelectorAll('[data-q]').forEach(el => { (rows[el.dataset.i] = rows[el.dataset.i] || {})[el.dataset.q] = el.value.trim(); });
    c.qcbs = { offers: Object.values(rows).filter(o => o.name) }; touch(c); await persist({ action: 'تقييم المستشارين', fileNo: c.fileNo }); render(); toast('احتُسب');
  };
  function tabInfo(c, locked) {
    const sug = C.suggestFramework(c, RULES), sp = c.special || {};
    const signed = SIGNED.includes(c.status) || !!c.legacy;
    /* أولاً: كل ما يسبق العقد حتى توقيعه، ثم ثانياً: ما يبدأ بعد التوقيع (المباشرة والملاحق والأرشفة والإغلاق) */
    return '<div id="cform">' +
      '<div class="phase"><span class="pn">أولاً</span><b>بيانات العقد حتى التوقيع</b><span class="reasons">الإدراج والمناقصة واللجان والإحالة والتوقيع وشروط العقد</span></div>' +
      preSignCard(c) + '<div class="card">' +
      '<h2 style="margin-block-start:0">التعريف والتوقيع</h2><div class="form">' +
      inp('title', 'اسم المشروع / موضوع العقد *', c.title) +
      inp('contractNo', 'رقم العقد (التسلسل/السنة)', c.contractNo, 'text', { hint: '<span id="seqHint">' + seqHint(c) + '</span>' }) + inp('signDate', 'تاريخ توقيع العقد', c.signDate, 'date') +
      selF('supplierId', 'الشركة / المقاول', partyMap('supplier'), c.supplierId, '— اختر أو اكتب أدناه —') + inp('supplierName', 'اسم الشركة (إن لم تكن في الأطراف)', c.supplierName, 'text', { co: 1 }) +
      inp('buyer', 'جهة التعاقد', c.buyer) + inp('beneficiary', 'الجهة المستفيدة', c.beneficiary) + inp('funding', 'التخصيص (مصدر التمويل)', c.funding) +
      '<label>تشجير<select data-k="afforest"><option value="">لا</option><option value="1"' + (c.afforest ? ' selected' : '') + '>نعم</option></select></label></div>' +
      '<h2>الإطار الحاكم والشروط</h2><div class="form">' +
      selF('framework', 'الإطار الحاكم', { '2014': 'تعليمات 2/2014', '2025': 'تعليمات 1/2025' }, c.framework, '— حدّد —', { hint: sug ? 'المقترح من تاريخ الإبرام: ' + sug + ' — يؤكده الموظف' : 'يُقترح بعد إدخال تاريخ التوقيع أو الإحالة' }) +
      selF('sbd', 'الوثيقة القياسية', sbdMap(), c.sbd && SB.DOCS[c.sbd] ? c.sbd : SB.FROM_CONDITIONS[c.conditions] || '', SB.docAuto(c) ? '— تلقائياً: ' + SB.DOCS[SB.suggest(c)].short + ' —' : '— حدّد —', { hint: SB.docAuto(c) ? 'الإطار الحاكم هو المقياس، وما لا نص فيه في التعليمات تكمله ' + esc(SB.DOCS[SB.suggest(c)].short) + ' تلقائياً — اعتمدها أو اختر غيرها' : 'المقترح: ' + SB.DOCS[SB.suggest(c)].short + ' — تكمل الإطار الحاكم فيما لا نص فيه' }) + selF('conditions', 'وثيقة الشروط', C.CONDITIONS, c.conditions, '— حدّد —') + selF('type', 'صيغة العقد', C.CONTRACT_TYPES, c.type) + selF('method', 'أسلوب التعاقد', C.METHODS, c.method, '— غير محدد —') + '</div>' +
      '<h2>المناقصة وقرار اللجنة المركزية والإحالة</h2><div class="form">' +
      inp('award.tenderNo', 'رقم المناقصة على المنصة (itp.iq)', (c.award || {}).tenderNo) + inp('award.approvalDate', 'تاريخ قرار اللجنة المركزية للمصادقة على الإحالة', (c.award || {}).approvalDate, 'date', { hint: 'إلزامي قبل كتاب الإحالة' }) + inp('award.letterNo', 'رقم كتاب الإحالة', (c.award || {}).letterNo) +
      inp('award.date', 'تاريخ الإحالة', (c.award || {}).date, 'date') + inp('award.notifyDate', 'تاريخ التبلغ بالإحالة', (c.award || {}).notifyDate, 'date', { hint: 'تبدأ منه مهلة التوقيع' }) +
      '</div>' +
      '<h2>مبلغ العقد ومدته (كما في العقد الموقّع)</h2><div class="form">' +
      inp('amount', 'المبلغ الأصلي (د.ع)', c.amount, 'number') + inp('duration', 'المدة الأصلية (يوم)', c.duration, 'number') +
      inp('maintenanceMonths', 'مدة الصيانة (شهر)', c.maintenanceMonths, 'number', { hint: 'فارغ = ' + RULES.maintenance.months + ' شهراً' }) + '</div>' +
      '<h2>شروط التطبيق الخاص (القسم الثاني)</h2><div class="form">' +
      inp('penaltyPct', 'سقف الغرامة التأخيرية ٪', c.penaltyPct, 'number', { hint: 'بين ' + RULES.penalty.min + ' و' + RULES.penalty.max + '٪' }) + inp('special.dailyPenalty', 'مبلغ الغرامة اليومية (د.ع)', sp.dailyPenalty, 'number') +
      inp('overheadPct', 'التحميلات الإدارية ٪', c.overheadPct, 'number', { hint: 'لا تزيد على ' + RULES.overhead.max + '٪' }) + inp('special.perfPct', 'نسبة ضمان التنفيذ ٪', sp.perfPct, 'number', { hint: 'القاعدة ' + RULES.perfBond.pct + '٪' }) +
      inp('special.programDays', 'مدة تقديم منهاج العمل (يوم)', sp.programDays, 'number') + inp('special.minAdvance', 'الحد الأدنى للسلفة (د.ع)', sp.minAdvance, 'number') +
      inp('special.materialAdvancePct', 'نسبة التسليف على المواد ٪', sp.materialAdvancePct, 'number') + inp('special.minInsurance', 'الحد الأدنى للتأمين على المسؤولية عن الغير (د.ع)', sp.minInsurance, 'number') + '</div>' +
      '</div>' +
      '<div class="phase two"><span class="pn">ثانياً</span><b>بيانات ما بعد توقيع العقد</b><span class="reasons">التنفيذ حتى الإغلاق</span></div>' +
      (signed ? planCard(c) + finCard(c) + linkCard(c) + '<div class="card">' +
        '<h2 style="margin-block-start:0">الأرشفة على المنصة</h2><div class="form">' + inp('archiveNo', 'رقم الأرشفة على المنصة', c.archiveNo) + inp('archiveDate', 'تاريخ الأرشفة', c.archiveDate, 'date') + '</div>' +
        '<h2>المباشرة والمدة والمبلغ الحاليان</h2><div class="form">' + startFields(c) +
        calc('المبلغ الحالي (من الملاحق الموقّعة)', money(C.currentAmount(c)) || '—') + calc('المدد المضافة / المدة الحالية', C.addedDuration(c) + ' / ' + C.currentDuration(c) + ' يوماً') +
        calc('تاريخ الإنجاز الحالي', (D(C.completionDate(c, TODAY)) || '—') + (C.stoppedDays(c, TODAY) ? ' (منها ' + C.stoppedDays(c, TODAY) + ' يوم توقف)' : '')) + '</div>' +
        '<h2>الإغلاق</h2><div class="form">' +
        inp('actualSpent', 'المصروف الفعلي (د.ع)', c.actualSpent, 'number', { hint: 'إلزامي للإغلاق' }) + inp('settlement', 'نتيجة التصفية', c.settlement, 'text', { hint: 'إلزامية للإغلاق' }) + '</div></div>'
        : '<div class="card phase-wait">تبدأ بعد توقيع العقد ونفاذه: <b>الأرشفة على المنصة، والمباشرة، والمبلغ والمدة الحاليان من الملاحق، والإغلاق والتصفية</b>، ومعها تبويبات الضمانات والملاحق والمهل.</div>') +
      '<div class="card"><div class="form">' + inp('notes', 'ملاحظات', c.notes, 'textarea', { wide: true }) + '</div>' +
      '<div id="cmsg"></div>' + (locked ? '' : '<div class="row"><button class="btn gold" data-act="saveC">حفظ</button><span class="sp"></span>' + (['listed', 'tender', 'evaluation', 'review', 'pending', 'cancelled'].includes(c.status) ? '<button class="btn danger sm" data-act="delC">حذف الملف</button>' : '') + '</div>') + '</div></div>';
  }
  /* تسلسل العقد في سنته: التالي المقترح، والتنبيه على التكرار والتسلسل الناقص قبله */
  function seqHint(c) {
    const m = C.seqMessages(DB.records, c), r = m.info, use = '<button class="btn sm ghost" data-act="seqUse" data-v="' + r.next + '/' + r.year + '" type="button">استعمل ' + r.next + '/' + r.year + '</button>';
    if (m.errors.length) return '<span style="color:var(--red)">⛔ ' + esc(m.errors[0]) + '</span> ' + use;
    if (m.warnings.length) return '<span style="color:var(--amber, #b26a00)">⚠ ' + esc(m.warnings[0]) + '</span>' + (r.seq ? '' : ' ' + use);
    if (r.seq) return '<span style="color:var(--green)">✓ التسلسل ' + r.seq.n + ' لسنة ' + r.year + ' غير مكرر</span>';
    return 'التسلسل التالي لسنة ' + r.year + ': <b>' + r.next + '</b> ' + use;
  }
  function paintSeq() { const h = $('#seqHint'), f = $('#cform'); if (!h || !f) return; const c = byId(S.cid), v = k => { const i = f.querySelector('[data-k="' + k + '"]'); return i ? i.value : ''; };
    h.innerHTML = seqHint(Object.assign({}, c, { contractNo: v('contractNo'), signDate: v('signDate'), award: Object.assign({}, c.award, { date: v('award.date') || (c.award || {}).date }) })); }
  ACT.seqUse = d => { const i = $('#cform [data-k=contractNo]'); if (!i) return; i.value = d.v; paintSeq(); };
  ACT.saveC = async () => {
    const c = byId(S.cid), f = readForm($('#cform'));
    const next = Object.assign(deep(c), f, { award: Object.assign({}, c.award, f.award), special: Object.assign({}, c.special, f.special) });
    next.afforest = !!next.afforest; C.syncStart(next);
    const v = C.validateContract(next, RULES);
    if (next.fileNo && DB.records.some(r => r.id !== c.id && String(r.fileNo).trim() === String(next.fileNo).trim())) v.errors.push('رقم الاضبارة مستعمل في عقد آخر');
    if (!next.legacy && (String(next.contractNo || '') !== String(c.contractNo || '') || next.signDate !== c.signDate)) { const q = C.seqMessages(DB.records, next); v.errors.push(...q.errors); v.warnings.push(...q.warnings); }
    { const o = c.award || {}, n = next.award || {}; if ((n.letterNo || '') !== (o.letterNo || '') || (n.date || '') !== (o.date || '')) v.errors.push(...awardOrderErrors(next)); }
    if (v.errors.length) { $('#cmsg').innerHTML = msgs(v.errors, v.warnings); if (!String(next.title || '').trim()) { const t = $('#cform [data-k=title]'); t.closest('label').classList.add('need', 'req'); t.scrollIntoView({ block: 'center' }); t.focus(); } return; }
    if (!next.supplierId && next.supplierName) { const p = DB.parties.find(x => x.role === 'supplier' && x.name === next.supplierName.trim()); if (p) { next.supplierId = p.id; next.supplierName = ''; } }   // اسم مطابق لشركة مسجلة: يُربط بسجلها
    if (!next.supplierId && coDoubt($('#cform'), ['supplierName'], $('#cmsg'))) return;
    Object.assign(c, next); touch(c);
    await persist({ action: 'حفظ بيانات العقد', fileNo: c.fileNo });
    draftClear('cform'); render(); if (v.warnings.length) $('#cmsg').innerHTML = msgs([], v.warnings); toast('حُفظ');
  };
  ACT.delC = async () => {
    const c = byId(S.cid); if (!confirm('حذف ملف العقد «' + (c.title || c.fileNo || '') + '» نهائياً؟')) return;
    DB.records = DB.records.filter(r => r.id !== c.id);
    await persist({ action: 'حذف ملف عقد', fileNo: c.fileNo, detail: c.title }); go('contracts', null);
  };

  /* --- معالج نقل الحالة --- */
  /* قبل نقل الحالة: تُحفظ أولاً تعديلات النموذج المفتوح غير المحفوظة (كتاب الإدراج مثلاً)، فلا تُطلب مرة ثانية ولا تضيع */
  async function draftFlush() {
    for (const [f, fn] of [['tdform', 'saveT'], ['cform', 'saveC']]) {
      const form = document.getElementById(f); if (!form || !form.dataset.dcid || !draftSnap(form)) continue;
      await ACT[fn](); if (draftSnap(document.getElementById(f) || form)) { toast('صحّح الحقول المؤشرة ثم احفظ قبل الانتقال'); return true; }
    }
    return false;
  }
  ACT.trans = async d => {
    if (await draftFlush()) return;
    const c = byId(S.cid), to = d.to, st = C.STATUSES[to], fields = C.transitionFields(c.status, to);
    const pre = C.checkTransition(c, to, Object.fromEntries(fields.map(f => [f.key, f.type === 'number' ? '1' : f.type === 'textarea' ? 'x'.repeat(12) : f.type === 'select' ? Object.keys(f.options || {})[0] || 'x' : 'x'])), RULES);
    const W = (c.bids || []).filter(b => C.num(b.rank) === 1 && !b.excluded)[0] || {}, T = c.tender || {}, A = c.award || {};
    /* ما سُجّل في التبويبات يُملأ تلقائياً في نافذة الانتقال فلا يُكتب مرتين */
    const DEF = ({ 'listed>tender': { docDate: T.announceDate, docNo: T.no }, 'tender>evaluation': { openDate: T.openDate, bidsCount: (c.bids || []).length || '' },
      'evaluation>review': { docNo: T.analysisNo, docDate: T.analysisDate, winner: T.winner || W.company },
      'review>pending': { docDate: A.approvalDate, docNo: A.approvalNo, winner: A.approvedTo || T.winner || W.company || '', amount: A.approvedAmount || W.amount || c.amount || '', duration: A.approvedDuration || c.duration || (c.listing || {}).duration || '' },
      'pending>active': { docDate: c.signDate },
      'withdrawn>active': { approval: C.unwithdrawCount(c) ? 'المجلس الوزاري المختص' : 'اللجنة المركزية للمصادقة على الإحالة' } })[c.status + '>' + to] || {};
    const nthNote = to === 'withdrawn' ? '<div class="reasons">سحب العمل للمرة ' + C.nthAr(C.withdrawCount(c) + 1) + '</div>' : c.status === 'withdrawn' && to === 'active' ? '<div class="reasons">إلغاء سحب العمل للمرة ' + C.nthAr(C.unwithdrawCount(c) + 1) + '</div>' : '';
    openDlg('<h3>نقل الحالة: ' + esc(C.STATUSES[c.status].label) + ' ← ' + esc(transLabel(c, to) === st.label ? st.label : transLabel(c, to) + ' — ' + st.label) + '</h3><div class="reasons">الأثر: ' + esc(st.effect) + '</div>' + nthNote +
      (pre.block.length ? msgs(pre.block, [], ['أكمل البيانات المطلوبة في ملف العقد ثم أعد المحاولة']) : '') +
      '<div class="form" id="tform" style="margin-block-start:12px">' + fields.map(f => f.type === 'select' ? selF(f.key, f.label, f.options, '', '— اختر —') : inp(f.key, f.label, DEF[f.key] || (f.type === 'date' ? TODAY : ''), f.type, f.key === 'winner' ? { co: 1 } : f.type === 'textarea' ? { wide: true } : null)).join('') + inp('note', 'ملاحظة', '', 'textarea', { wide: true }) + '</div>' +
      '<div id="tmsg"></div><div class="row"><button class="btn gold" data-act="doTrans" data-to="' + to + '"' + (pre.block.length ? ' disabled' : '') + '>تنفيذ الانتقال</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.doTrans = async d => {
    const c = byId(S.cid), data = readForm($('#tform')), ck = C.checkTransition(c, d.to, data, RULES);
    if (!ck.ok) { $('#tmsg').innerHTML = msgs(ck.block, ck.warn); return; }
    if (coDoubt($('#tform'), ['winner'], $('#tmsg'))) return;
    if (d.to === 'review' || d.to === 'pending') ck.warn = coFlagWarn(data.winner, d.to === 'review' ? 'رفع التوصية بالإحالة عليها' : 'المصادقة على الإحالة عليها').concat(ck.warn);
    if (d.to === 'active') ck.warn = coFlagWarn(supplierName(c), 'توقيع العقد معها').concat(ck.warn);
    if (['evaluation', 'review', 'pending'].includes(d.to) && !c.legacy) ck.warn = ck.warn.concat(MT.issues(c).warn);
    if (ck.warn.length && !$('#tmsg').dataset.warned) { $('#tmsg').dataset.warned = '1'; $('#tmsg').innerHTML = msgs([], ck.warn, ['اضغط «تنفيذ الانتقال» مرة أخرى للمتابعة رغم التنبيه']); return; }
    const from = c.status; C.applyTransition(c, d.to, data, boot.user); touch(c);
    await persist({ action: 'نقل الحالة', fileNo: c.fileNo, detail: C.STATUSES[from].label + ' ← ' + C.STATUSES[d.to].label + (data.docNo ? ' (' + data.docNo + ')' : '') });
    closeDlg(); render(); toast('الحالة الآن: ' + C.STATUSES[d.to].label);
    /* سحب العمل وإلغاؤه: يُفتح نموذج الأمر للطباعة مباشرة بقيم الانتقال */
    const autoF = d.to === 'withdrawn' ? 'withdraw' : from === 'withdrawn' && d.to === 'active' ? 'unwithdraw' : '';
    if (autoF && CD.FORMS[autoF]) { ACT.ltForm({ k: autoF }); const h = $('#dlg h3'); if (h) h.insertAdjacentHTML('afterend', '<div class="msg ok" style="margin-block:6px">سُجّل ' + (autoF === 'withdraw' ? 'سحب العمل' : 'إلغاء سحب العمل') + '. راجع الحقول ثم اضغط «فتح في المخاطبات» لطباعة الأمر الإداري.</div>'); }
  };
  ACT.close = () => closeDlg();

  /* --- المناقصة: الإعلان والغلق والنفاذية والتأمينات الأولية والعطاءات (من الإعلان حتى التوقيع) --- */
  const BID_RESULT = b => b.excluded ? 'غير مستجيب' : C.num(b.rank) === 1 ? 'المرشح الأول' : C.num(b.rank) === 2 ? 'المرشح الثاني' : C.num(b.rank) === 3 ? 'المرشح الثالث' : b.rank ? 'التسلسل ' + b.rank : '—';
  /* --- ما يتوفر في المشروع عند الإدراج: علامة ☑ لكل خيار، والقضاء والناحية والإحداثيات تُكتب بجانبه --- */
  const HAS = [['boq', 'جدول الكميات'], ['drawings', 'المخططات والتصاميم'], ['district', 'القضاء', 'district'], ['subdistrict', 'الناحية', 'subdistrict'], ['coords', 'الإحداثيات', 'coords']];
  const DISTRICTS = ['الرمادي', 'الفلوجة', 'هيت', 'عنه', 'راوه', 'الرمانة', 'القائم', 'حديثة', 'الكرمة', 'الحبانية', 'العامرية', 'الرطبة'];   // أقضية المحافظة كما حددها القسم؛ الناحية تُكتب يدوياً
  const hasOf = (c, k) => { const L = c.listing || {}, h = L.has || {}; return !!(h[k] || (['district', 'subdistrict', 'coords'].includes(k) && String(L[k] || '').trim())); };
  const coordsOf = v => { const m = String(v || '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/٫/g, '.').match(/(-?\d{1,2}(?:\.\d+)?)\s*[,،\s]\s*(-?\d{1,3}(?:\.\d+)?)/); return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? [+m[1], +m[2]] : null; };
  function hasBox(c) {
    const L = c.listing || {}, n = HAS.filter(([k]) => hasOf(c, k)).length;
    return '<div class="hasbox"><div class="hbh"><b>ما يتوفر في المشروع</b><span class="secst' + (n === HAS.length ? ' full' : '') + '">' + n + ' من ' + HAS.length + '</span></div>' +
      HAS.map(([k, l, f]) => '<div class="hrow' + (hasOf(c, k) ? ' on' : '') + '"><label class="chk"><input type="checkbox" data-k="listing.has.' + k + '"' + (hasOf(c, k) ? ' checked' : '') + '><span class="box"></span>' + esc(l) + '</label>' +
        (f === 'district' ? (() => { const v = String(L.district || '').trim(), oth = !!v && !DISTRICTS.includes(v);
            return '<div class="dsel"><select id="distSel"><option value="">— اختر القضاء —</option>' + DISTRICTS.map(d => '<option' + (d === v ? ' selected' : '') + '>' + d + '</option>').join('') + '<option value="__o"' + (oth ? ' selected' : '') + '>أخرى (اكتب الاسم)</option></select>' +
              '<input data-k="listing.district" value="' + esc(v) + '" placeholder="اكتب اسم القضاء"' + (oth ? '' : ' hidden') + '></div>'; })() :
         f === 'subdistrict' ? '<input data-k="listing.subdistrict" value="' + esc(L.subdistrict) + '" placeholder="اسم الناحية">' :
         f === 'coords' ? '<input data-k="listing.coords" value="' + esc(L.coords) + '" placeholder="خط العرض، خط الطول — مثل 33.4258, 43.2994" dir="ltr">' + (coordsOf(L.coords) ? '<button class="btn sm ghost" data-act="mapOpen">الخريطة</button>' : '') : '<span></span>') + '</div>').join('') +
      '</div>';
  }
  ACT.mapOpen = () => { const p = coordsOf(((byId(S.cid) || {}).listing || {}).coords); if (p) window.open('https://www.google.com/maps?q=' + p[0] + ',' + p[1], '_blank'); };
  /* --- قرارات اللجان بصيغة PDF: تُرفع وتُفتح وتُحفظ نسخة منها، وتبقى ظاهرة في التنفيذ حتى الإغلاق --- */
  const FILE_KINDS = [['openMin', 'قرار لجنة فتح العطاءات'], ['analysis', 'قرار لجنة تحليل العطاءات'], ['central', 'قرار اللجنة المركزية للمصادقة على الإحالة']];
  const kb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' م.ب' : Math.max(1, Math.round(n / 1024)) + ' ك.ب';
  function filesRows(c, locked) {
    const F = c.files || {};
    return FILE_KINDS.map(([k, l]) => { const f = F[k];
      return '<div class="frow' + (f ? ' on' : '') + '" data-fk="' + k + '"><span class="fic">' + (f ? '☑' : '☐') + '</span><b>' + esc(l) + '</b>' +
        (MIN_KINDS[k] ? '<button class="btn sm" data-act="minOpen" data-f="' + k + '" title="تملؤه اللجنة على الحاسبة ويُطبع للتوقيع">✎ ملء المحضر</button>' : '') + (f ? '<span class="fmeta"><bdi>' + esc(f.name) + '</bdi> · ' + kb(f.size || 0) + ' · رُفع ' + D(f.date) + '</span><span class="sp"></span><button class="btn sm" data-act="fileOpen" data-f="' + k + '">فتح</button><button class="btn sm ghost" data-act="fileSave" data-f="' + k + '">حفظ نسخة</button>' + (locked ? '' : '<button class="btn sm ghost" data-act="fileUp" data-f="' + k + '">استبدال</button><button class="btn sm danger" data-act="fileDel" data-f="' + k + '">حذف</button>')
          : '<span class="fmeta none">لم يُرفع</span><span class="sp"></span>' + (locked ? '' : '<button class="btn sm gold" data-act="fileUp" data-f="' + k + '">رفع PDF</button>')) + '</div>'; }).join('');
  }
  const filesCard = (c, locked) => '<div class="card" id="filesCard"><h2 style="margin-block-start:0">قرارات اللجان (PDF)</h2><div class="reasons" style="margin-block-end:6px">تُحفظ نسخة من الملف في مجلد بيانات البرنامج، وتبقى في ملف العقد حتى الإغلاق.</div>' + filesRows(c, locked) + '</div>';
  ACT.fileUp = async d => {
    const c = byId(S.cid), lab = FILE_KINDS.find(x => x[0] === d.f)[1], f = await host.attachPick('اختر ' + lab + ' (PDF)'); if (!f) return;
    if (f.error) { toast(f.error); return; }
    const old = (c.files || {})[d.f]; c.files = Object.assign({}, c.files, { [d.f]: f }); touch(c);
    await persist({ action: 'رفع ' + lab, fileNo: c.fileNo, detail: f.name });
    if (old && old.id !== f.id && host.attachDel) host.attachDel(old.id);
    render(); toast('رُفع: ' + lab);
  };
  ACT.fileOpen = async d => { const f = ((byId(S.cid) || {}).files || {})[d.f]; if (!f) return; const e = await host.attachOpen(f.id); if (e) toast('تعذّر فتح الملف: ' + e); };
  ACT.fileSave = async d => { const f = ((byId(S.cid) || {}).files || {})[d.f]; if (!f) return; const p = await host.attachSave(f.id, f.name); if (p && p.missing) toast('الملف غير موجود على هذه الحاسبة (رُفع من حاسبة أخرى)'); else if (p) toast('حُفظ: ' + p); };
  ACT.fileDel = async d => {
    const c = byId(S.cid), f = (c.files || {})[d.f], lab = FILE_KINDS.find(x => x[0] === d.f)[1]; if (!f || !confirm('حذف ' + lab + ' (' + f.name + ')؟')) return;
    c.files = Object.assign({}, c.files); delete c.files[d.f]; touch(c);
    await persist({ action: 'حذف ' + lab, fileNo: c.fileNo, detail: f.name }); if (host.attachDel) host.attachDel(f.id); render();
  };
  /* --- بعد التوقيع: خلاصة ما قبل التوقيع (الإدراج والمناقصة واللجان ومرفقاتها) تظهر في «البيانات» من التنفيذ حتى الإغلاق --- */
  const SIGNED = ['active', 'stopped', 'lagging', 'withdrawn', 'completion', 'terminated', 'prelim', 'final', 'closed'];
  function preSignCard(c) {
    if (c.legacy) return '';
    const L = c.listing || {}, T = c.tender || {}, A = c.award || {}, I = C.tenderInfo(c), B = c.bids || [];
    const f = (l, v) => v ? '<div class="pf"><span>' + esc(l) + '</span><b>' + v + '</b></div>' : '';
    const dn = (no, dt) => [no ? esc(no) : '', dt ? D(dt) : ''].filter(Boolean).join(' في ');
    const p = coordsOf(L.coords);
    return '<details class="card presign" open><summary><h2>الإدراج والمناقصة واللجان</h2><span class="reasons">للاطلاع · التعديل من تبويب «الإدراج والمناقصة»</span><span class="sp"></span><button class="btn sm ghost" data-act="tab" data-tab="tender">تعديل</button></summary>' +
      '<div class="pgrid">' +
      f('جهة الإدراج', esc(C.listingSource(c))) + f('كتاب الإدراج', dn(L.docNo, L.docDate)) + f('التخصيص', esc(c.funding || '')) + f('المبلغ المخصص', L.allocation ? money(L.allocation) : '') + f(durLabel(c), L.duration ? esc(L.duration) + ' يوم' : '') +
      f('القضاء', esc(L.district || '')) + f('الناحية', esc(L.subdistrict || '')) + f('الإحداثيات', L.coords ? '<span dir="ltr">' + esc(L.coords) + '</span>' + (p ? ' <button class="btn sm ghost" data-act="mapOpen">الخريطة</button>' : '') : '') +
      f('رقم المناقصة', esc(T.no || A.tenderNo || '')) + f('الإعلان ← الغلق', [T.announceDate ? D(T.announceDate) : '', T.closeDate ? D(T.closeDate) : ''].filter(Boolean).join(' ← ')) + f('نفاذية العطاءات', I.validityEnd ? 'حتى ' + D(I.validityEnd) : '') +
      f('الكلفة التخمينية', T.estimate ? money(T.estimate) : '') + f('فتح العطاءات', T.openDate ? D(T.openDate) + (B.length ? ' · ' + B.length + ' عطاءات' : '') : B.length ? B.length + ' عطاءات' : '') +
      f('محضر التحليل', dn(T.analysisNo, T.analysisDate)) + f('المرشح الأول', esc(T.winner || '')) +
      f('قرار اللجنة المركزية', dn(A.approvalNo, A.approvalDate)) + (A.auditNo || A.auditDate ? f('تدقيق ديوان الرقابة المالية', dn(A.auditNo, A.auditDate)) : '') + f('المصادق عليه', [A.approvedTo ? esc(A.approvedTo) : '', A.approvedAmount ? money(A.approvedAmount) : '', A.approvedDuration ? A.approvedDuration + ' يوماً' : ''].filter(Boolean).join(' · ')) +
      f('كتاب الإحالة', dn(A.letterNo, A.date)) + '</div>' +
      '<div class="pchk">' + HAS.map(([k, l]) => '<span class="' + (hasOf(c, k) ? 'on' : '') + '">' + (hasOf(c, k) ? '☑ ' : '☐ ') + esc(l) + '</span>').join('') + '</div>' +
      filesRows(c, C.isLocked(c)) + '</details>';
  }
  /* القسم الذي فتحه الموظف أو طواه يبقى كذلك بعد الحفظ */
  document.addEventListener('click', e => { const sm = e.target.closest && e.target.closest('details.sec > summary'), d = sm && sm.parentElement; if (d && d.dataset.sec && S.cid) (S.secOpen = S.secOpen || {})[S.cid + ':' + d.dataset.sec] = !d.open; });
  /* أسلوب التعاقد (م6 وم7 من تعليمات 1/2025): حقول كل أسلوب، ونصه ومبرراته وخطواته، وما يُدقَّق فيه */
  const MT = window.Methods;
  const MT_F = { qualified: ['عدد المؤهلين للإجراء أو المرحلة الثانية', 'number'], qualDate: ['تاريخ قرار لجنة التأهيل', 'date'], invited: ['عدد الجهات المدعوة', 'number'],
    approvalRef: ['الموافقة (رقمها وتاريخها وجهتها)', 'text'], winners: ['عدد الفائزين', 'number'], prize: ['مقدار المكافآت (د.ع)', 'number'],
    fwStart: ['بداية الاتفاقية', 'date'], fwEnd: ['نهايتها (مع التجديد)', 'date'], fwRenewed: ['عدد مرات التجديد', 'number'] };
  const methodKeys = c => { const d = MT.M[c.method || 'open'] || MT.M.open; return d.fields.map(k => 'procure.' + k); };
  function methodPanel(c) {
    const k = c.method || 'open', d = MT.M[k] || MT.M.open, P = c.procure || {};
    const fld = d.fields.map(f => f === 'reason' ? selF('procure.reason', k === 'framework' ? 'الحالة (م7/أولاً)' : 'المبرر', Object.fromEntries(Object.entries(d.reasons).map(([x, t]) => [x, '(' + MT.AR_L[x] + ') ' + t])), P.reason, '— حدّد —', { wide: true })
      : f === 'fwKind' ? selF('procure.fwKind', 'نوع الاتفاقية', MT.FW_KIND, P.fwKind, '— حدّد —')
      : f === 'fwMethod' ? selF('procure.fwMethod', 'أسلوب تنفيذ الاتفاق (من م6)', Object.fromEntries(['open', 'limited', 'two_stage', 'direct_inv', 'single'].map(x => [x, MT.LABELS[x]])), P.fwMethod, '— حدّد —')
      : inp('procure.' + f, MT_F[f][0], P[f], MT_F[f][1])).join('');
    const iss = MT.issues(c).warn;
    return '<div class="reasons" style="margin-block:6px"><b>' + esc(d.ref ? d.ref + ' — ' + MT.SRC : 'سجلات سابقة') + ':</b> ' + esc(d.text) + (k !== 'open' && !d.legacy ? ' ' + esc(MT.CHOOSE) : '') + '</div>' +
      (d.steps.length ? '<ol class="reasons" style="margin:4px 0;padding-inline-start:22px">' + d.steps.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol>' : '') +
      (fld ? '<div class="form">' + fld + '</div>' : '') + (iss.length ? msgs([], iss) : '') +
      (c.framework === '2014' ? '<div class="reasons">العقد يحكمه إطار تعليمات 2/2014، والشروط أعلاه من تعليمات 1/2025 للاسترشاد.</div>' : '');
  }
  document.addEventListener('change', e => { if (e.target && e.target.id === 'mtSel' && S.cid) { const c = byId(S.cid); if (c) $('#mtBody').innerHTML = methodPanel(Object.assign({}, c, { method: e.target.value })); } });
  function tabTender(c, locked) {
    const T = c.tender || {}, I = C.tenderInfo(c), aw = c.award || {}, r = RULES.bidBond || C.RULES_DEFAULT.bidBond, B = (c.bids || []).slice().sort((a, b) => (C.num(a.rank) || 99) - (C.num(b.rank) || 99));
    const est = I.est;
    const L = c.listing || {}, oth = L.source === 'other';
    /* الأقسام تُطوى حسب المرحلة: يظهر مفتوحاً ما يُعمل عليه الآن فقط، والقسم المطوي يبيّن هل اكتمل */
    const pre = C.isPreAward(c), stOpen = { list: ['listed'], mt: ['listed', 'tender'], ann: ['listed', 'tender'], an: ['tender', 'evaluation', 'review'] };
    const filled = ks => ks.filter(k => { const v = getK(c, k); return v != null && String(v).trim() !== ''; }).length;
    const sec = (id, title, ks, body, first) => { const n = filled(ks), mem = (S.secOpen || {})[c.id + ':' + id], op = mem != null ? mem : !pre || stOpen[id].includes(c.status);
      return '<details class="sec" data-sec="' + id + '"' + (op ? ' open' : '') + '><summary><h2' + (first ? ' style="margin-block-start:0"' : '') + '>' + title + '</h2><span class="secst' + (n === ks.length ? ' full' : '') + '">' + (n === ks.length ? '✓ مكتمل' : n + ' من ' + ks.length) + '</span></summary>' + body + '</details>'; };
    return '<div class="card" id="tdform">' +
      '<div class="reasons" style="margin-block-end:8px">يبدأ خط سير العقد بكتاب إدراج المشروع، ثم الإعلان. بطاقة «الخطوة التالية» أعلاه تبيّن الناقص والكتاب الذي يُطبع وزر الانتقال. القسم المطوي يُفتح بالنقر على عنوانه.</div>' +
      sec('list', 'الإدراج', ['title', 'listing.source', 'listing.docNo', 'listing.docDate', 'funding', 'listing.allocation', 'listing.duration'], '<div class="form">' +
      inp('title', 'اسم المشروع (كما في كتاب الإدراج)', c.title, 'text', { wide: true }) +
      '<label>جهة الإدراج<select data-k="listing.source" id="lsSrc">' + sel(C.LISTING_SOURCES, L.source, '— حدّد —') + '</select></label>' +
      '<label id="lsOther"' + (oth ? '' : ' hidden') + '>اسم الجهة (يُكتب يدوياً)<input data-k="listing.sourceOther" value="' + esc(L.sourceOther) + '" placeholder="مثل: مجلس المحافظة / وزارة المالية"></label>' +
      inp('listing.docNo', 'رقم كتاب الإدراج', L.docNo) + inp('listing.docDate', 'تاريخه', L.docDate, 'date') +
      inp('funding', 'التخصيص (الخطة أو مصدر التمويل)', c.funding, 'text', { hint: 'مثل: تنمية الأقاليم 2026 — يُكتب في إعلان المناقصة' }) + inp('listing.allocation', 'المبلغ المخصص (د.ع)', L.allocation, 'number') +
      inp('listing.duration', durLabel(c) + ' (يوم تقويمي)', L.duration, 'number', { hint: 'تُكتب في إعلان المناقصة، وتُقترح مدةً للإحالة والعقد' }) +
      inp('listing.subject', 'موضوع الكتاب أو ملاحظات', L.subject, 'textarea', { wide: true }) + '</div>' + hasBox(c), 1) +
      sec('mt', 'أسلوب التعاقد: ' + esc(C.METHODS[c.method || 'open'] || ''), ['method'].concat(methodKeys(c)), '<div class="form"><label>أسلوب التعاقد<select data-k="method" id="mtSel">' + sel(MT.LABELS, c.method || 'open') + '</select></label></div><div id="mtBody">' + methodPanel(c) + '</div>') +
      sec('ann', 'الإعلان والغلق والنفاذية', ['tender.no', 'tender.announceDate', 'tender.closeDate', 'tender.validityDays', 'tender.estimate', 'tender.bondAmount'], '<div class="form">' +
      inp('tender.no', 'رقم المناقصة', T.no) + inp('tender.announceDate', 'تاريخ الإعلان', T.announceDate, 'date') + inp('tender.closeDate', 'تاريخ الغلق', T.closeDate, 'date') +
      inp('tender.validityDays', 'نفاذية العطاء (يوم من الغلق)', T.validityDays, 'number') + calc('نهاية نفاذية العطاءات', D(I.validityEnd) || '—') +
      inp('tender.estimate', 'الكلفة التخمينية (د.ع)', T.estimate, 'number') +
      inp('tender.bondAmount', 'مبلغ التأمينات الأولية المطلوب (د.ع)', T.bondAmount, 'number', { hint: est ? 'بين ' + r.min + '٪ و' + r.max + '٪: ' + money(est * r.min / 100) + ' – ' + money(est * r.max / 100) : 'بين ' + r.min + '٪ و' + r.max + '٪ من الكلفة التخمينية' }) +
      calc('نسبة التأمينات من الكلفة', I.bondPct != null ? '<b style="color:' + (I.bondPct < r.min || I.bondPct > r.max ? 'var(--red)' : 'inherit') + '">' + I.bondPct.toFixed(2) + '٪</b>' : '—') + '</div>') +
      sec('an', 'الفتح والتحليل وقرار اللجنة المركزية', ['tender.openDate', 'tender.analysisNo', 'tender.analysisDate', 'tender.winner', 'award.approvalDate', 'award.approvedTo', 'award.auditDate'], '<div class="form">' +
      inp('tender.openDate', 'تاريخ فتح العطاءات', T.openDate, 'date') + inp('tender.analysisNo', 'رقم محضر لجنة التحليل', T.analysisNo) + inp('tender.analysisDate', 'تاريخه', T.analysisDate, 'date') + inp('tender.winner', 'المرشح الأول (التوصية)', T.winner, 'text', { co: 1 }) +
      inp('award.approvalDate', 'تاريخ قرار اللجنة المركزية للمصادقة على الإحالة', aw.approvalDate, 'date', { hint: 'إلزامي قبل كتاب الإحالة' }) + inp('award.approvalNo', 'رقم القرار أو الكتاب المبلِّغ به', aw.approvalNo) + inp('award.auditNo', 'كتاب ديوان الرقابة المالية بإكمال تدقيق الوثائق وإجراءات التعاقد', aw.auditNo, 'text', { hint: 'قرار مجلس الوزراء 398/2026: يُذكر في ديباجة كتاب الإحالة إذا زاد مبلغها على مليار دينار' }) + inp('award.auditDate', 'تاريخه', aw.auditDate, 'date') + inp('award.approvedTo', 'الشركة المصادق عليها', aw.approvedTo, 'text', { co: 1 }) + inp('award.approvedAmount', 'مبلغ الإحالة المصادق (د.ع)', aw.approvedAmount, 'number') + inp('award.approvedDuration', 'المدة المصادقة (يوم)', aw.approvedDuration, 'number') + calc('مهلة كتاب الإحالة', aw.approvalDate ? 'خلال ' + ((RULES.awardLetter || {}).days || 7) + ' أيام عمل من القرار' : 'بعد قرار اللجنة') +
      inp('award.warnDate', 'تاريخ إنذار الفائز بالتوقيع', aw.warnDate, 'date', { hint: 'بعده ' + ((RULES.signWarn || {}).days || 15) + ' يوماً، ثم يُعد ناكلاً' }) + '</div>') +
      '<div id="tmsg"></div>' + (locked ? '' : '<div class="row"><button class="btn gold" data-act="saveT">حفظ</button></div>') + '</div>' +
      cmteCard(c, locked) + filesCard(c, locked) +
      '<div class="card" id="bidsCard"><div class="row"><h2 style="margin:0">العطاءات المقدمة والتأمينات الأولية</h2><span class="sp"></span>' + (locked ? '' : '<button class="btn gold sm" data-act="bidForm">＋ عطاء</button>') + '</div>' +
      '<div class="tw" style="margin-block-start:8px"><table class="t"><thead><tr><th class="n">ت</th><th>مقدم العطاء</th><th>مبلغ العطاء</th><th>الانحراف عن التخمينية</th><th>التأمينات الأولية</th><th>نافذة لغاية</th><th>الفحص</th><th>النتيجة</th><th>الإعادة</th><th></th></tr></thead><tbody>' +
      (B.map((b, i) => { const iss = C.bidBondIssues(c, b, RULES), dv = est && C.num(b.amount) ? (C.num(b.amount) - est) / est * 100 : null;
        return '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(b.company) + coFlagChip(b.company) + '</td><td class="m">' + money(b.amount) + '</td><td class="n">' + (dv == null ? '—' : '<span' + (Math.abs(dv) > 20 ? ' style="color:var(--red);font-weight:700"' : '') + '>' + dv.toFixed(1) + '٪</span>') + '</td><td class="m">' + money(b.bondAmount) + '<div class="reasons">' + esc([C.GUARANTEE_FORMS[b.bondForm] || '', b.bondBank || ''].filter(Boolean).join(' / ')) + '</div></td><td>' + D(b.bondExpiry) + '</td>' +
          '<td>' + (iss.length ? '<span style="color:var(--red)">' + esc(iss.join('؛ ')) + '</span>' : b.bondAmount || b.bondExpiry ? '<span style="color:var(--green)">مطابقة</span>' : '—') + '</td><td>' + esc(BID_RESULT(b)) + (b.note ? '<div class="reasons">' + esc(b.note) + '</div>' : '') + '</td><td>' + (b.returnDate ? D(b.returnDate) : '—') + '</td>' +
          '<td class="n">' + (locked ? '' : '<button class="btn sm ghost" data-act="bidForm" data-id="' + b.id + '">تعديل</button>') + '</td></tr>'; }).join('') ||
       '<tr><td colspan="10" class="empty">لا عطاءات مسجلة. تُسجَّل بعد الفتح، وتُفحص تأميناتها (' + r.min + '–' + r.max + '٪ ونفاذها حتى نهاية نفاذية العطاء).</td></tr>') + '</tbody></table></div>' +
      '<div class="reasons" style="margin-block-start:6px">' + esc(C.refOf(RULES, 'bidBond', c.framework)) + ' · ' + esc(C.refOf(RULES, 'bidReturn', c.framework)) + '</div></div>';
  }

  /* ---------------- شاشة اللجنة: محضرا لجنة الفتح ولجنة التحليل يُملآن على الحاسبة ----------------
     لوحة إدخال (العطاءات والأعضاء والتواريخ) ومعاينة حية للمحضر بصفحة A4 تُطبع لتوقيع اللجنة، ثم يُرفع المحضر الموقّع PDF.
     الحفظ يكتب في ملف المناقصة نفسه: العطاءات (c.bids)، وتاريخ الفتح أو التحليل، والفائز، وقيم المحضر (c.doc.forms) */
  const MIN_KINDS = { openMin: 'محضر لجنة فتح العطاءات', analysis: 'محضر لجنة تحليل العطاءات' };
  const MIN_F = { openMin: ['tenderNo', 'openDate', 'hour', 'orderNo', 'orderDate', 'members', 'notes'], analysis: ['tenderNo', 'meetDate', 'orderNo', 'orderDate', 'members', 'recommendation', 'notes'] };
  const BID_KEEP = ['id', 'company', 'amount', 'bondAmount', 'bondForm', 'bondBank', 'bondExpiry', 'rep', 'sealed', 'openNote', 'corrAmount', 'qLegal', 'qFin', 'qTech', 'excluded', 'rank', 'note'];
  function minDraft(c, k) {
    if (S.min && S.min.cid === c.id && S.min.k === k) return S.min;
    if (minUsesDraft(k)) return (S.min = cmDraftOf(c, k));
    const fs = ((c.doc || {}).forms || {}), saved = fs[k] || {}, T = c.tender || {}, f = {};
    MIN_F[k].forEach(x => { f[x] = saved[x] != null ? saved[x] : ''; });
    if (!f.tenderNo) f.tenderNo = T.no || ''; if (k === 'openMin' && !f.openDate) f.openDate = T.openDate || ''; if (k === 'analysis' && !f.meetDate) f.meetDate = T.analysisDate || '';
    const com = fs.committees || {}; if (!f.orderNo) f.orderNo = com.no || ''; if (!f.orderDate) f.orderDate = com.date || '';
    if (!f.members) f.members = (k === 'openMin' ? com.openMembers : com.anaMembers) || '';
    const bids = (c.bids || []).map(b => { const o = Object.assign({}, b); if (k === 'analysis') QK.forEach(q => { if (o[q] == null) o[q] = !o.excluded; }); return o; });
    return (S.min = { cid: c.id, k, f, bids, dirty: false });
  }
  const QK = ['qLegal', 'qFin', 'qTech'];
  function minRec(c, M) { return Object.assign({}, c, { bids: M.bids.map(b => Object.assign({ bondAmount: '' }, b)), tender: Object.assign({}, c.tender, M.k === 'openMin' ? { openDate: M.f.openDate } : { analysisDate: M.f.meetDate }) }); }
  function minLetter(c, M) { const x = docCtx(c), L = CD.formLetter(M.k, minRec(c, M), { party: x.party, partner: x.partner, doc: RULES.contractDoc || {} }, M.f);
    if (!String(M.f.members || '').trim()) Object.assign(L, { sign: { name: '', title: 'رئيس اللجنة' }, signers: [{ name: '', title: 'عضواً' }, { name: '', title: 'عضواً' }] });   // تواقيع اللجنة فارغة لتُكتب باليد
    return L; }
  function viewCommittee() {
    const c = byId(S.cid); if (!c || !MIN_KINDS[S.minK]) { S.view = 'contract'; return viewContract(); }
    const M = minDraft(c, S.minK), A = M.k === 'analysis', T = c.tender || {}, I = C.tenderInfo(c), est = C.num(T.estimate), lock = C.isLocked(c) || minReadOnly(c, S.minK);
    const fi = (k, l, t, o) => '<label' + (o && o.wide ? ' class="wide"' : '') + '>' + l + (t === 'textarea' ? '<textarea data-mf="' + k + '" rows="' + ((o && o.rows) || 3) + '">' + esc(M.f[k]) + '</textarea>' : '<input data-mf="' + k + '" type="' + (t || 'text') + '" value="' + esc(M.f[k]) + '">') + (o && o.hint ? '<span class="hint">' + esc(o.hint) + '</span>' : '') + '</label>';
    const ci = (i, k, t, w) => '<input data-mb="' + i + '.' + k + '" type="' + (t || 'text') + '" value="' + esc(M.bids[i][k] == null ? '' : M.bids[i][k]) + '"' + (w ? ' style="inline-size:' + w + '"' : '') + (k === 'company' ? ' data-co="1" autocomplete="off" placeholder="اسم مقدم العطاء (الشركة)"' : '') + '>' + (k === 'company' ? '<div class="sugg" hidden></div>' : '');
    const cb = (i, k) => '<input type="checkbox" data-mb="' + i + '.' + k + '"' + (M.bids[i][k] !== false ? ' checked' : '') + '>';
    const head = A ? '<th class="n">ت</th><th>مقدم العطاء</th><th>المبلغ المقروء</th><th>بعد التدقيق الحسابي</th><th>الانحراف</th><th>التأمينات</th><th title="الأهلية القانونية">قانونية</th><th title="الكفاءة المالية">مالية</th><th title="الخبرة الفنية والأعمال المماثلة">فنية</th><th>مستبعد</th><th class="n">التسلسل</th><th>سبب الاستبعاد / ملاحظة</th>'
      : '<th class="n">ت</th><th>مقدم العطاء</th><th>مبلغ العطاء (د.ع)</th><th>التأمينات (د.ع)</th><th>شكلها</th><th>المصرف</th><th>نافذة لغاية</th><th>الحاضر عن الشركة</th><th title="الظرف مختوم ومغلق">مختوم</th><th>ملاحظة</th><th></th>';
    const rows = M.bids.map((b, i) => { const amt = C.num(b.corrAmount) || C.num(b.amount), dv = est && amt ? (amt - est) / est * 100 : null, iss = C.bidBondIssues(c, Object.assign({ bondAmount: '' }, b), RULES);
      return '<tr><td class="n">' + (i + 1) + '</td>' + (A
        ? '<td>' + esc(b.company) + '</td><td class="m">' + money(b.amount) + '</td><td>' + ci(i, 'corrAmount', 'number', '7.5em') + '</td><td class="n">' + (dv == null ? '—' : dv.toFixed(2) + '٪') + '</td><td>' + (iss.length ? '<span style="color:var(--red)" title="' + esc(iss.join('؛ ')) + '">غير مطابقة</span>' : '<span style="color:var(--green)">مطابقة</span>') + '</td>' +
          QK.map(q => '<td class="n">' + cb(i, q) + '</td>').join('') + '<td class="n"><input type="checkbox" data-mb="' + i + '.excluded"' + (b.excluded ? ' checked' : '') + '></td><td>' + ci(i, 'rank', 'number', '3em') + '</td><td>' + ci(i, 'note', 'text', '8em') + '</td>'
        : '<td class="cocell">' + ci(i, 'company', 'text', '14em') + '</td><td>' + ci(i, 'amount', 'number', '9.5em') + '</td><td>' + ci(i, 'bondAmount', 'number', '8em') + '</td><td><select data-mb="' + i + '.bondForm">' + sel(C.GUARANTEE_FORMS, b.bondForm || 'lg') + '</select></td><td>' + ci(i, 'bondBank', 'text', '8em') + '</td><td>' + ci(i, 'bondExpiry', 'date') + '</td><td>' + ci(i, 'rep', 'text', '9em') + '</td><td class="n">' + cb(i, 'sealed') + '</td><td>' + ci(i, 'openNote', 'text', '9em') + '</td><td class="n">' + (lock ? '' : '<button class="btn sm ghost" data-act="minDel" data-i="' + i + '" title="حذف الصف">✕</button>') + '</td>') + '</tr>'; }).join('');
    return '<div class="mnwrap"><div class="card mnin" id="minIn"><div class="row">' + (CMROLE ? '<button class="btn ghost sm" data-act="cmHome">رجوع إلى مناقصاتي</button>' : '<button class="btn ghost sm" data-act="minBack">' + (S.minReview ? 'رجوع إلى ملف المناقصة (معاينة ما سلّمته اللجنة)' : 'رجوع إلى ملف المناقصة') + '</button>') + '<span class="sp"></span><b>' + esc(MIN_KINDS[M.k]) + '</b></div>' +
      '<div class="reasons" style="margin-block:6px">' + esc(c.title || '') + (T.no ? ' · مناقصة ' + esc(T.no) : '') + (est ? ' · الكلفة التخمينية ' + money(est) : '') + (I.validityEnd ? ' · نفاذية العطاءات حتى ' + D(I.validityEnd) : '') + '</div>' +
      '<div class="form">' + fi('tenderNo', 'رقم المناقصة') + (A ? fi('meetDate', 'تاريخ اجتماع اللجنة', 'date') : fi('openDate', 'تاريخ الفتح', 'date', { hint: T.closeDate ? 'الغلق ' + C.fmtAr(T.closeDate) : '' }) + fi('hour', 'الساعة', 'text', { hint: 'فارغ = التاسعة صباحاً' })) +
      fi('orderNo', 'رقم أمر تشكيل اللجنة') + fi('orderDate', 'تاريخه', 'date') + fi('members', 'أعضاء اللجنة: سطر لكل عضو «الاسم / العنوان الوظيفي»، الأول رئيس اللجنة', 'textarea', { wide: true, rows: 4 }) + '</div>' +
      '<h3 style="margin-block:12px 6px">' + (A ? 'التدقيق والتحليل' : 'العطاءات المفتوحة') + ' (' + M.bids.length + ')</h3>' +
      (A && !M.bids.length ? '<div class="msg warn">لا عطاءات: تُسجَّل أولاً في محضر لجنة الفتح.</div>' : '') +
      (A ? '<div class="tw mnt"><table class="t"><thead><tr>' + head + '</tr></thead><tbody>' + (rows || '<tr><td colspan="12" class="empty">—</td></tr>') + '</tbody></table></div>'
        : '<div class="mncards">' + (M.bids.map((b, i) => { const lb = (l, h) => '<label>' + l + h + '</label>';
          return '<div class="mncard"><div class="mnh"><span class="gn">' + (i + 1) + '</span>' + lb('', ci(i, 'company', 'text')) + (lock ? '' : '<button class="btn sm ghost" data-act="minDel" data-i="' + i + '" title="حذف العطاء">✕</button>') + '</div><div class="mng">' +
            lb('مبلغ العطاء (د.ع)', ci(i, 'amount', 'number')) + lb('التأمينات الأولية (د.ع)', ci(i, 'bondAmount', 'number')) + lb('شكلها', '<select data-mb="' + i + '.bondForm">' + sel(C.GUARANTEE_FORMS, b.bondForm || 'lg') + '</select>') +
            lb('المصرف', ci(i, 'bondBank')) + lb('نافذة لغاية', ci(i, 'bondExpiry', 'date')) + lb('الحاضر عن الشركة', ci(i, 'rep')) + lb('ملاحظة', ci(i, 'openNote')) +
            '<label class="chk">' + cb(i, 'sealed') + '<span class="box"></span> الظرف مختوم ومغلق</label></div></div>'; }).join('') || '<div class="empty">أضف العطاءات بالترتيب الذي فُتحت به</div>') + '</div>') +
      '<div class="row" style="margin-block-start:6px">' + (lock ? '' : A ? '<button class="btn sm" data-act="minRank" title="يستبعد من لم يستوفِ التأهيل أو تأميناته غير مطابقة، ويرتب الباقي من الأوطأ">ترتيب تلقائي حسب المبلغ</button>' : '<button class="btn sm gold" data-act="minAdd">＋ عطاء</button>') + '</div>' +
      '<div class="form" style="margin-block-start:10px">' + (A ? fi('recommendation', 'التوصية (فارغ = الإحالة على المرشح الأول)', 'textarea', { wide: true }) : '') + fi('notes', 'ملاحظات اللجنة', 'textarea', { wide: true }) + '</div>' +
      cmBanner(c, S.minK) +
      '<div id="minMsg"></div><div class="row" style="margin-block-start:10px">' + (lock ? '' : CMROLE ? '<button class="btn" data-act="minSave">حفظ المسودة</button><button class="btn gold" data-act="cmSubmit">تسليم المحضر لقسم العقود</button>' : '<button class="btn gold" data-act="minSave">حفظ المحضر</button>') +
      '<button class="btn" data-act="minPrint">طباعة للتوقيع</button><button class="btn" data-act="minPdf">PDF</button>' + (CMROLE || S.minReview ? '</div>' : '<span class="sp"></span><button class="btn ghost sm" data-act="minIssue" title="يحفظ ثم يفتح المحضر في نافذة المخاطبات برقم وترويسة رسميين">إصدار في المخاطبات</button></div>') +
      (CMROLE ? '<div class="reasons" style="margin-block-start:8px">يُحفظ ما تكتبه مسودةً باسمك، ولا يصل إلى ملف المناقصة إلا بعد تسليمه واعتماده من قسم العقود. اطبع المحضر للتوقيع قبل التسليم أو بعده.</div></div>' : '<div class="reasons" style="margin-block-start:8px">بعد توقيع اللجنة: ارفع المحضر الموقّع PDF من «قرارات اللجان» في تبويب المناقصة.</div></div>') +
      '<div class="mnprev"><div id="minPrev"></div></div></div>';
  }
  function paintMin() {
    const box = $('#minPrev'), c = byId(S.cid); if (!box || !c || !S.min) return;
    box.innerHTML = CD.letterHtml(minLetter(c, S.min), { head: window.CtLH ? '<div class="mn-head img"><img alt="" src="' + CtLH.org + '"><img alt="" src="' + CtLH.logo + '"><div class="mn-no">العدد: <br>التاريخ:      /     /</div></div>' : '' });
  }
  AFTER.committee = () => paintMin();
  ACT.minOpen = d => { const c = byId(S.cid); if (!c) return; if (!(S.min && S.min.cid === c.id && S.min.k === d.f)) S.min = null; S.minK = d.f; S.view = 'committee'; render(); $('#main').scrollTop = 0; };
  ACT.minBack = () => { if (S.min && S.min.dirty && !S.minReview && !confirm('لم يُحفظ المحضر. الرجوع دون حفظ؟')) return; S.min = null; S.minReview = null; S.view = 'contract'; S.tab = 'tender'; render(); };
  ACT.minAdd = () => { const c = byId(S.cid); S.min.bids.push({ id: C.uid(), bondForm: 'lg', bondAmount: (c.tender || {}).bondAmount || '', sealed: true }); S.min.dirty = true; render(); const r = document.querySelectorAll('[data-mb$=".company"]'); if (r.length) r[r.length - 1].focus(); };
  ACT.minDel = d => { const b = S.min.bids[+d.i]; if (b && b.company && !confirm('حذف عطاء ' + b.company + '؟')) return; S.min.bids.splice(+d.i, 1); S.min.dirty = true; render(); };
  ACT.minRank = () => {
    const c = byId(S.cid), B = S.min.bids;
    B.forEach(b => { const bad = QK.some(q => b[q] === false) || C.bidBondIssues(c, Object.assign({ bondAmount: '' }, b), RULES).length > 0; b.excluded = bad; if (bad) b.rank = ''; });
    B.filter(b => !b.excluded).sort((a, b) => (C.num(a.corrAmount) || C.num(a.amount) || 9e18) - (C.num(b.corrAmount) || C.num(b.amount) || 9e18)).forEach((b, i) => { b.rank = i + 1; });
    S.min.dirty = true; render(); toast('رُتّبت العطاءات المستجيبة من الأوطأ');
  };
  function minInput(el) {
    const M = S.min; if (!M) return;
    if (el.dataset.mf) M.f[el.dataset.mf] = el.value;
    else { const [i, k] = el.dataset.mb.split('.'), b = M.bids[+i]; if (!b) return;
      b[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? '' : C.num(el.value)) : el.value;
      if (k === 'excluded' && el.checked) { b.rank = ''; const r = document.querySelector('[data-mb="' + i + '.rank"]'); if (r) r.value = ''; } }
    M.dirty = true; clearTimeout(paintMin.h); paintMin.h = setTimeout(paintMin, 200);
  }
  function minCheck(c, M) {
    const e = [], w = [], T = c.tender || {};
    M.bids.forEach((b, i) => { if (!String(b.company || '').trim()) e.push('العطاء ' + (i + 1) + ': اسم مقدم العطاء مطلوب'); });
    if (M.k === 'openMin') { if (M.f.openDate && T.closeDate && M.f.openDate < T.closeDate) e.push('تاريخ الفتح أقدم من تاريخ الغلق ' + D(T.closeDate));
      M.bids.forEach(b => { if (b.company && !C.num(b.amount)) w.push(b.company + ': لم يُكتب مبلغ العطاء'); }); }
    else { if (M.f.meetDate && T.openDate && M.f.meetDate < T.openDate) e.push('تاريخ اجتماع لجنة التحليل أقدم من تاريخ الفتح ' + D(T.openDate));
      const r1 = M.bids.filter(b => C.num(b.rank) === 1 && !b.excluded); if (r1.length > 1) e.push('أكثر من عطاء بالتسلسل 1');
      if (M.bids.length && !r1.length) w.push('لم يُحدَّد المرشح الأول (التسلسل 1)'); }
    if (!String(M.f.members || '').trim()) w.push('لم تُكتب أسماء أعضاء اللجنة: تُطبع نقاطاً للتوقيع');
    return { e, w };
  }
  function minCommit(c, M) {
    const T = c.tender || {}, old = {}; (c.bids || []).forEach(b => { old[b.id] = b; });
    c.bids = M.bids.map(b => { const o = Object.assign({}, old[b.id] || {}); BID_KEEP.forEach(k => { if (b[k] !== undefined) o[k] = b[k]; }); o.company = String(o.company || '').trim(); return o; });
    c.tender = Object.assign({}, c.tender, M.k === 'openMin' ? { openDate: M.f.openDate || T.openDate || '', bidsCount: c.bids.length } : { analysisDate: M.f.meetDate || T.analysisDate || '' });
    if (M.k === 'analysis') { const W = c.bids.find(b => C.num(b.rank) === 1 && !b.excluded); if (W) { c.tender.winner = W.company; if (!c.supplierId && !c.supplierName) c.supplierName = W.company; if (!c.amount) c.amount = C.num(W.corrAmount) || W.amount || ''; } }
    c.doc = Object.assign({}, c.doc); c.doc.forms = Object.assign({}, c.doc.forms, { [M.k]: Object.assign({}, (c.doc.forms || {})[M.k], M.f) });
    touch(c);
  }
  ACT.minSave = async () => {
    if (CMROLE) return cmSave('save');
    const c = byId(S.cid), M = S.min, { e, w } = minCheck(c, M);
    if (e.length) { $('#minMsg').innerHTML = msgs(e); return false; }
    minCommit(c, M); await persist({ action: 'حفظ ' + MIN_KINDS[M.k], fileNo: c.fileNo, detail: c.bids.length + ' عطاء' });
    S.min = null; render(); $('#minMsg').innerHTML = w.length ? msgs([], w) : ''; toast('حُفظ ' + MIN_KINDS[M.k]); return true;
  };
  async function minPrintMode(fn) {
    clearTimeout(paintMin.h); paintMin();   // آخر ما كُتب قبل الطباعة
    const st = document.createElement('style'); st.textContent = '@page { size: A4 landscape; margin: 0; }'; document.head.appendChild(st); document.body.classList.add('printmin');   // محضرا اللجنتين بالعرض لكثرة الأعمدة
    try { return await fn(); } finally { document.body.classList.remove('printmin'); st.remove(); }
  }
  ACT.minPrint = () => minPrintMode(() => host.print());
  ACT.minPdf = async () => { const c = byId(S.cid), p = await minPrintMode(() => host.pdf(MIN_KINDS[S.minK] + ' ' + String((S.min && S.min.f.tenderNo) || c.title || '').replace(/\//g, '-'), { portrait: true })); if (p) toast('حُفظ: ' + p); };
  ACT.minIssue = async () => {
    const k = S.minK; if (S.min && S.min.dirty && !C.isLocked(byId(S.cid))) { if (!(await ACT.minSave())) return; }
    const c = byId(S.cid), M = minDraft(c, k), L = minLetter(c, M);
    host.letters({ newFor: Object.assign({ ctId: c.id, ctRef: c.contractNo || '', fileNo: c.fileNo || '' }, L) }); toast('فُتح «' + MIN_KINDS[k] + '» في نافذة المخاطبات');
  };
  /* ---------------- دور لجنتي الفتح والتحليل (committee.js) ----------------
     اللجنة تدخل برمز يصدره القسم، وترى مناقصاتها فقط، وتكتب محضرها مسودةً ثم تسلّمه؛ والقسم يعتمده أو يعيده. */
  const CM_ACTS = new Set(['cmOpen', 'cmHome', 'cmSubmit', 'cmRefresh', 'minSave', 'minAdd', 'minDel', 'minRank', 'minPrint', 'minPdf', 'swUser', 'close']);
  const who = () => (STAFF ? STAFF.name : boot.user || 'قسم العقود');
  const fmtTs = ms => { if (!ms) return ''; const d = new Date(ms), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const isoPlus = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const cmE = (c, k) => ((c && c.cmte) || {})[k];
  const cmReady = (c, k) => { const e = cmE(c, k) || {}; return e.ready != null ? !!e.ready : CM.ready(c, k); };
  function cmItems() {
    if (!CMROLE) return [];
    if (CMROLE.remote) return DB.records.filter(c => cmE(c, CMROLE.k));
    return CM.find(DB.records, CMROLE.code).filter(x => x.k === CMROLE.k).map(x => x.c);
  }
  const minUsesDraft = k => (CMROLE && CMROLE.k === k) || S.minReview === k;
  const minReadOnly = (c, k) => !!S.minReview || (!!CMROLE && (!CM.canEdit(cmE(c, k)) || !cmReady(c, k)));
  /* محضر اللجنة من مسودتها: فقرات المحضر، والعطاءات (الفتح من مسودته، والتحليل فوق العطاءات المعتمدة) */
  function cmDraftOf(c, k) {
    const e = cmE(c, k) || {}, dr = e.draft || {}, com = ((c.doc || {}).forms || {}).committees || {}, T = c.tender || {}, f = {};
    CM.F[k].forEach(x => { const v = (dr.f || {})[x]; f[x] = v != null ? v : ''; });
    if (!f.tenderNo) f.tenderNo = T.no || ''; if (!f.orderNo) f.orderNo = e.orderNo || com.no || ''; if (!f.orderDate) f.orderDate = e.orderDate || com.date || '';
    if (!f.members) f.members = e.members || (k === 'openMin' ? com.openMembers : com.anaMembers) || '';
    if (k === 'openMin' && !f.openDate) f.openDate = T.openDate || T.closeDate || ''; if (k === 'analysis' && !f.meetDate) f.meetDate = T.analysisDate || '';
    let bids;
    if (k === 'openMin') bids = (dr.bids || []).map(b => Object.assign({}, b));
    else { const g = new Map((dr.bids || []).map(b => [String(b.id), b])); bids = (c.bids || []).map(b => { const o = Object.assign({}, b), d = g.get(String(b.id)); if (d) CM.ANA_BID.forEach(q => { if (d[q] !== undefined) o[q] = d[q]; }); else QK.forEach(q => { if (o[q] == null) o[q] = !o.excluded; }); return o; }); }
    return { cid: c.id, k, f, bids, dirty: false };
  }
  function cmBanner(c, k) {
    const e = cmE(c, k); if (!e || !(CMROLE || S.minReview)) return '';
    if (S.minReview) return '<div class="msg ok" style="margin-block-start:10px">معاينة ما ' + (e.status === 'submitted' ? 'سلّمته' : 'حفظته') + ' ' + esc(CM.KINDS[k]) + (e.by ? ' باسم ' + esc(e.by) : '') + (e.submittedAt ? ' في ' + esc(fmtTs(e.submittedAt)) : '') + ' — للقراءة فقط؛ الاعتماد من بطاقة اللجان في ملف المناقصة.</div>';
    if (!cmReady(c, k)) return '<div class="msg warn" style="margin-block-start:10px">لم يعتمد قسم العقود العطاءات من محضر لجنة الفتح بعد: يبدأ التحليل بعد الاعتماد.</div>';
    if (e.status === 'returned') return '<div class="msg err" style="margin-block-start:10px"><b>أعاده القسم للتصحيح:</b> ' + esc(e.note || '') + '</div>';
    if (e.status === 'submitted') return '<div class="msg ok" style="margin-block-start:10px">سُلِّم المحضر إلى قسم العقود في ' + esc(fmtTs(e.submittedAt)) + ': لا تعديل عليه إلا إذا أعاده القسم.</div>';
    if (e.status === 'approved') return '<div class="msg ok" style="margin-block-start:10px">اعتمد قسم العقود هذا المحضر.</div>';
    return '';
  }
  async function cmSave(action) {
    const c = byId(S.cid), M = S.min, k = CMROLE && CMROLE.k; if (!c || !M || !k) return false;
    const draft = { f: M.f, bids: M.bids }; let r;
    if (CMROLE.remote) {
      r = await host.cmCall(CMROLE.code, 'push', { cid: c.id, k, draft, action, who: CMROLE.name }).catch(e => ({ ok: false, error: e.message }));
      if (r && r.ok && r.item) { const i = DB.records.findIndex(x => x.id === c.id); if (i >= 0) DB.records[i] = r.item; }
    } else {
      r = CM.apply(c, k, draft, action, CMROLE.name, Date.now());
      if (r.ok) { touch(c); if (!(await persist({ action: (action === 'submit' ? 'تسليم ' : 'حفظ مسودة ') + CM.MINUTE[k], fileNo: c.fileNo, detail: c.title || '' }))) return false; }
    }
    if (!r || !r.ok) { const m = $('#minMsg'); if (m) m.innerHTML = msgs([(r && r.error) || 'تعذّر الحفظ']); return false; }
    S.min = null; render(); toast(action === 'submit' ? 'سُلِّم المحضر إلى قسم العقود' : 'حُفظت المسودة'); return true;
  }
  ACT.cmSubmit = async () => { if (!confirm('تسليم المحضر إلى قسم العقود؟\nلا يمكن تعديله بعد التسليم إلا إذا أعاده القسم للتصحيح.')) return; await cmSave('submit'); };
  ACT.cmHome = () => { if (S.min && S.min.dirty && !confirm('لم تُحفظ المسودة. الرجوع دون حفظ؟')) return; S.min = null; S.view = 'cmHome'; render(); };
  ACT.cmOpen = d => { const c = cmItems().find(x => x.id === d.id); if (!c) return; S.cid = c.id; S.minK = CMROLE.k; S.min = null; S.view = 'committee'; render(); $('#main').scrollTop = 0; };
  ACT.cmRefresh = async () => { if (!CMROLE || !CMROLE.remote) return render(); const r = await cmPull(CMROLE.code, CMROLE.k); if (r.error) return toast(r.error); DB.records = r.items; render(); toast('حُدِّثت المناقصات من حاسبة الخادم'); };
  /* نافذة اللجنة: مناقصاتها فقط */
  function viewCmHome() {
    const k = CMROLE.k, L = cmItems(), T0 = C.todayISO();
    const pill = (c, e) => { if (!cmReady(c, k)) return '<span class="cmst st-wait">بانتظار اعتماد العطاءات</span>'; const st = e.status; return '<span class="cmst st-' + st + '">' + esc(st === 'active' ? (e.draft ? 'مسودة محفوظة' : 'لم يُبدأ') : CM.STATUS[st]) + '</span>' + (st === 'returned' && e.note ? '<div class="reasons">«' + esc(e.note) + '»</div>' : ''); };
    const card = c => { const e = cmE(c, k) || {}, T = c.tender || {}, nb = k === 'openMin' ? ((e.draft || {}).bids || []).length : (c.bids || []).length, edit = CM.canEdit(e) && cmReady(c, k);
      const near = k === 'openMin' && T.closeDate ? (T.closeDate === T0 ? 'اليوم' : T.closeDate > T0 ? '' : '') : '';
      return '<div class="cmrow st-' + esc(e.status || '') + '"><div><div class="tt">' + esc(c.title || 'مناقصة') + '</div><div class="reasons">' + (T.no ? 'مناقصة ' + esc(T.no) : '') + ((c.listing || {}).duration ? ' · مدة التنفيذ ' + esc(c.listing.duration) + ' يوماً' : '') + (C.num(T.estimate) ? ' · الكلفة التخمينية ' + money(T.estimate) : '') + '</div></div>' +
        '<div><div class="reasons">' + (k === 'openMin' ? 'الغلق' : 'تاريخ الفتح') + '</div><b>' + (D(k === 'openMin' ? T.closeDate : T.openDate) || '—') + (near ? ' (' + near + ')' : '') + '</b></div>' +
        '<div><div class="reasons">العطاءات</div><b>' + nb + '</b></div><div>' + pill(c, e) + '</div>' +
        '<div><button class="btn sm ' + (edit ? 'gold' : 'ghost') + '" data-act="cmOpen" data-id="' + esc(c.id) + '">' + (edit ? (e.draft ? 'إكمال المحضر' : 'فتح المحضر') : 'عرض وطباعة') + '</button></div></div>'; };
    return '<div class="row"><h1>المناقصات المحالة إلى ' + esc(CM.KINDS[k]) + '</h1><span class="sp"></span>' + (CMROLE.remote ? '<button class="btn ghost sm" data-act="cmRefresh">تحديث من حاسبة الخادم</button>' : '') + '</div>' +
      '<div class="reasons" style="margin-block-end:10px">تظهر هنا فقط المناقصات التي حددها قسم العقود لهذا الرمز. يدخل باسم: <b>' + esc(CMROLE.name) + '</b>' + (CMROLE.remote ? ' · حاسبة الخادم: ' + esc(CMROLE.server || '') : '') + '</div>' +
      '<div class="cmlist">' + (L.map(card).join('') || '<div class="empty">لا مناقصات نافذة لهذا الرمز</div>') + '</div>' +
      '<div class="cmlock">لا يظهر للجنة: العقود والضمانات والمخاطبات والشركات والإعدادات، ولا أي مناقصة لم تُحل إليها. وكل ما تُدخله يُسجَّل باسم العضو ووقته.</div>';
  }

  /* بطاقة اللجان في تبويب «الإدراج والمناقصة» (عند القسم) */
  function cmteCard(c, locked) {
    if (c.legacy) return '';
    const com = ((c.doc || {}).forms || {}).committees || {}, X = c.cmte || {}, T0 = C.todayISO();
    const fld = (n, l, v, t) => '<label>' + l + '<input data-cm="' + n + '" type="' + (t || 'text') + '" value="' + esc(v || '') + '"></label>';
    const one = k => {
      const e = X[k], exp = e && e.status !== 'stopped' && e.status !== 'approved' && e.until && e.until < T0;
      const head = '<h3>' + esc(CM.KINDS[k]) + (e ? ' <span class="cmst st-' + esc(e.status) + '">' + esc(CM.STATUS[e.status] || '') + (exp ? ' — انتهت الصلاحية' : '') + '</span>' : '') + '</h3>';
      if (!e) return locked ? '<div class="cmc">' + head + '<div class="reasons">لم يُصدر رمز.</div></div>' :
        '<div class="cmc" data-cmk="' + k + '">' + head + '<div class="form">' + fld('orderNo', 'رقم أمر التشكيل', com.no) + fld('orderDate', 'تاريخه', com.date, 'date') + fld('until', 'الرمز صالح حتى', isoPlus(14), 'date') +
        '<label class="wide">الأعضاء: سطر لكل عضو «الاسم / العنوان الوظيفي»، الأول رئيس اللجنة<textarea data-cm="members" rows="3">' + esc(k === 'openMin' ? com.openMembers : com.anaMembers) + '</textarea></label></div>' +
        '<div class="row"><button class="btn gold sm" data-act="cmIssue" data-k="' + k + '">إصدار رمز الدخول</button>' + (k === 'analysis' ? '<span class="reasons">تبدأ لجنة التحليل بعد اعتماد العطاءات</span>' : '') + '</div></div>';
      const log = (e.log || []).slice(-4).reverse().map(l => '<div>' + esc(fmtTs(l.at)) + ' — ' + esc(l.who ? l.who + ': ' : '') + esc(l.a) + '</div>').join('');
      const nb = k === 'openMin' ? ((e.draft || {}).bids || []).length : null;
      return '<div class="cmc">' + head + '<div class="kv"><span>رمز الدخول</span><b class="cmcode">' + esc(e.code) + '</b><span>صالح حتى</span><b>' + (D(e.until) || 'غير محدد') + '</b>' +
        '<span>أمر التشكيل</span><b>' + esc(e.orderNo || '—') + (e.orderDate ? ' في ' + D(e.orderDate) : '') + '</b>' + (nb != null ? '<span>العطاءات المسجلة</span><b>' + nb + '</b>' : '') +
        (e.note && e.status === 'returned' ? '<span>سبب الإعادة</span><b>' + esc(e.note) + '</b>' : '') + '</div>' + (log ? '<div class="cmlog">' + log + '</div>' : '') +
        (locked ? '' : '<div class="row">' + (e.status === 'submitted' ? '<button class="btn gold sm" data-act="cmApprove" data-k="' + k + '">اعتماد ونقل إلى ملف المناقصة</button><button class="btn sm ghost" data-act="cmReturn" data-k="' + k + '">إعادة للتصحيح</button>' : '') +
          (e.draft ? '<button class="btn sm ghost" data-act="cmPreview" data-k="' + k + '">معاينة المحضر</button>' : '') +
          (e.status === 'approved' ? '' : e.status === 'stopped' ? '<button class="btn sm ghost" data-act="cmEdit" data-k="' + k + '">إعادة التفعيل</button>' : '<button class="btn sm ghost" data-act="cmEdit" data-k="' + k + '">الصلاحية أو رمز جديد</button><button class="btn sm ghost" data-act="cmStop" data-k="' + k + '">إيقاف الرمز</button>') + '</div>') + '</div>';
    };
    const noPw = !(RULES.users || []).length;
    return '<div class="card" id="cmteCard"><h2 style="margin:0 0 4px">لجنتا الفتح والتحليل</h2><div class="reasons">لكل لجنة رمز دخول لهذه المناقصة: تدخل به من «تبديل المستخدم» أعلى الشاشة على حاسبة في القسم، أو من حاسبة لجنة في الديوان متصلة بحاسبة الخادم. ' +
      'لا ترى اللجنة غير محضرها، وما تكتبه لا يصل إلى ملف المناقصة إلا باعتمادك.' + (noPw ? ' <b style="color:var(--amber)">لكي لا تصل اللجنة إلى بقية البرنامج على حاسبات القسم، أضف حسابات الموظفين بكلمات مرور من «الإعدادات ← المستخدمون».</b>' : '') + '</div>' +
      '<div class="cmgrid">' + one('openMin') + one('analysis') + '</div></div>';
  }
  ACT.cmIssue = async d => {
    const c = byId(S.cid), box = document.querySelector('[data-cmk="' + d.k + '"]'); if (!c || !box) return;
    const g = n => ((box.querySelector('[data-cm="' + n + '"]') || {}).value || '').trim();
    const o = { orderNo: g('orderNo'), orderDate: g('orderDate'), until: g('until'), members: g('members') };
    if (!o.until || o.until < C.todayISO()) return toast('حدّد تاريخ صلاحية الرمز (اليوم أو بعده)');
    CM.issue(c, d.k, o, DB.records, who(), Date.now());
    c.doc = Object.assign({}, c.doc); const fs = c.doc.forms = Object.assign({}, c.doc.forms), com = fs.committees = Object.assign({}, fs.committees), mk = d.k === 'openMin' ? 'openMembers' : 'anaMembers';
    if (!com.no && o.orderNo) com.no = o.orderNo; if (!com.date && o.orderDate) com.date = o.orderDate; if (!com[mk] && o.members) com[mk] = o.members;
    touch(c); await persist({ action: 'إصدار رمز ' + CM.KINDS[d.k], fileNo: c.fileNo, detail: (c.tender || {}).no || '' }); render(); toast('صدر رمز ' + CM.KINDS[d.k] + ': ' + c.cmte[d.k].code);
  };
  ACT.cmEdit = d => { const c = byId(S.cid), e = cmE(c, d.k); if (!e) return;
    openDlg('<h3>' + esc(CM.KINDS[d.k]) + ': صلاحية الرمز</h3><div class="form"><label>صالح حتى<input id="cmUntil" type="date" value="' + esc(e.until && e.until >= C.todayISO() ? e.until : isoPlus(14)) + '"></label>' +
      '<label class="chk"><input type="checkbox" id="cmNewCode"><span class="box"></span> إصدار رمز جديد (يتوقف الرمز الحالي ' + esc(e.code) + ')</label></div><div class="row"><button class="btn gold" data-act="cmEditGo" data-k="' + d.k + '">حفظ</button><button class="btn ghost" data-act="close">إلغاء</button></div>'); };
  ACT.cmEditGo = async d => { const c = byId(S.cid), e = cmE(c, d.k), u = $('#cmUntil').value; if (!u || u < C.todayISO()) return toast('حدّد تاريخاً من اليوم أو بعده');
    if ($('#cmNewCode').checked) CM.issue(c, d.k, { until: u, orderNo: e.orderNo, orderDate: e.orderDate, members: e.members }, DB.records, who(), Date.now());
    else { e.until = u; if (e.status === 'stopped') CM.setStatus(c, d.k, e.submittedAt ? 'submitted' : 'active', who(), null, Date.now()); (e.log = e.log || []).push({ at: Date.now(), who: who(), a: 'الصلاحية حتى ' + u }); }
    touch(c); await persist({ action: 'تعديل رمز ' + CM.KINDS[d.k], fileNo: c.fileNo }); closeDlg(); render(); };
  ACT.cmStop = async d => { const c = byId(S.cid); if (!confirm('إيقاف رمز ' + CM.KINDS[d.k] + '؟ لا تستطيع اللجنة الدخول به بعد ذلك.')) return; CM.setStatus(c, d.k, 'stopped', who(), null, Date.now()); touch(c); await persist({ action: 'إيقاف رمز ' + CM.KINDS[d.k], fileNo: c.fileNo }); render(); };
  ACT.cmPreview = d => { S.minReview = d.k; S.minK = d.k; S.min = null; S.view = 'committee'; render(); $('#main').scrollTop = 0; };
  ACT.cmReturn = d => openDlg('<h3>إعادة ' + esc(CM.MINUTE[d.k]) + ' للتصحيح</h3><label class="wide" style="display:block">ما المطلوب تصحيحه (يظهر للجنة)<textarea id="cmNote" rows="3" style="inline-size:100%"></textarea></label><div class="row"><button class="btn gold" data-act="cmReturnGo" data-k="' + d.k + '">إعادة للجنة</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  ACT.cmReturnGo = async d => { const c = byId(S.cid), n = $('#cmNote').value.trim(); if (!n) return toast('اكتب ما المطلوب تصحيحه'); CM.setStatus(c, d.k, 'returned', who(), n, Date.now()); touch(c); await persist({ action: 'إعادة ' + CM.MINUTE[d.k] + ' للجنة', fileNo: c.fileNo, detail: n }); closeDlg(); S.minReview = null; S.view = 'contract'; S.tab = 'tender'; render(); toast('أُعيد إلى اللجنة'); };
  ACT.cmApprove = async d => {
    const c = byId(S.cid), e = cmE(c, d.k); if (!e || !e.draft) return;
    const M = cmDraftOf(c, d.k), r = minCheck(c, M);
    if (r.e.length) { openDlg('<h3>لا يمكن اعتماد ' + esc(CM.MINUTE[d.k]) + '</h3>' + msgs(r.e) + '<div class="row"><button class="btn" data-act="cmReturn" data-k="' + d.k + '">إعادة للتصحيح</button><button class="btn ghost" data-act="close">إغلاق</button></div>'); return; }
    if (!confirm('اعتماد ' + CM.MINUTE[d.k] + ' ونقل ' + (d.k === 'openMin' ? M.bids.length + ' عطاء' : 'نتائج التحليل والمرشح الأول') + ' إلى ملف المناقصة؟')) return;
    minCommit(c, M); CM.setStatus(c, d.k, 'approved', who(), null, Date.now()); touch(c);
    await persist({ action: 'اعتماد ' + CM.MINUTE[d.k], fileNo: c.fileNo, detail: 'سلّمته اللجنة باسم ' + (e.by || '') });
    render(); if (r.w.length) $('#tmsg').innerHTML = msgs([], r.w); toast('اعتُمد ' + CM.MINUTE[d.k]);
  };

  /* ---------------- الدخول: موظفو القسم بحساباتهم، واللجان برموزها ---------------- */
  const hex = a => [...new Uint8Array(a)].map(b => b.toString(16).padStart(2, '0')).join('');
  async function pwHash(pw, salt) {
    const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 150000, hash: 'SHA-256' }, key, 256));
  }
  const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
  const USERS = () => RULES.users || [];
  const lockMin = () => +RULES.lockMinutes || 20;
  function needLogin() { return !!boot.cmRemote || USERS().length > 0; }
  async function cmPull(code, k) {
    const r = await host.cmCall(code, 'pull').catch(e => ({ error: e.message }));
    if (!r || r.error) return { error: (r && r.error) || 'تعذّر الاتصال بحاسبة الخادم' };
    const items = (r.items || []).filter(x => x._k === k); if (!items.length) return { error: (r.items || []).length ? 'هذا الرمز ليس لـ' + CM.KINDS[k] : 'الرمز غير صحيح أو انتهت صلاحيته' };
    return { items, name: r.name || '' };
  }
  function setHeader() {
    document.body.classList.toggle('cmmode', !!CMROLE);
    $('#user').textContent = CMROLE ? CM.KINDS[CMROLE.k] + ' · ' + CMROLE.name : (STAFF ? STAFF.name : boot.user || '') + (boot.device ? ' — ' + boot.device : '');
    const b = $('#swUser'); if (b) b.textContent = CMROLE ? 'خروج' : 'تبديل المستخدم';
  }
  function showLogin(msg) {
    if (SYS === 'lt' && host.system) host.system('ct', headH(), footH());   // نافذة المخاطبات فوق الصفحة: تُخفى قبل شاشة الدخول
    closeDlg(); $('#main').innerHTML = '';
    const L = $('#login'), remote = !!boot.cmRemote, U = USERS(), roles = remote ? ['openMin', 'analysis'] : ['staff', 'openMin', 'analysis'];
    let role = roles.includes(showLogin.role) ? showLogin.role : roles[0];
    const paint = m => {
      const staff = role === 'staff';
      L.innerHTML = '<div class="lcard"><img class="lg" src="img/logo-gold.png" alt="شعار محافظة الأنبار"><h2>نظام قسم العقود</h2><div class="ls">ديوان محافظة الأنبار' + (remote ? ' — حاسبة لجنة' : '') + '</div>' +
        '<div class="lseg">' + roles.map(r => '<button type="button" data-lr="' + r + '"' + (r === role ? ' class="on"' : '') + '>' + (r === 'staff' ? 'موظف قسم العقود' : CM.KINDS[r]) + '</button>').join('') + '</div>' +
        (staff ? (U.length ? '<label>الاسم<select id="lgUser">' + U.map(u => '<option value="' + esc(u.id) + '">' + esc(u.name) + '</option>').join('') + '</select></label><label>كلمة المرور<input id="lgPw" type="password" autocomplete="current-password"></label>' : '<div class="reasons" style="margin-block:8px">لا حسابات بكلمات مرور على هذا البرنامج بعد: الدخول مباشرة.</div>')
          : '<label>رمز اللجنة (يسلّمه قسم العقود مع أمر التشكيل)<input id="lgCode" inputmode="numeric" maxlength="6" class="lcode" autocomplete="off"></label><label>اسم العضو الذي يُدخل البيانات<input id="lgName" maxlength="80"></label>') +
        '<div id="lgMsg">' + (m ? '<div class="msg err">' + esc(m) + '</div>' : '') + '</div><button type="button" class="btn gold lgo" id="lgGo">دخول</button>' +
        (remote ? '<div class="lnote">حاسبة الخادم: <b class="dir-ltr">' + esc(boot.cmServer || 'غير محددة') + '</b> · <a href="#" data-lgx="srv">تغيير</a> · <a href="#" data-lgx="normal">إرجاع هذه الحاسبة إلى الوضع العادي</a></div>'
          : '<div class="lnote">' + (staff ? (U.length ? 'يُقفل البرنامج بعد ' + lockMin() + ' دقيقة دون استعمال.' : '') : 'الرمز يخص مناقصة أو أكثر حددها القسم، وينتهي بتاريخ صلاحيته أو بإيقافه.') + '</div>') + '</div>';
      L.hidden = false; const f = L.querySelector('#lgPw,#lgCode'); if (f) f.focus();
    };
    L.onclick = async e => {
      const r = e.target.closest('[data-lr]'); if (r) { role = showLogin.role = r.dataset.lr; return paint(); }
      const x = e.target.closest('[data-lgx]'); if (x) { e.preventDefault(); return lgCfg(x.dataset.lgx); }
      if (e.target.id === 'lgGo') return lgGo();
    };
    L.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) lgGo(); };
    async function lgGo() {
      const err = m => { $('#lgMsg').innerHTML = '<div class="msg err">' + esc(m) + '</div>'; };
      if (role === 'staff') {
        if (U.length) { const u = U.find(x => x.id === $('#lgUser').value), pw = $('#lgPw').value; if (!u || !pw) return err('اكتب كلمة المرور');
          if ((await pwHash(pw, u.salt)) !== u.hash) { $('#lgPw').value = ''; return err('كلمة المرور غير صحيحة'); }
          STAFF = { id: u.id, name: u.name, admin: !!u.admin }; } else STAFF = null;
        CMROLE = null; L.hidden = true; S.view = S.view === 'cmHome' || S.view === 'committee' ? 'deadlines' : S.view; setHeader(); render(); return;
      }
      const code = $('#lgCode').value.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/\D/g, ''), name = $('#lgName').value.trim();
      if (code.length !== 6) return err('الرمز ستة أرقام'); if (name.length < 3) return err('اكتب اسم العضو');
      let server = '';
      if (remote) { $('#lgGo').disabled = true; const p = await cmPull(code, role); $('#lgGo').disabled = false; if (p.error) return err(p.error); DB.records = p.items; server = p.name; }
      else if (!CM.find(DB.records, code).some(x => x.k === role)) return err(CM.find(DB.records, code).length ? 'هذا الرمز ليس لـ' + CM.KINDS[role] : 'الرمز غير صحيح أو انتهت صلاحيته أو أوقفه القسم');
      CMROLE = { k: role, code, name, remote, server }; STAFF = null; S.min = null; S.minReview = null; S.view = 'cmHome'; L.hidden = true; setHeader(); render();
    }
    paint(msg);
  }
  async function lgCfg(a) {
    const g = (host.syncGet && (await host.syncGet())) || {};
    if (a === 'srv') { openDlg('<h3>حاسبة الخادم في قسم العقود</h3><div class="form"><label class="wide">اسمها أو عنوانها على الشبكة (مثل 192.168.1.20)<input id="cmSrv" dir="ltr" value="' + esc(g.server || '') + '"></label></div><div class="row"><button class="btn gold" id="cmSrvGo">حفظ</button><button class="btn ghost" id="cmSrvX">إلغاء</button></div>');
      $('#cmSrvX').onclick = closeDlg; $('#cmSrvGo').onclick = async () => { await host.syncSet(Object.assign({}, g, { mode: 'committee', server: $('#cmSrv').value.trim() })); location.reload(); }; return; }
    if (a === 'normal' && confirm('إرجاع هذه الحاسبة إلى الوضع العادي (حاسبة في قسم العقود)؟')) { await host.syncSet(Object.assign({}, g, { mode: 'off' })); location.reload(); }
  }
  ACT.swUser = () => {
    if (CMROLE && S.min && S.min.dirty && !confirm('لم تُحفظ المسودة. الخروج دون حفظ؟')) return;
    if (CMROLE && CMROLE.remote) DB.records = [];
    CMROLE = null; STAFF = null; S.min = null; S.minReview = null; setHeader(); showLogin();
  };
  /* القفل بعد مدة دون استعمال (عند وجود حسابات، أو في حاسبة اللجنة) */
  let lastUse = Date.now();
  ['mousemove', 'keydown', 'mousedown', 'wheel'].forEach(ev => document.addEventListener(ev, () => { lastUse = Date.now(); }, true));
  setInterval(() => { if (!$('#login').hidden || !needLogin() || Date.now() - lastUse < lockMin() * 60000) return; if (CMROLE && CMROLE.remote) DB.records = []; CMROLE = null; STAFF = null; S.min = null; setHeader(); showLogin('قُفل البرنامج بعد ' + lockMin() + ' دقيقة دون استعمال'); }, 30000);

  /* حسابات الموظفين (الإعدادات): أول حساب مسؤول، وبعده يُطلب الدخول عند التشغيل */
  function usersCard() {
    const U = USERS(), can = !U.length || (STAFF && STAFF.admin);
    return '<h2>المستخدمون وكلمات المرور</h2><div class="card" id="usersCard"><div class="reasons">' + (U.length ? 'الدخول بكلمة مرور مفعّل: يُطلب عند التشغيل وبعد ' + lockMin() + ' دقيقة دون استعمال، ويُسجَّل اسم المستخدم في سجل التدقيق. الحسابات تنتقل إلى حاسبات القسم مع المزامنة.'
        : 'لا حسابات بعد، فالبرنامج يُفتح دون كلمة مرور. بإضافة أول حساب (ويكون مسؤولاً) يُطلب الدخول عند التشغيل، ولا تصل لجان الفتح والتحليل إلا إلى نافذتها.') + '</div>' +
      (U.length ? '<table class="t" style="margin-block:8px"><thead><tr><th>الاسم</th><th>الصلاحية</th><th></th></tr></thead><tbody>' + U.map(u => '<tr><td>' + esc(u.name) + (STAFF && STAFF.id === u.id ? ' <span class="reasons">(أنت)</span>' : '') + '</td><td>' + (u.admin ? 'مسؤول (يدير الحسابات)' : 'موظف') + '</td><td>' +
        (can ? '<button class="btn sm ghost" data-act="uPass" data-id="' + esc(u.id) + '">تغيير كلمة المرور</button> <button class="btn sm ghost" data-act="uDel" data-id="' + esc(u.id) + '">حذف</button>' : STAFF && STAFF.id === u.id ? '<button class="btn sm ghost" data-act="uPass" data-id="' + esc(u.id) + '">تغيير كلمة المرور</button>' : '') + '</td></tr>').join('') + '</tbody></table>' : '') +
      (can ? '<div class="form" id="uform" style="margin-block-start:8px"><label>الاسم<input id="uName" maxlength="60"></label><label>كلمة المرور (6 أحرف على الأقل)<input id="uPw" type="password" autocomplete="new-password"></label><label>تأكيدها<input id="uPw2" type="password" autocomplete="new-password"></label>' +
        '<label>القفل بعد (دقيقة دون استعمال)<input id="uLock" type="number" min="3" max="240" value="' + lockMin() + '"></label><label class="chk"><input type="checkbox" id="uAdm"' + (U.length ? '' : ' checked disabled') + '><span class="box"></span> مسؤول (يدير الحسابات)</label></div><div id="umsg"></div>' +
        '<div class="row"><button class="btn gold" data-act="uAdd">إضافة حساب</button>' + (U.length ? '<button class="btn ghost" data-act="uLockSave">حفظ مدة القفل</button>' : '') + '</div>' : '<div class="reasons">إضافة الحسابات وحذفها لمسؤول النظام.</div>') + '</div>';
  }
  async function saveUsers(U, extra) { const r = deep(RULES); r.users = U; Object.assign(r, extra || {}); const res = await host.saveSettings(r); if (!res || !res.ok) { toast('لم يُحفظ: ' + ((res && res.error) || '')); return false; } RULES = r; return true; }
  ACT.uAdd = async () => {
    const U = USERS().slice(), name = $('#uName').value.trim(), pw = $('#uPw').value, e = [];
    if (name.length < 3) e.push('اكتب الاسم'); if (U.some(u => u.name === name)) e.push('الاسم مستعمل');
    if (pw.length < 6) e.push('كلمة المرور 6 أحرف على الأقل'); if (pw !== $('#uPw2').value) e.push('التأكيد لا يطابق كلمة المرور');
    if (e.length) { $('#umsg').innerHTML = msgs(e); return; }
    const salt = newSalt(), u = { id: C.uid(), name, admin: !U.length || $('#uAdm').checked, salt, hash: await pwHash(pw, salt), at: Date.now() };
    U.push(u); const lm = Math.min(240, Math.max(3, +$('#uLock').value || 20));
    if (!(await saveUsers(U, { lockMinutes: lm }))) return;
    if (!STAFF && U.length === 1) STAFF = { id: u.id, name: u.name, admin: true };
    setHeader(); render(); toast(U.length === 1 ? 'أُضيف أول حساب: يُطلب الدخول عند التشغيل من الآن' : 'أُضيف حساب ' + name);
  };
  ACT.uLockSave = async () => { const lm = Math.min(240, Math.max(3, +$('#uLock').value || 20)); if (await saveUsers(USERS(), { lockMinutes: lm })) { render(); toast('القفل بعد ' + lm + ' دقيقة'); } };
  ACT.uDel = async d => {
    const U = USERS(), u = U.find(x => x.id === d.id); if (!u) return;
    const rest = U.filter(x => x.id !== d.id);
    if (rest.length && !rest.some(x => x.admin)) return toast('لا يُحذف آخر مسؤول ما دامت هناك حسابات أخرى');
    if (!confirm('حذف حساب ' + u.name + '؟' + (rest.length ? '' : '\nهذا آخر حساب: يُفتح البرنامج بعده دون كلمة مرور.'))) return;
    if (!(await saveUsers(rest))) return; if (STAFF && STAFF.id === d.id) STAFF = null; setHeader(); render(); toast('حُذف الحساب');
  };
  ACT.uPass = d => { const u = USERS().find(x => x.id === d.id); if (!u) return;
    openDlg('<h3>كلمة مرور جديدة: ' + esc(u.name) + '</h3><div class="form"><label>كلمة المرور الجديدة<input id="upNew" type="password" autocomplete="new-password"></label><label>تأكيدها<input id="upNew2" type="password" autocomplete="new-password"></label></div><div id="upMsg"></div><div class="row"><button class="btn gold" data-act="uPassGo" data-id="' + esc(u.id) + '">حفظ</button><button class="btn ghost" data-act="close">إلغاء</button></div>'); };
  ACT.uPassGo = async d => { const pw = $('#upNew').value; if (pw.length < 6 || pw !== $('#upNew2').value) { $('#upMsg').innerHTML = msgs([pw.length < 6 ? 'كلمة المرور 6 أحرف على الأقل' : 'التأكيد لا يطابق']); return; }
    const U = USERS().map(x => Object.assign({}, x)), u = U.find(x => x.id === d.id), salt = newSalt(); Object.assign(u, { salt, hash: await pwHash(pw, salt) });
    if (await saveUsers(U)) { closeDlg(); toast('غُيّرت كلمة المرور'); } };

  /* قرار اللجنة المركزية للمصادقة على الإحالة إلزامي قبل كتاب الإحالة، ولا يسبق محضر التحليل */
  function awardOrderErrors(c) {
    const a = c.award || {}, t = c.tender || {}, e = [];
    if (c.legacy) return e;
    if ((a.letterNo || a.date) && !a.approvalDate) e.push('لا إحالة قبل قرار اللجنة المركزية للمصادقة على الإحالة: سجّل تاريخ القرار أولاً');
    if (a.approvalDate && t.analysisDate && a.approvalDate < t.analysisDate) e.push('قرار اللجنة المركزية أقدم من محضر لجنة التحليل');
    if (a.approvalDate && a.date && a.date < a.approvalDate) e.push('تاريخ كتاب الإحالة أقدم من قرار اللجنة المركزية');
    return e;
  }
  ACT.saveT = async () => {
    const c = byId(S.cid), f = readForm($('#tdform'));
    const next = Object.assign(deep(c), { tender: Object.assign({}, c.tender, f.tender), award: Object.assign({}, c.award, f.award), listing: Object.assign({}, c.listing, f.listing), funding: f.funding != null ? f.funding : c.funding, title: f.title != null ? f.title : c.title, method: f.method || c.method || 'open', procure: Object.assign({}, c.procure, f.procure) });
    if (next.listing.source !== 'other') next.listing.sourceOther = '';
    { const h = next.listing.has = Object.assign({}, next.listing.has); ['district', 'subdistrict', 'coords'].forEach(k => { if (String(next.listing[k] || '').trim()) h[k] = true; }); }
    const e = [], T = next.tender;
    if (T.announceDate && T.closeDate && T.closeDate < T.announceDate) e.push('تاريخ الغلق أقدم من تاريخ الإعلان');
    if (next.listing.docDate && T.announceDate && T.announceDate < next.listing.docDate) e.push('تاريخ الإعلان أقدم من كتاب الإدراج');
    if (next.listing.source === 'other' && !(next.listing.sourceOther || '').trim()) e.push('اكتب اسم جهة الإدراج');
    if (String(next.listing.coords || '').trim() && !coordsOf(next.listing.coords)) e.push('الإحداثيات غير مقروءة: اكتب خط العرض ثم خط الطول بأرقام عشرية، مثل 33.4258, 43.2994');
    if (T.openDate && T.closeDate && T.openDate < T.closeDate) e.push('تاريخ الفتح أقدم من تاريخ الغلق');
    e.push(...awardOrderErrors(next));
    if (e.length) { $('#tmsg').innerHTML = msgs(e); return; }
    if (coDoubt($('#tdform'), ['tender.winner', 'award.approvedTo'], $('#tmsg'))) return;
    const I = C.tenderInfo(next), r = RULES.bidBond || C.RULES_DEFAULT.bidBond, w = [];
    if (I.bondPct != null && (I.bondPct < r.min || I.bondPct > r.max)) w.push('التأمينات الأولية ' + I.bondPct.toFixed(2) + '٪ من الكلفة التخمينية، خارج ' + r.min + '–' + r.max + '٪ (' + C.refOf(RULES, 'bidBond', next.framework) + ')');
    Object.assign(c, next); if (!c.award.tenderNo && T.no) c.award.tenderNo = T.no; touch(c);
    await persist({ action: 'حفظ بيانات المناقصة', fileNo: c.fileNo, detail: T.no || '' });
    draftClear('tdform'); render(); if (w.length) $('#tmsg').innerHTML = msgs([], w); toast('حُفظ');
  };
  ACT.bidForm = d => {
    const c = byId(S.cid), b = d.id ? (c.bids || []).find(x => x.id === d.id) : { bondForm: 'lg', bondAmount: (c.tender || {}).bondAmount || '' }, I = C.tenderInfo(c);
    openDlg('<h3>' + (d.id ? 'تعديل عطاء' : 'عطاء جديد') + '</h3><div class="form" id="bform">' +
      inp('company', 'مقدم العطاء (الشركة)', b.company, 'text', { co: 1, hint: 'اكتب جزءاً من الاسم فتظهر الشركات المشابهة' }) + inp('amount', 'مبلغ العطاء (د.ع)', b.amount, 'number') +
      inp('bondAmount', 'التأمينات الأولية (د.ع)', b.bondAmount, 'number', { hint: I.bond ? 'المطلوب ' + money(I.bond) : '' }) + selF('bondForm', 'شكلها', C.GUARANTEE_FORMS, b.bondForm) +
      inp('bondBank', 'المصرف', b.bondBank) + inp('bondExpiry', 'نافذة لغاية', b.bondExpiry, 'date', { hint: I.validityEnd ? 'يجب ألا تنتهي قبل ' + D(I.validityEnd) + ' (نهاية النفاذية)' : 'تغطي نفاذية العطاء' }) +
      inp('rank', 'التسلسل بعد التحليل (1 = الفائز)', b.rank, 'number') + selF('excluded', 'الاستجابة', { '': 'مستجيب', '1': 'غير مستجيب (مستبعد)' }, b.excluded ? '1' : '') +
      inp('returnDate', 'تاريخ إعادة التأمينات', b.returnDate, 'date', { hint: 'تُعاد عند التوقيع، ولغير الثلاثة الأوائل بعد المصادقة' }) + inp('note', 'ملاحظات / سبب الاستبعاد', b.note, 'textarea', { wide: true }) + '</div>' +
      '<div id="bmsg"></div><div class="row"><button class="btn gold" data-act="bidSave" data-id="' + (d.id || '') + '">حفظ</button><button class="btn ghost" data-act="close">إلغاء</button><span class="sp"></span>' + (d.id ? '<button class="btn danger sm" data-act="bidDel" data-id="' + d.id + '">حذف</button>' : '') + '</div>');
  };
  ACT.bidSave = async d => {
    const c = byId(S.cid), f = readForm($('#bform'));
    if (!f.company) { $('#bmsg').innerHTML = msgs(['اسم مقدم العطاء مطلوب']); $('#bform [data-k=company]').closest('label').classList.add('need', 'req'); return; }
    if (coDoubt($('#bform'), ['company'], $('#bmsg'))) return;
    const b = d.id ? c.bids.find(x => x.id === d.id) : { id: C.uid() };
    const next = Object.assign({}, b, f, { amount: f.amount === '' ? '' : C.num(f.amount), bondAmount: f.bondAmount === '' ? '' : C.num(f.bondAmount), rank: f.rank === '' ? '' : C.num(f.rank), excluded: f.excluded === '1' });
    const iss = coFlagWarn(next.company, 'قبول عطائها أو ترشيحها').concat(C.bidBondIssues(c, next, RULES));
    if (iss.length && !$('#bmsg').dataset.warned) { $('#bmsg').dataset.warned = '1'; $('#bmsg').innerHTML = msgs([], iss, ['اضغط «حفظ» مرة أخرى للمتابعة']); return; }
    Object.assign(b, next); if (!d.id) c.bids = (c.bids || []).concat([b]);
    if (C.num(b.rank) === 1 && !b.excluded) { c.tender = Object.assign({}, c.tender, { winner: b.company }); if (!c.supplierId && !c.supplierName) c.supplierName = b.company; if (!c.amount && b.amount) c.amount = b.amount; }
    touch(c); await persist({ action: d.id ? 'تعديل عطاء' : 'إضافة عطاء', fileNo: c.fileNo, detail: b.company });
    closeDlg(); render();
  };
  ACT.bidDel = async d => { const c = byId(S.cid); if (!confirm('حذف العطاء؟')) return; c.bids = c.bids.filter(b => b.id !== d.id); touch(c); await persist({ action: 'حذف عطاء', fileNo: c.fileNo }); closeDlg(); render(); };

  /* --- الضمانات --- */
  function gLeft(g) { if (!g.expiryDate || ['released', 'liquidated'].includes(g.status)) return '—'; const n = C.diffDays(TODAY, g.expiryDate); return n < 0 ? '<b style="color:var(--red)">منتهٍ منذ ' + (-n) + '</b>' : n <= C.num(RULES.guaranteeExpiry.before) ? '<b style="color:var(--amber)">' + n + ' يوماً</b>' : n + ' يوماً'; }
  function tabGuar(c, locked) {
    const gs = c.guarantees || [];
    const PQ = C.perfRequiredExpiry(c, RULES, TODAY);
    return '<div class="row"><span class="reasons">' + esc(C.refOf(RULES, 'perfBond', c.framework)) + ' · ' + esc(C.refOf(RULES, 'perfRelease', c.framework)) + (PQ ? '<br><b>نفاذ حسن التنفيذ المطلوب: حتى ' + D(PQ.date) + '</b> = ' + esc(PQ.how) + ' ' + D(PQ.base) + (PQ.months ? ' + الصيانة ' + PQ.months + ' شهراً' : '') : '') + '</span><span class="sp"></span>' + (locked ? '' : '<button class="btn gold" data-act="gForm">＋ ضمان</button>') + '</div>' +
      '<div class="tw" style="margin-block-start:8px"><table class="t"><thead><tr><th class="n">ت</th><th>النوع</th><th>الشكل</th><th>المصرف</th><th>رقم الخطاب</th><th>المبلغ</th><th>الإصدار</th><th>الانتهاء</th><th>متبقٍ</th><th>تأييد الصدور</th><th>الحالة</th><th></th></tr></thead><tbody>' +
      (gs.map((g, i) => '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(C.GUARANTEE_TYPES[g.type]) + (g.amendmentId ? '<div class="reasons">ملحق ' + esc(((c.amendments || []).find(a => a.id === g.amendmentId) || {}).no || '') + '</div>' : '') + '</td><td>' + esc(C.GUARANTEE_FORMS[g.form] || '') + '</td><td>' + esc(bankName(g)) + '</td><td>' + esc(g.letterNo) + '</td><td class="m">' + money(g.amount) + '</td><td>' + D(g.issueDate) + '</td><td>' + D(g.expiryDate) + '</td><td>' + gLeft(g) + '</td><td>' + (g.confirmDate ? esc(g.confirmNo || '') + ' ' + D(g.confirmDate) : '<span style="color:var(--amber)">لم يُؤيَّد</span>') + '</td><td>' + esc(C.GUARANTEE_STATUSES[g.status] || '') + '</td>' +
        '<td class="n">' + (locked ? '' : '<button class="btn sm ghost" data-act="gForm" data-id="' + g.id + '">تعديل</button> <button class="btn sm" data-act="mvForm" data-id="' + g.id + '">حركة</button>') + '</td></tr>' +
        ((g.moves || []).length ? '<tr class="sub-moves"><td></td><td colspan="11">الحركات: ' + g.moves.map(m => esc(C.MOVE_TYPES[m.type]) + ' ' + D(m.date) + (m.docNo ? ' (' + esc(m.docNo) + ')' : '') + (m.newExpiry ? ' حتى ' + D(m.newExpiry) : '') + (m.newAmount ? ' إلى ' + money(m.newAmount) : '')).join(' · ') + '</td></tr>' : '')).join('') ||
       '<tr><td colspan="12" class="empty">لا ضمانات مسجلة</td></tr>') + '</tbody></table></div>';
  }
  ACT.gForm = d => {
    const c = byId(S.cid), g = d.id ? (c.guarantees || []).find(x => x.id === d.id) : { type: 'performance', form: 'lg', status: 'valid' };
    const amMap = Object.fromEntries((c.amendments || []).map(a => [a.id, 'ملحق ' + (a.no || '؟') + ' — ' + (C.AMEND_REASONS[a.reason] || '')]));
    const perf = C.num(c.amount) ? Math.round(C.num(c.amount) * C.num((c.special || {}).perfPct || RULES.perfBond.pct) / 100) : 0, PQ = C.perfRequiredExpiry(c, RULES, TODAY), TI = C.tenderInfo(c);
    openDlg('<h3>' + (d.id ? 'تعديل ضمان' : 'ضمان جديد') + '</h3><div class="form" id="gform">' +
      selF('type', 'النوع', C.GUARANTEE_TYPES, g.type) + selF('form', 'الشكل', C.GUARANTEE_FORMS, g.form) +
      selF('bankId', 'المصرف', partyMap('bank'), g.bankId, '— اختر أو اكتب —') + inp('bankName', 'اسم المصرف (إن لم يكن في الأطراف)', g.bankName) +
      inp('letterNo', 'رقم الخطاب / الصك', g.letterNo) + inp('amount', 'المبلغ (د.ع)', g.amount, 'number', { hint: perf ? 'حسن التنفيذ المتوقع: ' + perf.toLocaleString('en-US') + ' د.ع' : '' }) +
      inp('issueDate', 'تاريخ الإصدار', g.issueDate, 'date') + inp('expiryDate', 'تاريخ الانتهاء', g.expiryDate || (!d.id && PQ ? PQ.date : ''), 'date', { hint: (PQ ? 'حسن التنفيذ: نافذ حتى ' + D(PQ.date) + ' على الأقل (' + PQ.how + ' + الصيانة ' + PQ.months + ' شهراً). ' : '') + (TI.validityEnd ? 'التأمينات الأولية: حتى ' + D(TI.validityEnd) + ' (نهاية النفاذية). ' : '') + 'يولّد تنبيهاً قبل ' + RULES.guaranteeExpiry.before + ' يوماً' }) +
      selF('amendmentId', 'الملحق (لضمان أمر الغيار)', amMap, g.amendmentId, '—') + inp('notes', 'ملاحظات', g.notes, 'textarea', { wide: true }) + '</div>' +
      '<div id="gmsg"></div><div class="row"><button class="btn gold" data-act="gSave" data-id="' + (d.id || '') + '">حفظ</button><button class="btn ghost" data-act="close">إلغاء</button><span class="sp"></span>' + (d.id && !(g.moves || []).length ? '<button class="btn danger sm" data-act="gDel" data-id="' + d.id + '">حذف</button>' : '') + '</div>');
  };
  ACT.gSave = async d => {
    const c = byId(S.cid), f = readForm($('#gform'));
    const g = d.id ? c.guarantees.find(x => x.id === d.id) : { id: C.uid(), status: 'valid', moves: [] };
    const next = Object.assign({}, g, f, { amount: f.amount === '' ? '' : C.num(f.amount) });
    if (next.type !== 'amendment') next.amendmentId = '';
    const v = C.validateGuarantee(c, next, RULES);
    if (v.errors.length) { $('#gmsg').innerHTML = msgs(v.errors, v.warnings); return; }
    if (v.warnings.length && !$('#gmsg').dataset.warned) { $('#gmsg').dataset.warned = '1'; $('#gmsg').innerHTML = msgs([], v.warnings, ['اضغط «حفظ» مرة أخرى للمتابعة']); return; }
    Object.assign(g, next); if (!d.id) c.guarantees = (c.guarantees || []).concat([g]); touch(c);
    await persist({ action: d.id ? 'تعديل ضمان' : 'إضافة ضمان', fileNo: c.fileNo, detail: C.GUARANTEE_TYPES[g.type] + ' ' + (g.letterNo || '') });
    closeDlg(); render();
  };
  ACT.gDel = async d => { const c = byId(S.cid); if (!confirm('حذف الضمان؟')) return; c.guarantees = c.guarantees.filter(g => g.id !== d.id); touch(c); await persist({ action: 'حذف ضمان', fileNo: c.fileNo }); closeDlg(); render(); };
  ACT.mvForm = d => {
    const c = byId(S.cid), g = c.guarantees.find(x => x.id === d.id);
    openDlg('<h3>حركة على ' + esc(C.GUARANTEE_TYPES[g.type]) + ' ' + esc(g.letterNo || '') + '</h3><div class="reasons">الحالة: ' + esc(C.GUARANTEE_STATUSES[g.status]) + ' · المبلغ ' + money(g.amount) + ' · الانتهاء ' + D(g.expiryDate) + '</div><div class="form" id="mvform" style="margin-block-start:10px">' +
      selF('type', 'نوع الحركة', C.MOVE_TYPES, 'confirm') + inp('date', 'التاريخ', TODAY, 'date') + inp('docNo', 'رقم الكتاب', '') +
      inp('newExpiry', 'تاريخ الانتهاء الجديد (للتمديد)', '', 'date') + inp('newAmount', 'المبلغ الجديد (للتخفيض)', '', 'number') + inp('note', 'ملاحظة', '', 'textarea', { wide: true }) + '</div>' +
      '<div id="mvmsg"></div><div class="row"><button class="btn gold" data-act="mvSave" data-id="' + g.id + '">تسجيل الحركة</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.mvSave = async d => {
    const c = byId(S.cid), g = c.guarantees.find(x => x.id === d.id), mv = readForm($('#mvform'));
    const v = C.validateMove(c, g, mv); if (v.errors.length) { $('#mvmsg').innerHTML = msgs(v.errors); return; }
    C.applyMove(g, mv); touch(c);
    await persist({ action: 'حركة ضمان: ' + C.MOVE_TYPES[mv.type], fileNo: c.fileNo, detail: g.letterNo || '' });
    closeDlg(); render();
  };

  /* --- الملاحق --- */
  /* مدة الإدراج حسب صيغة العقد: التنفيذ للأشغال، والتجهيز للتجهيز، ومدة العقد للخدمات */
  function durLabel(c) { return c.type === 'supply' ? 'مدة التجهيز' : (c.type === 'works' || !c.type) ? 'مدة التنفيذ' : 'مدة العقد'; }
  function tabAmend(c, locked) {
    const as = (c.amendments || []).slice().sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1);
    return '<div class="row"><span class="reasons">الملحق «مسودة» حتى توقيعه، والموقّع مقفل، والتصحيح بملحق جديد. المبلغ والمدة الحاليان يُحسبان من الموقّع فقط.</span><span class="sp"></span>' + (locked ? '' : '<button class="btn gold" data-act="aForm">＋ ملحق</button>') + '</div>' +
      '<div class="tw" style="margin-block-start:8px"><table class="t"><thead><tr><th class="n">ت</th><th>رقم الملحق</th><th>التاريخ</th><th>السبب</th><th>تغيير المبلغ</th><th class="n">تغيير المدة</th><th>المصدر</th><th>الأرشفة</th><th>الحالة</th><th></th></tr></thead><tbody>' +
      (as.map((a, i) => '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(a.no || '—') + '</td><td>' + D(a.date) + '</td><td>' + esc(C.AMEND_REASONS[a.reason] || '') + (a.reasonText ? '<div class="reasons">' + esc(a.reasonText) + '</div>' : '') + '</td><td class="m">' + (C.num(a.amountDelta) ? (C.num(a.amountDelta) > 0 ? '+' : '') + money(a.amountDelta) : '—') + '</td><td class="n">' + (C.num(a.durationDelta) ? (C.num(a.durationDelta) > 0 ? '+' : '') + C.num(a.durationDelta) + ' يوم' : '—') + '</td><td>' + esc({ co: 'أمر تغيير (الموحد)', du: 'قرار مدد (الموحد)', manual: 'إدخال مباشر' }[a.source] || '') + (a.sourceRef ? ' ' + esc(a.sourceRef) : '') + '</td><td>' + (a.archiveNo ? esc(a.archiveNo) + ' ' + D(a.archiveDate) : '—') + '</td><td>' + esc(C.AMEND_STATUSES[a.status]) + '</td>' +
        '<td class="n"><button class="btn sm gold" data-act="aDoc" data-id="' + a.id + '" title="خطاب الملحق بصيغة ورقية للطباعة والتوقيع من الطرفين">خطاب الملحق</button> ' + (locked ? '' : a.status === 'signed' ? '<button class="btn sm ghost" data-act="aArch" data-id="' + a.id + '">الأرشفة</button>' : '<button class="btn sm ghost" data-act="aForm" data-id="' + a.id + '">تعديل</button> <button class="btn sm" data-act="aSign" data-id="' + a.id + '">توقيع</button>') + '</td></tr>').join('') ||
       '<tr><td colspan="10" class="empty">لا ملاحق</td></tr>') + '</tbody></table></div>';
  }
  ACT.aDoc = d => { S.docAmend = d.id; S.tab = 'doc'; render(); };
  ACT.aForm = d => {
    const c = byId(S.cid), a = d.id ? c.amendments.find(x => x.id === d.id) : { status: 'draft', source: 'manual', reason: 'change_order' };
    const nextNo = (c.amendments || []).filter(x => x.status === 'signed').length + 1;
    openDlg('<h3>' + (d.id ? 'تعديل مسودة ملحق' : 'ملحق جديد (مسودة)') + '</h3><div class="form" id="aform">' +
      inp('no', 'رقم الملحق', a.no || String(nextNo)) + inp('date', 'تاريخ الملحق', a.date, 'date') + selF('reason', 'السبب', C.AMEND_REASONS, a.reason) + inp('reasonText', 'تفصيل السبب', a.reasonText) +
      inp('amountDelta', 'التغيير على المبلغ (د.ع، موجب أو سالب)', a.amountDelta, 'number') + inp('durationDelta', 'التغيير على المدة (يوم)', a.durationDelta, 'number') +
      selF('source', 'المصدر', { co: 'أمر تغيير في النظام الموحد', du: 'قرار مدد في النظام الموحد', manual: 'إدخال مباشر' }, a.source) + inp('sourceRef', 'رقم أمر التغيير / القرار', a.sourceRef) + '</div>' +
      '<div id="amsg"></div><div class="row"><button class="btn gold" data-act="aSave" data-id="' + (d.id || '') + '">حفظ المسودة</button><button class="btn ghost" data-act="close">إلغاء</button><span class="sp"></span>' + (d.id ? '<button class="btn danger sm" data-act="aDel" data-id="' + d.id + '">حذف المسودة</button>' : '') + '</div>');
  };
  ACT.aSave = async d => {
    const c = byId(S.cid), f = readForm($('#aform'));
    const a = d.id ? c.amendments.find(x => x.id === d.id) : { id: C.uid(), status: 'draft' };
    const next = Object.assign({}, a, f, { amountDelta: C.num(f.amountDelta), durationDelta: C.num(f.durationDelta) });
    const v = C.validateAmendment(c, next, RULES);
    if (v.errors.length) { $('#amsg').innerHTML = msgs(v.errors, v.warnings, v.transfer); return; }
    Object.assign(a, next); if (!d.id) c.amendments = (c.amendments || []).concat([a]); touch(c);
    await persist({ action: d.id ? 'تعديل مسودة ملحق' : 'إضافة مسودة ملحق', fileNo: c.fileNo, detail: a.no });
    closeDlg(); render(); if (v.transfer.length || v.warnings.length) toast((v.transfer.concat(v.warnings))[0]);
  };
  ACT.aDel = async d => { const c = byId(S.cid); if (!confirm('حذف مسودة الملحق؟')) return; c.amendments = c.amendments.filter(a => a.id !== d.id); touch(c); await persist({ action: 'حذف مسودة ملحق', fileNo: c.fileNo }); closeDlg(); render(); };
  ACT.aSign = d => {
    const c = byId(S.cid), a = c.amendments.find(x => x.id === d.id), v = C.validateAmendment(c, Object.assign({}, a, { status: 'signed' }), RULES);
    openDlg('<h3>توقيع الملحق ' + esc(a.no || '') + '</h3><div class="reasons">بعد التوقيع يُقفل الملحق ويدخل في المبلغ والمدة الحاليين' + (C.num(a.amountDelta) > 0 ? '، وتُفتح مهلة ضمانه (' + esc(RULES.amendGuarantee.days) + ' يوم عمل)' : '') + '.</div>' +
      msgs(v.errors, v.warnings, v.transfer) + '<div class="row"><button class="btn gold" data-act="aSignDo" data-id="' + a.id + '"' + (v.errors.length ? ' disabled' : '') + '>توقيع وقفل</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.aSignDo = async d => {
    const c = byId(S.cid), a = c.amendments.find(x => x.id === d.id);
    a.status = 'signed'; a.signedAt = new Date().toISOString(); a.signedBy = boot.user; touch(c);
    await persist({ action: 'توقيع ملحق', fileNo: c.fileNo, detail: 'ملحق ' + a.no + ' مبلغ ' + a.amountDelta + ' مدة ' + a.durationDelta });
    closeDlg(); render(); toast('وُقّع الملحق ' + a.no);
  };
  ACT.aArch = d => {
    const c = byId(S.cid), a = c.amendments.find(x => x.id === d.id);
    openDlg('<h3>أرشفة الملحق ' + esc(a.no) + ' على المنصة</h3><div class="form" id="arform">' + inp('archiveNo', 'رقم الأرشفة', a.archiveNo) + inp('archiveDate', 'تاريخ الأرشفة', a.archiveDate || TODAY, 'date') + '</div><div class="row" style="margin-block-start:10px"><button class="btn gold" data-act="aArchSave" data-id="' + a.id + '">حفظ</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.aArchSave = async d => { const c = byId(S.cid), a = c.amendments.find(x => x.id === d.id); Object.assign(a, readForm($('#arform'))); touch(c); await persist({ action: 'أرشفة ملحق', fileNo: c.fileNo, detail: a.no + ' ' + a.archiveNo }); closeDlg(); render(); };

  /* --- المهل --- */
  function tabDl(c, locked) {
    const dls = C.contractDeadlines(c, RULES, TODAY).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1);
    return '<div class="row"><span class="reasons">تُحسب المهل تلقائياً من بيانات العقد وإطاره الحاكم. أيام العمل تستثني ' + esc(weekendText()) + ' والعطل المضبوطة في الإعدادات.</span><span class="sp"></span>' + (locked ? '' : '<button class="btn gold" data-act="dlForm">＋ مهلة يدوية</button>') + '</div>' +
      '<div class="tw" style="margin-block-start:8px"><table class="t"><thead><tr><th class="n">ت</th><th>المهلة</th><th>تبدأ</th><th>الاستحقاق</th><th>متبقٍ</th><th>تاريخ التحقق</th><th>الحالة</th><th>السند</th><th>الإجراء</th><th></th></tr></thead><tbody>' +
      (dls.map((d, i) => { const n = d.due ? C.diffDays(TODAY, d.due) : null;
        return '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(d.title) + '</td><td>' + D(d.start) + '</td><td>' + D(d.due) + '</td><td class="n">' + (d.state === 'met' || n == null ? '—' : n < 0 ? '<b style="color:var(--red)">' + n + '</b>' : n) + '</td><td>' + D(d.metDate) + '</td><td><span class="st ' + d.state + '">' + esc(C.DEADLINE_STATES[d.state]) + '</span></td><td class="reasons">' + esc(d.ref) + '</td><td class="reasons">' + esc(d.action) + '</td><td class="n">' + (d.manualId && !locked && d.state !== 'met' ? '<button class="btn sm ghost" data-act="dlMet" data-c="' + c.id + '" data-id="' + d.manualId + '">تحققت</button>' : '') + '</td></tr>'; }).join('') ||
       '<tr><td colspan="10" class="empty">لا مهل بعد — أدخل تاريخ الإحالة والإطار الحاكم لتبدأ</td></tr>') + '</tbody></table></div>';
  }
  const weekendText = () => (RULES.weekend || []).map(d => ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d]).join(' و');
  ACT.dlForm = () => {
    openDlg('<h3>مهلة يدوية</h3><div class="reasons">للإجراءات التي لم تُؤتمت بعد: حث، إنذار، اعتراض، تظلم، تحكيم...</div><div class="form" id="dlform" style="margin-block-start:10px">' +
      inp('title', 'موضوع المهلة', '') + inp('start', 'تاريخ البدء', TODAY, 'date') + inp('days', 'عدد الأيام', '', 'number') + '<label>نوع الأيام<select data-k="work"><option value="">تقويمية</option><option value="1">أيام عمل</option></select></label>' +
      inp('due', 'أو تاريخ الاستحقاق مباشرة', '', 'date') + inp('ref', 'السند (المادة / الضابطة / الإعمام)', '') + inp('note', 'الإجراء المطلوب', '', 'textarea', { wide: true }) + '</div>' +
      '<div id="dlmsg"></div><div class="row"><button class="btn gold" data-act="dlSave">حفظ</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.dlSave = async () => {
    const c = byId(S.cid), f = readForm($('#dlform'));
    if (!f.title) { $('#dlmsg').innerHTML = msgs(['موضوع المهلة مطلوب']); return; }
    const due = f.due || (f.start && C.num(f.days) ? (f.work ? C.addWorkDays(f.start, C.num(f.days), RULES) : C.addDays(f.start, C.num(f.days))) : '');
    if (!due) { $('#dlmsg').innerHTML = msgs(['حدّد عدد الأيام أو تاريخ الاستحقاق']); return; }
    c.deadlines = (c.deadlines || []).concat([{ id: C.uid(), title: f.title, start: f.start, days: f.days, work: !!f.work, due, ref: f.ref, note: f.note }]); touch(c);
    await persist({ action: 'إضافة مهلة يدوية', fileNo: c.fileNo, detail: f.title }); closeDlg(); render();
  };

  /* --- شريط الحياة: خط زمني من اليمين إلى اليسار --- */
  function tabLife(c) {
    const ev = [];
    const add = (date, label, color, row) => { if (date) ev.push({ date, label, color: color || '#13294b', row: row || 0 }); };
    add((c.listing || {}).docDate, 'الإدراج', '#56708f', 1); add((c.tender || {}).announceDate, 'الإعلان', '#56708f'); add((c.tender || {}).analysisDate, 'محضر التحليل', '#56708f', 1);
    add((c.award || {}).approvalDate, 'قرار اللجنة المركزية', '#5b4f8a', 1); add((c.award || {}).date, 'الإحالة'); add(c.signDate, 'التوقيع'); add(C.startOf(c), 'المباشرة', '#1f6f43'); add(c.ratifyDate, 'التصديق'); add(c.siteDate, 'تسليم الموقع', '#13294b', 1); add(c.engineerDate, 'مباشرة المقيم', '#13294b', 1);
    (c.amendments || []).filter(a => a.status === 'signed').forEach(a => add(a.date, 'ملحق ' + (a.no || ''), '#b8913a', 1));
    (c.history || []).forEach(h => { if (['lagging', 'withdrawn', 'terminated', 'cancelled'].includes(h.to)) add(h.data && h.data.docDate || h.at.slice(0, 10), C.STATUSES[h.to].label, C.STATUSES[h.to].color, 1); });
    add(c.prelimDate, 'الاستلام الأولي', '#1d5f8a'); add(c.finalDate, 'القبول النهائي', '#0f4c6e');
    const end = C.completionDate(c, TODAY);
    const dates = ev.map(e => e.date).concat([TODAY, end].filter(Boolean)).sort();
    if (dates.length < 2) return '<div class="card empty">أدخل تاريخ الإحالة أو المباشرة لعرض شريط الحياة</div>';
    let t0 = dates[0], t1 = dates[dates.length - 1]; const span = Math.max(30, C.diffDays(t0, t1)); t0 = C.addDays(t0, -Math.round(span * .04)); t1 = C.addDays(t1, Math.round(span * .06));
    const W = 1200, H = 230, P = 40, tot = C.diffDays(t0, t1), x = s => W - P - (C.diffDays(t0, s) / tot) * (W - 2 * P), Y = 120;
    let svg = '<svg class="tl" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" font-family="Tahoma, Segoe UI" font-size="12">';
    if (C.startOf(c) && end) svg += '<rect x="' + x(end) + '" y="' + (Y - 10) + '" width="' + (x(C.startOf(c)) - x(end)) + '" height="20" fill="#e8f4ec" stroke="#1f6f43" stroke-width=".6"/>';
    C.stopPeriods(c, TODAY).forEach(p => { svg += '<rect x="' + x(p.to) + '" y="' + (Y - 10) + '" width="' + Math.max(2, x(p.from) - x(p.to)) + '" height="20" fill="#f3c98b" opacity=".9"><title>توقف ' + esc(C.fmtAr(p.from)) + ' — ' + esc(C.fmtAr(p.to)) + '</title></rect>'; });
    svg += '<line x1="' + P + '" x2="' + (W - P) + '" y1="' + Y + '" y2="' + Y + '" stroke="#13294b" stroke-width="2"/>';
    // تدريج سنوي/شهري
    let m = C.addMonths(t0.slice(0, 8) + '01', 1); const step = tot > 900 ? 6 : tot > 360 ? 3 : 1;
    while (m < t1) { svg += '<line x1="' + x(m) + '" x2="' + x(m) + '" y1="' + (Y + 12) + '" y2="' + (Y + 18) + '" stroke="#999"/><text x="' + x(m) + '" y="' + (Y + 32) + '" text-anchor="middle" fill="#888" font-size="10">' + m.slice(0, 7).replace('-', '/') + '</text>'; m = C.addMonths(m, step); }
    ev.sort((a, b) => a.date < b.date ? -1 : 1).forEach((e, i) => { const up = (i % 2 === 0) !== !!e.row, yy = up ? Y - 30 - (i % 3) * 14 : Y + 50 + (i % 3) * 14;
      svg += '<line x1="' + x(e.date) + '" x2="' + x(e.date) + '" y1="' + Y + '" y2="' + (up ? yy + 4 : yy - 12) + '" stroke="' + e.color + '" stroke-dasharray="2 2"/><circle cx="' + x(e.date) + '" cy="' + Y + '" r="6" fill="' + e.color + '"/><text x="' + x(e.date) + '" y="' + yy + '" text-anchor="middle" fill="' + e.color + '" font-weight="bold">' + esc(e.label) + ' ' + esc(C.fmtAr(e.date)) + '</text>'; });
    const vline = (d, label, color) => { svg += '<line x1="' + x(d) + '" x2="' + x(d) + '" y1="14" y2="' + (H - 10) + '" stroke="' + color + '" stroke-width="2"/><text x="' + x(d) + '" y="12" text-anchor="middle" fill="' + color + '" font-weight="bold">' + label + '</text>'; };
    if (end) vline(end, 'الإنجاز الحالي ' + C.fmtAr(end), end < TODAY && ['active', 'lagging', 'stopped'].includes(c.status) ? '#b3261e' : '#1f6f43');
    vline(TODAY, 'اليوم', '#b8913a');
    svg += '</svg>';
    return svg + '<div class="legend"><span><i style="background:#e8f4ec;border:1px solid #1f6f43"></i>مدة العقد (مع المدد والتوقف)</span><span><i style="background:#f3c98b"></i>توقف</span><span><i style="background:#b8913a"></i>ملحق / اليوم</span><span>الزمن يسير من اليمين إلى اليسار</span></div>';
  }
  function tabHist(c) {
    const h = c.history || [];
    return '<div class="tw"><table class="t"><thead><tr><th class="n">ت</th><th>من</th><th>إلى</th><th>رقم الكتاب</th><th>تاريخه</th><th>تفاصيل</th><th>بواسطة</th><th>وقت التسجيل</th></tr></thead><tbody>' +
      (h.map((x, i) => { const d = x.data || {}, extra = [d.reason, d.deviation ? 'الانحراف ' + d.deviation + '٪' : '', d.termType ? C.TERM_TYPES[d.termType] + (C.TERM_BY[d.termBy] ? ' بطلب ' + C.TERM_BY[d.termBy] : '') : '', d.cancelKind ? C.CANCEL_KINDS[d.cancelKind] : '', d.approval ? 'الموافقة: ' + d.approval : '', d.note].filter(Boolean).join(' · ');
        return '<tr><td class="n">' + (i + 1) + '</td><td>' + chip(x.from) + '</td><td>' + chip(x.to) + '</td><td>' + esc(d.docNo) + '</td><td>' + D(d.docDate) + '</td><td>' + esc(extra) + '</td><td>' + esc(x.by) + '</td><td class="reasons">' + esc((x.at || '').replace('T', ' ').slice(0, 16)) + '</td></tr>'; }).join('') ||
       '<tr><td colspan="8" class="empty">لم تتغير الحالة بعد</td></tr>') + '</tbody></table></div>';
  }

  /* ---------------- محفظة الضمانات ---------------- */
  function viewGuarantees() {
    const rows = [];
    DB.records.forEach(c => (c.guarantees || []).forEach(g => rows.push({ c, g, bank: bankName(g) })));
    const live = rows.filter(r => !['released', 'liquidated'].includes(r.g.status));
    const banks = [...new Set(rows.map(r => r.bank).filter(Boolean))].sort();
    const list = (S.bank ? live.filter(r => r.bank === S.bank) : live).sort((a, b) => (a.g.expiryDate || '9') < (b.g.expiryDate || '9') ? -1 : 1);
    const byBank = {}; live.forEach(r => { const k = r.bank || 'بلا مصرف'; byBank[k] = byBank[k] || { n: 0, s: 0 }; byBank[k].n++; byBank[k].s += C.num(r.g.amount); });
    return '<div class="row"><h1>محفظة الضمانات</h1><span class="sp"></span><select id="bankf" style="inline-size:auto">' + sel(Object.fromEntries(banks.map(b => [b, b])), S.bank, 'كل المصارف') + '</select><button class="btn ghost" data-act="gTpl" title="ملف Excel بعقود البرنامج وضماناتها يكمله القسم المعني ثم يُستورد">قالب Excel للإكمال</button><button class="btn ghost" data-act="gImp">استيراد سجل الضمانات</button><button class="btn ghost" data-act="pdf">حفظ PDF</button></div>' +
      '<div class="kpis">' + Object.entries(byBank).map(([b, v]) => '<div class="kpi"><div class="v">' + v.n + '</div><div class="l">' + esc(b) + ' — ' + money(v.s) + '</div></div>').join('') + '</div>' +
      '<div class="tw"><table class="t"><thead><tr><th class="n">ت</th><th>الاضبارة</th><th>المشروع</th><th>النوع</th><th>المصرف</th><th>رقم الخطاب</th><th>المبلغ</th><th>الانتهاء</th><th>متبقٍ</th><th>تأييد الصدور</th><th>الحالة</th></tr></thead><tbody>' +
      (list.map((r, i) => '<tr class="click" data-act="openC" data-id="' + r.c.id + '" data-tab="guar"><td class="n">' + (i + 1) + '</td><td>' + esc(r.c.fileNo) + '</td><td>' + esc(r.c.title) + '</td><td>' + esc(C.GUARANTEE_TYPES[r.g.type]) + '</td><td>' + esc(r.bank) + '</td><td>' + esc(r.g.letterNo) + '</td><td class="m">' + money(r.g.amount) + '</td><td>' + D(r.g.expiryDate) + '</td><td>' + gLeft(r.g) + '</td><td>' + (r.g.confirmDate ? D(r.g.confirmDate) : '<span style="color:var(--amber)">لم يُؤيَّد</span>') + '</td><td>' + esc(C.GUARANTEE_STATUSES[r.g.status]) + '</td></tr>').join('') ||
       '<tr><td colspan="11" class="empty">لا ضمانات سارية</td></tr>') + '</tbody></table></div>';
  }
  ACT.pdf = async () => { const p = await host.pdf('محفظة الضمانات ' + TODAY); if (p) toast('حُفظ: ' + p); };
  /* سجل الضمانات بملف Excel (guarxlsx.js): قالب يكمله القسم المعني، ثم استيراد بمعاينة قبل الحفظ */
  ACT.gTpl = async () => { const p = await host.saveBin('سجل الضمانات ' + TODAY + '.xlsx', GuarXlsx.template(DB, { date: TODAY })); if (p) toast('حُفظ القالب: ' + p); };
  const G_LABEL = Object.fromEntries(GuarXlsx.COLS.map(([k, h]) => [k, h.replace(/\s*\*$/, '')])); G_LABEL.bankId = G_LABEL.bankName = G_LABEL.bank;
  ACT.gImp = async () => {
    const files = await host.pickXlsx('اختر ملف سجل الضمانات'); if (!files || !files.length) return;
    const f = files[0]; S.gimp = f.error ? { error: f.error } : GuarXlsx.parse(f.sheets, DB, RULES); S.gimp.fileName = f.fileName;
    const r = S.gimp, ACTN = { add: 'ضمان جديد', update: 'تحديث', error: 'مرفوض' };
    if (r.error) { openDlg('<h3>استيراد سجل الضمانات</h3><div class="msg err">' + esc(r.fileName + ': ' + r.error) + '</div><div class="row"><button class="btn ghost" data-act="close">إغلاق</button></div>'); return; }
    const shown = r.rows.filter(x => x.action !== 'same' || x.notes.length);
    openDlg('<h3>استيراد سجل الضمانات — معاينة قبل الحفظ</h3><div class="reasons">' + esc(r.fileName) + ' · ورقة «' + esc(r.sheet) + '». الخلية الفارغة لا تمسح قيمة مسجّلة، والصف المرفوض لا يُستورد حتى يُصحَّح في الملف.</div>' +
      '<div class="kpis"><div class="kpi"><div class="v">' + r.added + '</div><div class="l">ضمانات جديدة</div></div><div class="kpi"><div class="v">' + r.updated + '</div><div class="l">تُحدَّث</div></div><div class="kpi"><div class="v">' + r.same + '</div><div class="l">بلا تغيير</div></div><div class="kpi"><div class="v" style="' + (r.errors ? 'color:var(--red)' : '') + '">' + r.errors + '</div><div class="l">مرفوضة</div></div><div class="kpi"><div class="v">' + r.newBanks.length + '</div><div class="l">مصارف تُضاف للأطراف</div></div></div>' +
      (r.newBanks.length ? '<div class="msg info">مصارف جديدة: ' + esc(r.newBanks.join('، ')) + '</div>' : '') +
      (shown.length ? '<div class="tw" style="max-block-size:320px"><table class="t"><thead><tr><th class="n">الصف</th><th>رقم العقد</th><th>المشروع</th><th>الإجراء</th><th>التفاصيل</th></tr></thead><tbody>' +
        shown.map(x => '<tr><td class="n">' + x.row + '</td><td>' + esc(x.contractNo || '') + '</td><td>' + esc(String(x.title || '').slice(0, 60)) + '</td><td' + (x.action === 'error' ? ' style="color:var(--red)"' : '') + '>' + (ACTN[x.action] || 'بلا تغيير') + '</td><td class="reasons">' +
          esc([].concat(x.errors || [], x.action === 'update' ? ['يتغير: ' + [...new Set(x.changes.map(k => G_LABEL[k] || k))].join('، ')] : [], x.action === 'add' ? [(C.GUARANTEE_TYPES[x.f.type] || '') + ' ' + (x.f.letterNo || '') + ' — ' + money(x.f.amount)] : [], x.notes).join(' · ')) + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="empty">لا صفوف مكتملة في الملف</div>') +
      '<div class="row" style="margin-block-start:12px"><button class="btn gold" data-act="gImpDo"' + (r.added + r.updated ? '' : ' disabled') + '>استيراد وحفظ (' + (r.added + r.updated) + ')</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.gImpDo = async () => {
    const r = S.gimp; if (!r || r.error) return;
    const a = GuarXlsx.apply(DB, r);
    await persist({ action: 'استيراد سجل الضمانات', detail: r.fileName + ' — جديدة ' + r.added + '، محدَّثة ' + r.updated + '، مرفوضة ' + r.errors + (a.banks ? '، مصارف جديدة ' + a.banks : '') });
    S.gimp = null; closeDlg(); render(); toast('استُورد ' + r.added + ' ضماناً جديداً وحُدِّث ' + r.updated);
  };

  /* ---------------- الأطراف: ملف الشركة ---------------- */
  function partyStats() {
    const m = {}; DB.records.forEach(c => { const k = c.supplierId; if (!k) return; const s = m[k] = m[k] || { n: 0, sum: 0, years: new Set(), lag: 0 }; s.n++; s.sum += C.currentAmount(c); const y = yearOfC(c); if (y) s.years.add(y); if (['lagging', 'withdrawn'].includes(c.status)) s.lag++; });
    DB.records.forEach(c => (c.guarantees || []).forEach(g => { if (g.bankId) { const s = m[g.bankId] = m[g.bankId] || { n: 0, sum: 0, years: new Set(), lag: 0 }; s.n++; } }));
    return m;
  }
  function viewParties() {
    const st = partyStats(), q = Importer.RN(S.pq || '');
    const list = DB.parties.filter(p => (!S.prole || p.role === S.prole) && (!q || Importer.RN([p.name].concat(p.aliases || [], p.manager || '').join(' ')).includes(q)))
      .sort((a, b) => ((st[b.id] || {}).n || 0) - ((st[a.id] || {}).n || 0) || a.name.localeCompare(b.name, 'ar'));
    return '<div class="row"><h1>الأطراف</h1><span class="sp"></span><input id="pq" placeholder="بحث بالاسم أو المدير المفوض" style="inline-size:260px" value="' + esc(S.pq || '') + '"><select id="prf">' + sel(C.PARTY_ROLES, S.prole, 'كل الصفات') + '</select><button class="btn ghost" data-act="mopImp" title="القائمة السوداء والشركات المتلكئة من منصة وزارة التخطيط">القائمة السوداء (التخطيط)</button><button class="btn ghost" data-act="tsBulk" title="تحقق الشركات من دائرة تسجيل الشركات">مسجل الشركات</button><button class="btn" data-act="xlsxCo" title="كل الشركات ومعلوماتها وعقودها وعطاءاتها">تقرير الشركات (Excel)</button><button class="btn gold" data-act="pForm">＋ طرف</button></div>' +
      '<div class="sumline">' + list.length + ' طرفاً · الترتيب حسب عدد العقود · «دمج» يجمع اسمين لشركة واحدة كُتبت بصيغتين</div>' +
      '<div class="tw"><table class="t"><thead><tr><th class="n">ت</th><th>الاسم</th><th>الصفة</th><th class="n">العقود</th><th>مجموع المبالغ</th><th>السنوات</th><th>المدير المفوض</th><th>الهاتف</th><th></th></tr></thead><tbody>' +
      (list.slice(0, 600).map((p, i) => { const s = st[p.id] || { n: 0, sum: 0, years: new Set(), lag: 0 };
        return '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(p.name) + (p.jv ? ' <span class="st scheduled" title="تضامن بين أكثر من شركة">تضامن</span>' : '') + (p.blacklisted ? ' <span class="chip" style="background:var(--red)">مدرجة</span>' : '') + (p.mopLag ? ' <span class="chip" style="background:var(--amber)">متلكئة (التخطيط)</span>' : '') + (s.lag ? ' <span class="st missed">' + s.lag + ' متلكئ/مسحوب</span>' : '') + ((p.aliases || []).length ? '<div class="reasons">يُكتب أيضاً: ' + esc(p.aliases.join('، ')) + '</div>' : '') + '</td><td style="white-space:nowrap">' + esc(C.PARTY_ROLES[p.role]) + '</td><td class="n">' + (s.n || '—') + '</td><td class="m">' + (s.sum ? money(s.sum) : '') + '</td><td class="reasons">' + [...s.years].sort().join('، ') + '</td><td>' + esc(p.manager || '') + '</td><td class="m">' + esc(p.phone || '') + '</td>' +
          '<td class="n" style="white-space:nowrap">' + (p.role === 'supplier' && s.n ? '<button class="btn sm" data-act="coContracts" data-id="' + p.id + '">العقود</button> ' : '') + '<button class="btn sm ghost" data-act="pForm" data-id="' + p.id + '">تعديل</button> ' + (p.role === 'supplier' ? '<button class="btn sm ghost" data-act="pMerge" data-id="' + p.id + '">دمج</button>' : '') + '</td></tr>'; }).join('') ||
       '<tr><td colspan="9" class="empty">أضف الشركات والمصارف هنا، أو استورد سجل العقود من صفحة العقود</td></tr>') + '</tbody></table></div>';
  }
  /* ---------------- القائمة السوداء والمتلكئة: منصة وزارة التخطيط ---------------- */
  function mopLine(p) {
    const M = p && p.mop; if (!M || !(M.entries || []).length) return '';
    return '<div class="msg ' + (p.blacklisted ? 'err' : p.mopLag ? 'warn' : 'info') + '" style="margin:6px 0;grid-column:1/-1"><b>منصة وزارة التخطيط</b> (تحديث ' + D(String(M.at || '').slice(0, 10)) + '): ' +
      M.entries.map(e => esc(Blacklist.LISTS[e.list] ? Blacklist.LISTS[e.list].label : e.list) + ' — «' + esc(e.name) + '»: ' + esc(Blacklist.summary(e))).join('<br>') + '</div>';
  }
  const mopLast = () => DB.parties.reduce((a, p) => (p.mop && p.mop.at > a ? p.mop.at : a), '');
  ACT.mopImp = () => {
    const L = Blacklist.LISTS, last = mopLast();
    openDlg('<h3>القائمة السوداء والشركات المتلكئة — منصة وزارة التخطيط</h3>' +
      '<div class="reasons">يفتح البرنامج صفحات «منصة الاستعلام عن الشركات المدرجة في القائمة السوداء والمتلكئة» (blacklist.mop.gov.iq) ويقرأ قوائمها كاملة، ثم يطابقها بشركات البرنامج ويعرض النتيجة قبل الحفظ. ' +
      'تحتاج الحاسبة إلى اتصال بالإنترنت. ' + (last ? 'آخر تحديث: <b>' + D(last.slice(0, 10)) + '</b>.' : 'لم تُحدَّث من قبل.') + '</div>' +
      '<div class="form" id="mopK" style="margin-block:10px">' + Object.entries(L).map(([k, x]) => '<label class="cbx wide"><input type="checkbox" data-mk="' + k + '" checked> ' + esc(x.label) + '</label>').join('') + '</div>' +
      '<div id="mopP"></div><div class="row"><button class="btn gold" data-act="mopGo"' + (host.mopFetch ? '' : ' disabled title="متاح في نسخة Windows"') + '>جلب من المنصة</button><button class="btn ghost" data-act="mopXlsx" title="إن لم تفتح المنصة: انسخ جدولها إلى Excel ثم اختر الملف">من ملف Excel…</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.mopGo = async () => {
    const keys = [...document.querySelectorAll('[data-mk]')].filter(x => x.checked).map(x => x.dataset.mk); if (!keys.length) return;
    const P = $('#mopP'), st = {}; const show = () => { P.innerHTML = '<div class="msg info">' + keys.map(k => esc(Blacklist.LISTS[k].label) + ': ' + (st[k] || 'بالانتظار')).join('<br>') + '</div>'; };
    show(); document.querySelectorAll('#dlg button').forEach(b => { b.disabled = true; });
    if (!ACT.mopGo.bound && host.onMopProg) { ACT.mopGo.bound = true; host.onMopProg((k, s, n, err) => { if (ACT.mopGo.st) { ACT.mopGo.st[k] = s === 'loading' ? 'جارٍ الجلب…' : s === 'done' ? n + ' شركة ✓' : 'تعذّر: ' + err; ACT.mopGo.show && ACT.mopGo.show(); } }); }
    ACT.mopGo.st = st; ACT.mopGo.show = show;
    const r = await host.mopFetch(keys); ACT.mopGo.st = null;
    document.querySelectorAll('#dlg button').forEach(b => { b.disabled = false; });
    if (!r || r.error) { P.innerHTML = '<div class="msg err">' + esc((r && r.error) || 'تعذّر الجلب') + '</div>'; return; }
    const parsed = Object.entries(r.lists).map(([k, v]) => v.error ? { key: k, error: v.error, entries: [] } : Object.assign(Blacklist.parse(k, v.head, v.rows), { total: v.total }));
    mopPreview(parsed, r.at);
  };
  ACT.mopXlsx = async () => {
    const files = await host.pickXlsx('اختر ملف Excel منسوخاً من منصة وزارة التخطيط', { single: true }); if (!files || !files.length) return;
    const f = files[0], parsed = [];
    if (f.error) { $('#mopP').innerHTML = '<div class="msg err">' + esc(f.fileName + ': ' + f.error) + '</div>'; return; }
    (f.sheets || []).forEach(sh => { const h = Blacklist.findHeader(sh.rows); if (h < 0) return; const head = sh.rows[h].map(x => String(x == null ? '' : x)), k = Blacklist.guessList(head) || 'contracts';
      parsed.push(Blacklist.parse(k, head, sh.rows.slice(h + 1).map(r => (r || []).map(x => String(x == null ? '' : x))))); });
    if (!parsed.length) { $('#mopP').innerHTML = '<div class="msg err">لم يُعثر في الملف على جدول فيه «اسم الشركة» و«وضع الشركة»</div>'; return; }
    mopPreview(parsed, new Date().toISOString());
  };
  function mopPreview(parsed, at) {
    const entries = parsed.flatMap(x => x.entries), M = Blacklist.match(DB.parties, entries);
    S.mop = { at, found: {} };
    const rowsOf = (arr, op, def) => arr.map(x => { S.mop.found[x.party.id] = x.entries;
      return '<tr><td><input type="checkbox" data-mop="' + x.party.id + '" data-op="' + (op || (x.kind === 'lag' ? 'lag1' : 'black1')) + '"' + ((def == null ? x.sure : def) ? ' checked' : '') + '></td><td><b>' + esc(x.party.name) + '</b>' + (x.why ? '<div class="reasons">' + esc(x.why) + '</div>' : '') + '</td><td>' +
        (x.entries.length ? x.entries.map(e => '«' + esc(e.name) + '»' + (e.manager ? ' — ' + esc(e.manager) : '') + '<div class="reasons">' + esc(Blacklist.LISTS[e.list].label + ': ' + Blacklist.summary(e)) + '</div>').join('') : '—') +
        '</td><td>' + (x.sure ? '<span class="st done">مؤكدة</span>' : '<span class="st scheduled">تشابه في الاسم فقط</span>') + '</td></tr>'; }).join('');
    const sec = (t, arr, op, def) => arr.length ? '<tr><th colspan="4" style="background:var(--bg2,#eee);color:inherit">' + t + ' (' + arr.length + ')</th></tr>' + rowsOf(arr, op, def) : '';
    const errs = parsed.filter(x => x.error).map(x => (Blacklist.LISTS[x.key] || {}).label + ': ' + x.error);
    const body = sec('تُؤشَّر مدرجة في القائمة السوداء', M.add) + sec('تُؤشَّر متلكئة في وزارة التخطيط', M.lagAdd) + sec('تشابه في الاسم: قرّر لكل شركة', M.maybe, null, false) +
      sec('مؤشرة عندنا مدرجة، والمنصة تقول مرفوعة أو لم تعد فيها: يُرفع التأشير', M.lift, 'black0') + sec('تُرفع من المتلكئة', M.lagLift, 'lag0');
    openDlg('<h3>نتيجة المطابقة مع منصة وزارة التخطيط</h3>' + (errs.length ? '<div class="msg err">' + errs.map(esc).join('<br>') + '</div>' : '') +
      '<div class="sumline">' + parsed.filter(x => !x.error).map(x => esc((Blacklist.LISTS[x.key] || {}).label || x.key) + ': ' + x.entries.length + ' شركة (' + x.entries.filter(Blacklist.active).length + ' مدرجة حالياً)').join(' · ') + '</div>' +
      '<div class="sumline">شركات البرنامج: ' + DB.parties.filter(p => p.role === 'supplier').length + ' · وُجد منها في القوائم ' + M.hits + ' · مدرجة عندنا وما زالت مدرجة: ' + M.keep.length + '</div>' +
      (body ? '<div class="tw" style="max-block-size:55vh"><table class="t"><thead><tr><th></th><th>شركة البرنامج</th><th>في المنصة</th><th>المطابقة</th></tr></thead><tbody>' + body + '</tbody></table></div>'
        : '<div class="msg ok">لا تغيير: لا شركة من شركات البرنامج تحتاج تأشيراً جديداً.</div>') +
      '<div class="reasons">المطابقة «مؤكدة» إذا تطابق الاسم الكامل أو المدير المفوض. «تشابه في الاسم فقط» قد تكون شركة أخرى بالاسم نفسه: راجع المدير المفوض وقرار الإدراج قبل التأشير.</div>' +
      '<div class="row"><button class="btn gold" data-act="mopApply"' + (body ? '' : ' disabled') + '>حفظ المؤشَّر</button><button class="btn ghost" data-act="close">إغلاق</button></div>');
  }
  ACT.mopApply = async () => {
    const dec = {}; document.querySelectorAll('[data-mop]').forEach(x => { if (!x.checked) return; const d = dec[x.dataset.mop] = dec[x.dataset.mop] || { id: x.dataset.mop };
      const op = x.dataset.op; if (op === 'black1') d.black = true; if (op === 'black0') d.black = false; if (op === 'lag1') d.lag = true; if (op === 'lag0') d.lag = false; });
    const list = Object.values(dec); if (!list.length) { closeDlg(); return; }
    const n = Blacklist.apply(DB.parties, list, S.mop.found, S.mop.at);
    await persist({ action: 'تحديث القائمة السوداء من وزارة التخطيط', detail: list.map(d => (party(d.id) || {}).name + (d.black === true ? ' ← مدرجة' : d.black === false ? ' ← مرفوعة' : '') + (d.lag === true ? ' ← متلكئة' : d.lag === false ? ' ← رُفعت من المتلكئة' : '')).join('، ') });
    closeDlg(); render(); toast('حُدّثت ' + n + ' شركة من قوائم وزارة التخطيط');
  };
  /* ---------------- دائرة تسجيل الشركات (tasjeel.mot.gov.iq) ---------------- */
  function regLine(p) {
    const R = p && p.reg; if (!R) return '';
    const iss = Registrar.issues(R, p), bad = iss.some(x => x.level === 'bad');
    return '<div class="msg ' + (bad ? 'err' : iss.length ? 'warn' : 'ok') + '" style="margin:6px 0;grid-column:1/-1"><b>مسجل الشركات</b> (تحديث ' + D(String(R.at || '').slice(0, 10)) + '): «' + esc(R.name) + '» — ' + esc(Registrar.summary(R)) +
      (iss.length ? '<br>' + iss.map(x => esc(x.text)).join(' · ') : '') + ((R.people || []).length ? '<div class="reasons">' + R.people.slice(0, 12).map(x => esc(x.name + (x.role ? ' (' + x.role + ')' : ''))).join('، ') + '</div>' : '') + '</div>';
  }
  const regProg = {};
  function regBind() { if (regBind.ok || !host.onRegProg) return; regBind.ok = true; host.onRegProg((id, k, st, n, err) => { const f = regProg.fn; if (f) f(id, k, st, n, err); }); }
  ACT.tsOpen = d => {
    const p = party(d.id); if (!p) return;
    S.reg = { id: p.id, found: [] };
    openDlg('<h3>مسجل الشركات: ' + esc(p.name) + '</h3><div class="reasons">يبحث البرنامج في صفحات «الاستعلام عن الشركات» لدائرة تسجيل الشركات (tasjeel.mot.gov.iq) ويعرض الإضبارات المطابقة لتختار الصحيحة. يحتاج اتصالاً بالإنترنت.</div>' + regLine(p) +
      '<div class="form" style="margin-block:8px"><label class="wide">نص البحث (الاسم الصريح للشركة دون «شركة»، أو رقم الإضبارة)<input id="regQ" value="' + esc(Registrar.term(p)) + '"></label>' +
      Object.entries(Registrar.KINDS).map(([k, x]) => '<label class="cbx"><input type="checkbox" data-rk="' + k + '"' + (p.reg && p.reg.fileNo ? (k === p.reg.kind ? ' checked' : '') : (k !== 'public' && k !== 'foreign' ? ' checked' : '')) + '> ' + esc(x.label) + '</label>').join('') + '</div>' +
      '<div id="regP"></div><div class="row"><button class="btn gold" data-act="tsGo" data-id="' + p.id + '"' + (host.regSearch ? '' : ' disabled title="متاح في نسخة Windows"') + '>بحث</button><button class="btn ghost" data-act="close">إغلاق</button></div>');
  };
  ACT.tsGo = async d => {
    const p = party(d.id), q = ($('#regQ').value || '').trim(), kinds = [...document.querySelectorAll('[data-rk]')].filter(x => x.checked).map(x => x.dataset.rk);
    if (q.length < 2 || !kinds.length) { $('#regP').innerHTML = msgs(['اكتب نص البحث واختر نوعاً واحداً على الأقل']); return; }
    regBind(); const st = {}; const P = $('#regP');
    const show = () => { P.innerHTML = '<div class="msg info">' + kinds.map(k => esc(Registrar.KINDS[k].label) + ': ' + (st[k] || 'بالانتظار')).join(' · ') + '</div>'; }; show();
    regProg.fn = (id, k, s2, n, err) => { st[k] = s2 === 'loading' ? 'جارٍ…' : s2 === 'done' ? n + ' صفاً' : 'تعذّر: ' + err; show(); };
    document.querySelectorAll('#dlg button').forEach(b => { b.disabled = true; });
    const r = await host.regSearch([{ id: p.id, term: q, kinds }]); regProg.fn = null;
    document.querySelectorAll('#dlg button').forEach(b => { b.disabled = false; });
    if (!r || r.error) { P.innerHTML = '<div class="msg err">' + esc((r && r.error) || 'تعذّر البحث') + '</div>'; return; }
    const res = r.results[0] ? r.results[0].results : {}, all = [], errs = [], cut = [];
    for (const [k, v] of Object.entries(res)) { if (v.error) { errs.push(Registrar.KINDS[k].label + ': ' + v.error); continue; } if (v.cut) cut.push(Registrar.KINDS[k].label); all.push(...Registrar.parse(k, v.head, v.rows).companies); }
    const ranked = Registrar.rank(p, all), seen = new Set(ranked.map(x => x.c)), rest = all.filter(c => !seen.has(c)).slice(0, 40);
    S.reg = { id: p.id, found: ranked.map(x => x.c).concat(rest), at: r.at };
    const row = (c, i, x) => { const iss = Registrar.issues(c, p);
      return '<tr><td><input type="radio" name="regPick" value="' + i + '"' + (i === 0 && x && x.sure ? ' checked' : '') + '></td><td><b>' + esc(c.name) + '</b><div class="reasons">' + esc(c.kindLabel) + (c.fileNo ? ' · إضبارة ' + esc(c.fileNo) : '') + (c.certNo ? ' · شهادة ' + esc(c.certNo) : '') + (c.certDate ? ' · ' + esc(c.certDate) : '') + '</div></td>' +
        '<td>' + esc(c.activity || '—') + (c.capital != null ? '<div class="reasons">رأس المال ' + money(c.capital) + '</div>' : '') + '</td><td>' + esc((c.people || []).slice(0, 4).map(x => x.name + (x.role ? ' (' + x.role + ')' : '')).join('، ') || '—') + '</td>' +
        '<td>' + (iss.length ? iss.map(x => '<span class="st ' + (x.level === 'bad' ? 'missed' : 'scheduled') + '">' + esc(x.text) + '</span>').join(' ') : '<span class="st done">لا مؤشرات</span>') + (x ? '<div class="reasons">' + [x.file ? 'الإضبارة المرتبطة' : '', x.full ? 'الاسم الكامل' : x.core ? 'الاسم الصريح' : '', x.mgr ? 'المدير المفوض' : ''].filter(Boolean).join(' + ') + '</div>' : '') + '</td></tr>'; };
    P.innerHTML = (errs.length ? '<div class="msg err">' + errs.map(esc).join('<br>') + '</div>' : '') + (cut.length ? '<div class="msg warn">نتائج كثيرة في: ' + esc(cut.join('، ')) + '. اكتب الاسم أدق أو ابحث برقم الإضبارة.</div>' : '') +
      (S.reg.found.length ? '<div class="sumline">' + all.length + ' شركة في النتيجة · ' + ranked.length + ' مطابقة لاسم الشركة أو مديرها' + (rest.length ? ' · وأقرب ' + rest.length + ' غيرها' : '') + '</div><div class="tw" style="max-block-size:50vh"><table class="t"><thead><tr><th></th><th>الشركة في المسجل</th><th>النشاط</th><th>الأشخاص</th><th>المؤشرات</th></tr></thead><tbody>' +
        ranked.map((x, i) => row(x.c, i, x)).join('') + rest.map((c, j) => row(c, ranked.length + j, null)).join('') + '</tbody></table></div>' +
        '<div class="row" style="margin-block-start:8px"><button class="btn gold" data-act="tsLink" data-id="' + p.id + '">ربط الإضبارة المختارة وحفظ</button></div>' : '<div class="msg warn">لا نتيجة. جرّب جزءاً أقصر من الاسم، أو أنواعاً أخرى.</div>');
  };
  ACT.tsLink = async d => {
    const p = party(d.id), el = document.querySelector('[name=regPick]:checked'); if (!el) { toast('اختر الإضبارة الصحيحة أولاً'); return; }
    const c = S.reg.found[+el.value]; p.reg = Registrar.snapshot(c, S.reg.at || new Date().toISOString());
    if (!p.manager && p.reg.manager) p.manager = p.reg.manager; if (!p.address && p.reg.address) p.address = p.reg.address; p.updated = Date.now();
    await persist({ action: 'ربط شركة بمسجل الشركات', detail: p.name + ' ← إضبارة ' + (c.fileNo || '—') + ' (' + c.kindLabel + ')' }); closeDlg(); render(); toast('رُبطت «' + p.name + '» بالإضبارة ' + (c.fileNo || ''));
  };
  /* التحقق الجماعي: المرتبطة تُحدَّث برقم إضبارتها، وغير المرتبطة يُقترح لها ربط إن طابق اسمها الكامل إضبارة واحدة */
  ACT.tsBulk = () => {
    const sup = DB.parties.filter(p => p.role === 'supplier'), used = new Set(DB.records.map(c => c.supplierId).filter(Boolean));
    openDlg('<h3>التحقق الجماعي من مسجل الشركات</h3><div class="reasons">يبحث البرنامج عن كل شركة في صفحتي «المحدودة» و«المؤرشفة» (والمرتبطة سابقاً في نوع إضبارتها)، بطلب كل ثانية تقريباً حتى لا يُثقل موقع الدائرة. ثم تُعرض النتيجة قبل الحفظ.</div>' +
      '<div class="form" style="margin-block:8px"><label class="wide">الشركات<select id="regWho"><option value="used">المتعاقدة فقط (' + sup.filter(p => used.has(p.id)).length + ')</option><option value="all">كل الشركات (' + sup.length + ')</option><option value="unlinked">غير المرتبطة بإضبارة (' + sup.filter(p => !p.reg).length + ')</option></select></label></div>' +
      '<div id="regP"></div><div class="row"><button class="btn gold" data-act="tsBulkGo"' + (host.regSearch ? '' : ' disabled title="متاح في نسخة Windows"') + '>ابدأ</button><button class="btn ghost" data-act="tsBulkStop">إيقاف</button><button class="btn ghost" data-act="close">إغلاق</button></div>');
  };
  ACT.tsBulkStop = () => { if (host.regStop) host.regStop(); };
  ACT.tsBulkGo = async () => {
    const who = $('#regWho').value, used = new Set(DB.records.map(c => c.supplierId).filter(Boolean));
    const list = DB.parties.filter(p => p.role === 'supplier' && (who === 'all' || (who === 'used' ? used.has(p.id) : !p.reg)));
    const jobs = list.map(p => ({ id: p.id, term: Registrar.term(p), kinds: p.reg && p.reg.fileNo ? [p.reg.kind] : Registrar.QUICK })).filter(j => j.term.length >= 2);
    if (!jobs.length) return;
    regBind(); let done = 0; const P = $('#regP');
    regProg.fn = (id, k, st) => { if (st !== 'loading' && k === jobs.find(j => j.id === id).kinds.slice(-1)[0]) done++; P.innerHTML = '<div class="msg info">' + done + ' من ' + jobs.length + ' شركة · ' + esc((party(id) || {}).name || '') + ' — ' + esc(Registrar.KINDS[k].label) + '</div>'; };
    document.querySelectorAll('#dlg button:not([data-act=tsBulkStop])').forEach(b => { b.disabled = true; });
    const r = await host.regSearch(jobs, { gap: 900 }); regProg.fn = null;
    document.querySelectorAll('#dlg button').forEach(b => { b.disabled = false; });
    if (!r || r.error) { P.innerHTML = '<div class="msg err">' + esc((r && r.error) || 'تعذّر البحث') + '</div>'; return; }
    const upd = [], link = [], pick = [], none = [], fail = [];
    for (const x of r.results) {
      const p = party(x.id); if (!p) continue;
      const errs = Object.values(x.results).filter(v => v.error); if (errs.length === Object.keys(x.results).length) { fail.push({ p, why: errs[0].error }); continue; }
      const all = Object.entries(x.results).filter(([, v]) => !v.error).flatMap(([k, v]) => Registrar.parse(k, v.head, v.rows).companies), R = Registrar.rank(p, all);
      if (p.reg && p.reg.fileNo) { const c = (R.find(y => y.file) || {}).c; if (c) upd.push({ p, c }); else none.push({ p, why: 'لم تظهر إضبارتها ' + p.reg.fileNo }); continue; }
      const sure = R.filter(y => y.sure && y.full);
      if (sure.length === 1) link.push({ p, c: sure[0].c }); else if (R.length) pick.push({ p, n: R.length }); else none.push({ p, why: 'لا نتيجة باسمها الصريح' });
    }
    S.tsBulk = { at: r.at, items: upd.concat(link) };
    const tr = (x, i, sec) => { const iss = Registrar.issues(x.c, x.p), old = x.p.reg ? Registrar.issues(x.p.reg, x.p).map(y => y.text).join('،') : null, ch = old != null && old !== iss.map(y => y.text).join('،');
      return '<tr><td><input type="checkbox" data-rb="' + i + '" checked></td><td><b>' + esc(x.p.name) + '</b></td><td>«' + esc(x.c.name) + '»<div class="reasons">' + esc(Registrar.summary(x.c)) + '</div></td><td>' + (iss.length ? iss.map(y => '<span class="st ' + (y.level === 'bad' ? 'missed' : 'scheduled') + '">' + esc(y.text) + '</span>').join(' ') : '<span class="st done">لا مؤشرات</span>') + (ch ? '<div class="reasons"><b>تغيّر</b> عن التحديث السابق</div>' : '') + '</td></tr>'; };
    const sec = (t, n) => '<tr><th colspan="4" style="background:var(--bg2,#eee);color:inherit">' + t + ' (' + n + ')</th></tr>';
    const simple = (t, arr, f) => arr.length ? '<div class="msg ' + (f ? 'warn' : 'info') + '"><b>' + t + ' (' + arr.length + ')</b>: ' + arr.slice(0, 60).map(x => '<a href="#" data-act="tsOpen" data-id="' + x.p.id + '">' + esc(x.p.name) + '</a>' + (x.why ? ' <span class="reasons">(' + esc(x.why) + ')</span>' : '')).join('، ') + '</div>' : '';
    P.innerHTML = (r.stopped ? '<div class="msg warn">أُوقف التحقق قبل نهايته: النتيجة لما بُحث فقط.</div>' : '') +
      (S.tsBulk.items.length ? '<div class="tw" style="max-block-size:45vh"><table class="t"><thead><tr><th></th><th>شركة البرنامج</th><th>في مسجل الشركات</th><th>المؤشرات</th></tr></thead><tbody>' +
        (upd.length ? sec('تحديث المرتبطة', upd.length) + upd.map((x, i) => tr(x, i)).join('') : '') + (link.length ? sec('ربط مقترح: الاسم الكامل يطابق إضبارة واحدة', link.length) + link.map((x, j) => tr(x, upd.length + j)).join('') : '') + '</tbody></table></div>' +
        '<div class="row" style="margin-block:8px"><button class="btn gold" data-act="tsBulkApply">حفظ المؤشَّر</button></div>' : '') +
      simple('تحتاج اختيار الإضبارة يدوياً (انقر الاسم)', pick, true) + simple('لم يُعثر عليها', none) + simple('تعذّر البحث', fail, true);
  };
  ACT.tsBulkApply = async () => {
    const B = S.tsBulk; let n = 0;
    document.querySelectorAll('[data-rb]').forEach(x => { if (!x.checked) return; const it = B.items[+x.dataset.rb]; it.p.reg = Registrar.snapshot(it.c, B.at); if (!it.p.manager && it.p.reg.manager) it.p.manager = it.p.reg.manager; it.p.updated = Date.now(); n++; });
    if (!n) return; await persist({ action: 'تحديث من مسجل الشركات', detail: n + ' شركة' }); closeDlg(); render(); toast('حُدّثت ' + n + ' شركة من مسجل الشركات');
  };
  ACT.coContracts = d => { Object.assign(S, { q: '', st: '', year: '', fund: '', ben: '', co: d.id }); go('contracts', null); };
  ACT.pForm = d => {
    const p = d.id ? party(d.id) : { role: 'supplier' };
    openDlg('<h3>' + (d.id ? 'تعديل طرف' : 'طرف جديد') + '</h3><div class="form" id="pform">' + inp('name', 'الاسم', p.name) + selF('role', 'الصفة', C.PARTY_ROLES, p.role) + inp('manager', 'المدير المفوض', p.manager) + inp('phone', 'الهاتف', p.phone) + inp('address', 'العنوان', p.address) +
      mopLine(p) + regLine(p) + '<label>مدرجة في القائمة السوداء<select data-k="blacklisted"><option value="">لا</option><option value="1"' + (p.blacklisted ? ' selected' : '') + '>نعم</option></select></label>' + inp('notes', 'ملاحظات', p.notes, 'textarea', { wide: true }) + '</div>' +
      '<div id="pmsg"></div><div class="row"><button class="btn gold" data-act="pSave" data-id="' + (d.id || '') + '">حفظ</button><button class="btn ghost" data-act="close">إلغاء</button>' + (d.id && p.role === 'supplier' ? '<span class="sp"></span><button class="btn ghost sm" data-act="tsOpen" data-id="' + d.id + '">مسجل الشركات</button>' : '') + '</div>');
  };
  ACT.pSave = async d => {
    const f = readForm($('#pform')); if (!f.name) { $('#pmsg').innerHTML = msgs(['الاسم مطلوب']); return; }
    if (DB.parties.some(p => p.id !== d.id && p.name === f.name && p.role === f.role)) { $('#pmsg').innerHTML = msgs(['الطرف موجود بالاسم والصفة نفسيهما']); return; }
    f.blacklisted = !!f.blacklisted;
    if (d.id) Object.assign(party(d.id), f, { updated: Date.now() }); else DB.parties.push(Object.assign({ id: C.uid(), updated: Date.now() }, f));
    await persist({ action: d.id ? 'تعديل طرف' : 'إضافة طرف', detail: f.name }); closeDlg(); render();
  };
  /* دمج شركتين: عقود المدموجة تنتقل إلى الباقية، واسمها يُحفظ صيغةً أخرى، فلا يعود منفصلاً عند إعادة الاستيراد */
  const bigrams = s => { const t = Importer.companyKey(s), o = new Set(); for (let i = 0; i < t.length - 1; i++) o.add(t.slice(i, i + 2)); return o; };
  const simil = (a, b) => { const A = bigrams(a), B = bigrams(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return 2 * n / (A.size + B.size); };
  ACT.pMerge = d => {
    const p = party(d.id), others = DB.parties.filter(x => x.role === 'supplier' && x.id !== p.id);
    const sug = others.map(x => [x, simil(p.name, x.name)]).filter(x => x[1] >= 0.55).sort((a, b) => b[1] - a[1]).slice(0, 6);
    openDlg('<h3>دمج «' + esc(p.name) + '» في شركة أخرى</h3><div class="reasons">تنتقل عقود «' + esc(p.name) + '» إلى الشركة المختارة، ويُحفظ اسمها صيغةً أخرى لها، وتُضاف هواتفها ومدراؤها، ثم تُحذف.</div>' +
      (sug.length ? '<div class="msg info">أسماء متقاربة: ' + sug.map(([x]) => '<a href="#" data-act="pMergePick" data-id="' + x.id + '">' + esc(x.name) + '</a>').join(' · ') + '</div>' : '') +
      '<div class="form" id="mform" style="margin-block-start:10px"><label class="wide">الشركة الباقية<select data-k="into" id="mInto"><option value="">— اختر —</option>' + others.sort((a, b) => a.name.localeCompare(b.name, 'ar')).map(x => '<option value="' + x.id + '">' + esc(x.name) + '</option>').join('') + '</select></label></div>' +
      '<div id="mmsg"></div><div class="row"><button class="btn gold" data-act="pMergeDo" data-id="' + p.id + '">دمج</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.pMergePick = d => { $('#mInto').value = d.id; };
  ACT.pMergeDo = async d => {
    const from = party(d.id), into = party($('#mInto').value); if (!into) { $('#mmsg').innerHTML = msgs(['اختر الشركة الباقية']); return; }
    let n = 0; DB.records.forEach(c => { if (c.supplierId === from.id) { c.supplierId = into.id; c.updated = Date.now(); n++; } });
    into.aliases = [...new Set((into.aliases || []).concat([from.name], from.aliases || []))].filter(x => x !== into.name);
    into.phones = [...new Set((into.phones || []).concat(from.phones || [], from.phone && !from.phones ? [from.phone] : []))]; into.managers = [...new Set((into.managers || []).concat(from.managers || []))];
    if (into.phones.length) into.phone = into.phones.join(' ، '); if (into.managers.length) into.manager = into.managers.join(' ، ');
    into.mergedKeys = [...new Set((into.mergedKeys || []).concat([from.key || Importer.companyKey(from.name)], from.mergedKeys || []))];
    into.blacklisted = into.blacklisted || from.blacklisted; into.updated = Date.now();
    DB.parties = DB.parties.filter(x => x.id !== from.id);
    await persist({ action: 'دمج شركتين', detail: from.name + ' ← ' + into.name + ' (' + n + ' عقداً)' }); closeDlg(); render(); toast('دُمجت: ' + n + ' عقداً انتقلت إلى ' + into.name);
  };

  /* ---------------- الإعدادات ---------------- */
  const RULE_FIELDS = [
    ['bidBond.min', 'أدنى نسبة للتأمينات الأولية ٪'], ['bidBond.max', 'أعلى نسبة للتأمينات الأولية ٪'], ['awardLetter.days', 'كتاب الإحالة بعد المصادقة (يوم عمل)'], ['signWarn.days', 'مدة إنذار الفائز بالتوقيع (يوم)'],
    ['framework2025From', 'تاريخ نفاذ تعليمات 2025 (لاقتراح الإطار)', 'date'],
    ['sign.2014.days', 'مهلة التوقيع — 2014 (يوم عمل)'], ['sign.2025.days', 'مهلة التوقيع — 2025 (يوم تقويمي)'], ['archive.2025.days', 'مهلة الأرشفة على المنصة — 2025 (يوم عمل)'],
    ['penalty.min', 'أدنى سقف للغرامة ٪'], ['penalty.max', 'أعلى سقف للغرامة ٪'], ['overhead.max', 'أعلى نسبة تحميلات إدارية ٪'], ['perfBond.pct', 'نسبة خطاب حسن التنفيذ ٪'],
    ['extensionCap.pct', 'سقف التمديدات قبل الإحالة إلى المركزية ٪'], ['changeCap.2025.pct', 'سقف أوامر التغيير — 2025 ٪'], ['amendGuarantee.days', 'مهلة ضمان الملحق (يوم عمل)'],
    ['guaranteeExpiry.before', 'التنبيه قبل انتهاء الضمان (يوم)'], ['stopNotice.days', 'مهلة إشعار المقاول بعد أمر التوقف (يوم)'], ['stop90.days', 'التوقف المستوجب للبحث — المقاولات (يوم)'],
    ['maintenance.months', 'مدة الصيانة الافتراضية (شهر)'], ['finalAccept.days', 'مهلة القبول النهائي بعد الصيانة (يوم)'], ['lagThreshold.pct', 'عتبة التلكؤ (انحراف ٪)'],
    ['stop90.decide', 'مهلة قرار الجهة بعد تجاوز التوقف (يوم)'], ['withdrawal.warn', 'إنذار ما قبل سحب العمل (يوم عمل)'], ['withdrawal.objection', 'اعتراض المقاول على السحب (يوم عمل)'], ['withdrawal.measure', 'ذرعة واقع الحال بعد السحب (يوم عمل)'], ['withdrawal.dev', 'انحراف سحب العمل ٪']
  ];
  const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
  function setP(o, p, v) { const ks = p.split('.'); let cur = o; ks.slice(0, -1).forEach(k => { cur = cur[k] = cur[k] || {}; }); cur[ks[ks.length - 1]] = v; }
  function viewSettings() {
    return '<div class="row"><h1>الإعدادات والقواعد</h1><span class="sp"></span><button class="btn ghost" data-act="gdSet" title="لرمز QR الذي يفتح نسخة العقد أو الكتاب في Drive">ربط Google Drive</button><button class="btn ghost" data-act="regLink">ربط بمشاريع النظام الموحد</button></div><div class="card"><div class="reasons">الأرقام أدناه تحكم التنبيهات والمنع في كل العقود. تُعدَّل عند صدور تعليمات أو إعمام جديد، ويُسجَّل التعديل في سجل التدقيق. الأحكام للاسترشاد ويُتحقق منها من النصوص الأصلية.</div>' +
      '<div class="form" id="sform" style="margin-block-start:12px">' + RULE_FIELDS.map(([k, l, t]) => inp(k, l, getP(RULES, k), t || 'number', { hint: esc((getP(RULES, k.split('.')[0]) || {}).ref || (getP(RULES, k.split('.').slice(0, 2).join('.')) || {}).ref || '') })).join('') +
      '<label>العطلة الأسبوعية' + [5, 6, 0, 4].map(d => '<span><input type="checkbox" data-wd="' + d + '" style="inline-size:auto"' + ((RULES.weekend || []).includes(d) ? ' checked' : '') + '> ' + ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d] + '</span>').join(' ') + '</label>' +
      '<label class="wide">العطل الرسمية (تاريخ في كل سطر بصيغة 2026-12-25)<textarea id="hol" rows="5" style="direction:ltr;text-align:end">' + esc((RULES.holidays || []).join('\n')) + '</textarea></label></div>' +
      '<div id="smsg"></div><div class="row"><button class="btn gold" data-act="sSave">حفظ الإعدادات</button><button class="btn ghost" data-act="sReset">استعادة القيم الافتراضية</button></div></div>' +
      syncCard() + usersCard() + lookCard() +
      '<h2>البيانات</h2><div class="card"><div class="reasons">مجلد البيانات: <span class="dir-ltr">' + esc(boot.dataDir) + '</span> · الإصدار ' + esc(boot.version) + ' · نسخة احتياطية يومية تلقائية (آخر 30 يوماً)</div>' +
      '<div class="row" style="margin-block-start:10px"><button class="btn ghost" data-act="folder">فتح مجلد البيانات</button><button class="btn ghost" data-act="exportJson">تصدير نسخة كاملة (JSON)</button>' + (DB.records.some(r => r.demo) ? '<button class="btn danger sm" data-act="undemo">حذف الأمثلة التجريبية</button>' : '') + '</div></div>' +
      '<h2>سجل التدقيق</h2><div id="audit" class="card reasons">جارٍ التحميل...</div>';
  }
  /* ---------------- المزامنة بين حاسبات القسم والتبادل مع القسم الهندسي ---------------- */
  const SY_HELP = {
    committee: 'لحاسبة تعمل عليها لجنة الفتح أو التحليل خارج القسم: لا تُحفظ عليها بيانات العقود، وتطلب من حاسبة الخادم مناقصات رمز اللجنة فقط عند الدخول. اكتب عنوان حاسبة الخادم (يجب أن يكون وضعها «حاسبة الخادم»). بعد الحفظ تُفتح شاشة دخول اللجان.',
    off: 'هذه الحاسبة وحدها: لا تتبادل البيانات مع غيرها. ويمكن مع ذلك تحديد مجلد التبادل مع القسم الهندسي.',
    server: 'حاسبة الخادم: تحفظ النسخة المرجعية لبيانات القسم (العقود، الأطراف، المخاطبات، القواعد) وتستقبل حاسبات القسم على الشبكة المحلية. تبقى مشغّلة وعليها البرنامج مفتوحاً أثناء الدوام، وهي التي تتبادل مع القسم الهندسي.',
    client: 'حاسبة في القسم: تجد حاسبة الخادم تلقائياً برمز القسم (أو بعنوانها)، وتتبادل معها التعديلات كل 30 ثانية وبعد كل حفظ. ما يُحذف هنا يُحذف هناك، والأحدث يغلب.',
    folder: 'مجلد مشترك: بلا خادم. كل حاسبة تكتب نسختها في مجلد يشترك فيه الجميع وتقرأ نسخ غيرها: مجلد في Google Drive على الحاسبة (برنامج Google Drive لسطح المكتب) أو مجلد مشترك على الشبكة. يصلح للحاسبات في مبانٍ مختلفة. النسخ مشفّرة برمز القسم.'
  };
  function syncCard() {
    return '<h2>المزامنة والتبادل</h2><div class="card" id="sycard"><div class="reasons">جارٍ التحميل...</div></div>';
  }
  const syStat = st => {
    if (!st) return '';
    const t = x => x ? new Date(x).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }) : '';
    let main = st.mode === 'off' ? ['grey', 'المزامنة معطلة'] : st.ok === false ? ['red', st.error || 'خطأ'] : st.mode === 'server' ? (st.ok ? ['green', 'حاسبة الخادم تعمل — عناوينها: ' + (st.addresses || []).join('، ') + ' (المنفذ ' + st.port + ')'] : ['amber', 'جارٍ التشغيل...'])
      : st.last ? ['green', 'متصلة' + (st.mode === 'client' && st.found ? ' بحاسبة الخادم «' + (st.foundName || st.found) + '»' : st.mode === 'folder' ? ' بالمجلد المشترك' : '') + ' — آخر مزامنة ' + t(st.last)] : ['amber', 'جارٍ الاتصال...'];
    const peers = st.mode === 'server' ? (st.peers || []) : st.mode === 'folder' ? (st.folderPeers || []) : [];
    return '<div class="systat ' + main[0] + '">● ' + esc(main[1]) + '</div>' +
      (peers.length ? '<div class="reasons">الحاسبات: ' + peers.map(p => esc(p.name) + (p.error ? ' (' + esc(p.error) + ')' : p.last ? ' (' + t(p.last) + ')' : '')).join('، ') + '</div>' : '') +
      (st.xdir ? '<div class="systat ' + (st.xError ? 'red' : 'green') + '">● القسم الهندسي: ' + esc(st.xError || ('آخر تبادل ' + t(st.xLast) + (st.xOut ? ' · كُتب ملخص العقود ' + t(st.xOut) : '') + (st.xReg ? ' · سجل المشاريع بتاريخ ' + new Date(st.xReg).toLocaleString('ar-IQ') : ' · لم يصل سجل المشاريع بعد'))) + '</div>' : '');
  };
  async function paintSync() {
    const el = $('#sycard'); if (!el) return;
    if (!host.syncGet) { el.innerHTML = '<div class="reasons">المزامنة تعمل في البرنامج المثبّت على Windows فقط.</div>'; return; }
    const c = await host.syncGet(); if (!c) return; const v = c;
    el.innerHTML = '<div class="form" id="syform">' +
      '<label>وضع هذه الحاسبة<select data-k="mode" id="syMode">' + sel(c.modes, v.mode) + '</select></label>' +
      inp('name', 'اسم هذه الحاسبة', v.name, 'text', { hint: 'يظهر في سجل الحاسبات المتصلة (مثل: حاسبة مدير القسم)' }) +
      '<label>رمز القسم<input data-k="key" type="password" value="' + esc(v.key) + '" autocomplete="off"><span class="hint">كلمة يتفق عليها القسم، نفسها في كل الحاسبات: تشفّر البيانات المتبادلة، ومن لا يعرفها لا يقرأ ولا يكتب</span></label>' +
      '<label class="sy-client">عنوان حاسبة الخادم (اختياري)<input data-k="server" value="' + esc(v.server) + '" placeholder="يُكتشف تلقائياً — أو مثل 172.16.17.205" style="direction:ltr;text-align:end"><span class="hint"><button class="btn sm ghost" data-act="syFind" type="button">البحث عنها في الشبكة</button> <span id="syFound"></span><br>يُكتب عند عدم ظهورها بالبحث (كأن تكون في شبكة فرعية أخرى). المنفذ 47920 يُضاف تلقائياً، ويصلح عنوان الخادم المشترك مع النظام الموحد كما هو.</span></label>' +
      '<label class="wide sy-folder">المجلد المشترك<span class="row"><input data-k="folder" value="' + esc(v.folder) + '" style="direction:ltr;text-align:end;flex:1" placeholder="مثل G:\\My Drive\\قسم العقود"><button class="btn sm ghost" type="button" data-act="syPick" data-f="folder">اختيار...</button></span><span class="hint">مجلد Google Drive على الحاسبة (بعد تثبيت Google Drive لسطح المكتب وتسجيل الدخول ببريد القسم ومشاركة المجلد)، أو مجلد مشترك على الشبكة \\server\share</span></label>' +
      '<label class="wide sy-x">مجلد التبادل مع القسم الهندسي<span class="row"><input data-k="xdir" value="' + esc(v.xdir) + '" style="direction:ltr;text-align:end;flex:1" placeholder="مجلد مشترك بين القسمين (شبكة أو Google Drive)"><button class="btn sm ghost" type="button" data-act="syPick" data-f="xdir">اختيار...</button></span><span class="hint">على حاسبة الخادم (أو الحاسبة الوحيدة): يُكتب فيه «Contracts-Export.json» ملخص العقود للقسم الهندسي، ويُقرأ منه «registry.json» سجل مشاريع النظام الموحد فيُوزَّع على حاسبات القسم ويُربط به من «ربط بمشاريع النظام الموحد»</span></label>' +
      '</div><div class="reasons" id="syHelp" style="margin-block:8px">' + esc(SY_HELP[v.mode] || '') + '</div><div id="syStatBox">' + syStat(c.state) + '</div>' +
      '<div class="row" style="margin-block-start:10px"><button class="btn gold" data-act="sySave">حفظ وتشغيل</button><button class="btn ghost" data-act="syNow">مزامنة الآن</button><button class="btn ghost" data-act="syGuide">كيف تنتقل المعلومة؟</button></div>';
    syShow();
  }
  function syShow() {
    const m = ($('#syMode') || {}).value || 'off', f = $('#syform'); if (!f) return;
    f.querySelectorAll('.sy-client').forEach(x => { x.hidden = m !== 'client' && m !== 'committee'; });
    f.querySelectorAll('.sy-folder').forEach(x => { x.hidden = m !== 'folder'; });
    f.querySelectorAll('.sy-x').forEach(x => { x.hidden = m === 'client'; });
    const k = f.querySelector('[data-k=key]'); if (k) k.closest('label').hidden = m === 'off' || m === 'committee';
    f.querySelectorAll('.sy-x').forEach(x => { if (m === 'committee') x.hidden = true; });
    const h = $('#syHelp'); if (h) h.textContent = SY_HELP[m] || '';
  }
  ACT.sySave = async () => {
    const f = readForm($('#syform'));
    if (f.mode === 'committee') { if (!f.server) { toast('اكتب عنوان حاسبة الخادم'); return; } if (!confirm('تحويل هذه الحاسبة إلى «حاسبة لجنة»؟\nلا تُعرض عليها بيانات العقود بعد ذلك، وتُفتح شاشة دخول اللجان.')) return; await host.syncSet(f); location.reload(); return; }
    if (f.mode !== 'off' && !f.key) { toast('اكتب رمز القسم'); return; }
    if (f.mode === 'folder' && !f.folder) { toast('اختر المجلد المشترك'); return; }
    const st = await host.syncSet(f); await paintSync(); const b = $('#syStatBox'); if (b) b.innerHTML = syStat(st); toast(f.mode === 'off' ? 'المزامنة معطلة' : 'شُغّلت المزامنة: ' + (await host.syncGet()).modes[f.mode]);
  };
  ACT.goSync = () => { go('settings', null); setTimeout(() => { const e = $('#sycard'); if (e) e.scrollIntoView({ block: 'start' }); }, 300); };
  ACT.syNow = async () => { const b = $('#syStatBox'); if (b) b.innerHTML = '<div class="reasons">جارٍ المزامنة...</div>'; const st = await host.syncNow(); if (b) b.innerHTML = syStat(st); };
  ACT.syPick = async d => { const p = await host.pickFolder(d.f === 'xdir' ? 'مجلد التبادل مع القسم الهندسي' : 'المجلد المشترك لحاسبات القسم'); if (p) { const el = $('#syform [data-k=' + d.f + ']'); if (el) el.value = p; } };
  ACT.syFind = async () => { const k = ($('#syform [data-k=key]') || {}).value || ''; const o = $('#syFound'); if (!k.trim()) { o.textContent = 'اكتب رمز القسم أولاً'; return; } o.textContent = 'جارٍ البحث...';
    const L = await host.syncDiscover(k.trim()); o.innerHTML = L.length ? L.map(x => '✔ ' + esc(x.name || 'حاسبة الخادم') + ' (' + esc(x.address) + ')').join('، ') : '✖ لم يُعثر عليها: تأكد أنها تعمل بوضع «حاسبة الخادم» وبالرمز نفسه، وأن جدار الحماية يسمح بالبرنامج'; };
  ACT.syGuide = () => openDlg('<h3>كيف تنتقل المعلومة بين الحاسبات؟</h3><div class="guide">' +
    '<h4>داخل قسم العقود</h4><ol><li>حاسبة واحدة «حاسبة الخادم» (الأفضل الحاسبة التي تبقى مشغّلة)، وبقية الحاسبات «حاسبة في القسم» بالرمز نفسه.</li><li>كل حفظ في أي حاسبة يُرسل إلى الخادم خلال ثوانٍ، وكل حاسبة تأخذ من الخادم ما تغيّر كل 30 ثانية: العقود، الأطراف، المخاطبات والمطالعات، القواعد والعطل.</li><li>إن عُدّل السجل نفسه في حاسبتين يغلب الأحدث، والمحذوف يُحذف في الجميع ولا يعود.</li><li>إن انقطعت الشبكة تعمل كل حاسبة وحدها، وتتزامن عند عودة الاتصال.</li></ol>' +
    '<h4>بين قسم العقود والقسم الهندسي</h4><ol><li>يُحدَّد «مجلد التبادل»: مجلد مشترك على الشبكة بين حاسبة خادم العقود وحاسبة القسم الهندسي، أو مجلد في Google Drive مشترك بين بريدي القسمين ومزامَن على الحاسبتين ببرنامج Google Drive لسطح المكتب.</li>' +
    '<li>العقود ← الهندسي: حاسبة خادم العقود تكتب في المجلد «Contracts-Export.json»: رقم العقد وتاريخه ومبلغه الحالي ومدته وتاريخ الإنجاز والحالة وآخر ملحق وخطاب حسن التنفيذ لكل اضبارة. النظام الموحد يعرضه من «المزامنة» ← «عقود قسم العقود».</li>' +
    '<li>الهندسي ← العقود: النظام الموحد على حاسبة القسم الهندسي يكتب في المجلد نفسه «registry.json» (سجل المشاريع: نسب الإنجاز والمدد والحالة)، فتقرؤه حاسبة خادم العقود وتوزعه على حاسبات القسم، ويُربط بالعقود من «ربط بمشاريع النظام الموحد».</li>' +
    '<li>يتجدد التبادل كل 30 ثانية وبعد كل حفظ، ولا يكتب أي برنامج في ملف الآخر.</li></ol>' +
    '<h4>عبر Google Drive</h4><ol><li>ثبّت «Google Drive لسطح المكتب» وسجّل الدخول ببريد القسم، فيظهر قرص (مثل G:).</li><li>أنشئ مجلداً وشاركه مع بريد القسم الآخر أو الحاسبات الأخرى، واختره هنا «مجلداً مشتركاً» أو «مجلد تبادل».</li><li>البرنامج يكتب ويقرأ ملفات في المجلد، وبرنامج Google Drive ينقلها بين الحاسبات.</li></ol></div>' +
    '<div class="row"><button class="btn ghost" data-act="close">إغلاق</button></div>');
  if (host.onSyncState) host.onSyncState(st => { const b = $('#syStatBox'); if (b) b.innerHTML = syStat(st); const dot = $('#syDot'); if (dot) { dot.className = 'sydot ' + (st.mode === 'off' ? 'off' : st.ok === false ? 'red' : st.ok ? 'green' : 'amber'); dot.title = st.mode === 'off' ? 'المزامنة معطلة' : st.ok === false ? st.error : 'المزامنة: ' + st.name; } });
  /* بيانات وصلت من حاسبة أخرى: تُحدَّث الذاكرة، ويُعاد الرسم إن لم يكن المستخدم يكتب في نموذج */
  if (host.onSynced) host.onSynced(d => {
    if (!d || !d.data) return;
    DB.records = d.data.records; DB.parties = d.data.parties;
    if ((d.sets || []).includes('st') && d.settings) RULES = mergeRules(d.settings);
    const a = document.activeElement, typing = !$('#modal').hidden || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('#main'));
    if (S.view === 'contract' && !byId(S.cid)) { S.view = 'contracts'; toast('حُذف هذا العقد من حاسبة أخرى'); }
    if (typing) toast('وصلت تحديثات من حاسبة أخرى: تظهر بعد الحفظ أو الانتقال'); else { render(); toast('وصلت تحديثات من حاسبة أخرى'); }
  });
  AFTER.settings = async () => {
    paintSync();
    const list = await host.audit(300);
    const el = $('#audit'); if (!el) return;
    el.outerHTML = '<div class="tw" id="audit" style="max-block-size:420px"><table class="t"><thead><tr><th class="n">ت</th><th>الوقت</th><th>المستخدم</th><th>الحاسبة</th><th>الإجراء</th><th>الاضبارة</th><th>تفاصيل</th></tr></thead><tbody>' +
      (list.map((a, i) => '<tr><td class="n">' + (i + 1) + '</td><td class="reasons">' + esc((a.at || '').replace('T', ' ').slice(0, 16)) + '</td><td>' + esc(a.user) + '</td><td>' + esc(a.device) + '</td><td>' + esc(a.action) + '</td><td>' + esc(a.fileNo) + '</td><td>' + esc(a.detail) + '</td></tr>').join('') || '<tr><td colspan="7" class="empty">لا شيء بعد</td></tr>') + '</tbody></table></div>';
  };
  ACT.sSave = async () => {
    const f = readForm($('#sform')), r = deep(RULES), errs = [];
    RULE_FIELDS.forEach(([k, l, t]) => { const v = getP(f, k); if (t === 'date') { if (!C.parseD(v)) errs.push(l + ': تاريخ غير صحيح'); else setP(r, k, v); } else { const n = parseFloat(v); if (!(n >= 0)) errs.push(l + ': قيمة غير صحيحة'); else setP(r, k, n); } });
    r.weekend = [...document.querySelectorAll('[data-wd]')].filter(x => x.checked).map(x => +x.dataset.wd);
    const hol = $('#hol').value.split(/\s+/).filter(Boolean); const bad = hol.filter(h => !/^\d{4}-\d{2}-\d{2}$/.test(h) || !C.parseD(h)); if (bad.length) errs.push('تواريخ عطل غير صحيحة: ' + bad.join('، '));
    if (r.penalty.min > r.penalty.max) errs.push('أدنى سقف الغرامة أكبر من أعلاه');
    if (errs.length) { $('#smsg').innerHTML = msgs(errs); return; }
    r.holidays = [...new Set(hol)].sort();
    const res = await host.saveSettings(r); if (!res.ok) { $('#smsg').innerHTML = msgs([res.error]); return; }
    RULES = r; render(); toast('حُفظت الإعدادات');
  };
  ACT.sReset = async () => { if (!confirm('استعادة كل القواعد إلى القيم الافتراضية؟ (تبقى العطل الرسمية)')) return; const r = deep(C.RULES_DEFAULT); r.holidays = RULES.holidays; r.users = RULES.users; await host.saveSettings(r); RULES = r; render(); };
  ACT.folder = () => host.openFolder();
  ACT.exportJson = async () => { const p = await host.exportFile('نسخة-قسم-العقود_' + TODAY + '.json', JSON.stringify({ exportedAt: new Date().toISOString(), data: DB, settings: RULES }, null, 1)); if (p) toast('صُدّرت: ' + p); };


  /* ---------------- المظهر (الثيمات) وفيديو البداية: إعداد لهذه الحاسبة ---------------- */
  const THEMES = {
    olive: { label: 'الزيتوني والذهبي', note: 'الافتراضي: أخضر زيتوني رسمي مع ذهبي', sw: ['#3d4a2a', '#c2a14d', '#f4f3ec'] },
    navy: { label: 'الكحلي الرسمي', note: 'كحلي مع لمسة ذهبية (السابق)', sw: ['#13294b', '#b8913a', '#f3f5f8'] },
    glass: { label: 'الزجاجي الفاتح', note: 'خلفية متدرجة هادئة وبطاقات وشريط زجاجي لامع', sw: ['#1d3a66', '#c9a227', '#e8f0fb'] },
    maroon: { label: 'العنابي التراثي', note: 'عنابي داكن مع ذهبي على خلفية عاجية', sw: ['#5a1f2b', '#c49a45', '#f7f2ee'] },
    teal: { label: 'الفيروزي الهادئ', note: 'أزرق بترولي مع ذهبي دافئ', sw: ['#0f4c5c', '#d4a24c', '#eef4f4'] }
  };
  const LSP = 'anbar-contracts-prefs-v1';
  let PREFS = Object.assign({ theme: 'olive', themeV: 2, introOff: false, introHas: false }, boot.prefs || (() => { try { const p = JSON.parse(localStorage.getItem(LSP)) || {}; return p.themeV === 2 ? p : Object.assign(p, { theme: 'olive', themeV: 2 }); } catch (_) { return {}; } })());
  const applyTheme = t => { document.documentElement.dataset.theme = THEMES[t] ? t : 'olive'; };
  applyTheme(PREFS.theme);
  async function setPrefs(o) {
    if (host.prefs) PREFS = Object.assign(PREFS, await host.prefs(o)); else { Object.assign(PREFS, o); try { localStorage.setItem(LSP, JSON.stringify(PREFS)); } catch (_) {} }
    return PREFS;
  }
  function lookCard() {
    return '<h2>المظهر وفيديو البداية</h2><div class="card"><div class="reasons">يُحفظ لهذه الحاسبة فقط (لا يُزامن). اختر المظهر فيُطبَّق مباشرة:</div><div class="themes" id="themes">' +
      Object.entries(THEMES).map(([k, t]) => '<button type="button" class="thm' + (PREFS.theme === k ? ' on' : '') + '" data-act="theme" data-t="' + k + '" data-theme-prev="' + k + '"><span class="thm-prev"><i class="h"></i><i class="b"><em></em><em></em><em></em></i><i class="f"></i></span><b>' + esc(t.label) + '</b><span class="reasons">' + esc(t.note) + '</span></button>').join('') + '</div>' +
      '<label class="chk" style="margin-block-start:12px"><input type="checkbox" id="introOn"' + (PREFS.introOff ? '' : ' checked') + (host.prefs && !PREFS.introHas ? ' disabled' : '') + '><span class="box"></span> عرض فيديو البداية عند تشغيل البرنامج <span class="reasons">(يُتخطى بالضغط عليه أو بـ Esc)</span></label></div>';
  }
  ACT.theme = async d => { applyTheme(d.t); await setPrefs({ theme: d.t }); document.querySelectorAll('#themes .thm').forEach(b => b.classList.toggle('on', b.dataset.t === d.t)); toast('المظهر: ' + THEMES[d.t].label); };
  document.addEventListener('change', e => { if (e.target.id === 'introOn') setPrefs({ introOff: !e.target.checked }).then(() => toast(e.target.checked ? 'سيُعرض فيديو البداية عند التشغيل' : 'لن يُعرض فيديو البداية')); });

  /* ---------------- التذييل الزجاجي ---------------- */
  const ago = t => { if (!t) return 'لم تُحفظ بعد'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'الآن' : m < 60 ? 'قبل ' + m + ' د' : m < 1440 ? 'قبل ' + Math.round(m / 60) + ' س' : new Date(t).toISOString().slice(0, 10); };
  function paintFoot() {
    const v = $('#fVer'); if (v) v.textContent = 'الإصدار ' + (boot.version || '');
    const b = $('#fBk'); if (b) { b.textContent = 'آخر نسخة احتياطية: ' + ago(PREFS.bkLast); b.classList.toggle('old', !PREFS.bkLast || Date.now() - PREFS.bkLast > 7 * 864e5); }
  }
  paintFoot(); setInterval(paintFoot, 60000);
  ACT.goBackup = () => { if (SYS === 'lt' && host.system) host.system('ct', headH(), footH()); go('backup', null); };

  /* ---------------- النسخ الاحتياطي بملف واحد (كالنظام الموحد) ---------------- */
  const BK_KIND = { daily: 'يومية تلقائية', before: 'قبل استرجاع', json: 'يومية قديمة (JSON)', ext: 'خارجية «الأحدث»' };
  function viewBackup() {
    return '<div class="row"><h1>النسخ الاحتياطي</h1><span class="sp"></span><button class="btn ghost" data-act="bkOpen">فتح مجلد النسخ</button></div>' +
      '<div class="bkgrid">' +
      '<div class="card bkc"><h3>⤓ نسخة احتياطية بملف واحد</h3><div class="reasons">ملف ZIP واحد يضم كل بيانات القسم: العقود والأطراف، والقواعد والمهل والعطل، والمخاطبات والمطالعات، وسجل مشاريع القسم الهندسي، ومرفقات العقود (PDF) والخطوط المضافة. إعدادات هذه الحاسبة (المزامنة، Google Drive، المظهر) لا تدخل النسخة.</div>' +
      '<div class="row" style="margin-block-start:12px"><button class="btn gold" data-act="bkSave" data-full="1">حفظ نسخة كاملة…</button><button class="btn ghost" data-act="bkSave" data-full="0" title="أصغر حجماً: بلا مرفقات PDF ولا خطوط">نسخة بلا مرفقات…</button></div><div id="bkSaved" class="reasons" style="margin-block-start:8px"></div></div>' +
      '<div class="card bkc"><h3>⟳ النسخة الخارجية التلقائية</h3><div class="reasons">مجلد على قرص آخر أو فلاشة أو مجلد Google Drive على الحاسبة: يُكتب فيه «نسخة-قسم-العقود-الأحدث.zip» عند التشغيل وكل ساعتين، فيبقى فيه دائماً آخر نسخة كاملة.</div><div id="bkExt" class="reasons" style="margin-block:10px">…</div>' +
      '<div class="row"><button class="btn" data-act="bkDir">اختيار المجلد…</button><button class="btn ghost" data-act="bkNow">نسخ الآن</button><button class="btn ghost" data-act="bkDirClear">إيقاف</button></div></div>' +
      '</div>' +
      '<h2>الاسترجاع</h2><div class="card"><div class="row"><div class="reasons" style="flex:1">تُختار النسخة ثم الأجزاء المطلوبة. قبل أي استرجاع تُحفظ تلقائياً نسخة «قبل-الاسترجاع» من الحالة الحالية فيمكن التراجع عنه. تُقرأ أيضاً ملفات «تصدير نسخة كاملة (JSON)» السابقة.</div><button class="btn gold" data-act="bkFromFile">استرجاع من ملف…</button></div>' +
      '<div id="bkList" style="margin-block-start:10px" class="reasons">جارٍ التحميل…</div></div>';
  }
  AFTER.backup = paintBackup;
  async function paintBackup() {
    const L = $('#bkList'), X = $('#bkExt'); if (!L) return;
    if (!host.bkInfo) { L.textContent = 'النسخ الاحتياطي بملف واحد يعمل في البرنامج على Windows. في المتصفح: «تصدير نسخة كاملة (JSON)» من الإعدادات.'; if (X) X.textContent = ''; return; }
    const I = await host.bkInfo(); if (I.error) { L.textContent = I.error; return; }
    Object.assign(PREFS, I.prefs); paintFoot();
    if (X) X.innerHTML = I.prefs.bkDir ? '● المجلد: <span class="fn">' + esc(I.prefs.bkDir) + '</span>' : '<span class="st partial">لم يُحدَّد مجلد خارجي</span> — النسخ اليومية الداخلية فقط (في مجلد البيانات نفسه)';
    const s = $('#bkSaved'); if (s) s.innerHTML = PREFS.bkLast ? 'آخر نسخة: ' + esc(ago(PREFS.bkLast)) + (PREFS.bkLastFile ? ' — <span class="fn">' + esc(PREFS.bkLastFile) + '</span>' : '') : 'لم تُحفظ نسخة خارجية بعد.';
    L.outerHTML = I.list.length ? '<div class="tw" id="bkList" style="max-block-size:380px;margin-block-start:10px"><table class="t"><thead><tr><th class="n">ت</th><th>النسخة</th><th>النوع</th><th>التاريخ</th><th class="n">الحجم</th><th></th></tr></thead><tbody>' +
      I.list.map((b, i) => '<tr><td class="n">' + (i + 1) + '</td><td>' + (b.kind === 'json' ? esc(b.name) : '<span class="fn">' + esc(b.name) + '</span>') + '</td><td>' + esc(BK_KIND[b.kind] || '') + '</td><td class="m">' + esc(new Date(b.at).toISOString().replace('T', ' ').slice(0, 16)) + '</td><td class="n">' + kb(b.size) + '</td><td><button class="btn sm ghost" data-act="bkPick" data-src="' + esc(b.id) + '">استرجاع…</button></td></tr>').join('') + '</tbody></table></div>'
      : '<div id="bkList" class="reasons" style="margin-block-start:10px">لا توجد نسخ داخلية بعد (تُكتب أول نسخة يومية بعد ثوانٍ من التشغيل).</div>';
  }
  ACT.bkOpen = () => host.bkOpen && host.bkOpen();
  ACT.bkSave = async d => {
    if (!host.bkSave) { ACT.exportJson(); return; }
    const r = await host.bkSave(d.full === '1'); if (!r) return;
    PREFS.bkLast = Date.now(); PREFS.bkLastFile = r.file; paintFoot(); toast('حُفظت النسخة (' + kb(r.size) + ')'); paintBackup();
  };
  ACT.bkDir = async () => { const r = await host.bkDir(); if (!r) return; Object.assign(PREFS, r); paintFoot(); toast(r.wrote && r.wrote.error ? 'تعذّرت الكتابة في المجلد: ' + r.wrote.error : 'حُدد المجلد وكُتبت فيه آخر نسخة'); paintBackup(); };
  ACT.bkDirClear = async () => { if (!confirm('إيقاف النسخة الخارجية التلقائية؟ (يبقى الملف الموجود في المجلد)')) return; Object.assign(PREFS, await host.bkDir('clear')); paintBackup(); };
  ACT.bkNow = async () => { const r = await host.bkNow(); if (!r) { toast('اختر المجلد الخارجي أولاً'); return; } if (r.error) { toast('تعذّر النسخ: ' + r.error); return; } PREFS.bkLast = Date.now(); paintFoot(); toast('كُتبت النسخة الخارجية (' + kb(r.size) + ')'); paintBackup(); };
  ACT.bkFromFile = async () => { const src = await host.bkPick(); if (src) ACT.bkPick({ src }); };
  ACT.bkPick = async d => {
    const R = await host.bkInspect(d.src); if (R.error) { toast(R.error); return; }
    const M = R.manifest || {}, C2 = R.counts || {};
    const desc = { data: C2.data && (C2.data.records + ' عقداً · ' + C2.data.parties + ' طرفاً' + (C2.data.demo ? ' (منها ' + C2.data.demo + ' أمثلة)' : '')), settings: C2.settings && 'القواعد والمهل والعطل', letters: C2.letters && C2.letters.records + ' كتاباً', eng: C2.eng && C2.eng.projects + ' مشروعاً', files: C2.files && C2.files.files + ' ملفاً', fonts: C2.fonts && C2.fonts.files + ' خطاً' };
    const names = { data: 'العقود والأطراف', settings: 'القواعد والإعدادات', letters: 'المخاطبات والمطالعات', eng: 'سجل مشاريع القسم الهندسي', files: 'مرفقات العقود (PDF)', fonts: 'الخطوط المضافة' };
    const now = { data: DB.records.length + ' عقداً · ' + DB.parties.length + ' طرفاً' };
    openDlg('<h3>استرجاع نسخة احتياطية</h3><div class="reasons">النسخة: <span class="fn">' + esc(String(d.src).replace(/^(zip|file|day):/, '').split(/[\\/]/).pop()) + '</span>' + (M.at ? ' · ' + esc(String(M.at).replace('T', ' ').slice(0, 16)) : '') + (M.device ? ' · الحاسبة: ' + esc(M.device) : '') + (M.appVersion ? ' · الإصدار ' + esc(M.appVersion) : '') + '</div>' +
      '<div class="bkparts" id="bkParts">' + R.parts.map(k => '<label class="chk"><input type="checkbox" data-bkp="' + k + '" checked><span class="box"></span> <b>' + esc(names[k]) + '</b> <span class="reasons">' + esc(desc[k] || '') + (now[k] ? ' — الحالي: ' + esc(now[k]) : '') + '</span></label>').join('') + '</div>' +
      '<div class="msg warn">ملفات البيانات المختارة تُستبدل بما في النسخة (المرفقات والخطوط تُضاف فقط). تُحفظ قبلها تلقائياً نسخة «قبل-الاسترجاع». إن كانت المزامنة مفعّلة فقد تعيد حاسبات القسم الأخرى تعديلاتها الأحدث.</div>' +
      '<div class="row" style="margin-block-start:10px"><button class="btn danger" data-act="bkDo" data-src="' + esc(d.src) + '">استرجاع المختار</button><button class="btn ghost" data-act="close">إلغاء</button></div>');
  };
  ACT.bkDo = async d => {
    const parts = [...document.querySelectorAll('[data-bkp]:checked')].map(x => x.dataset.bkp); if (!parts.length) { toast('اختر جزءاً واحداً على الأقل'); return; }
    if (!confirm('تأكيد الاسترجاع؟ ستُستبدل البيانات المختارة بما في النسخة.')) return;
    const r = await host.bkRestore(d.src, parts); closeDlg();
    if (r.error) { toast('لم يُسترجع: ' + r.error); return; }
    toast('اكتمل الاسترجاع — حُفظت الحالة السابقة في «' + r.before + '»'); paintBackup();
  };


  /* ---------------- لوحة الشركات (جدول تحليلي ولوحة جانبية) وملف الشركة ---------------- */
  const CO = window.Companies;
  const bn = v => { const x = Math.abs(v); return x >= 1e9 ? (v / 1e9).toFixed(x >= 1e11 ? 0 : 1) + ' مليار' : x >= 1e6 ? Math.round(v / 1e6) + ' مليون' : x ? Math.round(v).toLocaleString('en-US') : '0'; };
  const pctTone = p => p == null ? '' : p >= 65 ? 'var(--green)' : p >= 45 ? 'var(--amber)' : 'var(--red)';
  const stBar = g => '<div class="cbar" title="' + Object.entries(CO.CAT).map(([k, l]) => l + ': ' + g.cats[k]).join(' · ') + '">' + ['done', 'run', 'lag', 'stop', 'pre'].map(k => g.cats[k] ? '<i class="c-' + k + '" style="inline-size:' + (g.cats[k] / g.n * 100) + '%"></i>' : '').join('') + '</div>';
  const pBar = (p, color) => '<span class="pbar"><i style="inline-size:' + Math.max(0, Math.min(100, p || 0)) + '%;background:' + (color || pctTone(p)) + '"></i></span>';
  const coLegend = '<div class="cleg">' + Object.entries(CO.CAT).map(([k, l]) => '<span><i class="c-' + k + '"></i>' + l + '</span>').join('') + '</div>';
  const badge = g => '<span class="cbadge ' + g.level + '">' + esc(g.flag) + '</span>';
  const coAv = g => { const w = g.name.replace(/^شركة\s+/, '').replace(/\(.*?\)/g, '').trim().split(/\s+/)[0] || ''; return '<span class="cav">' + esc(w.replace(/^ال(?=..)/, '')[0] || '؟') + '</span>'; };
  const coBoard = () => CO.board(DB.records, DB.parties);
  const coFind = (B, key) => B.list.find(g => g.key === key);
  const srcLine = Sx => '<span class="csrc">● موقف التخطيط: ' + (Sx.planAt ? '<b>' + D(Sx.planAt) + '</b>' : '<em>لم يُستورد</em>') + ' &nbsp; ● المالية: ' + (Sx.finAt ? '<b>' + D(Sx.finAt) + '</b>' : '<em>لم يُستورد</em>') + '</span>';
  function viewCompanies() {
    const B = coBoard(), T = B.totals, L = CO.filter(B.list, { q: S.coq || '', f: S.cof || 'all', sort: S.cos || 'value' });
    if (!S.coSel || !L.some(g => g.key === S.coSel)) S.coSel = L[0] ? L[0].key : null;
    const g = coFind(B, S.coSel);
    const kpi = (l, v, sub, c) => '<div class="kpi ck" style="--c:' + c + '"><div class="l">' + l + '</div><div class="v">' + v + '</div><div class="s">' + sub + '</div></div>';
    return '<div class="row"><h1>لوحة الشركات</h1>' + srcLine(B.sources) + '<span class="sp"></span><button class="btn ghost sm" data-act="planImp">استيراد موقف التخطيط</button><button class="btn ghost sm" data-act="finImp">استيراد ملف المالية</button><button class="btn ghost sm" data-act="mopImp" title="القائمة السوداء والشركات المتلكئة من منصة وزارة التخطيط">القائمة السوداء (التخطيط)</button><button class="btn ghost sm" data-act="tsBulk" title="تحقق الشركات من دائرة تسجيل الشركات">مسجل الشركات</button><button class="btn ghost sm" data-act="xlsxCo">تصدير Excel</button></div>' +
      '<div class="ckpis">' + kpi('الشركات المتعاقدة', T.companies, T.lagCo + ' منها لديها تلكؤ أو توقف', 'var(--navy)') + kpi('قيمة المشاريع', bn(T.value), T.n + ' مشروعاً', 'var(--gold)') +
      kpi('المنجزة', T.done, 'قيمتها ' + bn(T.doneValue), 'var(--green)') + kpi('غير المنجزة', T.open, 'قيمتها ' + bn(T.openValue), 'var(--blue)') +
      kpi('متلكئة · متوقفة', T.lag + ' · ' + T.stop, 'من حالة العقد وموقف التخطيط', 'var(--amber)') + kpi('المصروف من المرفوع', T.pR ? bn(T.pS) : '—', T.pR ? 'من ' + bn(T.pR) + ' مرفوعة' : 'يُستورد من ملف المالية', '#6b4fa0') + '</div>' +
      '<div class="row cbar-tools"><input id="coq" placeholder="ابحث باسم الشركة أو المشروع أو رقم العقد…" value="' + esc(S.coq || '') + '" style="inline-size:340px">' +
      '<div class="cchips">' + Object.entries(CO.FILTERS).map(([k, [l]]) => '<button class="cchip' + ((S.cof || 'all') === k ? ' on' : '') + '" data-act="coF" data-f="' + k + '">' + l + '</button>').join('') + '</div><span class="sp"></span>' +
      '<label class="reasons" style="display:flex;align-items:center;gap:6px;white-space:nowrap">الترتيب<select id="cos" style="inline-size:auto">' + sel(Object.fromEntries(Object.entries(CO.SORTS).map(([k, [l]]) => [k, l])), S.cos || 'value') + '</select></label></div>' +
      (B.list.length ? '<div class="cwrap"><div class="tw cwt"><table class="t ctab"><thead><tr><th class="n">ت</th><th>الشركة</th><th class="n">المشاريع</th><th>القيمة</th><th class="n">منجز</th><th class="n">غير منجز</th><th>توزيع الحالات</th><th>الإنجاز الفعلي</th><th class="n">الصرف</th><th>الموقف</th></tr></thead><tbody>' +
        (L.map((x, i) => '<tr class="click' + (x.key === S.coSel ? ' sel' : '') + '" data-act="coSel" data-k="' + esc(x.key) + '"><td class="n">' + (i + 1) + '</td><td><b>' + esc(x.name) + '</b>' + (x.blacklisted ? ' <span class="chip" style="background:var(--red)">مدرجة</span>' : '') + (x.mopLag ? ' <span class="chip" style="background:var(--amber)">متلكئة (التخطيط)</span>' : '') + '<div class="reasons">' + (x.firstYear ? 'منذ ' + x.firstYear : '') + (x.party ? '' : ' · غير مسجلة في الأطراف') + '</div></td>' +
          '<td class="n">' + x.n + '</td><td><span class="ib"><span class="m">' + bn(x.value) + '</span>' + pBar(B.list.length ? x.value / Math.max(...B.list.map(y => y.value)) * 100 : 0, 'var(--gold)') + '</span></td>' +
          '<td class="n" style="color:var(--green);font-weight:700">' + x.cats.done + '</td><td class="n" style="color:var(--blue);font-weight:700">' + x.open + '</td><td style="min-inline-size:130px">' + stBar(x) + '</td>' +
          '<td>' + (x.act == null ? '<span class="reasons">—</span>' : '<span class="ib"><b style="min-inline-size:38px">' + x.act + '%</b>' + pBar(x.act) + '</span>') + '</td><td class="n">' + (x.spentPct == null ? '—' : x.spentPct + '%') + '</td><td>' + badge(x) + '</td></tr>').join('') || '<tr><td colspan="10" class="empty">لا نتائج</td></tr>') +
        '</tbody></table></div>' + (g ? coSide(g) : '') + '</div>' + coLegend
        : '<div class="card empty">لا توجد عقود موقّعة بأسماء شركات بعد. أضف العقود أو استورد سجل العقود، ثم استورد موقف التخطيط وملف المالية لتظهر نسب الإنجاز والصرف.</div>');
  }
  function coDonut(g, size) {
    let a = 0; const COL = { done: '#1f8a4c', run: '#2563a8', lag: '#c27c0e', stop: '#c0392b', pre: '#8a93a3' };
    const seg = ['done', 'run', 'lag', 'stop', 'pre'].filter(k => g.cats[k]).map(k => { const f = a; a += g.cats[k] / g.n * 100; return COL[k] + ' ' + f + '% ' + a + '%'; }).join(',');
    return '<div class="cdonut" style="inline-size:' + size + 'px;block-size:' + size + 'px;background:conic-gradient(' + seg + ')"><span><b>' + g.n + '</b>' + (g.n > 10 ? 'مشروعاً' : 'مشاريع') + '</span></div>';
  }
  const pair = (l, v) => '<div class="cpair"><span>' + l + '</span><b>' + v + '</b></div>';
  function coSide(g) {
    const top = g.contracts.slice().sort((a, b) => ({ lag: 0, stop: 1, run: 2, pre: 3, done: 4 }[a.cat] - { lag: 0, stop: 1, run: 2, pre: 3, done: 4 }[b.cat]) || b.value - a.value).slice(0, 8);
    return '<aside class="cside"><div class="row">' + coAv(g) + '<div style="flex:1;min-inline-size:0"><div class="cnm">' + esc(g.name) + '</div><div class="reasons">' + g.n + ' مشروعاً' + (g.firstYear ? ' منذ ' + g.firstYear : '') + '</div></div><button class="btn gold sm" data-act="coFile" data-k="' + esc(g.key) + '">ملف الشركة ←</button></div>' +
      '<div class="row" style="gap:14px;align-items:center">' + coDonut(g, 116) + '<div style="flex:1">' + pair('القيمة الكلية', bn(g.value)) + pair('المنجز (' + g.cats.done + ')', bn(g.doneValue)) + pair('غير المنجز (' + g.open + ')', bn(g.openValue)) +
      pair('المصروف من المرفوع', g.pR ? bn(g.pS) + ' من ' + bn(g.pR) : '—') + pair('متوسط الإنجاز الفعلي', g.act == null ? '—' : g.act + '%') + pair('ضمانات نافذة', g.guar) + '</div></div>' +
      '<div class="csec">المشاريع' + (g.n > top.length ? ' (أبرز ' + top.length + ' من ' + g.n + ')' : '') + '</div>' +
      top.map(c => '<div class="cpl click" data-act="coOpenC" data-id="' + c.id + '"><span><b class="m">' + esc(c.contractNo || '—') + '</b> ' + esc(c.title) + '</span>' + pBar(c.cat === 'done' ? 100 : c.act, c.cat === 'lag' ? 'var(--amber)' : c.cat === 'stop' ? 'var(--red)' : c.cat === 'done' ? 'var(--green)' : 'var(--blue)') +
        '<b class="cpp c-t-' + c.cat + '">' + (c.cat === 'done' ? 'منجز' : c.act == null ? CO.CAT[c.cat] : c.act + '%') + (c.cat === 'lag' || c.cat === 'stop' ? ' ⚠' : '') + '</b></div>').join('') + '</aside>';
  }
  function viewCompany() {
    const B = coBoard(), g = coFind(B, S.coKey);
    if (!g) { S.view = 'companies'; return viewCompanies(); }
    const ys = Object.keys(g.years).map(Number).sort(), maxY = Math.max(1, ...ys.map(y => g.years[y].value)), p = g.party || {};
    const hs = (l, v, sub) => '<div class="hs"><div class="l">' + l + '</div><div class="v">' + v + '</div>' + (sub ? '<div class="l2">' + sub + '</div>' : '') + '</div>';
    const ST = { done: 'ok', run: 'run', lag: 'warn', stop: 'bad', pre: 'pre' };
    return '<div class="row noprint"><button class="btn ghost sm" data-act="coBack">→ كل الشركات</button><h1 style="margin:0">ملف الشركة</h1><span class="sp"></span>' + srcLine(B.sources) + (g.id ? '<button class="btn ghost sm" data-act="pForm" data-id="' + g.id + '">بيانات الشركة</button>' : '') + '<button class="btn ghost sm" data-act="printC">طباعة ملف الشركة</button></div>' +
      '<div class="hero cohero"><div class="hhd">' + coAv(g) + '<div style="flex:1"><div class="ht">' + esc(g.name) + '</div><div class="hco">' + [p.manager ? 'المدير المفوض: ' + esc(p.manager) : '', p.phone ? 'الهاتف: <span class="m">' + esc(p.phone) + '</span>' : '', g.firstYear ? 'أول عقد ' + g.firstYear : '', g.n + ' مشروعاً'].filter(Boolean).join(' · ') + '</div></div>' + badge(g) + (g.blacklisted ? '<span class="chip" style="background:var(--red)">مدرجة في القائمة السوداء</span>' : '') + (g.mopLag ? '<span class="chip" style="background:var(--amber)">في قائمة المتلكئة — وزارة التخطيط</span>' : '') + (p.id ? '<button class="btn sm ghost" data-act="tsOpen" data-id="' + p.id + '">مسجل الشركات</button>' : '') + '</div>' + mopLine(p) + regLine(p) +
      '<div class="hstats">' + hs('قيمة المشاريع', bn(g.value), g.n + ' مشروعاً') + hs('المنجزة', g.cats.done + ' · ' + bn(g.doneValue)) + hs('غير المنجزة', g.open + ' · ' + bn(g.openValue), g.cats.lag + ' متلكئ · ' + g.cats.stop + ' متوقف') +
      hs('متوسط الإنجاز الفعلي', g.act == null ? '—' : g.act + '%', 'مرجّح بقيمة المشاريع') + hs('المصروف من المرفوع', g.pR ? bn(g.pS) : '—', g.pR ? 'من ' + bn(g.pR) + (g.spentPct != null ? ' (<span class="m">' + g.spentPct + '%</span>)' : '') : 'يُستورد من ملف المالية') + '</div></div>' +
      '<div class="cfile"><div class="card cfl"><h3>توزيع المشاريع</h3><div class="row" style="gap:14px">' + coDonut(g, 130) + '<div class="cleg vert">' + Object.entries(CO.CAT).filter(([k]) => g.cats[k]).map(([k, l]) => '<span><i class="c-' + k + '"></i>' + l + ' <b>' + g.cats[k] + '</b></span>').join('') + '</div></div>' +
      (ys.length ? '<h3 style="margin-block-start:14px">بحسب السنة</h3>' + ys.map(y => '<div class="cyr"><b>' + y + '</b>' + pBar(g.years[y].value / maxY * 100, 'var(--navy2)') + '<span>' + g.years[y].n + ' · ' + bn(g.years[y].value) + '</span></div>').join('') : '') + '</div>' +
      '<div class="tw" style="flex:1"><table class="t"><thead><tr><th class="n">ت</th><th>رقم العقد</th><th>المشروع</th><th>المبلغ</th><th>الإنجاز الفعلي من المخطط</th><th class="n">المالي</th><th>الحالة</th></tr></thead><tbody>' +
      g.contracts.map((c, i) => '<tr class="click" data-act="coOpenC" data-id="' + c.id + '"><td class="n">' + (i + 1) + '</td><td class="m"><b>' + esc(c.contractNo || '—') + '</b></td><td>' + esc(c.title) + (c.fileNo ? '<div class="reasons">اضبارة ' + esc(c.fileNo) + '</div>' : '') + '</td><td class="m">' + bn(c.value) + '</td>' +
        '<td>' + (c.act == null && c.cat !== 'done' ? '<span class="reasons">—</span>' : '<span class="ib">' + pBar(c.cat === 'done' && c.act == null ? 100 : c.act, c.cat === 'lag' ? 'var(--amber)' : c.cat === 'stop' ? 'var(--red)' : c.cat === 'done' ? 'var(--green)' : 'var(--blue)') + '<b style="min-inline-size:78px;font-size:12px">' + (c.act == null ? '<span class="m">100%</span>' : '<span class="m">' + c.act + '%</span>') + (c.plan != null ? ' من <span class="m">' + c.plan + '%</span>' : '') + '</b></span>') + '</td>' +
        '<td class="n">' + (c.finPct == null ? '—' : Math.round(c.finPct) + '%') + '</td><td><span class="cbadge ' + ST[c.cat] + '">' + esc(c.cat === 'done' || c.cat === 'pre' ? CO.CAT[c.cat] : C.STATUSES[c.status] && !['active', 'pending'].includes(c.status) ? C.STATUSES[c.status].label : CO.CAT[c.cat]) + '</span></td></tr>').join('') + '</tbody></table></div></div>';
  }
  ACT.coSel = d => { S.coSel = d.k; render(); };
  ACT.coF = d => { S.cof = d.f; render(); };
  ACT.coFile = d => { S.coKey = d.k; go('company', null); };
  ACT.coBack = () => go('companies', null);
  ACT.coOpenC = d => { S.backTo = S.view; ACT.openC({ id: d.id }); };
  ACT.coOfC = d => { const B = coBoard(), g = B.list.find(x => x.contracts.some(c => c.id === d.id)); if (g) { S.coKey = g.key; S.coSel = g.key; go('company', null); } };
  document.addEventListener('input', e => { if (e.target.id === 'coq') { S.coq = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#coq'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } } });
  document.addEventListener('change', e => { if (e.target.id === 'cos') { S.cos = e.target.value; render(); } });

  /* ---------------- رأس ملف العقد: بطاقة هوية عريضة ---------------- */
  function heroHtml(c, h, trans) {
    const F = CO.figures(c), base = C.num(c.amount), cur = C.currentAmount(c), dAm = cur - base, P = c.progress || {}, Fi = c.finance || {};
    const end = C.completionDate(c, TODAY), left = end ? Math.round((C.parseD(end) - C.parseD(TODAY)) / 864e5) : null;
    const perf = (c.guarantees || []).filter(g => g.type === 'performance' && !['released', 'liquidated'].includes(g.status)).sort((a, b) => (b.expiryDate || '').localeCompare(a.expiryDate || ''))[0];
    const pLeft = perf && perf.expiryDate ? Math.round((C.parseD(perf.expiryDate) - C.parseD(TODAY)) / 864e5) : null;
    const hs = (l, v, sub, warn) => '<div class="hs"><div class="l">' + l + '</div><div class="v">' + v + '</div><div class="l2' + (warn ? ' warn' : '') + '">' + (sub || '&nbsp;') + '</div></div>';
    const sup = supplierName(c);
    return '<div class="chtop"><div class="row chbar noprint"><button class="btn ghost sm" data-act="back">→ ' + (S.backTo === 'company' ? 'ملف الشركة' : S.backTo === 'companies' ? 'لوحة الشركات' : 'رجوع') + '</button><span class="sp"></span>' +
      (trans ? '<div class="trans"><span class="reasons" style="align-self:center">نقل الحالة:</span>' + trans + '</div>' : '') + '<button class="btn ghost sm" data-act="printC">طباعة</button></div>' +
      '<div class="hero chero"><div class="hhd"><span class="cno">رقم العقد <b>' + esc(c.contractNo || '—') + '</b></span>' + (c.fileNo ? '<span class="cno">الاضبارة <b>' + esc(c.fileNo) + '</b></span>' : '') + '<span class="sp"></span>' +
      chipC(c) + '<span class="hhealth" title="' + esc(h.reasons.join(' · ')) + '"><span class="dot ' + h.level + '"></span> ' + esc(h.reasons[0] || 'لا ملاحظات') + (h.reasons.length > 1 ? ' (+' + (h.reasons.length - 1) + ')' : '') + '</span></div>' +
      '<div class="ht">' + esc(c.title || (c.status === 'listed' ? 'مشروع مدرج' : 'عقد جديد')) + '</div>' +
      '<div class="hco">' + (sup ? '<button class="hlink" data-act="coOfC" data-id="' + c.id + '" title="ملف الشركة">🏢 ' + esc(sup) + '</button>' : '<span>لم تُحدد الشركة بعد</span>') + [C.CONTRACT_TYPES && C.CONTRACT_TYPES[c.type] ? C.CONTRACT_TYPES[c.type] : '', c.framework ? 'تعليمات ' + esc(c.framework) : ''].filter(Boolean).map(x => ' · ' + x).join('') + '</div>' +
      '<div class="hstats">' +
      hs('مبلغ العقد الحالي', cur ? bn(cur) : '—', dAm ? 'الأصلي ' + bn(base) + (dAm > 0 ? ' + ' : ' − ') + 'ملاحق ' + bn(Math.abs(dAm)) : cur ? '<span class="m">' + Math.round(cur).toLocaleString('en-US') + '</span> د.ع' : '') +
      hs('المدة', C.currentDuration(c) ? C.currentDuration(c) + ' يوماً' : '—', end ? (left >= 0 ? 'متبقٍ ' + left + ' يوماً' : 'انتهت منذ ' + (-left) + ' يوماً') : C.startOf(c) ? '' : 'لم تبدأ بعد', end && left < 0 && !['prelim', 'final', 'closed'].includes(c.status)) +
      hs('الإنجاز الفعلي', F.act == null ? '—' : F.act + '%', F.act == null ? 'يُستورد من موقف التخطيط' : (F.plan != null ? 'المخطط <span class="m">' + F.plan + '%</span> · ' : '') + 'التخطيط ' + C.fmtAr(P.at || ''), F.act != null && F.plan != null && F.plan - F.act >= 20) +
      hs('المصروف من المرفوع', F.spent == null ? '—' : bn(F.spent), F.spent == null ? 'يُستورد من ملف المالية' : (F.raised != null ? 'من ' + bn(F.raised) + ' · ' : '') + (Fi.at ? 'المالية ' + C.fmtAr(Fi.at) : 'التخطيط')) +
      hs('الضمان النهائي', perf ? bn(C.num(perf.amount)) : '—', perf ? (pLeft == null ? '' : pLeft < 0 ? 'منتهٍ منذ ' + (-pLeft) + ' يوماً ⚠' : 'ينتهي بعد ' + pLeft + ' يوماً' + (pLeft <= 30 ? ' ⚠' : '')) : 'لم يُسجَّل', perf ? pLeft != null && pLeft <= 30 : false) +
      '</div></div></div>';
  }

  /* ---------------- أمثلة للتجربة (demo: لا تُزامن مستقبلاً وتُحذف بزر) ---------------- */
  ACT.demo = async () => {
    const bank = { id: C.uid(), updated: Date.now(), name: 'مصرف الرافدين — فرع الرمادي', role: 'bank' }, bank2 = { id: C.uid(), updated: Date.now(), name: 'مصرف الرشيد — فرع الفلوجة', role: 'bank' };
    const co1 = { id: C.uid(), updated: Date.now(), name: 'شركة الفرات للمقاولات (مثال)', role: 'supplier' }, co2 = { id: C.uid(), updated: Date.now(), name: 'شركة البادية للإنشاءات (مثال)', role: 'supplier' };
    DB.parties.push(bank, bank2, co1, co2);
    const T = TODAY, mk = o => { const c = Object.assign(C.newContract(), { demo: true, buyer: 'ديوان محافظة الأنبار', conditions: 'civil', penaltyPct: 10, overheadPct: 5 }, o); c.sbd = c.sbd || SB.suggest(c); return c; };
    const a = mk({ fileNo: 'مثال-101', title: 'تأهيل طريق الرمادي — هيت (مثال)', framework: '2025', supplierId: co1.id, amount: 2500000000, duration: 365, contractNo: '12/2026', signDate: C.addDays(T, -200), award: { date: C.addDays(T, -230), notifyDate: C.addDays(T, -228) }, archiveNo: 'AR-55', archiveDate: C.addDays(T, -190) });
    a.guarantees.push({ id: C.uid(), type: 'performance', form: 'lg', bankId: bank.id, letterNo: '4471', amount: 125000000, issueDate: C.addDays(T, -205), expiryDate: C.addDays(T, 12), status: 'valid', moves: [] });
    C.applyTransition(a, 'active', { docDate: C.addDays(T, -185) }, 'مثال');
    a.amendments.push({ id: C.uid(), no: '1', date: C.addDays(T, -40), reason: 'change_order', amountDelta: 300000000, durationDelta: 0, source: 'co', sourceRef: 'أمر تغيير 2', status: 'signed' });
    const b = mk({ fileNo: 'مثال-102', title: 'إنشاء مدرسة 18 صفاً في الفلوجة (مثال)', framework: '2014', supplierId: co2.id, amount: 1800000000, duration: 600, contractNo: '31/2024', signDate: C.addDays(T, -700), award: { date: C.addDays(T, -720), notifyDate: C.addDays(T, -718) } });
    b.guarantees.push({ id: C.uid(), type: 'performance', form: 'lg', bankId: bank2.id, letterNo: '9902', amount: 90000000, issueDate: C.addDays(T, -705), expiryDate: C.addDays(T, -3), status: 'valid', moves: [] });
    C.applyTransition(b, 'active', { docDate: C.addDays(T, -680) }, 'مثال');
    C.applyTransition(b, 'lagging', { deviation: 27, docNo: 'محضر 14', docDate: C.addDays(T, -20) }, 'مثال');
    b.deadlines.push({ id: C.uid(), title: 'مهلة الإنذار الموجّه إلى الشركة', start: C.addDays(T, -18), due: C.addWorkDays(C.addDays(T, -18), 15, RULES), ref: 'الضوابط 23 (2014) — إنذار 15 يوم عمل قبل سحب العمل', note: 'عند انتهائها دون معالجة: قرار سحب العمل' });
    const c = mk({ fileNo: 'مثال-103', title: 'تجهيز محطة ماء القائم (مثال)', framework: '2025', supplierId: co1.id, amount: 650000000, duration: 180, type: 'supply', award: { date: C.addDays(T, -22), notifyDate: C.addDays(T, -21) } });
    const d = mk({ fileNo: 'مثال-104', title: 'صيانة جسر حديثة (مثال)', framework: '2025', supplierId: co2.id, amount: 400000000, duration: 120, contractNo: '5/2026', signDate: C.addDays(T, -260), award: { date: C.addDays(T, -280), notifyDate: C.addDays(T, -279) }, archiveNo: 'AR-61', archiveDate: C.addDays(T, -255) });
    d.guarantees.push({ id: C.uid(), type: 'performance', form: 'lg', bankId: bank.id, letterNo: '5120', amount: 20000000, issueDate: C.addDays(T, -262), expiryDate: C.addDays(T, 200), status: 'valid', moves: [] });
    C.applyTransition(d, 'active', { docDate: C.addDays(T, -250) }, 'مثال');
    C.applyTransition(d, 'stopped', { docNo: 'أمر توقف 3', docDate: C.addDays(T, -84), reason: 'عدم توفر التخصيص المالي' }, 'مثال');
    const e = Object.assign(C.newTender(), { demo: true, buyer: 'ديوان محافظة الأنبار', method: 'open', fileNo: 'مثال-105', title: 'إنشاء مركز صحي في هيت (مثال)', framework: '2025', duration: 300,
      tender: { no: '41/2026', announceDate: C.addDays(T, -40), closeDate: C.addDays(T, -19), validityDays: 90, estimate: 900000000, bondAmount: 9000000 } });
    e.bids = [{ id: C.uid(), company: 'شركة الفرات للمقاولات (مثال)', amount: 860000000, bondAmount: 9000000, bondForm: 'lg', bondBank: 'مصرف الرافدين', bondExpiry: C.addDays(T, 80), rank: 1 },
      { id: C.uid(), company: 'شركة البادية للإنشاءات (مثال)', amount: 885000000, bondAmount: 9000000, bondForm: 'cheque', bondBank: 'مصرف الرشيد', bondExpiry: C.addDays(T, 40), rank: 2 },
      { id: C.uid(), company: 'شركة الجزيرة (مثال)', amount: 700000000, bondAmount: 4000000, bondForm: 'lg', bondBank: 'مصرف الرافدين', bondExpiry: C.addDays(T, 90), rank: 4, excluded: true, note: 'تأمينات أولية ناقصة' }];
    C.applyTransition(e, 'evaluation', { openDate: C.addDays(T, -18), docNo: 'محضر فتح 7' }, 'مثال');
    e.sbd = SB.suggest(e);
    DB.records.push(a, b, c, d, e);
    await persist({ action: 'تحميل أمثلة تجريبية' }); render(); toast('حُمّلت 5 ملفات تجريبية (منها مناقصة) — تُحذف من الإعدادات');
  };
  ACT.undemo = async () => {
    if (!confirm('حذف كل العقود والأطراف التجريبية؟')) return;
    DB.records = DB.records.filter(r => !r.demo);
    DB.parties = DB.parties.filter(p => !/\(مثال\)/.test(p.name) && !(['مصرف الرافدين — فرع الرمادي', 'مصرف الرشيد — فرع الفلوجة'].includes(p.name) && !DB.records.some(r => (r.guarantees || []).some(g => g.bankId === p.id))));
    await persist({ action: 'حذف الأمثلة التجريبية' }); render();
  };

  uniFonts(false).then(loadFonts).then(() => { if (S.view === 'contract' && S.tab === 'doc') render(); });
  if (!boot.error) { if (needLogin()) showLogin(); else render(); if (boot.recovered) toast('كان ملف البيانات تالفاً، واستُرجع آخر حفظ سليم (.bak)'); }
})();
