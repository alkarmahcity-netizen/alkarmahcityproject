'use strict';
/* القناة الاحتياطية للمزامنة عبر الانترنت (Google Drive ببريد القسم)
   ─ الطريق الأساسي يبقى الشبكة الداخلية مع حاسبة القسم. هذه القناة لا تعمل في حاسبة اللجنة إلا إذا تعذّر الوصول إلى حاسبة القسم.
   ─ حاسبة القسم (الخادم): تنشر كل دقيقتين — فقط إن تغيّر شيء — ملفاً مشفّراً لكل صندوق أرشيف فيه تعديلات آخر 14 يوماً،
     وتقرأ كل دقيقة ما رفعته حاسبات اللجان وتدمجه بالقواعد نفسها التي تدمج بها طلبات الشبكة (الأحدث يغلب، صلاحيات صناديق الأرشيف).
   ─ حاسبة اللجنة (العميل) أثناء انقطاع الشبكة الداخلية: ترفع تعديلاتها منذ آخر مزامنة ناجحة، وتنزّل ملف صندوقها.
   ─ كل شيء مشفّر (AES-256-GCM) بمفتاح مشتق من رمز القسم؛ وملف كل صندوق أرشيف بمفتاح يحتاج بصمة كلمة سر الصندوق نفسه،
     فلا تقرأ لجنة كتب لجنة أخرى. المرفقات ملفات مستقلة (كل منها بمفتاح عشوائي يُذكر داخل ملف الصندوق المشفّر). */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), zlib = require('zlib');

const WINDOW = 14 * 864e5, FILE_MAX = 10 * 1024 * 1024, BOX_FILES_MAX = 80 * 1024 * 1024, UP_FILES_MAX = 60 * 1024 * 1024;

module.exports = function createRelay(o) {
  /* o: drive() → كائن gdrive مربوط أو null · key() → نص (رمز القسم|كلمة التشفير) · dataDir() · readData(ds) · JSON_KEYS · tombs() · saveTombs()
        apply(ds, items, tomb) · arScope(body) · archDir() · archCred() · applied(ds) · log(msg) */
  const now = () => Date.now();
  const stFile = () => path.join(o.dataDir(), 'relay-state.json');
  let ST = null; const st = () => { if (!ST) { try { ST = JSON.parse(fs.readFileSync(stFile(), 'utf8')) || {}; } catch (_) { ST = {}; } } ST.blobs = ST.blobs || {}; ST.dn = ST.dn || {}; return ST; };
  const save = () => { try { const f = stFile(); fs.writeFileSync(f + '.tmp', JSON.stringify(st())); fs.renameSync(f + '.tmp', f); } catch (_) {} };
  const H = (...a) => crypto.createHash('sha256').update(a.map(String).join('|')).digest();
  const K = () => H('anbar-relay-v1', o.key() || '');
  const tagOf = (b, h) => H(K().toString('hex'), 'tag', b, h || '').toString('hex').slice(0, 24);
  const keyOf = (b, h) => H(K().toString('hex'), 'key', b, h || '');
  function seal(key, buf) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv); const ct = Buffer.concat([c.update(buf), c.final()]); return Buffer.concat([Buffer.from('ARL1'), iv, c.getAuthTag(), ct]); }
  function open(key, buf) { if (!Buffer.isBuffer(buf) || buf.length < 32 || buf.slice(0, 4).toString() !== 'ARL1') throw new Error('bad'); const d = crypto.createDecipheriv('aes-256-gcm', key, buf.slice(4, 16)); d.setAuthTag(buf.slice(16, 32)); return Buffer.concat([d.update(buf.slice(32)), d.final()]); }
  const pack = (key, obj) => seal(key, zlib.gzipSync(Buffer.from(JSON.stringify(obj))));
  const unpack = (key, buf) => JSON.parse(zlib.gunzipSync(open(key, buf)).toString('utf8'));
  const safe = t => { try { return JSON.parse(t); } catch (_) { return {}; } };
  const recs = ds => { const j = safe(o.readData(ds) || '{}'), a = j[o.JSON_KEYS[ds]]; return Array.isArray(a) ? a.filter(r => r && r.id) : []; };
  const DS = () => Object.keys(o.JSON_KEYS);
  const okKey = k => /^[A-Za-z0-9_-]{1,40}\/[^\\/:*?"<>|]{1,180}$/.test(k) && !/\/\.{1,2}$/.test(k);
  const state = { on: false, mode: '', ok: null, at: 0, err: '', sent: 0, got: 0 };
  const lg = m => { try { o.log && o.log('القناة الاحتياطية: ' + m); } catch (_) {} };

  /* ملفات الأرشيف المعدّلة بعد وقت معيّن (لرفعها) */
  function archFiles(since, recOk, cap) {
    const root = o.archDir && o.archDir(), out = []; if (!root) return out;
    try { for (const rec of fs.readdirSync(root)) { if (!recOk(rec)) continue; const d = path.join(root, rec); let L; try { if (!fs.statSync(d).isDirectory()) continue; L = fs.readdirSync(d); } catch (_) { continue; }
      for (const f of L) { if (f.startsWith('.part-')) continue; const k = rec + '/' + f; if (!okKey(k)) continue; try { const s = fs.statSync(path.join(d, f)); if (s.isFile() && s.size <= FILE_MAX && s.mtimeMs >= since) out.push({ k, size: s.size, m: Math.floor(s.mtimeMs) }); } catch (_) {} } } } catch (_) {}
    out.sort((a, b) => b.m - a.m); let tot = 0; return out.filter(f => (tot += f.size) <= cap);
  }
  const hasFile = (k, size) => { try { return fs.statSync(path.join(o.archDir(), k)).size === size; } catch (_) { return false; } };
  async function putBlob(D, parent, prefix, f) {
    const name = prefix + H(K().toString('hex'), 'blob', f.k, f.size, f.m).toString('hex').slice(0, 28) + '.bin', S = st();
    if (S.blobs[name] && S.blobs[name].id) { S.blobs[name].at = now(); return { name, ...S.blobs[name] }; }
    const key = crypto.randomBytes(32), buf = fs.readFileSync(path.join(o.archDir(), f.k));
    const id = await D.rlPut(name, seal(key, buf), null, parent); S.blobs[name] = { id, key: key.toString('hex'), at: now() }; save(); return { name, id, key: key.toString('hex') };
  }
  async function getBlob(D, f) { const buf = open(Buffer.from(f.key, 'hex'), await D.rlGet(f.id)); if (buf.length !== f.size) throw new Error('size'); return buf; }

  /* ══════════ حاسبة القسم ══════════ */
  let srvT = null, srvBusy = false, lastPub = 0;
  function boxes() {   // الصناديق التي لها كلمة سر في الأرشيف: كل صندوق ملفه بمفتاحه
    const ar = o.JSON_KEYS.ar ? recs('ar') : [], out = [];
    const auth = ar.filter(r => r.type === 'auth' && !r.removed && r.box && r.hash);
    if (!auth.some(r => r.box === 'dept')) return [{ b: 'all', h: '' }];   // الأرشيف لم تُضبط له كلمة سر بعد: مفتوح للجميع
    for (const a of auth) out.push({ b: a.box, h: a.hash });
    out.push({ b: 'none', h: '' });   // حاسبات لم تدخل الأرشيف: كل شيء عدا كتب الأرشيف
    return out;
  }
  const yieldNow = () => new Promise(r => setImmediate(r));   // لا يُحجز البرنامج دفعة واحدة طويلة
  /* بصمة سريعة (أوقات وأحجام ملفات البيانات وشواهد الحذف): إن لم يتغير شيء لا يُعاد النشر — بلا قراءة ولا تشفير */
  const fingerprint = () => DS().map(ds => (o.stamp ? o.stamp(ds) : '')).join(',') + '|' + JSON.stringify(Object.keys(o.tombs() || {}).map(k => Object.keys((o.tombs() || {})[k] || {}).length));
  async function putDn(D, parent, tag, key, body, t0) {
    const sig = H(JSON.stringify(body)).toString('hex'), S = st(), cur = S.dn[tag];
    if (cur && cur.sig === sig && cur.id) return 0;
    const buf = pack(key, Object.assign({ at: t0 }, body));
    let id; try { id = await D.rlPut('dn-' + tag + '.bin', buf, cur && cur.id, parent); } catch (e) { if (e && e.gone) id = await D.rlPut('dn-' + tag + '.bin', buf, null, parent); else throw e; }
    S.dn[tag] = { id, sig, at: t0 }; save(); return 1;
  }
  async function publish(D, parent, force) {
    const t0 = now(), fp = fingerprint(), S0 = st();
    if (!force && S0.fp === fp && t0 - (S0.pubAt || 0) < 6 * 3600e3) { lastPub = t0; return 0; }
    const from = t0 - WINDOW, T = o.tombs() || {}, common = {}, BX = boxes(); let upFail = 0;
    /* 1) ملف مشترك واحد لكل الحاسبات: كل الأنظمة عدا كتب الأرشيف */
    for (const ds of DS()) { if (ds === 'ar') continue;
      const items = recs(ds).filter(r => (+r.updated || 0) >= from).map(r => ({ id: r.id, u: +r.updated || 0, v: r }));
      const tomb = {}; for (const [id, at] of Object.entries(T[ds] || {})) if (at >= from) tomb[id] = at;
      if (items.length || Object.keys(tomb).length) common[ds] = { items, tomb }; }
    let n = await putDn(D, parent, tagOf('common', ''), keyOf('common', ''), { v: 1, sets: common, files: [] }, t0);
    await yieldNow();
    /* 2) ملف لكل صندوق أرشيف: كتبه الحديثة ومرفقاتها فقط، بمفتاح صندوقه */
    const arAll = o.JSON_KEYS.ar ? recs('ar') : [], arTomb = {}; for (const [id, at] of Object.entries(T.ar || {})) if (at >= from) arTomb[id] = at;
    const base = arAll.filter(r => r.type === 'auth' || r.type === 'box'), recent = arAll.filter(r => !r.type && (+r.updated || 0) >= from);
    const recentIds = new Set(recent.map(r => r.id)), allF = archFiles(from, rec => recentIds.has(rec), Infinity);   // مجلدات الكتب الحديثة فقط (إضافة مرفق تُحدّث الكتاب)
    const keep = new Set();
    for (const { b, h } of BX) {
      const full = b === 'all' || b === 'dept', vis = r => full || (b !== 'none' && r.dist && r.dist[b]);
      const mine = recent.filter(vis), ids = new Set(mine.map(r => r.id));
      const ai = base.concat(mine).map(r => ({ id: r.id, u: +r.updated || 0, v: r }));
      let tot = 0; const fl = allF.filter(f => ids.has(f.k.split('/')[0]) && (tot += f.size) <= BOX_FILES_MAX), files = [];
      for (const f of fl) { try { const bl = await putBlob(D, parent, 'bf-', f); keep.add(bl.name); files.push({ k: f.k, size: f.size, id: bl.id, key: bl.key }); } catch (e) { upFail++; lg('تعذّر رفع مرفق: ' + (e.message || e)); } }
      n += await putDn(D, parent, tagOf(b, h), keyOf(b, h), { v: 1, sets: { ar: { items: ai, tomb: full ? arTomb : {} } }, files }, t0);
      await yieldNow();
    }
    /* تنظيف: مرفقات لم تعد في أي ملف صندوق، وملفات صناديق لم تعد موجودة */
    const S = st(), tags = new Set(BX.map(x => tagOf(x.b, x.h)).concat([tagOf('common', '')]));
    for (const [name, bl] of Object.entries(S.blobs)) if (name.startsWith('bf-') && !keep.has(name)) { await D.rlDel(bl.id); delete S.blobs[name]; }
    for (const [tag, d] of Object.entries(S.dn)) if (!tags.has(tag)) { await D.rlDel(d.id); delete S.dn[tag]; }
    /* 2.40.2: مرفق تعذّر رفعه لا يُعدّ منشوراً — تبقى البصمة القديمة فيُعاد النشر في الدورة التالية (كان يُفقد حتى يتغيّر شيء آخر) */
    if (!upFail) S.fp = fp; S.pubAt = t0; save(); lastPub = now(); return n;
  }
  async function intake(D, list) {   // ما رفعته حاسبات اللجان أثناء انقطاعها
    let n = 0;
    for (const f of list.filter(x => /^up-/.test(x.name)).sort((a, b) => a.modified - b.modified)) {
      let m; try { m = unpack(K(), await D.rlGet(f.id)); } catch (e) { if (now() - f.modified > 3 * 864e5 || (e && e.gone)) await D.rlDel(f.id); continue; }   // رمز قسم آخر أو ملف تالف
      try {
        const sc = o.arScope({ box: m.box || '', tok: m.tok || '' });
        for (const [ds, s] of Object.entries(m.sets || {})) { if (!o.JSON_KEYS[ds]) continue;
          let items = (s.items || []).filter(it => it && it.v && it.v.id), tomb = s.tomb || {};
          if (ds === 'ar' && sc) { items = items.filter(it => sc.allowIn(it.v.id)); tomb = {}; }
          const c = await o.apply(ds, items, tomb); if (c) { n += c; o.applied(ds); } }
        const got = [];
        for (const x of m.files || []) { if (!okKey(x.k) || (sc && !sc.allowIn(x.k.split('/')[0]))) continue; if (hasFile(x.k, x.size)) { await D.rlDel(x.id); continue; }
          try { got.push({ id: x.k, v: (await getBlob(D, x)).toString('base64') }); } catch (_) {} await D.rlDel(x.id); }
        if (got.length) { const c = await o.apply('arf', got, {}); if (c) { n += c; o.applied('arf'); } }
        await D.rlDel(f.id); lg(`استُلمت تعديلات من «${String(m.dev || '').slice(0, 60)}» عبر الانترنت`);
      } catch (e) { lg('تعذّر دمج ملف مرفوع: ' + (e.message || e)); }
    }
    return n;
  }
  async function serverTick() {
    if (srvBusy) return; const D = o.drive(); if (!D) { state.on = false; return; }
    srvBusy = true; state.on = true; state.mode = 'server';
    try {
      const parent = await D.rlFolder(); st().folder = parent;
      const got = await intake(D, await D.rlList(parent));
      if (got || now() - lastPub >= (+process.env.UNI_RELAY_PUB_MS || 120000)) await publish(D, parent);
      state.ok = true; state.err = ''; state.at = now(); state.got += got;
    } catch (e) { state.ok = false; state.err = String(e.message || e); }
    srvBusy = false; try { o.notify && o.notify(); } catch (_) {}
  }
  function startServer() { stop(); setTimeout(serverTick, 4000); srvT = setInterval(serverTick, +process.env.UNI_RELAY_MS || 60000); }

  /* ══════════ حاسبة اللجنة ══════════ */
  const dnSeen = {};   // ما وصل من ملف الصندوق لا يُعاد رفعه
  let cliBusy = false, cliLast = 0;
  function lanOk() { const S = st(); S.lanOk = now(); if (state.mode === 'client') { state.on = false; } save(); }
  function setFolder(id) { if (id && /^[A-Za-z0-9_-]{10,}$/.test(String(id)) && st().folder !== id) { st().folder = id; save(); } }
  async function clientTick(force) {
    if (cliBusy || (!force && now() - cliLast < (+process.env.UNI_RELAY_MS || 60000))) return null;
    const D = o.drive(), S = st(); if (!D || !S.folder || !S.lanOk) return null;   // لم تتصل بحاسبة القسم يوماً بعد تفعيل القناة: لا تعرف مجلدها
    cliBusy = true; cliLast = now(); state.on = true; state.mode = 'client'; let got = 0, sent = 0;
    try {
      const cred = (o.archCred && o.archCred()) || {}, t0 = now(), since = Math.max(S.lanOk || 0, S.sent || 0) - 120000;
      /* 1) رفع التعديلات المحلية منذ آخر مزامنة ناجحة */
      const sets = {}, T = o.tombs() || {};
      for (const ds of DS()) {
        const items = recs(ds).filter(r => (+r.updated || 0) >= since && !(dnSeen[ds] && dnSeen[ds][r.id] === (+r.updated || 0))).map(r => ({ id: r.id, u: +r.updated || 0, v: r }));
        const tomb = {}; for (const [id, at] of Object.entries(T[ds] || {})) if (at >= since) tomb[id] = at;
        if (items.length || Object.keys(tomb).length) sets[ds] = { items, tomb }; sent += items.length; }
      const files = [];
      const bn = []; let upFail = 0;
      for (const f of archFiles(since, () => true, UP_FILES_MAX)) { if (dnSeen.f && dnSeen.f[f.k] === f.size) continue; try { const bl = await putBlob(D, S.folder, 'bu-', f); bn.push(bl.name); files.push({ k: f.k, size: f.size, id: bl.id, key: bl.key }); } catch (e) { upFail++; lg('تعذّر رفع مرفق: ' + (e.message || e)); } }
      if (Object.keys(sets).length || files.length) {
        const dev = (o.devName && o.devName()) || os.hostname();
        await D.rlPut(`up-${tagOf('dev', dev)}-${t0}.bin`, pack(K(), { v: 1, dev, box: cred.box || '', tok: cred.tok || '', since, sets, files }), null, S.folder);
        for (const n of bn) delete st().blobs[n];   // الخادم يحذفها بعد الاستلام
      }
      if (!upFail) S.sent = t0; save(); sent += files.length;   // 2.40.2: مرفق تعذّر رفعه يُعاد في الدورة التالية بدل أن يُتجاوز
      /* 2) تنزيل الملف المشترك وملف صندوق الأرشيف (فقط إن تغيّر منذ آخر مرة) */
      const L = await D.rlList(S.folder), want = [['common', '']].concat(cred.box ? [[cred.box, cred.tok], ['all', '']] : [['none', ''], ['all', '']]);
      S.dnMods = S.dnMods || {}; let boxDone = false;
      for (const [b, h] of want) { if (b !== 'common' && boxDone) continue; const tag = tagOf(b, h), f = L.find(x => x.name === 'dn-' + tag + '.bin'); if (!f) continue;
        if (b !== 'common') boxDone = true;
        if (S.dnMods[tag] === f.id + ':' + f.modified) continue;
        const m = unpack(keyOf(b, h), await D.rlGet(f.id));
        for (const [ds, s] of Object.entries(m.sets || {})) { if (!o.JSON_KEYS[ds]) continue;
          const c = await o.apply(ds, s.items || [], s.tomb || {}); (dnSeen[ds] = dnSeen[ds] || {}); for (const it of s.items || []) dnSeen[ds][it.id] = it.u; if (c) { got += c; o.applied(ds); } }
        const fs2 = [];
        let dnFail = 0; S.dnTry = S.dnTry || {};
        for (const x of m.files || []) { if (!okKey(x.k) || hasFile(x.k, x.size)) continue; const tk = x.k + ':' + x.size;
          try { fs2.push({ id: x.k, v: (await getBlob(D, x)).toString('base64') }); (dnSeen.f = dnSeen.f || {})[x.k] = x.size; delete S.dnTry[tk]; }
          catch (e) { S.dnTry[tk] = (S.dnTry[tk] || 0) + 1; if (S.dnTry[tk] < 6) dnFail++; lg('تعذّر تنزيل مرفق «' + x.k.split('/').slice(1).join('/') + '» (محاولة ' + S.dnTry[tk] + '): ' + (e && e.message || e)); } }
        if (fs2.length) { const c = await o.apply('arf', fs2, {}); if (c) { got += c; o.applied('arf'); } }
        /* 2.40.2: كان يُعلَّم «مستلماً» حتى لو فشل تنزيل مرفق — فيصل الكتاب ولا يصل ملفه أبداً عبر القناة (يظهر للجنة ولا يُفتح) */
        if (!dnFail) S.dnMods[tag] = f.id + ':' + f.modified; save();
      }
      state.ok = true; state.err = ''; state.at = now(); state.got += got; state.sent += sent;
    } catch (e) { state.ok = false; state.err = String(e.message || e); lg('فشل: ' + state.err); }
    cliBusy = false; return { got, sent };
  }
  function stop() { if (srvT) { clearInterval(srvT); srvT = null; } }
  const touch = () => { const S = st(); if (S.fp) { S.fp = ''; save(); } };   // مرفق وصل لحاسبة القسم عبر الشبكة: يُعاد النشر في الدورة التالية
  return { touch, startServer, stop, serverTick, clientTick, lanOk, setFolder, folder: () => st().folder || '', info: () => ({ ...state }), _publish: publish };
};
