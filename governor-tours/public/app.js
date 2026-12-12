'use strict';
/* نظام جولات ومفكرة السيد محافظ الأنبار — الواجهة */

const S = {
  user: null,
  data: null,
  knownVersion: 0,
  wa: { state: 'off', installed: true },
  filters: {},
  bulkRunning: false,
};
const STATUS = {
  none: { label: 'بدون إجراء', cls: 'none' },
  progress: { label: 'مستمر', cls: 'progress' },
  done: { label: 'منجز', cls: 'done' },
};
const AREAS = ['الرمادي', 'الفلوجة', 'هيت', 'حديثة', 'عنه', 'راوة', 'القائم', 'الرطبة', 'البغدادي', 'الخالدية', 'الحبانية', 'الكرمة', 'الصقلاوية', 'العامرية', 'كبيسة', 'الرحالية', 'النخيب', 'الوفاء', 'العبيدي', 'الكرابلة', 'بروانة', 'الحقلانية', 'آلوس', 'الفرات', 'الصقور'];

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => (d ? `<span class="ltr">${esc(String(d).slice(0, 10).replace(/-/g, '/'))}</span>` : '');
const fmtDateTime = (d) => { if (!d) return ''; const x = new Date(d); return `${x.getFullYear()}/${String(x.getMonth() + 1).padStart(2, '0')}/${String(x.getDate()).padStart(2, '0')} ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
const isAdmin = () => S.user && S.user.role === 'admin';

/* ── المنصة ووضع التشغيل ───────────────────────
   server: الصفحة مفتوحة من برنامج الحاسبة (ويندوز أو المتصفح)
   remote: تطبيق الهاتف متصل بحاسبة المكتب عبر الشبكة
   local : تطبيق الهاتف يعمل وحده ببيانات على الهاتف */
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const IS_APP = NATIVE || new URLSearchParams(location.search).has('app'); // ?app لتجربة واجهة الهاتف في المتصفح
const LS = {
  get: (k) => { try { return localStorage.getItem('gt.' + k) || ''; } catch { return ''; } },
  set: (k, v) => { try { if (v) localStorage.setItem('gt.' + k, v); else localStorage.removeItem('gt.' + k); } catch {} },
};
S.mode = IS_APP ? LS.get('mode') : 'server';
S.remote = LS.get('remote');
S.token = LS.get('token');
if (NATIVE) document.body.classList.add('native');

const CONN_ERR = () => (S.mode === 'remote' ? 'تعذر الوصول إلى حاسبة المكتب. تأكد أن البرنامج يعمل عليها وأن «الاتصال من الهاتف» مفعّل وأن الهاتف على شبكة المكتب.' : 'تعذر الاتصال بالبرنامج. تأكد أن نافذة البرنامج مفتوحة.');

/** طلب عام: يعيد JSON، أو { __file, blob, name } للملفات */
async function apiCall(method, url, body, raw) {
  if (S.mode === 'local') return self.GT_local.request(method, url, body, raw);
  const opt = { method, headers: {} };
  if (S.mode === 'remote' && S.token) opt.headers.Authorization = 'Bearer ' + S.token;
  if (raw) { opt.body = raw; opt.headers['Content-Type'] = 'application/octet-stream'; }
  else if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers['Content-Type'] = 'application/json'; }
  let res;
  try { res = await fetch((S.mode === 'remote' ? S.remote : '') + url, opt); } catch { throw new Error(CONN_ERR()); }
  const v = Number(res.headers.get('X-Data-Version'));
  if (v && method !== 'GET') S.knownVersion = v;
  if (res.status === 401 && !/^\/api\/(login|me)/.test(url)) { showAuth(false); throw new Error('انتهت الجلسة، سجّل الدخول مجدداً'); }
  const ct = res.headers.get('Content-Type') || '';
  if (!res.ok) {
    let msg = 'خطأ ' + res.status;
    try { msg = (await res.json()).error || msg; } catch {}
    const err = new Error(msg); err.status = res.status; throw err;
  }
  if (ct.includes('json') && !/attachment/.test(res.headers.get('Content-Disposition') || '')) return res.json();
  const cd = res.headers.get('Content-Disposition') || '';
  const m = cd.match(/filename\*=UTF-8''([^;]+)/);
  return { __file: true, blob: await res.blob(), name: m ? decodeURIComponent(m[1]) : 'file' };
}
const api = apiCall;

function toast(msg, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), kind === 'bad' ? 6000 : 3500);
}
const run = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message, 'bad'); } };

/* ── النوافذ ────────────────────────────────────── */
function modal({ title, body, footer = '', wide = false, onClose }) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <header><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="إغلاق">✕</button></header>
    <div class="body">${body}</div>${footer ? `<footer>${footer}</footer>` : ''}</div>`;
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  bg.addEventListener('mousedown', (e) => { if (e.target === bg) close(); });
  bg.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  $('#modalRoot').append(bg);
  setTimeout(() => { const f = $('input:not([type=hidden]),textarea,select', bg); f && f.focus(); }, 30);
  return { el: bg, close };
}

function confirmBox(msg, okLabel = 'تأكيد', danger = true) {
  return new Promise((resolve) => {
    let done = false;
    const m = modal({
      title: 'تأكيد',
      body: `<p style="margin:0">${esc(msg)}</p>`,
      footer: `<button class="btn ${danger ? 'danger solid' : 'primary'}" data-ok>${esc(okLabel)}</button><button class="btn" data-close>إلغاء</button>`,
      onClose: () => { if (!done) resolve(false); },
    });
    $('[data-ok]', m.el).onclick = () => { done = true; m.close(); resolve(true); };
  });
}

function formModal({ title, fields, values = {}, submit = 'حفظ' }) {
  return new Promise((resolve) => {
    let done = false;
    const html = fields.map((f) => {
      const v = values[f.name] ?? f.value ?? '';
      const list = f.list ? `<datalist id="dl-${f.name}">${f.list.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>` : '';
      if (f.type === 'textarea') return `<label class="field">${esc(f.label)}<textarea name="${f.name}" rows="${f.rows || 3}">${esc(v)}</textarea></label>`;
      if (f.type === 'select') return `<label class="field">${esc(f.label)}<select name="${f.name}">${f.options.map((o) => `<option value="${esc(o.value)}" ${o.value === v ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
      return `<label class="field">${esc(f.label)}<input name="${f.name}" type="${f.type || 'text'}" value="${esc(v)}" ${f.required ? 'required' : ''} ${f.list ? `list="dl-${f.name}"` : ''} ${f.dir ? `dir="${f.dir}"` : ''} ${f.accept ? `accept="${f.accept}"` : ''}>${list}</label>`;
    }).join('');
    const m = modal({
      title,
      body: `<form class="grid-form" id="mf">${html}</form>`,
      footer: `<button class="btn primary" data-ok>${esc(submit)}</button><button class="btn" data-close>إلغاء</button>`,
      onClose: () => { if (!done) resolve(null); },
    });
    const form = $('#mf', m.el);
    const go = () => {
      if (!form.reportValidity()) return;
      const out = {};
      for (const f of fields) {
        const el = form.elements[f.name];
        out[f.name] = f.type === 'file' ? el.files[0] || null : el.value.trim();
      }
      done = true; m.close(); resolve(out);
    };
    $('[data-ok]', m.el).onclick = go;
    form.addEventListener('submit', (e) => { e.preventDefault(); go(); });
  });
}

function pickFile(accept) {
  return new Promise((resolve) => {
    const inp = $('#filePick');
    inp.value = '';
    inp.accept = accept;
    inp.onchange = () => resolve(inp.files[0] || null);
    inp.click();
  });
}

async function download(url, fallbackName) {
  const f = await apiCall('GET', url);
  if (!f || !f.__file) throw new Error('تعذر التصدير');
  await saveFile(f.blob, f.name || fallbackName);
}

/** حفظ ملف: في الحاسبة تنزيل عادي، وفي تطبيق الهاتف نافذة المشاركة (واتساب، الملفات، البريد...) */
async function saveFile(blob, name) {
  if (NATIVE) {
    const P = window.Capacitor.Plugins || {};
    if (!P.Filesystem || !P.Share) throw new Error('حفظ الملفات غير متاح في هذا الإصدار');
    const data = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
    const safe = name.replace(/[\\/:*?"<>|]/g, '-');
    const w = await P.Filesystem.writeFile({ path: safe, data, directory: 'CACHE' });
    await P.Share.share({ title: safe, dialogTitle: 'حفظ أو مشاركة: ' + safe, files: [w.uri] });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** فتح محادثة واتساب: في الهاتف يفتح تطبيق واتساب، وفي الحاسبة واتساب ويب أو تطبيق واتساب للحاسبة */
function openExternal(url) {
  if (NATIVE) location.href = url; // التطبيق يحوّل الروابط الخارجية إلى التطبيق المناسب
  else window.open(url, '_blank', 'noopener');
}

/* ── اختيار وضع التشغيل (تطبيق الهاتف) ────────── */
function showModeScreen(msg) {
  $('#app').hidden = true;
  $('#auth').hidden = true;
  $('#modeScreen').hidden = false;
  $('#remoteForm').hidden = true;
  $('.mode-cards').hidden = false;
  $('#modeErr').textContent = msg || '';
  if (S.remote) $('#remoteAddr').value = S.remote.replace(/^https?:\/\//, '');
}
function changeMode() {
  LS.set('mode', '');
  LS.set('token', '');
  location.hash = '';
  location.reload();
}
$('#modeRemote').onclick = () => { $('.mode-cards').hidden = true; $('#remoteForm').hidden = false; $('#modeErr').textContent = ''; $('#remoteAddr').focus(); };
$('#remoteBack').onclick = () => showModeScreen();
$('#modeLocal').onclick = run(async () => {
  await loadLocalEngine();
  S.mode = 'local';
  LS.set('mode', 'local');
  $('#modeScreen').hidden = true;
  await boot();
});
$('#remoteForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  let addr = $('#remoteAddr').value.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(addr)) addr = 'http://' + addr;
  if (!/:\d+$/.test(addr.replace(/^https?:\/\//, ''))) addr += ':3000';
  $('#modeErr').textContent = 'جارٍ الاتصال...';
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(addr + '/api/setup-needed', { signal: ctl.signal });
    clearTimeout(t);
    const j = await r.json();
    if (j.app !== 'governor-tours') throw new Error();
  } catch {
    $('#modeErr').textContent = 'تعذر الوصول إلى ' + addr + '. تأكد أن البرنامج يعمل على الحاسبة، وأن «الاتصال من الهاتف» مفعّل في الإعدادات، وأن الهاتف على شبكة المكتب نفسها.';
    return;
  }
  S.mode = 'remote';
  S.remote = addr;
  LS.set('mode', 'remote');
  LS.set('remote', addr);
  $('#modeScreen').hidden = true;
  await boot();
});

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = resolve;
    el.onerror = () => reject(new Error('تعذر تحميل ' + src));
    document.head.append(el);
  });
}
async function loadLocalEngine() {
  if (self.GT_local) return;
  for (const f of ['vendor/exceljs.min.js', 'lib/phone.js', 'lib/store.js', 'lib/excel.js', 'lib/api.js', 'local-backend.js']) await loadScript(f);
}

/* ── الدخول ─────────────────────────────────────── */
let setupMode = false;
function showAuth(setup) {
  setupMode = setup;
  $('#app').hidden = true;
  $('#auth').hidden = false;
  $('#fullNameWrap').hidden = !setup;
  $('#authBtn').textContent = setup ? 'إنشاء حساب الأدمن' : 'دخول';
  $('#authHint').textContent = setup ? 'الإعداد الأول: أنشئ حساب الأدمن (مدير النظام). يمكنه لاحقاً إضافة 3 مستخدمين.' : '';
  $('#authForm').password.autocomplete = setup ? 'new-password' : 'current-password';
  $('#authChangeMode').hidden = !IS_APP;
}
$('#authChangeMode').onclick = changeMode;

$('#authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  $('#authErr').textContent = '';
  try {
    const body = { username: f.username.value.trim(), password: f.password.value, fullName: f.fullName.value.trim() };
    const r = await api('POST', setupMode ? '/api/setup' : '/api/login', body);
    S.user = r.user;
    if (S.mode === 'remote' && r.token) { S.token = r.token; LS.set('token', r.token); }
    f.password.value = '';
    await startApp();
  } catch (err) { $('#authErr').textContent = err.message; }
});

$('#logoutBtn').onclick = run(async () => {
  try { await api('POST', '/api/logout'); } catch {}
  LS.set('token', '');
  location.hash = '';
  location.reload();
});

async function boot() {
  if (IS_APP && !S.mode) return showModeScreen();
  try {
    if (S.mode === 'local') {
      await loadLocalEngine();
      S.user = self.GT_local.user;
      return await startApp();
    }
    const s = await api('GET', '/api/setup-needed');
    if (s.needed) return showAuth(true);
    try { S.user = (await api('GET', '/api/me')).user; } catch (e) { if (e.status === 401) return showAuth(false); throw e; }
    await startApp();
  } catch (e) {
    if (S.mode === 'remote') return showModeScreen(e.message);
    showAuth(false); $('#authErr').textContent = e.message;
  }
}

async function loadData() {
  S.data = await api('GET', '/api/data');
  S.knownVersion = S.data.version;
  S.user = S.data.user;
}

async function startApp() {
  await loadData();
  $('#auth').hidden = true;
  $('#app').hidden = false;
  $('#userBox').textContent = S.mode === 'local' ? 'على الهاتف فقط' : `${S.user.fullName || S.user.username}${isAdmin() ? ' (أدمن)' : ''}`;
  $('#logoutBtn').hidden = S.mode === 'local';
  $('#waPill').hidden = !S.data.features.whatsapp;
  $('#orgName').textContent = S.data.settings.orgName.split(' - ')[0] || 'محافظة الأنبار';
  if (!location.hash) location.hash = '#/dashboard';
  render();
  if (S.data.features.whatsapp) { pollWa(); setInterval(pollWa, 10e3); }
  if (S.mode !== 'local') setInterval(syncCheck, 8e3);
  const nr = noReplyGroups();
  if (nr.length) setTimeout(() => toast(`🔔 ${nr.length} جهة لم تُجب على التوجيه منذ أكثر من ${remindDays()} أيام — اضغط الجرس أعلى الشاشة لتذكيرها`), 800);
}

/* ── المزامنة بين المستخدمين ───────────────────── */
async function syncCheck() {
  if (document.hidden || $('#modalRoot').children.length) return;
  const a = document.activeElement;
  if (a && a.classList && a.classList.contains('cell')) return;
  try {
    const { version } = await api('GET', '/api/version');
    if (version !== S.knownVersion) { await loadData(); render(true); }
  } catch {}
}

/* ── التوجيه بين الصفحات ───────────────────────── */
window.addEventListener('hashchange', () => render());
function route() {
  const [, view = 'dashboard', id = ''] = location.hash.split('/');
  return { view, id: decodeURIComponent(id) };
}

function render(keepScroll) {
  if (!S.data) return;
  const { view, id } = route();
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
  const v = $('#view');
  const wrap = $('.sheet-wrap', v);
  const scroll = keepScroll ? { v: v.scrollTop, s: wrap ? wrap.scrollTop : 0 } : null;
  const views = { dashboard: viewDashboard, tours: viewTours, meetings: viewMeetings, directives: viewDirectives, entities: viewEntities, settings: viewSettings };
  // عنصر جديد في كل عرض حتى لا تتراكم مستمعات الأحداث
  const fresh = v.cloneNode(false);
  v.replaceWith(fresh);
  (views[view] || viewDashboard)(fresh, id);
  updateRemindPill();
  if (scroll) { fresh.scrollTop = scroll.v; const w = $('.sheet-wrap', fresh); if (w) w.scrollTop = scroll.s; }
}

/* ── أدوات البيانات ────────────────────────────── */
const D = () => S.data;
const entityById = (id) => D().entities.find((e) => e.id === id);
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.createdAt).localeCompare(String(b.createdAt));
const rowsOf = (col, key, id) => D()[col].filter((r) => r[key] === id).sort(byOrder);
function counts(rows) {
  const c = { total: rows.length, done: 0, progress: 0, none: 0, unsent: 0 };
  for (const r of rows) { c[r.status || 'none'] = (c[r.status || 'none'] || 0) + 1; if (!r.sent) c.unsent++; }
  return c;
}
const isOverdue = (r) => r.deadline && r.status !== 'done' && r.deadline < today();

function chipsHTML(c) {
  return `<div class="chips">
    <span class="chip done">منجز ${c.done}</span>
    <span class="chip progress">مستمر ${c.progress}</span>
    <span class="chip none">بدون إجراء ${c.none}</span>
    <span class="chip unsent">غير مُرسل ${c.unsent}</span></div>`;
}
function stackHTML(c) {
  const t = c.total || 1;
  return `<div class="stack" title="منجز ${c.done} / مستمر ${c.progress} / بدون إجراء ${c.none}"><b class="d" style="width:${(c.done / t) * 100}%"></b><b class="p" style="width:${(c.progress / t) * 100}%"></b><b class="x" style="width:${(c.none / t) * 100}%"></b></div>`;
}

/* ══════════════════════════════════════════════════
   الجدول الشبيه بالإكسل (مشترك لكل الأقسام)
   ══════════════════════════════════════════════════ */
function entityOptions(selectedId, fallbackName) {
  const ents = D().entities.filter((e) => e.title || e.id === selectedId).sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'ar'));
  let html = `<option value="">— اختر الجهة —</option>`;
  if (!selectedId && fallbackName) html = `<option value="" selected>${esc(fallbackName)} (غير مسجلة في الدليل)</option>` + html.replace('selected', '');
  html += ents.map((e) => `<option value="${esc(e.id)}" ${e.id === selectedId ? 'selected' : ''}>${esc(e.title || '(بدون اسم)')}${e.person ? ' — ' + esc(e.person) : ''}</option>`).join('');
  return html;
}

function cellHTML(c, r) {
  const v = r[c.key] ?? '';
  switch (c.type) {
    case 'long': return `<td><textarea class="cell" rows="1" data-f="${c.key}" placeholder="${esc(c.ph || '')}">${esc(v)}</textarea></td>`;
    case 'phone': return `<td><input class="cell phone" data-f="${c.key}" value="${esc(v)}" inputmode="tel" placeholder="07xxxxxxxxx"></td>`;
    case 'date': return `<td><input class="cell ${c.key === 'deadline' && isOverdue(r) ? 'st-none' : ''}" type="date" data-f="${c.key}" value="${esc(v)}" title="${isOverdue(r) && c.key === 'deadline' ? 'متأخر عن الموعد' : ''}"></td>`;
    case 'entity': {
      const e = entityById(r.entityId);
      const ph = e ? (e.phone ? `<span class="ent-phone">${esc(e.phone)}</span>` : `<span class="ent-phone missing">لا يوجد رقم في الدليل</span>`) : '';
      return `<td class="ent"><select class="cell" data-f="entityId">${entityOptions(r.entityId, r.entityName)}</select>${ph}</td>`;
    }
    case 'status': {
      const s = STATUS[r.status] ? r.status : 'none';
      return `<td class="status"><select class="cell st st-${s}" data-f="status">${Object.entries(STATUS).map(([k, x]) => `<option value="${k}" ${k === s ? 'selected' : ''}>${x.label}</option>`).join('')}</select>${replyNoteHTML(r)}</td>`;
    }
    case 'send': return `<td class="sendcell">${sendCellHTML(r)}</td>`;
    case 'list': return `<td><input class="cell" data-f="${c.key}" value="${esc(v)}" list="dl-${c.key}"></td>`;
    case 'html': return `<td style="padding:8px">${c.html(r)}</td>`;
    default: return `<td><input class="cell" data-f="${c.key}" value="${esc(v)}" placeholder="${esc(c.ph || '')}"></td>`;
  }
}

function replyNoteHTML(r) {
  if (!r.replyText) return '';
  return `<div class="reply-note" title="رد الجهة ${esc(r.replyFrom || '')} — ${esc(fmtDateTime(r.replyAt))}">↩ ${esc(r.replyText.slice(0, 140))}<small>${esc(fmtDateTime(r.replyAt).slice(0, 16))}${r.statusBy === 'رد الجهة' ? ' · الحالة من رد الجهة' : ''}</small></div>`;
}

function sendCellHTML(r) {
  const ref = r.ref ? `<span class="ref" title="رمز المتابعة: تكتبه الجهة في ردها">#${esc(r.ref)}</span>` : '';
  if (r.sent) {
    const via = { whatsapp: 'واتساب', link: 'رابط واتساب', manual: 'يدوي' }[r.sentVia] || '';
    const rem = r.reminderAt ? `<small class="remind-note" title="أُرسل تذكير للجهة ${r.reminderCount > 1 ? r.reminderCount + ' مرات' : ''}">🔔 ذُكِّرت${r.reminderCount > 1 ? ' ×' + r.reminderCount : ''} ${esc(fmtDateTime(r.reminderAt).slice(0, 10))}</small>` : '';
    return `<button class="sent-badge" data-act="send" title="أُرسل إلى ${esc(r.sentTo || '')} بواسطة ${esc(r.sentBy || '')} (${via})">✓ تم الإرسال<small>${esc(fmtDateTime(r.sentAt).slice(0, 10))}</small></button>${rem}${ref}`;
  }
  return `<button class="send-btn" data-act="send" title="إرسال التوجيه للجهة">➤ إرسال</button><span class="unsent-flag">لم يُرسل</span>${ref}`;
}

function rowHTML(cfg, r, i) {
  return `<tr data-id="${esc(r.id)}"><td class="seq">${i + 1}</td>${cfg.columns.map((c) => cellHTML(c, r)).join('')}<td class="del"><button class="icon-btn" data-act="del" title="حذف الصف" aria-label="حذف">🗑</button></td></tr>`;
}

function filterRows(cfg, rows) {
  const f = S.filters[cfg.fkey] || {};
  const q = (f.q || '').trim();
  return rows.filter((r) => {
    if (f.status && (r.status || 'none') !== f.status) return false;
    if (f.sent === 'no' && r.sent) return false;
    if (f.sent === 'yes' && !r.sent) return false;
    if (f.overdue && !isOverdue(r)) return false;
    if (q && !cfg.columns.some((c) => String(r[c.key] ?? '').includes(q)) && !String(r.entityName || '').includes(q)) return false;
    return true;
  });
}

function filterBarHTML(cfg, extra = '') {
  const f = S.filters[cfg.fkey] || {};
  const actionable = cfg.columns.some((c) => c.type === 'status');
  return `<div class="toolbar" data-fbar="${cfg.fkey}">
    <input type="search" data-flt="q" placeholder="بحث في الجدول..." value="${esc(f.q || '')}">
    ${actionable ? `<select data-flt="status"><option value="">كل الحالات</option>${Object.entries(STATUS).map(([k, x]) => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${x.label}</option>`).join('')}</select>
    <select data-flt="sent"><option value="">الإرسال: الكل</option><option value="no" ${f.sent === 'no' ? 'selected' : ''}>لم يُرسل</option><option value="yes" ${f.sent === 'yes' ? 'selected' : ''}>تم الإرسال</option></select>` : ''}
    <span class="grow"></span>${extra}</div>`;
}

function sheetHTML(cfg, allRows) {
  const rows = filterRows(cfg, allRows);
  const lists = cfg.columns.filter((c) => c.type === 'list').map((c) => `<datalist id="dl-${c.key}">${[...new Set(D()[cfg.col].map((r) => r[c.key]).filter(Boolean))].map((o) => `<option value="${esc(o)}">`).join('')}</datalist>`).join('');
  return `<div class="sheet-wrap ${cfg.standalone ? 'standalone' : ''}" data-sheet="${cfg.col}">
    <table class="sheet"><thead><tr><th>ت</th>${cfg.columns.map((c) => `<th style="${c.w ? `min-width:${c.w}` : ''}">${esc(c.label)}</th>`).join('')}<th class="del"></th></tr></thead>
    <tbody>${rows.map((r, i) => rowHTML(cfg, r, i)).join('')}</tbody></table>
    ${rows.length ? '' : `<div class="empty">${allRows.length ? 'لا توجد نتائج مطابقة للتصفية' : esc(cfg.emptyText || 'لا توجد بيانات بعد')}</div>`}
    <div class="add-row"><button class="btn primary sm" data-act="add">+ إضافة صف</button><span class="muted small">Enter للانتقال للأسفل، Shift+Enter لسطر جديد</span></div>
  </div>${lists}`;
}

function autosize(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }

/** ربط أحداث الجدول. cfg.parent = {key, id} للصفوف التابعة لجولة/اجتماع */
function bindSheet(root, cfg, rerender) {
  const wrap = $(`.sheet-wrap[data-sheet="${cfg.col}"]`, root);
  $$('textarea.cell', wrap).forEach(autosize);
  const find = (tr) => D()[cfg.col].find((r) => r.id === tr.dataset.id);

  const bar = $(`[data-fbar="${cfg.fkey}"]`, root);
  if (bar) {
    bar.addEventListener('input', (e) => {
      const k = e.target.dataset.flt;
      if (!k) return;
      S.filters[cfg.fkey] = { ...(S.filters[cfg.fkey] || {}), [k]: e.target.value };
      const pos = e.target.selectionStart;
      rerender();
      const again = $(`#view [data-fbar="${cfg.fkey}"] [data-flt="${k}"]`);
      if (again && k === 'q') { again.focus(); again.setSelectionRange(pos, pos); }
    });
  }

  wrap.addEventListener('input', (e) => { if (e.target.tagName === 'TEXTAREA') autosize(e.target); });

  wrap.addEventListener('change', run(async (e) => {
    const el = e.target;
    const f = el.dataset.f;
    const tr = el.closest('tr');
    if (!f || !tr) return;
    const rec = find(tr);
    if (!rec) return;
    const val = el.value;
    if (f === 'status') el.className = `cell st st-${val}`;
    const updated = await api('PUT', `/api/c/${cfg.col}/${rec.id}`, { [f]: val });
    Object.assign(rec, updated);
    if (f === 'phone' && el.value !== updated.phone) el.value = updated.phone;
    if (f === 'entityId' || f === 'status' || f === 'deadline') refreshRowDecor(tr, cfg, rec);
    if (cfg.onChange) cfg.onChange();
  }));

  wrap.addEventListener('keydown', (e) => {
    const el = e.target;
    if (!el.classList.contains('cell') || e.key !== 'Enter' || e.shiftKey || el.tagName === 'SELECT') return;
    e.preventDefault();
    const tr = el.closest('tr');
    const next = tr.nextElementSibling && $(`[data-f="${el.dataset.f}"]`, tr.nextElementSibling);
    if (next) next.focus(); else el.blur();
  });

  wrap.addEventListener('click', run(async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'add') {
      const rows = cfg.parent ? rowsOf(cfg.col, cfg.parent.key, cfg.parent.id) : D()[cfg.col];
      const body = { ...(cfg.defaults ? cfg.defaults() : {}), order: rows.length };
      if (cfg.parent) body[cfg.parent.key] = cfg.parent.id;
      const rec = await api('POST', `/api/c/${cfg.col}`, body);
      D()[cfg.col].push(rec);
      S.filters[cfg.fkey] = {};
      rerender();
      const tr = $(`#view .sheet-wrap[data-sheet="${cfg.col}"] tr[data-id="${rec.id}"]`);
      if (tr) { tr.scrollIntoView({ block: 'nearest' }); const first = $('.cell', tr); first && first.focus(); }
      return;
    }
    const tr = btn.closest('tr');
    const rec = tr && find(tr);
    if (!rec) return;
    if (act === 'del') {
      const label = rec.name || rec.title || rec.text || rec.subject || 'هذا الصف';
      if (!(await confirmBox(`حذف «${String(label).slice(0, 60)}»؟`, 'حذف'))) return;
      await api('DELETE', `/api/c/${cfg.col}/${rec.id}`);
      D()[cfg.col] = D()[cfg.col].filter((r) => r.id !== rec.id);
      rerender();
      if (cfg.onChange) cfg.onChange();
    }
    if (act === 'send') openSendModal(cfg.col, rec, () => { refreshRowDecor(tr, cfg, rec); cfg.onChange && cfg.onChange(); });
  }));
}

function refreshRowDecor(tr, cfg, rec) {
  const sc = $('.sendcell', tr);
  if (sc) sc.innerHTML = sendCellHTML(rec);
  const ent = $('td.ent', tr);
  if (ent) {
    const e = entityById(rec.entityId);
    $('.ent-phone', ent)?.remove();
    if (e) ent.insertAdjacentHTML('beforeend', e.phone ? `<span class="ent-phone">${esc(e.phone)}</span>` : `<span class="ent-phone missing">لا يوجد رقم في الدليل</span>`);
  }
  const dl = $('input[data-f="deadline"]', tr);
  if (dl) dl.classList.toggle('st-none', isOverdue(rec));
  const st = $('select[data-f="status"]', tr);
  if (st) {
    st.value = rec.status || 'none'; st.className = `cell st st-${rec.status || 'none'}`;
    st.parentElement.querySelector('.reply-note')?.remove();
    st.insertAdjacentHTML('afterend', replyNoteHTML(rec));
  }
}

/* ══════════════════════════════════════════════════
   الإرسال
   ══════════════════════════════════════════════════ */
function sourceLabel(col, r) {
  if (col === 'tourRows') { const t = D().tours.find((x) => x.id === r.tourId); return t ? `${t.name}${t.date ? ' بتاريخ ' + t.date.replace(/-/g, '/') : ''}` : 'جولة السيد المحافظ'; }
  if (col === 'meetingItems') { const m = D().meetings.find((x) => x.id === r.meetingId); return m ? `مخرجات اجتماع: ${m.title}${m.date ? ' بتاريخ ' + m.date.replace(/-/g, '/') : ''}` : 'مخرجات اجتماع'; }
  return `توجيه خاص${r.date ? ' بتاريخ ' + r.date.replace(/-/g, '/') : ''}`;
}

function vars(col, r) {
  const e = entityById(r.entityId);
  const isTour = col === 'tourRows';
  return {
    'المصدر': sourceLabel(col, r),
    'الجهة': e ? e.title + (e.person ? ' / ' + e.person : '') : r.entityName || '',
    'الاسم': isTour ? r.name : '',
    'الهاتف': isTour ? r.phone : '',
    'نوع_الطلب': isTour ? r.requestType : col === 'directives' ? r.subject : '',
    'التوجيه': isTour ? r.directive : r.text,
    'الموعد': r.deadline ? r.deadline.replace(/-/g, '/') : '',
    'الملاحظات': r.notes || '',
    'التاريخ': today().replace(/-/g, '/'),
    'الجهة_المرسلة': D().settings.orgName,
    'الرمز': replyOn() && r.ref ? '#' + r.ref : '',
    'طريقة_الرد': replyOn() ? REPLY_HINT_ONE : '',
  };
}

const replyOn = () => D().settings.replyCodes !== false;
const cardOn = () => D().settings.sendAsCard !== false;

/** بيانات «بطاقة التوجيه» المصوّرة التي تُرسل عبر واتساب بشعار المحافظة */
function cardOf(col, rows) {
  if (!cardOn()) return null;
  const v = vars(col, rows[0]);
  return {
    source: v['المصدر'], entity: v['الجهة'], date: today(), replyHint: replyOn(),
    items: rows.map((r) => { const x = vars(col, r); return { ref: replyOn() ? r.ref || '' : '', name: x['الاسم'], phone: x['الهاتف'], requestType: x['نوع_الطلب'], directive: x['التوجيه'], deadline: r.deadline || '', notes: x['الملاحظات'] }; }),
  };
}

/** تعليق قصير تحت صورة البطاقة: الرموز وطريقة الرد (التفاصيل في الصورة) */
function cardCaption(col, rows) {
  const refs = replyOn() ? rows.map((r) => r.ref).filter(Boolean) : [];
  let c = `توجيه السيد محافظ الأنبار المحترم\nإلى: ${vars(col, rows[0])['الجهة']}`;
  if (refs.length === 1) c += `\nرمز المتابعة: #${refs[0]}\n${REPLY_HINT_ONE}`;
  else if (refs.length) c += `\nرموز المتابعة: ${refs.map((x) => '#' + x).join('، ')}\n${replyHintMany(refs[0])}`;
  return c;
}
const REPLY_HINT_ONE = 'للرد: اكتب 1 إذا تم الإنجاز، أو 2 إذا كان العمل مستمراً، أو 3 إذا لم يُتخذ إجراء، مع ملاحظتك (يُفضّل الرد على هذه الرسالة).';
const replyHintMany = (ref) => `للرد: اكتب رمز كل حالة ثم رقم وضعها: 1 منجز، 2 مستمر، 3 لم يُتخذ إجراء، مع ملاحظتك.\nمثال: ${ref || 'K7M'} 2 بانتظار التخصيص`;

function fillTemplate(tpl, v) {
  const out = tpl.replace(/\{([^{}]+)\}/g, (m, k) => (k in v ? String(v[k] || '') : m));
  // حذف الأسطر التي بقيت عنواناً بلا قيمة مثل «الاسم: »
  return out.split('\n').filter((line) => !/^[^:\n]{1,25}:\s*$/.test(line)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function buildMessage(col, rows) {
  if (rows.length === 1) {
    let msg = fillTemplate(D().settings.messageTemplate, vars(col, rows[0]));
    if (rows[0].deadline && !D().settings.messageTemplate.includes('{الموعد}')) msg = msg.replace(/(\n─+\n)(?![\s\S]*\n─+\n)/, `\nالموعد النهائي: ${rows[0].deadline.replace(/-/g, '/')}$1`);
    // قالب قديم بلا رمز: يُضاف الرمز وطريقة الرد تلقائياً
    if (replyOn() && rows[0].ref && !D().settings.messageTemplate.includes('{الرمز}')) msg += `\nرمز المتابعة: #${rows[0].ref}`;
    if (replyOn() && !D().settings.messageTemplate.includes('{طريقة_الرد}')) msg += '\n' + REPLY_HINT_ONE;
    return msg;
  }
  const v = vars(col, rows[0]);
  const items = rows.map((r, i) => {
    const x = vars(col, r);
    const lines = [`${i + 1}) ${replyOn() && r.ref ? '[' + r.ref + '] ' : ''}${[x['الاسم'], x['الهاتف']].filter(Boolean).join(' – ') || x['التوجيه']}`];
    if (x['نوع_الطلب']) lines.push(`   الطلب: ${x['نوع_الطلب']}`);
    if (x['الاسم'] && x['التوجيه']) lines.push(`   التوجيه: ${x['التوجيه']}`);
    if (x['الموعد']) lines.push(`   الموعد النهائي: ${x['الموعد']}`);
    return lines.join('\n');
  }).join('\n\n');
  return `توجيه السيد محافظ الأنبار المحترم\n${v['المصدر']}\nإلى: ${v['الجهة']}\n──────────\n${items}\n──────────\nيرجى اتخاذ الإجراء اللازم وإعلامنا بالنتيجة.${replyOn() ? '\n' + replyHintMany(rows[0].ref) : ''}\n${v['الجهة_المرسلة']}`;
}

const waReady = () => S.wa.state === 'ready';
const maySend = () => isAdmin() || D().settings.usersMaySend;
function waLink(phone, text) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '964' + d.slice(1);
  else if (/^7\d{9}$/.test(d)) d = '964' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

function applyUpdated(col, recs) {
  for (const u of recs) { const r = D()[col].find((x) => x.id === u.id); if (r) Object.assign(r, u); }
}

function openSendModal(col, rec, after) {
  const e = entityById(rec.entityId);
  const msg = buildMessage(col, [rec]);
  const sentInfo = rec.sent ? `<div class="notice ok">تم الإرسال إلى <span class="ltr">${esc(rec.sentTo)}</span> بتاريخ <span class="ltr">${esc(fmtDateTime(rec.sentAt))}</span> بواسطة ${esc(rec.sentBy)}. يمكنك الإرسال مجدداً للتذكير.</div>` : '';
  const waNote = !D().features.whatsapp
    ? `<div class="notice info">اضغط «فتح في واتساب» لإرسال التوجيه من واتساب ${NATIVE ? 'هذا الهاتف' : 'الحاسبة'}، ثم أكّد الإرسال عند الرجوع للبرنامج.</div>`
    : !waReady()
    ? `<div class="notice warn">واتساب البرنامج غير متصل${isAdmin() ? ' — يمكنك فتحه من زر «واتساب» في الأعلى' : ' — اطلب من الأدمن فتح الجلسة'}. يمكنك بدلاً من ذلك فتح الرسالة في واتساب الحاسبة/الهاتف عبر الرابط.</div>`
    : !maySend() ? `<div class="notice warn">الإرسال المباشر مسموح للأدمن فقط.</div>` : `<div class="notice ok">واتساب متصل (${esc(S.wa.me?.number || '')}). سيُرسل التوجيه مباشرة.</div>`;
  const m = modal({
    title: 'إرسال التوجيه للجهة المعنية',
    body: `${sentInfo}
      <div class="grid-form">
        <label class="field">الجهة المعنية<select id="sEnt">${entityOptions(rec.entityId, rec.entityName)}</select></label>
        <label class="field">رقم الجهة (ينزل تلقائياً من الدليل)<input id="sPhone" dir="ltr" inputmode="tel" value="${esc(e ? e.phone : '')}" placeholder="07xxxxxxxxx"></label>
      </div>
      <label class="field">نص الرسالة (يمكن تعديله قبل الإرسال)<textarea id="sMsg" class="msg">${esc(msg)}</textarea></label>
      ${waNote}`,
    footer: `<button class="btn green" id="sWa" ${waReady() && maySend() ? '' : 'disabled'} ${D().features.whatsapp ? '' : 'hidden'}>➤ إرسال عبر واتساب</button>
      <button class="btn" id="sLink">فتح في واتساب (رابط)</button>
      <button class="btn" id="sManual">تأشير كمُرسل</button>
      ${rec.sent ? '<button class="btn danger" id="sUnmark">إلغاء التأشير</button>' : ''}
      <button class="btn" data-close>إغلاق</button>`,
  });
  const ent = $('#sEnt', m.el), phone = $('#sPhone', m.el), text = $('#sMsg', m.el);
  const ensureEntity = async () => {
    if (ent.value !== (rec.entityId || '')) {
      const u = await api('PUT', `/api/c/${col}/${rec.id}`, { entityId: ent.value });
      Object.assign(rec, u);
    }
  };
  ent.onchange = run(async () => {
    await ensureEntity();
    const en = entityById(ent.value);
    phone.value = en ? en.phone : '';
    text.value = buildMessage(col, [rec]);
    if (en && !en.phone) toast('هذه الجهة بلا رقم في الدليل. اكتب الرقم أو أضفه في دليل الجهات.', 'bad');
    after && after();
  });
  const savePhoneToDirectory = async () => {
    const en = entityById(ent.value);
    if (en && phone.value.trim() && !en.phone) {
      const u = await api('PUT', `/api/c/entities/${en.id}`, { phone: phone.value.trim() });
      Object.assign(en, u);
    }
  };
  const need = () => {
    if (!ent.value && !phone.value.trim()) throw new Error('اختر الجهة المعنية أولاً');
    if (!phone.value.trim()) throw new Error('لا يوجد رقم للجهة');
  };
  $('#sWa', m.el).onclick = run(async (ev) => {
    need();
    ev.target.disabled = true;
    try {
      await ensureEntity();
      await savePhoneToDirectory();
      const card = cardOf(col, [rec]);
      // إن عُدّل النص يدوياً يُرسل كاملاً تحت البطاقة، وإلا فتعليق قصير بالرمز
      const caption = card && text.value.trim() === buildMessage(col, [rec]).trim() ? cardCaption(col, [rec]) : undefined;
      const r = await api('POST', '/api/wa/send', { col, id: rec.id, phone: phone.value.trim(), text: text.value, card, caption });
      applyUpdated(col, r.records);
      toast(r.asCard ? 'تم إرسال بطاقة التوجيه بنجاح' : 'تم إرسال التوجيه بنجاح', 'ok');
      m.close(); after && after();
    } finally { ev.target.disabled = false; }
  });
  $('#sLink', m.el).onclick = run(async () => {
    need();
    await ensureEntity();
    await savePhoneToDirectory();
    openExternal(waLink(phone.value.trim(), text.value));
    if (await confirmBox('هل أرسلت الرسالة من واتساب؟ سيتم تأشير التوجيه كمُرسل.', 'نعم، تم الإرسال', false)) {
      const r = await api('POST', '/api/mark-sent', { col, id: rec.id, phone: phone.value.trim(), via: 'link' });
      applyUpdated(col, r.records);
      m.close(); after && after();
    }
  });
  $('#sManual', m.el).onclick = run(async () => {
    await ensureEntity();
    const r = await api('POST', '/api/mark-sent', { col, id: rec.id, phone: phone.value.trim(), via: 'manual' });
    applyUpdated(col, r.records);
    toast('تم التأشير كمُرسل', 'ok');
    m.close(); after && after();
  });
  const un = $('#sUnmark', m.el);
  if (un) un.onclick = run(async () => {
    const u = await api('PUT', `/api/c/${col}/${rec.id}`, { sent: false });
    Object.assign(rec, u);
    m.close(); after && after();
  });
}

/** إرسال كل غير المُرسل في قائمة: رسالة لكل جهة (مجمّعة) أو رسالة لكل صف */
function openBulkSend(col, rows, title, after) {
  const pending = rows.filter((r) => !r.sent);
  const noEntity = pending.filter((r) => !entityById(r.entityId));
  const noPhone = pending.filter((r) => { const e = entityById(r.entityId); return e && !e.phone; });
  const ok = pending.filter((r) => { const e = entityById(r.entityId); return e && e.phone; });
  const groupsOf = (mode) => {
    if (mode === 'row') return ok.map((r) => [r]);
    const g = new Map();
    for (const r of ok) { if (!g.has(r.entityId)) g.set(r.entityId, []); g.get(r.entityId).push(r); }
    return [...g.values()];
  };
  const m = modal({
    title: `إرسال التوجيهات غير المُرسلة — ${title}`,
    wide: true,
    body: `
      <div class="chips"><span class="chip unsent">غير مُرسل ${pending.length}</span><span class="chip done">جاهز للإرسال ${ok.length}</span>
      ${noEntity.length ? `<span class="chip none">بلا جهة ${noEntity.length}</span>` : ''}${noPhone.length ? `<span class="chip none">جهة بلا رقم ${noPhone.length}</span>` : ''}</div>
      <div class="grid-form">
        <label class="field">طريقة الإرسال<select id="bMode"><option value="group">رسالة واحدة لكل جهة (تجميع الحالات)</option><option value="row">رسالة منفصلة لكل صف</option></select></label>
        <label class="field">وسيلة الإرسال<select id="bVia">
          <option value="wa" ${waReady() && maySend() ? '' : 'disabled'}>واتساب البرنامج (تلقائي)${waReady() ? '' : ' — غير متصل'}</option>
          <option value="link" ${waReady() && maySend() ? '' : 'selected'}>يدوياً عبر رابط واتساب (واحدة تلو الأخرى)</option></select></label>
      </div>
      <div id="bPreview" class="small"></div>
      <div id="bProg" hidden><div class="pbar"><b style="width:0"></b></div><p class="small muted" id="bStat"></p></div>
      <div id="bStep"></div>`,
    footer: `<button class="btn green" id="bGo" ${ok.length ? '' : 'disabled'}>بدء الإرسال</button><button class="btn" id="bStop" hidden>إيقاف</button><button class="btn" data-close>إغلاق</button>`,
    onClose: () => { S.bulkRunning = false; after && after(); },
  });
  const preview = () => {
    const gs = groupsOf($('#bMode', m.el).value);
    $('#bPreview', m.el).innerHTML = gs.length
      ? `<table class="simple"><thead><tr><th>ت</th><th>الجهة</th><th>الرقم</th><th>عدد الحالات</th></tr></thead><tbody>${gs.map((g, i) => { const e = entityById(g[0].entityId); return `<tr><td>${i + 1}</td><td>${esc(e.title)}</td><td><span class="ltr">${esc(e.phone)}</span></td><td>${g.length}</td></tr>`; }).join('')}</tbody></table>`
      : '<div class="notice warn">لا توجد صفوف جاهزة: اختر الجهة لكل صف وتأكد من وجود رقمها في الدليل.</div>';
  };
  $('#bMode', m.el).onchange = preview;
  preview();

  $('#bGo', m.el).onclick = run(async () => {
    const groups = groupsOf($('#bMode', m.el).value);
    const via = $('#bVia', m.el).value;
    if (!groups.length) return;
    S.bulkRunning = true;
    $('#bGo', m.el).hidden = true; $('#bStop', m.el).hidden = false;
    $('#bMode', m.el).disabled = $('#bVia', m.el).disabled = true;
    $('#bProg', m.el).hidden = false;
    $('#bStop', m.el).onclick = () => { S.bulkRunning = false; };
    let sent = 0, failed = 0;
    const prog = (i) => { $(".pbar b", m.el).style.width = (i / groups.length) * 100 + '%'; $('#bStat', m.el).textContent = `تم ${sent} من ${groups.length}${failed ? ` — فشل ${failed}` : ''}`; };
    prog(0);
    for (let i = 0; i < groups.length && S.bulkRunning; i++) {
      const g = groups[i];
      const e = entityById(g[0].entityId);
      const text = buildMessage(col, g);
      const ids = g.map((r) => r.id);
      if (via === 'wa') {
        try {
          const card = cardOf(col, g);
          const r = await api('POST', '/api/wa/send', { col, ids, phone: e.phone, text, card, caption: card ? cardCaption(col, g) : undefined });
          applyUpdated(col, r.records); sent++;
        } catch (err) { failed++; toast(`${e.title}: ${err.message}`, 'bad'); if (!waReady()) break; }
        prog(i + 1);
        if (i < groups.length - 1) await new Promise((res) => setTimeout(res, (Number(D().settings.sendDelaySeconds) || 4) * 1000));
      } else {
        const step = $('#bStep', m.el);
        const res = await new Promise((resolve) => {
          step.innerHTML = `<div class="card"><strong>${i + 1}/${groups.length}: ${esc(e.title)}</strong> <span class="ltr">${esc(e.phone)}</span>
            <textarea class="msg" style="width:100%;min-height:150px;margin-top:8px">${esc(text)}</textarea>
            <div class="toolbar"><button class="btn green" data-s="open">فتح في واتساب</button><button class="btn primary" data-s="done">تم الإرسال، التالي</button><button class="btn" data-s="skip">تخطي</button></div></div>`;
          step.onclick = (ev) => {
            const b = ev.target.closest('[data-s]');
            if (!b) return;
            if (b.dataset.s === 'open') return openExternal(waLink(e.phone, $('textarea', step).value));
            resolve(b.dataset.s);
          };
          const stopBtn = $('#bStop', m.el);
          stopBtn.onclick = () => { S.bulkRunning = false; resolve('stop'); };
        });
        if (res === 'done') { const r = await api('POST', '/api/mark-sent', { col, ids, phone: e.phone, via: 'link' }); applyUpdated(col, r.records); sent++; }
        prog(i + 1);
      }
    }
    $('#bStep', m.el).innerHTML = '';
    S.bulkRunning = false;
    $('#bStop', m.el).hidden = true;
    $('#bStat', m.el).textContent = `انتهى: أُرسل ${sent} من ${groups.length}${failed ? ` — فشل ${failed}` : ''}`;
    toast(`تم إرسال ${sent} رسالة`, sent ? 'ok' : '');
  });
}

/* ══════════════════════════════════════════════════
   لوحة المتابعة
   ══════════════════════════════════════════════════ */
function viewDashboard(v) {
  const all = [...D().tourRows.map((r) => ['tourRows', r]), ...D().meetingItems.map((r) => ['meetingItems', r]), ...D().directives.map((r) => ['directives', r])];
  const c = counts(all.map((x) => x[1]));
  const overdue = all.filter(([, r]) => isOverdue(r));
  const sections = [
    ...D().tours.map((t) => ({ label: t.name, sub: t.date, href: `#/tours/${t.id}`, rows: rowsOf('tourRows', 'tourId', t.id) })),
    ...D().meetings.map((mt) => ({ label: 'اجتماع: ' + mt.title, sub: mt.date, href: `#/meetings/${mt.id}`, rows: rowsOf('meetingItems', 'meetingId', mt.id) })),
    { label: 'توجيهات السيد المحافظ الخاصة', sub: '', href: '#/directives', rows: D().directives },
  ].filter((s) => s.rows.length);
  // أداء الجهات
  const perEnt = new Map();
  for (const [, r] of all) {
    const key = r.entityId || '';
    if (!key) continue;
    if (!perEnt.has(key)) perEnt.set(key, []);
    perEnt.get(key).push(r);
  }
  const ents = [...perEnt.entries()].map(([id, rows]) => ({ e: entityById(id), c: counts(rows) })).filter((x) => x.e).sort((a, b) => b.c.none - a.c.none || b.c.total - a.c.total).slice(0, 12);
  const noAction = all.filter(([, r]) => r.sent && (r.status || 'none') === 'none').sort((a, b) => String(a[1].sentAt).localeCompare(String(b[1].sentAt))).slice(0, 10);
  const replies = all.filter(([, r]) => r.replyText && r.replyAt).sort((a, b) => String(b[1].replyAt).localeCompare(String(a[1].replyAt))).slice(0, 8);
  const link = (col, r) => col === 'tourRows' ? `#/tours/${r.tourId}` : col === 'meetingItems' ? `#/meetings/${r.meetingId}` : '#/directives';
  const label = (col, r) => col === 'tourRows' ? `${r.name || '—'}: ${r.requestType || ''}` : r.text || r.subject || '—';

  v.innerHTML = `
    <h2 class="page">لوحة المتابعة</h2>
    <p class="page-sub">ملخص حالة التوجيهات في الجولات والاجتماعات والتوجيهات الخاصة.</p>
    <div class="stats">
      <div class="stat"><div class="n">${c.total}</div><div class="l">مجموع الحالات والتوجيهات</div></div>
      <div class="stat done"><div class="n">${c.done}</div><div class="l">منجز</div></div>
      <div class="stat progress"><div class="n">${c.progress}</div><div class="l">مستمر / قيد العمل</div></div>
      <div class="stat none"><div class="n">${c.none}</div><div class="l">بدون إجراء</div></div>
      <div class="stat unsent"><div class="n">${c.unsent}</div><div class="l">لم يُرسل للجهة بعد</div></div>
      <div class="stat none"><div class="n">${overdue.length}</div><div class="l">متأخر عن الموعد النهائي</div></div>
    </div>
    ${(() => { const nr = noReplyGroups(); return nr.length ? `<div class="card remind-card"><h3>🔔 جهات لم تُجب منذ أكثر من ${remindDays()} أيام <span class="chip none">${nr.length}</span></h3>
      ${nr.slice(0, 8).map((g) => `<div class="list-item"><strong>${esc(g.title)}</strong> <span class="small muted">— ${g.items.length} ${g.items.length > 1 ? 'حالات' : 'حالة'}، منذ ${g.days} يوم${g.reminders ? `، ذُكِّرت ${g.reminders} ${g.reminders > 1 ? 'مرات' : 'مرة'}` : ''}</span></div>`).join('')}
      <div class="toolbar"><button class="btn primary" id="dashRemind">🔔 إرسال تذكير للجهات</button></div></div>` : ''; })()}
    <div class="dash-cols">
      <div class="card"><h3>حسب الجولة / الاجتماع</h3>
        ${sections.length ? sections.map((s) => { const k = counts(s.rows); return `<div class="section-row"><div><a href="${s.href}"><strong>${esc(s.label)}</strong></a> <span class="muted small">${fmtDate(s.sub)}</span>${stackHTML(k)}</div><div class="small muted">${k.done}/${k.total} منجز</div></div>`; }).join('') : '<div class="empty">لا توجد بيانات بعد. ابدأ بإضافة جولة.</div>'}
      </div>
      <div class="card"><h3>متابعة الجهات</h3>
        ${ents.length ? `<table class="simple"><thead><tr><th>الجهة</th><th>المجموع</th><th style="color:var(--done)">منجز</th><th style="color:var(--prog)">مستمر</th><th style="color:var(--none)">بدون إجراء</th></tr></thead><tbody>
          ${ents.map((x) => `<tr><td>${esc(x.e.title)}</td><td>${x.c.total}</td><td>${x.c.done}</td><td>${x.c.progress}</td><td><strong style="color:var(--none)">${x.c.none}</strong></td></tr>`).join('')}</tbody></table>` : '<div class="empty">لم تُربط أي حالة بجهة بعد</div>'}
      </div>
      <div class="card"><h3>أُرسلت ولم يُتخذ إجراء (الأقدم أولاً)</h3>
        ${noAction.length ? noAction.map(([col, r]) => `<div class="list-item"><a href="${link(col, r)}">${esc(label(col, r).slice(0, 90))}</a><div class="small muted">${esc(r.entityName || '')} — أُرسل ${fmtDate(r.sentAt)}</div></div>`).join('') : '<div class="empty">لا يوجد</div>'}
      </div>
      <div class="card"><h3>آخر ردود الجهات</h3>
        ${replies.length ? replies.map(([col, r]) => `<div class="list-item"><a href="${link(col, r)}">${esc(label(col, r).slice(0, 80))}</a> ${STATUS[r.status] ? `<span class="chip ${r.status}">${STATUS[r.status].label}</span>` : ''}<div class="small">↩ ${esc(r.replyText.slice(0, 120))}</div><div class="small muted">${esc(r.entityName || '')} — ${esc(fmtDateTime(r.replyAt).slice(0, 16))}</div></div>`).join('') : '<div class="empty">لا توجد ردود بعد. افتح واتساب ثم «سحب الردود».</div>'}
      </div>
      <div class="card"><h3>متأخر عن الموعد النهائي</h3>
        ${overdue.length ? overdue.slice(0, 10).map(([col, r]) => `<div class="list-item"><a href="${link(col, r)}">${esc(label(col, r).slice(0, 90))}</a><div class="small muted">${esc(r.entityName || '')} — الموعد ${fmtDate(r.deadline)}</div></div>`).join('') : '<div class="empty">لا يوجد</div>'}
      </div>
    </div>`;
  const dr = $('#dashRemind', v);
  if (dr) dr.onclick = () => openReminders();
}

/* ══════════════════════════════════════════════════
   الجولات
   ══════════════════════════════════════════════════ */
const TOUR_COLUMNS = [
  { key: 'name', label: 'الاسم الثلاثي', w: '170px' },
  { key: 'phone', label: 'الهاتف', type: 'phone', w: '130px' },
  { key: 'requestType', label: 'نوع الطلب', type: 'long', w: '220px' },
  { key: 'directive', label: 'التوجيه', type: 'long', w: '220px', ph: 'توجيه السيد المحافظ' },
  { key: 'entityId', label: 'الجهة المعنية', type: 'entity' },
  { key: 'sent', label: 'الإرسال', type: 'send' },
  { key: 'status', label: 'حالة الإنجاز', type: 'status' },
  { key: 'notes', label: 'الملاحظات', type: 'long', w: '180px' },
];

function tabsHTML(items, activeId, base, addLabel) {
  return `<div class="tabs" role="tablist">${items.map((it) => {
    const c = counts(it.rows);
    const t = c.total || 1;
    return `<a class="tab ${it.id === activeId ? 'active' : ''}" role="tab" href="${base}/${it.id}" title="${esc(it.title)}">${esc(it.label)}<span class="count">${c.total}</span><span class="bar"><b style="width:${(c.done / t) * 100}%;background:#34a853"></b><b style="width:${(c.progress / t) * 100}%;background:#f2c230"></b></span></a>`;
  }).join('')}<button class="tab add" data-act="new">+ ${esc(addLabel)}</button></div>`;
}

function viewTours(v, id) {
  const tours = [...D().tours].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)));
  const tour = tours.find((t) => t.id === id) || tours[0];
  const head = `<h2 class="page">الجولات الميدانية</h2><p class="page-sub">كل جولة في تبويب مستقل. اضغط على الجولة لفتح جدولها.</p>`;
  const tabs = tabsHTML(tours.map((t) => ({ id: t.id, label: t.name, title: `${t.area || ''} ${t.date || ''}`, rows: rowsOf('tourRows', 'tourId', t.id) })), tour && tour.id, '#/tours', 'جولة جديدة');
  if (!tour) {
    v.innerHTML = `${head}${tabs}<div class="card empty" style="border-top:none;border-radius:0 0 8px 8px">لا توجد جولات بعد.<br><br><button class="btn primary" data-act="new">+ جولة جديدة</button> <button class="btn" data-act="newx">استيراد جولة من Excel</button></div>`;
    bindTourHead(v, null);
    return;
  }
  const rows = rowsOf('tourRows', 'tourId', tour.id);
  const cfg = { col: 'tourRows', fkey: 'tour-' + tour.id, columns: TOUR_COLUMNS, parent: { key: 'tourId', id: tour.id }, emptyText: 'الجولة فارغة. أضف صفاً أو استورد ملف Excel.', onChange: () => { $('#headChips', v).innerHTML = chipsHTML(counts(rowsOf('tourRows', 'tourId', tour.id))); } };
  v.innerHTML = `${head}${tabs}
    <div class="tour-head">
      <div><h3>${esc(tour.name)}</h3><div class="muted small">${tour.area ? esc(tour.area) + ' — ' : ''}${fmtDate(tour.date)}${tour.notes ? ' — ' + esc(tour.notes) : ''}</div></div>
      <div id="headChips">${chipsHTML(counts(rows))}</div>
    </div>
    ${filterBarHTML(cfg, `
      <button class="btn green" data-act="bulk">➤ إرسال غير المُرسل</button>
      <button class="btn" data-act="imp">استيراد Excel</button>
      <button class="btn" data-act="exp">تصدير Excel</button>
      <button class="btn" data-act="print">طباعة</button>
      <button class="btn" data-act="edit">تعديل الجولة</button>
      <button class="btn" data-act="newx">جولة جديدة من Excel</button>
      ${isAdmin() ? '<button class="btn danger" data-act="deltour">حذف الجولة</button>' : ''}`)}
    <div class="print-title"><img class="print-logo" src="logo.png" alt=""><div>محافظة الأنبار — مكتب السيد المحافظ</div>${esc(tour.name)} ${tour.date ? '— ' + esc(tour.date.replace(/-/g, '/')) : ''}</div>
    ${sheetHTML(cfg, rows)}`;
  bindSheet(v, cfg, () => render(true));
  bindTourHead(v, tour, cfg);
}

async function importTourFile(file, tourId, meta = {}) {
  const buf = await file.arrayBuffer();
  const qs = new URLSearchParams(meta).toString();
  const r = await api('POST', `/api/import/tour/${tourId}${qs ? '?' + qs : ''}`, undefined, buf);
  toast(`تم استيراد ${r.count} صف`, 'ok');
  await loadData();
  return r;
}

function bindTourHead(v, tour, cfg) {
  v.addEventListener('click', run(async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.closest('.sheet-wrap')) return;
    const act = b.dataset.act;
    if (act === 'new' || act === 'newx') {
      const fields = [
        { name: 'name', label: 'اسم الجولة', required: act === 'new', value: act === 'new' ? 'جولة ' : '' },
        { name: 'area', label: 'المنطقة / القضاء', list: AREAS },
        { name: 'date', label: 'التاريخ', type: 'date', value: today() },
        { name: 'file', label: act === 'newx' ? 'ملف Excel (مطلوب)' : 'ملف Excel (اختياري)', type: 'file', accept: '.xlsx' },
      ];
      if (act === 'new') fields.push({ name: 'notes', label: 'ملاحظات', type: 'textarea', rows: 2 });
      const f = await formModal({ title: act === 'new' ? 'جولة جديدة' : 'جولة جديدة من ملف Excel', fields, submit: 'إنشاء' });
      if (!f) return;
      if (f.file) {
        const r = await importTourFile(f.file, 'new', { name: f.name || '', area: f.area, date: f.date });
        location.hash = `#/tours/${r.tour.id}`;
        render();
      } else {
        if (act === 'newx') throw new Error('اختر ملف Excel');
        const t = await api('POST', '/api/c/tours', { name: f.name, area: f.area, date: f.date, notes: f.notes });
        D().tours.push(t);
        location.hash = `#/tours/${t.id}`;
      }
      return;
    }
    if (!tour) return;
    if (act === 'imp') {
      const file = await pickFile('.xlsx');
      if (!file) return;
      await importTourFile(file, tour.id);
      render();
    }
    if (act === 'exp') await download(`/api/export/tour/${tour.id}`, tour.name + '.xlsx');
    if (act === 'print') window.print();
    if (act === 'bulk') openBulkSend('tourRows', rowsOf('tourRows', 'tourId', tour.id), tour.name, () => render(true));
    if (act === 'edit') {
      const f = await formModal({ title: 'تعديل الجولة', values: tour, fields: [
        { name: 'name', label: 'اسم الجولة', required: true }, { name: 'area', label: 'المنطقة / القضاء', list: AREAS },
        { name: 'date', label: 'التاريخ', type: 'date' }, { name: 'notes', label: 'ملاحظات', type: 'textarea', rows: 2 }] });
      if (!f) return;
      Object.assign(tour, await api('PUT', `/api/c/tours/${tour.id}`, f));
      render();
    }
    if (act === 'deltour') {
      const n = rowsOf('tourRows', 'tourId', tour.id).length;
      if (!(await confirmBox(`حذف «${tour.name}» مع ${n} صف؟ لا يمكن التراجع (توجد نسخة احتياطية يومية).`, 'حذف الجولة'))) return;
      await api('DELETE', `/api/c/tours/${tour.id}`);
      await loadData();
      location.hash = '#/tours';
      render();
    }
  }));
}

/* ══════════════════════════════════════════════════
   الاجتماعات
   ══════════════════════════════════════════════════ */
const MEETING_COLUMNS = [
  { key: 'text', label: 'المخرج / القرار', type: 'long', w: '320px' },
  { key: 'entityId', label: 'الجهة المكلفة', type: 'entity' },
  { key: 'deadline', label: 'الموعد النهائي', type: 'date', w: '140px' },
  { key: 'sent', label: 'الإرسال', type: 'send' },
  { key: 'status', label: 'حالة الإنجاز', type: 'status' },
  { key: 'notes', label: 'الملاحظات', type: 'long', w: '200px' },
];

function viewMeetings(v, id) {
  const list = [...D().meetings].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)));
  const mt = list.find((x) => x.id === id) || list[0];
  const head = `<h2 class="page">الاجتماعات</h2><p class="page-sub">متابعة مخرجات الاجتماعات والجهات المكلفة بتنفيذها.</p>`;
  const tabs = tabsHTML(list.map((x) => ({ id: x.id, label: x.title, title: x.date, rows: rowsOf('meetingItems', 'meetingId', x.id) })), mt && mt.id, '#/meetings', 'اجتماع جديد');
  const meetingFields = [
    { name: 'title', label: 'عنوان الاجتماع', required: true }, { name: 'date', label: 'التاريخ', type: 'date', value: today() },
    { name: 'place', label: 'المكان' }, { name: 'chair', label: 'برئاسة', value: 'السيد المحافظ' },
    { name: 'attendees', label: 'الحاضرون', type: 'textarea', rows: 2 }, { name: 'notes', label: 'ملاحظات', type: 'textarea', rows: 2 },
  ];
  if (!mt) {
    v.innerHTML = `${head}${tabs}<div class="card empty" style="border-top:none;border-radius:0 0 8px 8px">لا توجد اجتماعات بعد.<br><br><button class="btn primary" data-act="new">+ اجتماع جديد</button></div>`;
  } else {
    const rows = rowsOf('meetingItems', 'meetingId', mt.id);
    const cfg = { col: 'meetingItems', fkey: 'mt-' + mt.id, columns: MEETING_COLUMNS, parent: { key: 'meetingId', id: mt.id }, emptyText: 'أضف مخرجات الاجتماع والجهات المكلفة.', onChange: () => { $('#headChips', v).innerHTML = chipsHTML(counts(rowsOf('meetingItems', 'meetingId', mt.id))); } };
    v.innerHTML = `${head}${tabs}
      <div class="tour-head">
        <div><h3>${esc(mt.title)}</h3><div class="muted small">${fmtDate(mt.date)}${mt.place ? ' — ' + esc(mt.place) : ''}${mt.chair ? ' — برئاسة ' + esc(mt.chair) : ''}</div>
        ${mt.attendees ? `<div class="small" style="margin-top:4px"><strong>الحاضرون:</strong> ${esc(mt.attendees)}</div>` : ''}</div>
        <div id="headChips">${chipsHTML(counts(rows))}</div>
      </div>
      ${filterBarHTML(cfg, `<button class="btn green" data-act="bulk">➤ إرسال غير المُرسل</button><button class="btn" data-act="exp">تصدير Excel</button><button class="btn" data-act="print">طباعة</button><button class="btn" data-act="edit">تعديل الاجتماع</button>${isAdmin() ? '<button class="btn danger" data-act="delm">حذف الاجتماع</button>' : ''}`)}
      <div class="print-title"><img class="print-logo" src="logo.png" alt=""><div>محافظة الأنبار — مكتب السيد المحافظ</div>${esc(mt.title)} ${mt.date ? '— ' + esc(mt.date.replace(/-/g, '/')) : ''}</div>
      ${sheetHTML(cfg, rows)}`;
    bindSheet(v, cfg, () => render(true));
  }
  v.addEventListener('click', run(async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.closest('.sheet-wrap')) return;
    const act = b.dataset.act;
    if (act === 'new') {
      const f = await formModal({ title: 'اجتماع جديد', fields: meetingFields, submit: 'إنشاء' });
      if (!f) return;
      const x = await api('POST', '/api/c/meetings', f);
      D().meetings.push(x);
      location.hash = `#/meetings/${x.id}`;
    }
    if (!mt) return;
    if (act === 'edit') {
      const f = await formModal({ title: 'تعديل الاجتماع', fields: meetingFields, values: mt });
      if (!f) return;
      Object.assign(mt, await api('PUT', `/api/c/meetings/${mt.id}`, f));
      render();
    }
    if (act === 'exp') await download(`/api/export/meeting/${mt.id}`, mt.title + '.xlsx');
    if (act === 'print') window.print();
    if (act === 'bulk') openBulkSend('meetingItems', rowsOf('meetingItems', 'meetingId', mt.id), mt.title, () => render(true));
    if (act === 'delm') {
      if (!(await confirmBox(`حذف الاجتماع «${mt.title}» وكل مخرجاته؟`, 'حذف'))) return;
      await api('DELETE', `/api/c/meetings/${mt.id}`);
      await loadData();
      location.hash = '#/meetings';
      render();
    }
  }));
}

/* ══════════════════════════════════════════════════
   توجيهات السيد المحافظ الخاصة
   ══════════════════════════════════════════════════ */
const DIRECTIVE_COLUMNS = [
  { key: 'date', label: 'التاريخ', type: 'date', w: '140px' },
  { key: 'subject', label: 'الموضوع', w: '160px' },
  { key: 'text', label: 'نص التوجيه', type: 'long', w: '320px' },
  { key: 'entityId', label: 'الجهة المعنية', type: 'entity' },
  { key: 'deadline', label: 'الموعد النهائي', type: 'date', w: '140px' },
  { key: 'sent', label: 'الإرسال', type: 'send' },
  { key: 'status', label: 'حالة الإنجاز', type: 'status' },
  { key: 'notes', label: 'الملاحظات', type: 'long', w: '180px' },
];

function viewDirectives(v) {
  const rows = [...D().directives].sort(byOrder);
  const cfg = { col: 'directives', fkey: 'directives', columns: DIRECTIVE_COLUMNS, standalone: true, defaults: () => ({ date: today() }), emptyText: 'لا توجد توجيهات بعد. اضغط «إضافة صف».', onChange: () => { $('#headChips', v).innerHTML = chipsHTML(counts(D().directives)); } };
  v.innerHTML = `<h2 class="page">توجيهات السيد المحافظ الخاصة</h2>
    <p class="page-sub">تسجيل التوجيهات المباشرة ومتابعتها أولاً بأول مع الجهات المعنية.</p>
    <div id="headChips">${chipsHTML(counts(rows))}</div>
    ${filterBarHTML(cfg, `<button class="btn green" data-act="bulk">➤ إرسال غير المُرسل</button><button class="btn" data-act="exp">تصدير Excel</button><button class="btn" data-act="print">طباعة</button>`)}
    <div class="print-title"><img class="print-logo" src="logo.png" alt=""><div>محافظة الأنبار — مكتب السيد المحافظ</div>توجيهات السيد محافظ الأنبار الخاصة</div>
    ${sheetHTML(cfg, rows)}`;
  bindSheet(v, cfg, () => render(true));
  v.addEventListener('click', run(async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.closest('.sheet-wrap')) return;
    if (b.dataset.act === 'exp') await download('/api/export/directives', 'توجيهات السيد المحافظ.xlsx');
    if (b.dataset.act === 'print') window.print();
    if (b.dataset.act === 'bulk') openBulkSend('directives', D().directives, 'التوجيهات الخاصة', () => render(true));
  }));
}

/* ══════════════════════════════════════════════════
   دليل أرقام الجهات والمدراء
   ══════════════════════════════════════════════════ */
function viewEntities(v) {
  const usage = new Map();
  for (const r of [...D().tourRows, ...D().meetingItems, ...D().directives]) {
    if (!r.entityId) continue;
    const u = usage.get(r.entityId) || { total: 0, done: 0 };
    u.total++; if (r.status === 'done') u.done++;
    usage.set(r.entityId, u);
  }
  const cols = [
    { key: 'title', label: 'الجهة / المنصب', w: '220px', ph: 'مثال: مدير تربية الأنبار' },
    { key: 'person', label: 'اسم المسؤول', w: '200px' },
    { key: 'phone', label: 'الهاتف (واتساب)', type: 'phone', w: '150px' },
    { key: 'category', label: 'التصنيف', type: 'list', w: '150px', ph: 'خدمي، صحي، تربوي...' },
    { key: 'notes', label: 'الملاحظات', type: 'long', w: '200px' },
    { key: 'usage', label: 'التوجيهات', type: 'html', html: (r) => { const u = usage.get(r.id); return u ? `<span class="small">${u.done}/${u.total} منجز</span>` : '<span class="muted small">—</span>'; } },
  ];
  const rows = [...D().entities].sort(byOrder);
  const cfg = { col: 'entities', fkey: 'entities', columns: cols, standalone: true, emptyText: 'أضف أرقام المدراء والجهات ليتم سحبها تلقائياً عند الإرسال.' };
  v.innerHTML = `<h2 class="page">دليل أرقام الجهات والمدراء</h2>
    <p class="page-sub">عند اختيار الجهة في أي جدول ينزل رقمها تلقائياً للإرسال. اكتب الرقم بصيغة 07xxxxxxxxx.</p>
    ${filterBarHTML(cfg, `<button class="btn" data-act="imp">استيراد Excel</button><button class="btn" data-act="exp">تصدير Excel</button>${S.mode !== 'local' ? '<button class="btn" data-act="waContacts">📇 جهات واتساب</button>' : ''}<button class="btn" data-act="vcf">📇 ملف جهات اتصال (VCF)</button>`)}
    ${sheetHTML(cfg, rows)}`;
  bindSheet(v, cfg, () => render(true));
  v.addEventListener('click', run(async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.closest('.sheet-wrap')) return;
    if (b.dataset.act === 'exp') await download('/api/export/entities', 'دليل الجهات.xlsx');
    if (b.dataset.act === 'waContacts') {
      if (!waReady()) throw new Error(isAdmin() ? 'افتح واتساب بالرمز أولاً من زر «واتساب» في الأعلى، ثم أعد المحاولة.' : 'واتساب غير متصل. اطلب من الأدمن فتح الجلسة.');
      b.disabled = true;
      let r;
      try { r = await api('GET', '/api/wa/contacts'); } finally { b.disabled = false; }
      contactsPicker('جهات اتصال واتساب', r.contacts, () => render(true));
    }
    if (b.dataset.act === 'vcf') {
      const file = await pickFile('.vcf,text/vcard,text/x-vcard');
      if (!file) return;
      const list = parseVcf(await file.text());
      if (!list.length) throw new Error('لم يُعثر على أرقام في الملف. صدّر جهات الاتصال من الهاتف بصيغة vCard (.vcf).');
      contactsPicker('جهات الاتصال من الملف', list, () => render(true));
    }
    if (b.dataset.act === 'imp') {
      const file = await pickFile('.xlsx');
      if (!file) return;
      const r = await api('POST', '/api/import/entities', undefined, await file.arrayBuffer());
      toast(`أُضيف ${r.added} وحُدّث ${r.updated}`, 'ok');
      await loadData();
      render();
    }
  }));
}

/* ══════════════════════════════════════════════════
   التذكير: جهات لم تُجب خلال المدة المحددة
   ══════════════════════════════════════════════════ */
const ACT_COLS = ['tourRows', 'meetingItems', 'directives'];
const plainDate = (d) => (d ? String(d).slice(0, 10).replace(/-/g, '/') : '');
const remindDays = () => Math.max(1, Number(D().settings.reminderDays) || 3);

/** الحالات المرسلة التي لم يصل عليها رد منذ آخر تواصل (إرسال أو تذكير) وتجاوزت المدة، مجمّعة حسب الجهة */
function noReplyGroups() {
  if (!S.data) return [];
  const cut = Date.now() - remindDays() * 864e5;
  const g = new Map();
  for (const col of ACT_COLS) for (const r of D()[col] || []) {
    if (!r.sent || r.status === 'done') continue;
    const last = r.reminderAt && r.reminderAt > r.sentAt ? r.reminderAt : r.sentAt;
    if (!last || new Date(last).getTime() > cut) continue;
    if (r.replyAt && r.replyAt >= r.sentAt) continue; // ردّت الجهة على هذه الحالة
    const e = entityById(r.entityId);
    const phone = (e && e.phone) || r.sentTo || '';
    const key = r.entityId || phoneKey(phone);
    if (!key) continue;
    if (!g.has(key)) g.set(key, { key, e, phone, title: e ? e.title + (e.person ? ' / ' + e.person : '') : r.entityName || phone, items: [] });
    g.get(key).items.push({ col, r });
  }
  return [...g.values()].map((x) => {
    const first = x.items.map((it) => it.r.sentAt).sort()[0];
    return Object.assign(x, { first, days: Math.floor((Date.now() - new Date(first).getTime()) / 864e5), reminders: Math.max(...x.items.map((it) => it.r.reminderCount || 0)) });
  }).sort((a, b) => a.first.localeCompare(b.first));
}

function updateRemindPill() {
  const p = $('#remindPill');
  if (!p) return;
  const n = S.data ? noReplyGroups().length : 0;
  p.hidden = !n;
  $('#remindText').textContent = n ? `${n} لم تُجب` : '';
}
$('#remindPill').addEventListener('click', () => openReminders());

/** نص رسالة التذكير لجهة واحدة (حالة أو عدة حالات) من قالب التذكير */
function reminderText(g) {
  const items = g.items;
  const subj = (col, r) => { const x = vars(col, r); return [x['نوع_الطلب'], x['التوجيه']].filter(Boolean).join(' — ') + (x['الاسم'] ? ` (المواطن: ${x['الاسم']})` : ''); };
  const one = items.length === 1;
  const refs = items.map((it) => it.r.ref).filter(Boolean);
  const v = Object.assign({}, vars(items[0].col, items[0].r), {
    'الجهة': g.title,
    'تاريخ_الإرسال': plainDate(g.first),
    'الموضوع': one ? `${subj(items[0].col, items[0].r)}\n(${sourceLabel(items[0].col, items[0].r)})` : items.map((it, i) => `${i + 1}) ${it.r.ref ? '[' + it.r.ref + '] ' : ''}${subj(it.col, it.r)} — ${sourceLabel(it.col, it.r)}`).join('\n'),
    'الرمز': refs.map((x) => '#' + x).join('، '),
  });
  let msg = fillTemplate(D().settings.reminderTemplate || '', v);
  if (!one && refs.length) {
    const ex = `(لعدة حالات اكتب رمز كل حالة ثم الرقم، مثال: ${refs[0]} 1 تم التنفيذ)`;
    msg = /\n2 ←[^\n]*/.test(msg) ? msg.replace(/(\n2 ←[^\n]*)/, `$1\n${ex}`) : msg + '\n' + ex;
  }
  return msg;
}

/** نافذة التذكير: تُرسل رسالة ثانية لكل جهة لم تُجب (واتساب البرنامج أو رابط واتساب) */
function openReminders(opts = {}) {
  const groups = noReplyGroups();
  if (!groups.length) { toast('لا توجد جهات متأخرة بالرد حالياً', 'ok'); return; }
  const canWa = waReady() && maySend();
  const m = modal({
    title: `🔔 تذكير الجهات التي لم تُجب (أكثر من ${remindDays()} أيام)`,
    wide: true,
    body: `<p class="small muted" style="margin:0">تُرسل لكل جهة رسالة ثانية تذكّرها بالتوجيه السابق وتطلب الرد: <b>1</b> تم الإنجاز، <b>2</b> لم يتم الالتزام (مع السبب). يُقرأ ردها بـ«سحب الردود» وتتحدث الحالة.</p>
      <table class="simple"><thead><tr><th><input type="checkbox" id="rAll" checked aria-label="تحديد الكل"></th><th>الجهة</th><th>الرقم</th><th>الحالات</th><th>أُرسل منذ</th><th>تذكيرات سابقة</th></tr></thead><tbody>
      ${groups.map((g, i) => `<tr><td><input type="checkbox" class="rChk" data-i="${i}" ${g.phone ? 'checked' : 'disabled'}></td><td><a href="#" class="rPrev" data-i="${i}">${esc(g.title)}</a></td><td class="ltr">${g.phone ? esc(localPhone(g.phone)) : '<span style="color:var(--none)">بلا رقم</span>'}</td><td>${g.items.length}</td><td>${g.days} يوم</td><td>${g.reminders || '—'}</td></tr>`).join('')}</tbody></table>
      <label class="field"><span>معاينة الرسالة — <b id="rPrevName"></b></span><textarea id="rText" class="msg" readonly style="min-height:200px"></textarea></label>
      <label class="field">وسيلة الإرسال<select id="rVia"><option value="wa" ${canWa ? 'selected' : 'disabled'}>واتساب البرنامج (تلقائي)${canWa ? '' : ' — غير متصل'}</option><option value="link" ${canWa ? '' : 'selected'}>يدوياً عبر رابط واتساب (واحدة تلو الأخرى)</option></select></label>
      <div id="rProg" hidden><div class="pbar"><b style="width:0"></b></div><p class="small muted" id="rStat"></p></div><div id="rStep"></div>`,
    footer: `<button class="btn primary" id="rGo">🔔 إرسال التذكير</button><button class="btn" id="rStop" hidden>إيقاف</button><button class="btn" data-close>إغلاق</button>`,
    onClose: () => { S.remindRunning = false; render(true); },
  });
  const show = (i) => { $('#rText', m.el).value = reminderText(groups[i]); $('#rPrevName', m.el).textContent = groups[i].title; };
  show(0);
  m.el.querySelectorAll('.rPrev').forEach((a) => a.onclick = (e) => { e.preventDefault(); show(+a.dataset.i); });
  $('#rAll', m.el).onchange = (e) => m.el.querySelectorAll('.rChk:not(:disabled)').forEach((c) => { c.checked = e.target.checked; });
  const go = run(async () => {
    const sel = [...m.el.querySelectorAll('.rChk:checked')].map((c) => groups[+c.dataset.i]);
    if (!sel.length) throw new Error('حدّد جهة واحدة على الأقل');
    const via = $('#rVia', m.el).value;
    S.remindRunning = true;
    $('#rGo', m.el).hidden = true; $('#rStop', m.el).hidden = false; $('#rVia', m.el).disabled = true;
    $('#rStop', m.el).onclick = () => { S.remindRunning = false; };
    $('#rProg', m.el).hidden = false;
    let done = 0, failed = 0;
    const prog = (i) => { $('.pbar b', m.el).style.width = (i / sel.length) * 100 + '%'; $('#rStat', m.el).textContent = `تم ${done} من ${sel.length}${failed ? ` — فشل ${failed}` : ''}`; };
    const save = async (g, v, text) => {
      const r = await api('POST', '/api/remind', { items: g.items.map((it) => ({ col: it.col, id: it.r.id })), phone: g.phone, text, via: v });
      for (const u of r.records) applyUpdated(u.col, [u]);
    };
    prog(0);
    for (let i = 0; i < sel.length && S.remindRunning; i++) {
      const g = sel[i]; const text = reminderText(g);
      show(groups.indexOf(g));
      if (via === 'wa') {
        try { await save(g, 'whatsapp', text); done++; } catch (err) { failed++; toast(`${g.title}: ${err.message}`, 'bad'); if (!waReady()) break; }
        prog(i + 1);
        if (i < sel.length - 1) await new Promise((res) => setTimeout(res, (Number(D().settings.sendDelaySeconds) || 4) * 1000));
      } else {
        const step = $('#rStep', m.el);
        const res = await new Promise((resolve) => {
          step.innerHTML = `<div class="card"><strong>${i + 1}/${sel.length}: ${esc(g.title)}</strong> <span class="ltr">${esc(localPhone(g.phone))}</span>
            <div class="toolbar"><button class="btn green" data-s="open">فتح في واتساب</button><button class="btn primary" data-s="ok">تم الإرسال، التالي</button><button class="btn" data-s="skip">تخطي</button></div></div>`;
          step.onclick = (e) => { const b = e.target.closest('[data-s]'); if (!b) return; if (b.dataset.s === 'open') return openExternal(waLink(g.phone, text)); resolve(b.dataset.s); };
        });
        if (res === 'ok') { try { await save(g, 'link', text); done++; } catch (err) { failed++; toast(err.message, 'bad'); } }
        prog(i + 1);
      }
    }
    $('#rStep', m.el).innerHTML = '';
    S.remindRunning = false;
    $('#rStop', m.el).hidden = true;
    toast(`أُرسل التذكير إلى ${done} جهة${failed ? ` — فشل ${failed}` : ''}`, failed ? 'bad' : 'ok');
    updateRemindPill();
  });
  $('#rGo', m.el).onclick = go;
  if (opts.autoStart && canWa) go();
}

/** عند اتصال واتساب: تُسحب الردود أولاً، ثم يُعرض (أو يُرسل تلقائياً) التذكير للجهات التي لم تُجب */
async function onWaReady() {
  const mode = D().settings.autoRemind || 'ask';
  if (mode === 'off' || S.remindOffered || !maySend()) return;
  S.remindOffered = true;
  try { await api('POST', '/api/wa/pull-replies', {}); await loadData(); render(true); } catch {}
  if (!noReplyGroups().length) return;
  openReminders({ autoStart: mode === 'auto' });
}

/* ── استرداد جهات الاتصال (واتساب أو ملف VCF) إلى دليل الجهات ── */
const toLatin = (x) => String(x || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
/** مفتاح موحّد للرقم (7xxxxxxxxx للعراقي) لمقارنة الأرقام المكررة */
function phoneKey(p) {
  let d = toLatin(p).replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('964')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return d.length >= 7 ? d : '';
}
const localPhone = (p) => { const k = phoneKey(p); return /^7\d{9}$/.test(k) ? '0' + k : toLatin(p).trim(); };

/** يقرأ ملف vCard (يدعم الأسطر المطوية وترميز QUOTED-PRINTABLE الذي تصدّره هواتف أندرويد) */
function parseVcf(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const un = [];
  for (const l of lines) {
    const last = un[un.length - 1];
    // سطر QUOTED-PRINTABLE ينتهي بـ = يكمل في السطر التالي؛ وسطر يبدأ بمسافة تكملة للسابق
    if (last != null && /ENCODING=QUOTED-PRINTABLE/i.test(last.split(':')[0]) && /=$/.test(last)) un[un.length - 1] = last.slice(0, -1) + l;
    else if (/^[ \t]/.test(l) && last != null) un[un.length - 1] += l.slice(1);
    else un.push(l);
  }
  const qp = (v) => { try { const bytes = []; v.replace(/=([0-9A-F]{2})|([\s\S])/gi, (m, h, c) => { if (h) bytes.push(parseInt(h, 16)); else for (const b of new TextEncoder().encode(c)) bytes.push(b); return ''; }); return new TextDecoder().decode(new Uint8Array(bytes)); } catch { return v; } };
  const val = (line) => { const i = line.indexOf(':'); const head = line.slice(0, i); let v = line.slice(i + 1); if (/ENCODING=QUOTED-PRINTABLE/i.test(head)) v = qp(v); return v.replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ').trim(); };
  const out = []; let cur = null;
  for (const l of un) {
    if (/^BEGIN:VCARD/i.test(l)) cur = { fn: '', n: '', org: '', tels: [] };
    else if (/^END:VCARD/i.test(l)) { if (cur) { const name = cur.fn || cur.n.split(';').filter(Boolean).reverse().join(' ') || cur.org; for (const t of cur.tels) out.push({ name, phone: localPhone(t) }); } cur = null; }
    else if (cur) {
      const key = l.split(/[:;]/)[0].replace(/^item\d+\./i, '').toUpperCase();
      if (key === 'FN') cur.fn = val(l); else if (key === 'N') cur.n = val(l); else if (key === 'ORG') cur.org = val(l).replace(/;/g, ' ').trim();
      else if (key === 'TEL') { const t = val(l).replace(/^tel:/i, ''); if (phoneKey(t)) cur.tels.push(t); }
    }
  }
  const seen = new Set();
  return out.filter((c) => { const k = phoneKey(c.phone); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
}

/** نافذة اختيار جهات الاتصال لإضافتها إلى الدليل (الأرقام الموجودة مسبقاً تُعلَّم ولا تُكرر) */
function contactsPicker(title, list, after) {
  const have = new Set(D().entities.map((e) => phoneKey(e.phone)).filter(Boolean));
  const items = list.map((c, i) => ({ i, name: c.name || '', phone: localPhone(c.phone), dup: have.has(phoneKey(c.phone)) }));
  const fresh = items.filter((x) => !x.dup).length;
  const m = modal({
    title, wide: true,
    body: `<p class="small muted" style="margin:0">وُجد ${items.length} رقم، منها ${items.length - fresh} موجود في الدليل مسبقاً. اختر ما تريد إضافته؛ يُحفظ الاسم في «الجهة / المنصب» ويمكنك تعديله لاحقاً.</p>
      <div class="toolbar"><input id="cpQ" type="search" placeholder="بحث بالاسم أو الرقم" style="flex:1;min-width:180px"><label class="small"><input type="checkbox" id="cpAll"> تحديد الكل الظاهر</label><span id="cpN" class="small muted"></span></div>
      <div class="cp-list" id="cpList">${items.map((x) => `<label class="cp-row${x.dup ? ' dup' : ''}" data-i="${x.i}" data-s="${esc((x.name + ' ' + x.phone).toLowerCase())}"><input type="checkbox" ${x.dup ? 'disabled' : ''}><span class="cp-name">${esc(x.name || '—')}</span><span class="ltr cp-phone">${esc(x.phone)}</span>${x.dup ? '<span class="small muted">في الدليل</span>' : ''}</label>`).join('') || '<p class="muted">لا توجد أرقام.</p>'}</div>`,
    footer: `<button class="btn primary" id="cpAdd">إضافة المحدد إلى الدليل</button><button class="btn" data-close>إلغاء</button>`,
  });
  const boxes = () => [...m.el.querySelectorAll('.cp-row:not([hidden]) input:not(:disabled)')];
  const count = () => { $('#cpN', m.el).textContent = `المحدد: ${m.el.querySelectorAll('.cp-row input:checked').length}`; };
  $('#cpQ', m.el).oninput = (e) => { const q = e.target.value.trim().toLowerCase(); const qk = phoneKey(q); m.el.querySelectorAll('.cp-row').forEach((r) => { r.hidden = !!q && !r.dataset.s.includes(q) && !(qk && r.dataset.s.includes(qk)); }); };
  $('#cpAll', m.el).onchange = (e) => { boxes().forEach((b) => { b.checked = e.target.checked; }); count(); };
  $('#cpList', m.el).addEventListener('change', count);
  count();
  $('#cpAdd', m.el).onclick = run(async (ev) => {
    const pick = [...m.el.querySelectorAll('.cp-row input:checked')].map((b) => items[+b.closest('.cp-row').dataset.i]);
    if (!pick.length) throw new Error('حدّد رقماً واحداً على الأقل');
    ev.target.disabled = true;
    try {
      const r = await api('POST', '/api/c/entities/bulk', { items: pick.map((x) => ({ title: x.name || x.phone, phone: x.phone })) });
      D().entities.push(...r.items);
      toast(`أُضيف ${r.items.length} رقم إلى دليل الجهات`, 'ok');
      m.close(); after && after();
    } finally { ev.target.disabled = false; }
  });
}

/* ══════════════════════════════════════════════════
   واتساب (QR مؤقت)
   ══════════════════════════════════════════════════ */
const WA_TEXT = { off: 'واتساب غير متصل', starting: 'جارٍ التشغيل...', qr: 'بانتظار مسح الرمز', ready: 'واتساب متصل', stopping: 'جارٍ الإغلاق...', error: 'خطأ في واتساب' };
async function pollWa() {
  try {
    const was = S.wa && S.wa.state;
    S.wa = await api('GET', '/api/wa/status');
    if (was && was !== 'ready' && S.wa.state === 'ready') onWaReady();
    const p = $('#waPill');
    p.className = 'wa-pill ' + S.wa.state;
    $('#waText').textContent = WA_TEXT[S.wa.state] || S.wa.state;
  } catch {}
}
$('#waPill').addEventListener('click', () => openWaPanel());

function openWaPanel() {
  let timer;
  const m = modal({ title: 'ربط واتساب المؤقت', body: '<div id="waBody"></div>', footer: '<span id="waBtns"></span><button class="btn" data-close>إغلاق النافذة</button>', onClose: () => clearInterval(timer) });
  const draw = () => {
    const w = S.wa;
    const body = $('#waBody', m.el);
    const btns = $('#waBtns', m.el);
    if (!body) return;
    let html = '';
    if (!w.installed) html += '<div class="notice bad">مكتبة واتساب غير مثبتة على هذه الحاسبة. شغّل ملف التثبيت أولاً (راجع دليل التشغيل).</div>';
    if (w.error) html += `<div class="notice bad">${esc(w.error)}</div>`;
    if (w.state === 'off' || w.state === 'error') {
      html += `<div class="notice info">الجلسة مغلقة. لا توجد بيانات دخول واتساب محفوظة على الحاسبة.</div>
        <ol class="wa-steps"><li>اضغط «فتح واتساب وعرض الرمز».</li><li>على هاتف المكتب: واتساب ← الأجهزة المرتبطة ← ربط جهاز.</li><li>امسح الرمز الذي يظهر هنا.</li><li>بعد الانتهاء من الإرسال اضغط «إغلاق وفصل واتساب» لحذف الجلسة.</li></ol>`;
    } else if (w.state === 'starting') {
      html += '<div class="qr-box"><p class="muted">جارٍ تشغيل واتساب وتجهيز الرمز... (قد يستغرق حتى دقيقة)</p></div>';
    } else if (w.state === 'qr') {
      html += `<div class="qr-box">${w.qr ? `<img src="${w.qr}" alt="رمز QR لربط واتساب">` : '<p class="muted">جارٍ تجهيز الرمز...</p>'}</div><p class="small muted" style="text-align:center;margin:0">واتساب ← الأجهزة المرتبطة ← ربط جهاز، ثم امسح الرمز. يتجدد الرمز تلقائياً.</p>`;
    } else if (w.state === 'ready') {
      html += `<div class="notice ok">متصل بالرقم <span class="ltr">${esc(w.me?.number ? '+' + w.me.number : '')}</span> ${w.me?.name ? '(' + esc(w.me.name) + ')' : ''}<br>فتحه: ${esc(w.openedBy || '')} — يُغلق تلقائياً عند الخمول في <span class="ltr">${esc(fmtDateTime(w.closesAt).slice(11))}</span></div>
        <p class="small muted">يمكنك الآن الإرسال من أي جدول، أو «سحب الردود» لقراءة ردود الجهات وتحديث الحالات. بعد الانتهاء أغلق الجلسة حتى لا يبقى الحساب مفتوحاً على الحاسبة.</p>`;
    } else if (w.state === 'stopping') {
      html += '<div class="notice warn">جارٍ تسجيل الخروج وحذف الجلسة...</div>';
    }
    body.innerHTML = html;
    const pullBtn = w.state === 'ready' && maySend() ? '<button class="btn primary" id="waPull">↩ سحب الردود</button>' : '';
    if (!isAdmin()) { btns.innerHTML = pullBtn + '<span class="small muted">فتح وإغلاق واتساب من صلاحية الأدمن فقط.</span>'; bindPull(); return; }
    btns.innerHTML = pullBtn + (['off', 'error'].includes(w.state)
      ? `<button class="btn green" id="waStart" ${w.installed ? '' : 'disabled'}>فتح واتساب وعرض الرمز</button>`
      : w.state === 'stopping' ? '' : '<button class="btn danger solid" id="waStop">إغلاق وفصل واتساب</button>');
    bindPull();
    const st = $('#waStart', m.el), sp = $('#waStop', m.el);
    if (st) st.onclick = run(async () => { st.disabled = true; S.wa = await api('POST', '/api/wa/start'); draw(); });
    if (sp) sp.onclick = run(async () => { sp.disabled = true; S.wa.state = 'stopping'; draw(); S.wa = await api('POST', '/api/wa/stop'); toast('تم فصل واتساب وحذف الجلسة من الحاسبة', 'ok'); draw(); pollWa(); });
  };
  function bindPull() {
    const pb = $('#waPull', m.el);
    if (pb) pb.onclick = run(async () => {
      pb.disabled = true; pb.textContent = 'جارٍ قراءة الردود...';
      try { const r = await api('POST', '/api/wa/pull-replies', {}); await loadData(); render(true); showPullResult(r); }
      finally { pb.disabled = false; pb.textContent = '↩ سحب الردود'; }
    });
  }
  draw();
  timer = setInterval(async () => { if (!$('#waPull', m.el)?.disabled) { await pollWa(); draw(); } }, 2000);
}

function showPullResult(r) {
  const st = (k) => STATUS[k] ? `<span class="chip ${k}">${STATUS[k].label}</span>` : '';
  const item = (x) => `<div class="list-item"><strong dir="ltr">#${esc(x.ref)}</strong> ${esc(x.entity)} ${st(x.status)}<div class="small">↩ ${esc(x.text.slice(0, 200))}</div><div class="small muted">${esc(fmtDateTime(x.at))}</div></div>`;
  const per = (r.perEntity || []).map((x) => `<tr><td>${esc(x.entity)}</td><td class="ltr">${esc(x.phone)}</td><td>${x.chatFound ? x.incoming : '<span style="color:var(--none)">لم تُعثر على المحادثة</span>'}</td><td>${esc(fmtDateTime(x.since).slice(0, 16))}</td></tr>`).join('');
  const body = `<p class="small muted">فُحصت محادثات ${r.chats} جهة، ووُجدت ${r.checked} رسالة جديدة لم تُقرأ من قبل.</p>
    ${per ? `<details><summary class="small">تفاصيل الفحص لكل جهة</summary><table class="simple"><thead><tr><th>الجهة</th><th>الرقم</th><th>رسائل واردة بعد الإرسال</th><th>أُرسل منذ</th></tr></thead><tbody>${per}</tbody></table>
      <p class="small muted">إذا كانت «رسائل واردة» صفراً والجهة ردّت فعلاً: تأكد أن الرد وصل لرقم المكتب المرتبط، وأن رقم الجهة في الدليل هو نفسه الذي ردّ منه.</p></details>` : ''}
    <h3>حالات حُدّثت من الردود (${r.applied.length})</h3>${r.applied.length ? r.applied.map(item).join('') : '<div class="empty">لا يوجد</div>'}
    ${r.noted.length ? `<h3>ردود سُجّلت كملاحظة دون تغيير الحالة (${r.noted.length})</h3>${r.noted.map(item).join('')}` : ''}
    ${r.unmatched.length ? `<h3>ردود لم تُطابق توجيهاً (${r.unmatched.length})</h3><p class="small muted">راجعها وحدّث الحالة يدوياً.</p>${r.unmatched.map((x) => `<div class="list-item">${esc(x.entity)} <span class="ltr small">${esc(x.phone)}</span><div class="small">↩ ${esc(x.text.slice(0, 200))}</div><div class="small muted">${esc(fmtDateTime(x.at))} — ${esc(x.reason)}</div></div>`).join('')}` : ''}
    ${r.errors && r.errors.length ? `<div class="notice warn small">تعذرت قراءة بعض المحادثات: ${esc(r.errors.join(' | ').slice(0, 400))}</div>` : ''}`;
  modal({ title: 'نتيجة سحب الردود', body, footer: '<button class="btn primary" data-close>تم</button>' });
}

/* ══════════════════════════════════════════════════
   الإعدادات
   ══════════════════════════════════════════════════ */
async function viewSettings(v) {
  const s = D().settings;
  const F = D().features;
  const modeLabel = { remote: 'متصل بحاسبة المكتب: ' + S.remote, local: 'العمل على الهاتف فقط (البيانات على هذا الهاتف)' }[S.mode] || '';
  const showAccount = S.mode !== 'local';
  v.innerHTML = `<h2 class="page">الإعدادات</h2><p class="page-sub">${S.mode === 'local' ? 'إعدادات التطبيق على هذا الهاتف.' : 'الحساب' + (isAdmin() ? '، المستخدمون، واتساب، قالب الرسالة والنسخ الاحتياطي' : '') + '.'}</p>
    <div class="dash-cols">
      ${IS_APP ? `<div class="card"><h3>طريقة العمل</h3><p class="small"><span dir="auto">${esc(modeLabel)}</span></p>
        ${S.mode === 'local' ? '<p class="small muted">لنقل بيانات الهاتف إلى الحاسبة: «النسخ الاحتياطي ← مشاركة نسخة» ثم في برنامج الحاسبة «دمج نسخة». بيانات الهاتف تبقى محفوظة حتى لو غيّرت طريقة العمل.</p>' : ''}
        <div class="toolbar"><button class="btn" id="chMode">تغيير طريقة العمل</button></div></div>` : ''}
      ${showAccount ? `<div class="card"><h3>حسابي</h3>
        <p class="small">${esc(S.user.fullName)} — <span class="ltr">${esc(S.user.username)}</span> — ${isAdmin() ? 'أدمن' : 'مستخدم'}</p>
        <form id="pwForm" class="grid-form">
          <label class="field">كلمة المرور الحالية<input type="password" name="old" required autocomplete="current-password"></label>
          <label class="field">كلمة المرور الجديدة<input type="password" name="nw" required minlength="6" autocomplete="new-password"></label>
        </form><div class="toolbar"><button class="btn primary" id="pwBtn">تغيير كلمة المرور</button></div>
      </div>` : ''}
      ${isAdmin() && F.network ? `<div class="card"><h3>الاتصال من الهاتف والحاسبات الأخرى</h3><div id="netBox">جارٍ التحميل...</div></div>` : ''}
      ${isAdmin() && F.multiUser ? `<div class="card"><h3>المستخدمون <span class="muted small">(أدمن + 3 مستخدمين كحد أقصى)</span></h3><div id="usersBox">جارٍ التحميل...</div></div>` : ''}
      ${isAdmin() ? `<div class="card"><h3>${F.whatsapp ? 'واتساب والإرسال' : 'الإرسال'}</h3>
        <div class="grid-form">
          ${F.whatsapp ? `<label class="field">إغلاق الجلسة تلقائياً بعد خمول (دقيقة)<input type="number" id="setIdle" min="2" max="120" value="${esc(s.waIdleMinutes)}"></label>
          <label class="field">فاصل بين الرسائل في الإرسال الجماعي (ثانية)<input type="number" id="setDelay" min="2" max="60" value="${esc(s.sendDelaySeconds)}"></label>` : ''}
          <label class="field">اسم الجهة المرسلة (يظهر أسفل الرسالة)<input id="setOrg" value="${esc(s.orgName)}"></label>
          ${F.multiUser ? `<label class="field">صلاحية الإرسال<select id="setUsersSend"><option value="1" ${s.usersMaySend ? 'selected' : ''}>كل المستخدمين يرسلون عند اتصال واتساب</option><option value="0" ${s.usersMaySend ? '' : 'selected'}>الأدمن فقط</option></select></label>` : ''}
          <label class="field">ردود الجهات<select id="setReply"><option value="1" ${s.replyCodes !== false ? 'selected' : ''}>إضافة رمز المتابعة وطريقة الرد (1 منجز، 2 مستمر، 3 بدون إجراء) للرسائل</option><option value="0" ${s.replyCodes === false ? 'selected' : ''}>بدون رمز متابعة</option></select></label>
          <label class="field">مدة انتظار رد الجهة قبل التذكير (يوم)<input type="number" id="setRemDays" min="1" max="60" value="${esc(s.reminderDays || 3)}"></label>
          <label class="field">عند فتح واتساب وتوجد جهات لم تُجب<select id="setAutoRem">${[['ask', 'اعرض قائمة التذكير لأوافق عليها'], ['auto', 'أرسل التذكير تلقائياً'], ['off', 'لا شيء (التذكير يدوي من الجرس)']].map(([k, l]) => `<option value="${k}" ${(s.autoRemind || 'ask') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="field">شكل رسالة واتساب<select id="setCard"><option value="1" ${s.sendAsCard !== false ? 'selected' : ''}>بطاقة توجيه مصوّرة بشعار المحافظة مع تعليق بالرمز</option><option value="0" ${s.sendAsCard === false ? 'selected' : ''}>نص فقط</option></select></label>
        </div><div class="toolbar"><button class="btn primary" id="saveWa">حفظ</button>${F.whatsapp ? '<button class="btn" id="openWa">فتح لوحة واتساب</button>' : ''}</div>
      </div>
      <div class="card"><h3>قالب رسالة التذكير</h3>
        <p class="small muted">تُرسل للجهة التي لم تُجب خلال المدة المحددة. المتغيرات: {الجهة} {تاريخ_الإرسال} {الموضوع} {الرمز} {المصدر} {الجهة_المرسلة}. بعد التذكير يعني رد الجهة بـ 2 «لم يتم الالتزام» فتصبح الحالة «بدون إجراء».</p>
        <textarea id="setRemTpl" class="msg" style="width:100%;min-height:200px">${esc(s.reminderTemplate || '')}</textarea>
        <div class="toolbar"><button class="btn primary" id="saveRemTpl">حفظ القالب</button><button class="btn" id="resetRemTpl">استعادة القالب الافتراضي</button></div>
      </div>
      <div class="card"><h3>قالب رسالة التوجيه</h3>
        <p class="small muted">المتغيرات: {المصدر} {الجهة} {الاسم} {الهاتف} {نوع_الطلب} {التوجيه} {الموعد} {الملاحظات} {التاريخ} {الجهة_المرسلة} {الرمز} {طريقة_الرد}. الأسطر الفارغة تُحذف تلقائياً.</p>
        <textarea id="setTpl" class="msg" style="width:100%;min-height:220px">${esc(s.messageTemplate)}</textarea>
        <div class="toolbar"><button class="btn primary" id="saveTpl">حفظ القالب</button><button class="btn" id="resetTpl">استعادة القالب الافتراضي</button></div>
      </div>
      <div class="card"><h3>النسخ الاحتياطي ونقل البيانات</h3>
        <p class="small muted">${S.mode === 'local' ? 'البيانات محفوظة داخل التطبيق على هذا الهاتف. شارك نسخة دورياً (مثلاً إلى واتساب المكتب) حتى لا تضيع إذا حُذف التطبيق.' : 'يحفظ البرنامج نسخة يومية تلقائياً (آخر 30 يوماً).'}
        «دمج نسخة» يضيف ما في الملف (مثل بيانات هاتف) دون حذف الموجود، و«استبدال» يمسح الحالي ويضع النسخة مكانه.</p>
        <div class="toolbar"><button class="btn primary" id="bkDown">${NATIVE ? 'مشاركة نسخة احتياطية' : 'تنزيل نسخة احتياطية'}</button><button class="btn" id="bkMerge">دمج نسخة</button><button class="btn danger" id="bkUp">استبدال من نسخة</button></div>
      </div>
      ${F.multiUser ? `<div class="card"><h3>سجل العمليات</h3><div id="logBox" style="max-height:320px;overflow:auto">جارٍ التحميل...</div></div>` : ''}` : ''}
    </div>`;

  if ($('#chMode', v)) $('#chMode', v).onclick = run(async () => {
    if (!(await confirmBox('تغيير طريقة العمل؟ ' + (S.mode === 'local' ? 'تبقى بيانات الهاتف محفوظة ويمكنك الرجوع لها لاحقاً.' : 'ستحتاج لتسجيل الدخول مجدداً.'), 'تغيير', false))) return;
    changeMode();
  });
  if (!showAccount) return adminSettings(v, s, F);
  $('#pwBtn', v).onclick = run(async () => {
    const f = $('#pwForm', v);
    if (!f.reportValidity()) return;
    await api('PUT', '/api/me/password', { oldPassword: f.old.value, newPassword: f.nw.value });
    f.reset();
    toast('تم تغيير كلمة المرور', 'ok');
  });
  adminSettings(v, s, F);
}

function adminSettings(v, s, F) {
  if (!isAdmin()) return;

  if (F.network) drawNetwork(v);
  const drawUsers = run(async () => {
    const { users, max } = await api('GET', '/api/users');
    const normal = users.filter((u) => u.role !== 'admin');
    $('#usersBox', v).innerHTML = `<table class="simple"><thead><tr><th>الاسم</th><th>المستخدم</th><th>الصلاحية</th><th>الحالة</th><th></th></tr></thead><tbody>
      ${users.map((u) => `<tr data-u="${esc(u.id)}"><td>${esc(u.fullName)}</td><td><span class="ltr">${esc(u.username)}</span></td><td>${u.role === 'admin' ? 'أدمن' : 'مستخدم'}</td><td>${u.active ? '<span class="chip done">فعّال</span>' : '<span class="chip none">موقوف</span>'}</td>
      <td style="white-space:nowrap"><button class="btn sm" data-u-act="pw">كلمة مرور</button>${u.role !== 'admin' ? ` <button class="btn sm" data-u-act="toggle">${u.active ? 'إيقاف' : 'تفعيل'}</button> <button class="btn sm danger" data-u-act="del">حذف</button>` : ''}</td></tr>`).join('')}</tbody></table>
      <div class="toolbar"><button class="btn primary" id="addUser" ${normal.length >= max ? 'disabled' : ''}>+ إضافة مستخدم (${normal.length}/${max})</button></div>`;
    $('#addUser', v).onclick = run(async () => {
      const f = await formModal({ title: 'مستخدم جديد', fields: [{ name: 'fullName', label: 'الاسم الكامل', required: true }, { name: 'username', label: 'اسم المستخدم', required: true, dir: 'ltr' }, { name: 'password', label: 'كلمة المرور (6 أحرف على الأقل)', type: 'password', required: true }], submit: 'إضافة' });
      if (!f) return;
      await api('POST', '/api/users', f);
      toast('تمت إضافة المستخدم', 'ok');
      drawUsers();
    });
    $('#usersBox', v).onclick = run(async (e) => {
      const b = e.target.closest('[data-u-act]');
      if (!b) return;
      const id = b.closest('tr').dataset.u;
      const u = users.find((x) => x.id === id);
      if (b.dataset.uAct === 'pw') {
        const f = await formModal({ title: 'تعيين كلمة مرور: ' + u.fullName, fields: [{ name: 'password', label: 'كلمة المرور الجديدة', type: 'password', required: true }] });
        if (!f) return;
        await api('PUT', `/api/users/${id}`, { password: f.password });
        toast('تم تغيير كلمة المرور', 'ok');
      }
      if (b.dataset.uAct === 'toggle') await api('PUT', `/api/users/${id}`, { active: !u.active });
      if (b.dataset.uAct === 'del') {
        if (!(await confirmBox(`حذف المستخدم ${u.fullName}؟`, 'حذف'))) return;
        await api('DELETE', `/api/users/${id}`);
      }
      drawUsers();
    });
  });
  if (F.multiUser) drawUsers();

  const saveSettings = async (patch) => { D().settings = await api('PUT', '/api/settings', patch); toast('تم الحفظ', 'ok'); };
  $('#saveWa', v).onclick = run(() => {
    const patch = { orgName: $('#setOrg', v).value };
    if (F.whatsapp) Object.assign(patch, { waIdleMinutes: $('#setIdle', v).value, sendDelaySeconds: $('#setDelay', v).value });
    if (F.multiUser) patch.usersMaySend = $('#setUsersSend', v).value === '1';
    if ($('#setReply', v)) patch.replyCodes = $('#setReply', v).value === '1';
    if ($('#setCard', v)) patch.sendAsCard = $('#setCard', v).value === '1';
    patch.reminderDays = $('#setRemDays', v).value;
    patch.autoRemind = $('#setAutoRem', v).value;
    return saveSettings(patch);
  });
  if ($('#openWa', v)) $('#openWa', v).onclick = () => openWaPanel();
  $('#saveTpl', v).onclick = run(() => saveSettings({ messageTemplate: $('#setTpl', v).value }));
  if ($('#saveRemTpl', v)) {
    $('#saveRemTpl', v).onclick = run(() => saveSettings({ reminderTemplate: $('#setRemTpl', v).value }));
    $('#resetRemTpl', v).onclick = run(async () => { await saveSettings({ resetReminderTemplate: true }); $('#setRemTpl', v).value = D().settings.reminderTemplate; });
  }
  $('#resetTpl', v).onclick = run(async () => { await saveSettings({ resetTemplate: true }); $('#setTpl', v).value = D().settings.messageTemplate; });
  $('#bkDown', v).onclick = run(() => download('/api/backup', 'backup.json'));
  const restore = (mode) => run(async () => {
    const file = await pickFile('.json,application/json');
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch { throw new Error('الملف ليس نسخة احتياطية صالحة'); }
    if (mode === 'replace' && !(await confirmBox('ستُستبدل كل البيانات الحالية بمحتوى النسخة (تُحفظ نسخة من الوضع الحالي قبل الاستبدال). متابعة؟', 'استبدال'))) return;
    const r = await api('POST', '/api/restore' + (mode === 'merge' ? '?mode=merge' : ''), data);
    await loadData();
    toast(mode === 'merge' ? `تم الدمج: ${r.added} جديد، ${r.updated} محدّث` : 'تمت الاستعادة', 'ok');
    render();
  });
  $('#bkUp', v).onclick = restore('replace');
  $('#bkMerge', v).onclick = restore('merge');
  if (!F.multiUser) return;
  run(async () => {
    const { log } = await api('GET', '/api/log');
    $('#logBox', v).innerHTML = log.length ? `<table class="simple"><tbody>${log.slice(0, 150).map((l) => `<tr><td class="small"><span class="ltr">${esc(fmtDateTime(l.at))}</span></td><td class="small">${esc(l.user)}</td><td class="small">${esc(l.action)}</td><td class="small">${esc(l.details)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">لا يوجد</div>';
  })();
}

async function drawNetwork(v) {
  const box = $('#netBox', v);
  const draw = (n) => {
    box.innerHTML = `
      <p class="small muted">فعّل هذا الخيار ليتمكن تطبيق الأندرويد والحاسبات الأخرى في شبكة المكتب (الواي فاي نفسه) من الاتصال بهذا البرنامج. عند الإيقاف لا يصل إليه إلا هذه الحاسبة.</p>
      <label class="field" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="lanToggle" ${n.lan ? 'checked' : ''} ${n.fixedByEnv ? 'disabled' : ''}> السماح بالاتصال من الشبكة المحلية</label>
      ${n.lan ? (n.urls.length ? `<div class="net-qr">${n.qr ? `<img src="${n.qr}" alt="رمز عنوان الاتصال">` : ''}<div>
          <div class="small muted">في تطبيق الهاتف اختر «الاتصال بحاسبة المكتب» واكتب:</div>
          ${n.urls.map((u) => `<div class="net-url">${esc(u.replace('http://', ''))}</div>`).join('')}
          <div class="small muted">أو امسح الرمز بكاميرا أي هاتف لفتح البرنامج في متصفحه.</div>
          <div class="small muted">إذا طلب ويندوز السماح عبر جدار الحماية اختر «الشبكات الخاصة».</div></div></div>`
        : '<div class="notice warn">الحاسبة غير متصلة بشبكة الآن.</div>') : ''}`;
    $('#lanToggle', box).onchange = run(async (e) => {
      e.target.disabled = true;
      const r = await api('PUT', '/api/network', { lan: e.target.checked });
      D().settings.lanAccess = r.lan;
      setTimeout(() => api('GET', '/api/network').then(draw).catch(() => draw(r)), 600);
    });
  };
  try { draw(await api('GET', '/api/network')); } catch (e) { box.textContent = e.message; }
}

boot();
