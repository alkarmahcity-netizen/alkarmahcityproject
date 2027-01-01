'use strict';
/* النسخة الاحتياطية المشفّرة على Google Drive (بريد القسم) — حماية من تلف الحاسبة أو سرقتها أو فيروس الفدية:
   - تُبنى النسخة اليومية نفسها (ملف واحد لكل الأنظمة — backupset.js، بلا مرفقات الأرشيف) وتُشفَّر على هذه الحاسبة قبل خروجها
     بـ AES-256-GCM بمفتاح مشتق من «كلمة سر النسخة» (scrypt بملح عشوائي لكل ملف). Google لا يرى إلا ملفاً مشفّراً،
     ومن يطّلع على المجلد أو يسرق الملف لا يقرؤه بلا كلمة السر.
   - كلمة السر تُحفظ في هذه الحاسبة مشفّرة بحساب Windows (safeStorage) لتعمل النسخة تلقائياً، وتلزم للاسترجاع من أي حاسبة أخرى
     — تُكتب على ورق وتُحفظ عند مدير القسم؛ إن ضاعت لا يمكن فتح النسخ (لا يوجد باب خلفي).
   - كل تشغيل يرفع ملفاً جديداً ولا يكتب فوق نسخة سابقة. يُحتفظ بآخر نسخة لكل يوم لـ 30 يوماً، وأول نسخة لكل شهر لـ 12 شهراً.
   - حماية من رفع بيانات تالفة فوق السليمة: إن نقصت سجلات نظام فجأة (أكثر من النصف) أو اختفى نظام، تُرفع النسخة موسومة «مشبوهة»
     ولا يُحذف أي شيء قديم، ويظهر تنبيه — فتبقى النسخ السليمة السابقة.
   - ملف Drive: «نسخة-مشفرة_<الحاسبة>_<التاريخ>_<الوقت>.anbk» في مجلد «نسخ-احتياطية-مشفرة-الشؤون-الهندسية» خاص ببريد القسم (بلا مشاركة). */
const crypto = require('crypto');
const FOLDER = 'نسخ-احتياطية-مشفرة-الشؤون-الهندسية';
const MAGIC = Buffer.from('ANBK1');
const SC = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const HOUR = 3600 * 1000, DAY = 24 * HOUR;
const safeName = s => String(s || 'حاسبة').replace(/[\\/:*?"<>|_\u0000-\u001f]+/g, '-').trim().slice(0, 40) || 'حاسبة';
const NAME_RE = /^نسخة-مشفرة_(.+)_(\d{4}-\d{2}-\d{2})_(\d{2})(\d{2})(\d{2})?(-مشبوهة)?\.anbk$/;

function seal(plain, pass) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12), key = crypto.scryptSync(String(pass), salt, 32, SC);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv), ct = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), ct]);
}
function open(buf, pass) {
  if (!Buffer.isBuffer(buf) || buf.length < 50 || !buf.slice(0, 5).equals(MAGIC)) throw new Error('الملف ليس نسخة مشفّرة من البرنامج');
  const salt = buf.slice(5, 21), iv = buf.slice(21, 33), tag = buf.slice(33, 49), key = crypto.scryptSync(String(pass), salt, 32, SC);
  try { const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag); return Buffer.concat([d.update(buf.slice(49)), d.final()]); }
  catch (_) { throw new Error('كلمة سر النسخة غير صحيحة، أو الملف معدّل'); }
}
const parse = n => { const m = NAME_RE.exec(String(n || '')); return m ? { device: m[1], day: m[2], time: m[3] + ':' + m[4], suspect: !!m[6] } : null; };
const stamp = d => { const p = x => String(x).padStart(2, '0'); return { day: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, hm: p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) }; };

module.exports = function createCloudBackup(ctx) {
  // ctx: build() → {buf, man}، gd() → gdrive، getCfg()/setCfg(c)، safeStorage، device()، changedSince(ms)، onState(st)، log(msg)
  let running = null, timer = null;
  const cfg = () => ctx.getCfg() || {};
  const save = patch => { ctx.setCfg(Object.assign({}, cfg(), patch)); push(); };
  const encP = s => { try { if (ctx.safeStorage && ctx.safeStorage.isEncryptionAvailable()) return 'e:' + ctx.safeStorage.encryptString(String(s)).toString('base64'); } catch (_) {} return 'p:' + Buffer.from(String(s)).toString('base64'); };
  const decP = s => { s = String(s || ''); try { if (s.startsWith('e:')) return ctx.safeStorage.decryptString(Buffer.from(s.slice(2), 'base64')); if (s.startsWith('p:')) return Buffer.from(s.slice(2), 'base64').toString(); } catch (_) {} return ''; };
  const gdOk = () => { try { const s = ctx.gd().status(); return !!(s && s.connected); } catch (_) { return false; } };
  function state() {
    const c = cfg(), ok = +c.lastOk || 0, now = Date.now();
    return { on: !!c.on, hasPass: !!decP(c.pass), drive: gdOk(), email: (() => { try { return ctx.gd().status().email || ''; } catch (_) { return ''; } })(),
      lastOk: ok, lastTry: +c.lastTry || 0, lastErr: c.lastErr || '', lastSize: +c.lastSize || 0, lastName: c.lastName || '', suspect: c.suspect || '',
      running: !!running, stale: !!c.on && (!ok || now - ok > 2 * DAY), ageDays: ok ? Math.floor((now - ok) / DAY) : null, folder: FOLDER };
  }
  const push = () => { try { ctx.onState(state()); } catch (_) {} };
  /* هل نقصت البيانات فجأة؟ (نظام اختفى، أو سجلاته نقصت أكثر من النصف وكانت 20 فأكثر) */
  function anomaly(prev, sys) {
    if (!prev) return '';
    const bad = [];
    for (const [id, p] of Object.entries(prev)) { const cur = sys[id]; const pn = p && p.n;
      if (!cur) { if (pn) bad.push(`${p.t || id}: اختفى من النسخة`); continue; }
      if (pn >= 20 && cur.n != null && cur.n < pn * 0.5) bad.push(`${cur.t || id}: ${pn} ← ${cur.n}`); }
    return bad.join('، ');
  }
  /* الاحتفاظ: آخر نسخة لكل يوم لـ 30 يوماً + أول نسخة لكل شهر لـ 12 شهراً (لهذه الحاسبة فقط) */
  function toDelete(list, dev, now) {
    const mine = list.map(f => Object.assign({}, f, { p: parse(f.name) })).filter(f => f.p && f.p.device === dev).sort((a, b) => (a.p.day + a.p.time + a.name).localeCompare(b.p.day + b.p.time + b.name));
    const keep = new Set(), byDay = {}, byMonth = {};
    for (const f of mine) { byDay[f.p.day] = f; if (!byMonth[f.p.day.slice(0, 7)]) byMonth[f.p.day.slice(0, 7)] = f; }
    const t = now || Date.now();
    for (const [d, f] of Object.entries(byDay)) if (t - Date.parse(d + 'T12:00:00') <= 30 * DAY) keep.add(f.id);
    for (const [m, f] of Object.entries(byMonth)) if (t - Date.parse(m + '-15T12:00:00') <= 365 * DAY) keep.add(f.id);
    if (mine.length) keep.add(mine[mine.length - 1].id);   // الأحدث دائماً
    return mine.filter(f => !keep.has(f.id));
  }
  async function doRun() {
    const c = cfg(), pass = decP(c.pass);
    if (!c.on) return { ok: false, msg: 'النسخة المشفّرة على Drive غير مفعّلة' };
    if (!pass) return { ok: false, msg: 'لم تُضبط كلمة سر النسخة' };
    if (!gdOk()) { save({ lastTry: Date.now(), lastErr: 'البرنامج غير مربوط ببريد القسم في Google Drive' }); return { ok: false, msg: 'البرنامج غير مربوط ببريد القسم في Google Drive' }; }
    save({ lastTry: Date.now() });
    try {
      const { buf, man } = await ctx.build(), sys = man.sys || {};
      const sus = anomaly(c.lastSys, sys);
      const enc = await new Promise((res, rej) => setImmediate(() => { try { res(seal(buf, pass)); } catch (e) { rej(e); } }));
      const now = new Date(), s = stamp(now), dev = safeName(ctx.device());
      const name = `نسخة-مشفرة_${dev}_${s.day}_${s.hm}${sus ? '-مشبوهة' : ''}.anbk`;
      const gd = ctx.gd(), parent = await gd.folderId(FOLDER);
      await gd.rlPut(name, enc, null, parent);
      let removed = 0;
      if (!sus) { try { for (const f of toDelete(await gd.rlList(parent), dev, now.getTime())) { await gd.rlDel(f.id); removed++; } } catch (e) { ctx.log && ctx.log('cloudbackup retention: ' + (e && e.message || e)); } }
      save({ lastOk: Date.now(), lastErr: '', lastSize: enc.length, lastName: name, suspect: sus, ...(sus ? {} : { lastSys: sys }) });
      return { ok: true, name, size: enc.length, removed, suspect: sus };
    } catch (e) { const m = String(e && e.message || e); save({ lastErr: m }); return { ok: false, msg: m }; }
  }
  function run() { if (running) return running; running = doRun().finally(() => { running = null; push(); }); push(); return running; }
  /* كل ساعة: نسخة إن لم تُعمل اليوم، أو إن تغيّرت البيانات ومضى على آخر نسخة 6 ساعات. أول فحص بعد 5 دقائق من التشغيل */
  function start() {
    const tick = () => { const c = cfg(); if (!c.on || running || !decP(c.pass) || !gdOk()) return push();
      const ok = +c.lastOk || 0, today = stamp(new Date()).day;
      if (Date.now() - (+c.lastTry || 0) < 50 * 60 * 1000 && c.lastErr) return push();
      if (!ok || stamp(new Date(ok)).day !== today || (Date.now() - ok > 6 * HOUR && ctx.changedSince(ok))) run(); else push(); };
    setTimeout(tick, +process.env.UNI_CB_FIRST_MS || 5 * 60 * 1000); timer = setInterval(tick, +process.env.UNI_CB_TICK_MS || HOUR);
  }
  /* الضبط: تفعيل/إيقاف وكلمة السر (12 حرفاً فأكثر) — التحقق من كلمة سر المدير في main.js */
  function set(o) {
    o = o || {}; const patch = {};
    if (o.pass != null) { const p = String(o.pass); if (p.length < 12) return { error: 'كلمة سر النسخة 12 حرفاً على الأقل' }; patch.pass = encP(p); }
    if (o.on != null) patch.on = !!o.on;
    if (o.accept) { patch.lastSys = null; patch.suspect = ''; }   // النقص مقصود: تُعتمد البيانات الحالية أساساً للمقارنة
    if (patch.on && !(patch.pass || decP(cfg().pass))) return { error: 'اكتب كلمة سر النسخة أولاً' };
    save(patch); return state();
  }
  async function list() {
    const gd = ctx.gd(); if (!gdOk()) throw new Error('البرنامج غير مربوط ببريد القسم في Google Drive');
    const ids = [await gd.folderId(FOLDER)]; try { if (gd.foldersNamed) for (const x of await gd.foldersNamed(FOLDER)) if (!ids.includes(x)) ids.push(x); } catch (_) {}
    const L = [], seen = new Set(); for (const fid of ids) { let part = []; try { part = await gd.rlList(fid); } catch (e) { if (fid === ids[0] && ids.length === 1) throw e; }
      for (const f of part) if (!seen.has(f.id)) { seen.add(f.id); L.push(f); } }
    return L.map(f => Object.assign({ id: f.id, name: f.name, size: f.size, modified: f.modified }, parse(f.name) || {})).filter(f => f.day).sort((a, b) => (b.day + b.time + b.name).localeCompare(a.day + a.time + a.name));
  }
  /* تنزيل نسخة وفكّها: كلمة السر المكتوبة، وإلا المحفوظة في هذه الحاسبة */
  async function fetch(id, pass) {
    const p = String(pass || '') || decP(cfg().pass); if (!p) throw new Error('اكتب كلمة سر النسخة');
    const buf = await ctx.gd().rlGet(id);
    return await new Promise((res, rej) => setImmediate(() => { try { res(open(buf, p)); } catch (e) { rej(e); } }));
  }
  return { state, run, start, stop: () => clearInterval(timer), set, list, fetch, FOLDER, _t: { seal, open, parse, toDelete, anomaly } };
};
