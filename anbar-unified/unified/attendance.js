'use strict';
/* الحضور والدوام للجان — يعمل على الشبكة الداخلية بمزامنة البرنامج المعتادة (sync.js، مجموعة «at»: ملف Attendance-Data.json).
   كل حاسبة فيها البرنامج نفسه وتبويب «الحضور والدوام»:
     • مدير القسم يدخل بكلمة سر المدير: حسابات اللجان، حضور كل اللجان، قرارات الطلبات، الطباعة.
     • رئيس اللجنة يدخل باسم مستخدم لجنته وكلمة سرها (هاش scrypt مملّح، لا تُحفظ نصاً): منتسبو لجنته وحضورهم وطلبات الواجب والإجازة.
   البيانات سجلات صغيرة مستقلة (لكل سجل معرّف ووقت تعديل) فتتزامن بلا تعارض:
     com:<لجنة>  الحساب (تكتبه حاسبة المدير)      stf:<لجنة>  المنتسبون
     day:<لجنة>:<يوم>  حضور يوم (يُدمج منتسباً منتسباً إن عُدِّل من حاسبتين)
     req:<طلب>  طلب واجب / إجازة                 dec:<طلب>  قرار مدير القسم */
const crypto = require('crypto');
const DEFAULT_COMS = ['لجنة متابعة حديثة', 'لجنة متابعة هيت والرطبة', 'لجنة متابعة عنه وراوه', 'لجنة متابعة القائم والرمانة', 'لجنة متابعة الحبانية', 'لجنة متابعة الكرمة',
  'لجنة متابعة الفلوجة والعامرية', 'لجنة متابعة الرمادي', 'لجنة متابعة القير والأسفلت', 'لجنة تدقيق السلف', 'لجنة إطلاق التأمينات', 'لجنة الاستلام', 'لجنة المدد الإضافية', 'لجنة أوامر التغيير', 'الأرشيف', 'المخاطبات', 'التخطيط'];
const S = (v, n = 200) => String(v == null ? '' : v).slice(0, n);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const rid = () => Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
const pwHash = (salt, user, pw) => crypto.scryptSync(`${String(user).trim().toLowerCase()}:${pw}`, salt, 32).toString('hex');
const pwOk = (acc, user, pw) => { if (!acc || !acc.hash || !acc.salt) return false; if (String(user || '').trim().toLowerCase() !== String(acc.user || '').trim().toLowerCase()) return false;
  const a = Buffer.from(pwHash(acc.salt, acc.user, String(pw || '')), 'hex'), b = Buffer.from(acc.hash, 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b); };
/* دمج سجل يوم من حاسبتين (لجنة لها أكثر من حاسبة): الأحدث لكل منتسب. يرجع null إن لم يتغير شيء عن a */
function mergeDay(a, b) {
  const m = Object.assign({}, a.m || {}); let diffB = false;
  for (const [k, v] of Object.entries(b.m || {})) { const o = m[k]; if (!o || (+v.at || 0) > (+o.at || 0)) m[k] = v; }
  for (const [k, v] of Object.entries(m)) { const x = (b.m || {})[k]; if (!x || x.at !== v.at || x.s !== v.s) { diffB = true; break; } }
  const sameA = JSON.stringify(m) === JSON.stringify(a.m || {});
  if (sameA && (+a.updated || 0) >= (+b.updated || 0)) return null;
  return Object.assign({}, (+b.updated || 0) >= (+a.updated || 0) ? b : a, { m, updated: Math.max(+a.updated || 0, +b.updated || 0) + (diffB ? 1 : 0) });
}

function createStore(ctx) {
  // ctx: read() → نص الملف أو null، write(text)
  const load = () => { let o = {}; try { o = JSON.parse(ctx.read() || '{}') || {}; } catch (_) { o = {}; } if (!Array.isArray(o.records)) o.records = []; o.app = 'anbar-attendance'; o.version = 2; return o; };
  const index = o => new Map(o.records.filter(r => r && r.id).map(r => [r.id, r]));
  /* يكتب سجلات (يُرفع وقت التعديل دائماً فوق السابق ليغلب في المزامنة) */
  function put(recs) { const o = load(), M = index(o), now = Date.now();
    recs.forEach(r => { const cur = M.get(r.id); r.updated = Math.max(now, cur ? (+cur.updated || 0) + 1 : 0); M.set(r.id, r); });
    o.records = [...M.values()]; ctx.write(JSON.stringify(o)); }
  /* اللجان الافتراضية بمعرّفات ثابتة (c01…c17) ووقت تعديل 1: تُنشأ بالشكل نفسه على كل حاسبة فلا تتكرر، وأي تعديل يغلبها */
  function seed(o) { const M = index(o); let n = 0;
    DEFAULT_COMS.forEach((name, i) => { const id = 'com:c' + String(i + 1).padStart(2, '0'); if (!M.has(id)) { o.records.push({ id, t: 'com', cid: id.slice(4), name, ord: i, updated: 1 }); n++; } });
    if (n && !o.seeded) { o.seeded = 1; ctx.write(JSON.stringify(o)); } return o; }
  function state() { const o = load(); if (!o.seeded) seed(o); const coms = {}, recs = o.records.filter(Boolean);
    recs.filter(r => r.t === 'com' && !r.del).forEach(r => { coms[r.cid] = { id: r.cid, name: r.name, ord: +r.ord || 0, user: r.user || '', hasPw: !!r.hash, acc: r, staff: [], days: {}, reqs: {}, dec: {}, inAt: 0 }; });
    recs.forEach(r => { const c = coms[r.cid]; if (!c) return;
      if (r.t === 'stf') { c.staff = r.staff || []; c.inAt = Math.max(c.inAt, +r.updated || 0); }
      else if (r.t === 'day') { const d = {}; Object.entries(r.m || {}).forEach(([k, v]) => { if (v && v.s) d[k] = v; }); c.days[r.day] = d; c.inAt = Math.max(c.inAt, +r.updated || 0); }
      else if (r.t === 'req') { c.reqs[r.id.slice(4)] = { type: r.type, emp: r.emp, from: r.from, to: r.to, reason: r.reason || '', place: r.place || '', kind: r.kind || '', at: r.at || 0, del: !!r.del }; c.inAt = Math.max(c.inAt, +r.updated || 0); }
      else if (r.t === 'dec') { c.dec[r.rid] = { ok: !!r.ok, note: r.note || '', by: r.by || '', at: r.at || 0 }; } });
    return coms; }
  const pub = c => { const x = Object.assign({}, c); delete x.acc; return x; };
  const sorted = coms => Object.values(coms).sort((a, b) => a.ord - b.ord || a.name.localeCompare(b.name, 'ar'));
  /* ---- مدير القسم ---- */
  function list() { return sorted(state()).map(c => ({ id: c.id, name: c.name, ord: c.ord, user: c.user, hasPw: c.hasPw, inAt: c.inAt, staffN: c.staff.length })); }
  function all() { const coms = state(), out = {}; Object.keys(coms).forEach(k => { out[k] = pub(coms[k]); }); return { coms: out }; }
  function setCom(cid, p) {
    p = p || {}; const coms = state(); let c = cid && coms[cid];
    if (p.del) { if (!c) return { error: 'غير موجودة' }; put([Object.assign({}, c.acc, { del: true, user: '', salt: '', hash: '' })]); return { ok: true }; }
    const name = S(p.name, 120).trim(); if (!c && !name) return { error: 'اكتب اسم اللجنة' };
    const acc = c ? Object.assign({}, c.acc) : { id: '', t: 'com', cid: 'c' + rid(), ord: Object.keys(coms).length + 20 };
    if (!c) acc.id = 'com:' + acc.cid;
    if (name) acc.name = name;
    if (p.user != null) { const u = S(p.user, 60).trim();
      if (!/^[\p{L}\p{N}._-]{3,60}$/u.test(u)) return { error: 'اسم المستخدم 3 أحرف أو أكثر (حروف وأرقام بلا مسافات)' };
      const dup = Object.values(coms).find(x => x.id !== acc.cid && x.user.toLowerCase() === u.toLowerCase()); if (dup) return { error: 'اسم المستخدم مستعمل للجنة أخرى: ' + dup.name };
      if (acc.user !== u && acc.hash && !p.pw) return { error: 'عند تغيير اسم المستخدم اكتب كلمة السر من جديد' }; acc.user = u; }
    if (p.pw) { if (String(p.pw).length < 6) return { error: 'كلمة السر 6 أحرف على الأقل' }; if (!acc.user) return { error: 'اكتب اسم المستخدم أولاً' };
      acc.salt = crypto.randomBytes(16).toString('hex'); acc.hash = pwHash(acc.salt, acc.user, String(p.pw)); }
    put([acc]); return { ok: true, id: acc.cid };
  }
  function decide(cid, reqId, ok, note, by) { const c = state()[cid]; if (!c || !c.reqs[reqId]) return { error: 'الطلب غير موجود' };
    put([{ id: 'dec:' + reqId, t: 'dec', cid, rid: reqId, ok: !!ok, note: S(note, 300), by: S(by, 120), at: Date.now() }]); return { ok: true }; }
  /* ---- اللجنة ---- */
  function login(user, pw) { const c = Object.values(state()).find(x => x.user && x.user.toLowerCase() === String(user || '').trim().toLowerCase()); return c && pwOk(c.acc, user, pw) ? c.id : null; }
  function one(cid) { const c = state()[cid]; return c ? pub(c) : null; }
  function setStaff(cid, list) { if (!state()[cid]) return { error: 'اللجنة غير موجودة' };
    const staff = (Array.isArray(list) ? list : []).slice(0, 300).filter(x => x && S(x.name).trim()).map(x => ({ id: S(x.id, 40) || 'e' + rid(), name: S(x.name, 120).trim(), title: S(x.title, 120).trim(), off: !!x.off }));
    put([{ id: 'stf:' + cid, t: 'stf', cid, staff }]); return { ok: true, staff }; }
  const dayRec = (o, cid, day) => { const r = index(o).get('day:' + cid + ':' + day); return r ? Object.assign({}, r, { m: Object.assign({}, r.m || {}) }) : { id: 'day:' + cid + ':' + day, t: 'day', cid, day, m: {} }; };
  /* حضور يوم: {منتسب: 'p'|'a'|''} — الواجب والإجازة بطلب فقط، ولا يُغيَّر يوم عليه طلب قائم */
  function setDay(cid, day, map) { if (!DAY.test(day)) return { error: 'تاريخ غير صحيح' }; const c = state()[cid]; if (!c) return { error: 'اللجنة غير موجودة' };
    const o = load(), r = dayRec(o, cid, day), now = Date.now();
    Object.keys(map || {}).forEach(emp => { const v = map[emp], cur = r.m[emp]; if (cur && cur.rq && c.reqs[cur.rq] && !c.reqs[cur.rq].del && cur.s) return;
      if (v === 'p' || v === 'a' || v === '') r.m[S(emp, 40)] = { s: v, at: now }; });
    put([r]); return { ok: true }; }
  function eachDay(from, to, f) { const a = new Date(from + 'T00:00:00Z'), b = new Date(to + 'T00:00:00Z'); for (let t = a; t <= b && (t - a) < 400 * 864e5; t = new Date(+t + 864e5)) f(t.toISOString().slice(0, 10)); }
  function request(cid, p) {
    p = p || {}; const c = state()[cid]; if (!c) return { error: 'اللجنة غير موجودة' };
    if (!['d', 'l'].includes(p.type)) return { error: 'نوع الطلب غير معروف' }; if (!DAY.test(p.from)) return { error: 'اختر التاريخ' };
    if (!c.staff.find(x => x.id === p.emp)) return { error: 'اختر المنتسب' }; if (p.type === 'd' && !S(p.reason).trim()) return { error: 'اكتب سبب الواجب' };
    const to = DAY.test(p.to) && p.to >= p.from ? p.to : p.from;   // الواجب أيضاً قد يمتد لأكثر من يوم (من/الى)
    const id = p.id && c.reqs[p.id] ? p.id : 'r' + rid(); if (c.dec[id]) return { error: 'لا يُعدَّل طلب صدر فيه قرار مدير القسم' };
    const o = load(), now = Date.now(), days = {};
    const old = c.reqs[id]; if (old) eachDay(old.from, old.to, d => { const r = days[d] = days[d] || dayRec(o, cid, d); if (r.m[old.emp] && r.m[old.emp].rq === id) r.m[old.emp] = { s: '', at: now }; });
    eachDay(p.from, to, d => { const r = days[d] = days[d] || dayRec(o, cid, d); r.m[p.emp] = { s: p.type, rq: id, at: now }; });
    put([{ id: 'req:' + id, t: 'req', cid, type: p.type, emp: p.emp, from: p.from, to, reason: S(p.reason, 400).trim(), place: S(p.place, 200).trim(), kind: S(p.kind, 60).trim(), at: now }].concat(Object.values(days)));
    return { ok: true, id }; }
  function cancel(cid, id) { const c = state()[cid]; const r = c && c.reqs[id]; if (!r) return { error: 'الطلب غير موجود' }; if (c.dec[id]) return { error: 'لا يُلغى طلب صدر فيه قرار مدير القسم' };
    const o = load(), now = Date.now(), days = [];
    eachDay(r.from, r.to, d => { const x = dayRec(o, cid, d); if (x.m[r.emp] && x.m[r.emp].rq === id) { x.m[r.emp] = { s: '', at: now }; days.push(x); } });
    put([Object.assign({ id: 'req:' + id, t: 'req', cid }, r, { del: true })].concat(days)); return { ok: true }; }
  return { list, all, setCom, decide, login, one, setStaff, setDay, request, cancel };
}
module.exports = { createStore, mergeDay, pwHash, pwOk, DEFAULT_COMS };
