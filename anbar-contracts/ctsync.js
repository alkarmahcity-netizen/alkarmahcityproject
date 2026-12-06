'use strict';
/* مزامنة حاسبات قسم العقود، والتبادل مع القسم الهندسي (دون Electron، فتُختبر في Node).

   الأوضاع (لكل حاسبة واحد):
   - server «حاسبة الخادم»: تحتفظ بالنسخة المرجعية وتستقبل حاسبات القسم على الشبكة المحلية (منفذ 47920)، وتجيب من يبحث عنها برمز القسم.
   - client «حاسبة في القسم»: تتبادل التعديلات مع حاسبة الخادم كل 30 ثانية وبعد كل حفظ بثوانٍ.
   - folder «مجلد مشترك»: لا خادم؛ كل حاسبة تكتب نسختها في مجلد مشترك (مجلد Google Drive على الحاسبة، أو مجلد شبكة، أو OneDrive)
     وتقرأ نسخ الحاسبات الأخرى منه. يصلح لحاسبات في مبانٍ مختلفة.
   - off: معطلة (حاسبة واحدة).
   وحدة المزامنة السجل بمعرّفه ووقت تعديله (updated): الأحدث يغلب، والحذف ينتقل «شاهدَ حذف» بوقته فلا يعود السجل المحذوف.
   كل ما يُرسل أو يُكتب في المجلد مشفّر (AES-256-GCM) بمفتاح مشتق من «رمز القسم»: من لا يعرف الرمز لا يقرأ ولا يكتب.

   المرفقات (ملفات PDF لقرارات اللجان): ctx.files = { dir(), wanted(): معرّفات يذكرها سجل ولا ملف لها هنا }.
   الملف لا يتغير بعد رفعه (معرّفه ثابت)، فيكفي نقل الناقص: العميل يرسل ما عنده ويطلب ما ينقصه، والخادم يجمع كل الملفات؛
   وفي المجلد المشترك تُكتب الملفات مشفّرة في «قسم-العقود-مزامنة/files» وتأخذ كل حاسبة ما ينقصها.
   التبادل مع القسم الهندسي (مجلد التبادل): حاسبة الخادم (أو الحاسبة الوحيدة) تكتب فيه «Contracts-Export.json» (ملخص العقود
   للقسم الهندسي) وتقرأ منه «registry.json» (سجل مشاريع النظام الموحد الذي تكتبه حاسبة القسم الهندسي في المجلد نفسه)،
   ثم توزّع السجل على حاسبات القسم بالمزامنة. المجلد: مجلد مشترك على الشبكة بين القسمين، أو مجلد Google Drive مشترك بين بريديهما. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const dgram = require('dgram');

/* منافذ النظام الموحد (مزامنته 47900 واكتشافه 47901): إن كتبها المستخدم مع عنوان الخادم المشترك بين القسمين فالمقصود الحاسبة نفسها بمنفذ قسم العقود */
const UNI_PORTS = [47900, 47901];
const PORT = +process.env.CT_SYNC_PORT || 47920, DISC = +process.env.CT_DISC_PORT || 47921, EVERY = +process.env.CT_SYNC_MS || 30000;
const MODES = { off: 'معطلة (حاسبة واحدة)', committee: 'حاسبة لجنة فتح أو تحليل (في الديوان، تتصل بحاسبة الخادم)', server: 'حاسبة الخادم', client: 'حاسبة في القسم (تتصل بالخادم)', folder: 'مجلد مشترك (Google Drive أو مجلد شبكة)' };

/* ---------------- الدمج (دوال نقية) ---------------- */
const U = r => +(r && r.updated) || 0;
function digest(arr, tomb) { const ids = {}; for (const r of arr || []) if (r && r.id != null && !r.demo) ids[r.id] = U(r); return { ids, tomb: tomb || {} }; }
/* دمج سجلات واصلة: items [{id,u,v}]، tin شواهد حذف واصلة {id: وقت}. T شواهد الحذف المحلية (تُحدَّث). يُرجع {arr, n} */
function merge(arr, items, tin, T) {
  const map = new Map((arr || []).filter(r => r && r.id != null).map(r => [String(r.id), r])); let n = 0;
  for (const [id, at] of Object.entries(tin || {})) {
    if (!(T[id] >= at)) T[id] = at;
    const cur = map.get(id); if (cur && !cur.demo && U(cur) <= at) { map.delete(id); n++; }
  }
  for (const it of items || []) {
    const r = it && it.v; if (!r || r.id == null) continue; const id = String(r.id);
    if ((T[id] || 0) >= U(r)) continue;
    const cur = map.get(id);
    if (!cur || U(r) > U(cur)) { map.set(id, r); n++; }
  }
  return { arr: [...map.values()], n };
}
/* ما يعطيه طرف للآخر: ما عنده أحدث أو لا يملكه الآخر (ولم يحذفه) */
function diff(mine, theirs) {
  const give = [], want = [];
  for (const [id, u] of Object.entries(mine.ids)) { const t = theirs.ids[id]; if ((t == null || u > t) && !((theirs.tomb || {})[id] >= u)) give.push(id); }
  for (const [id, u] of Object.entries(theirs.ids)) { const m = mine.ids[id]; if ((m == null || u > m) && !((mine.tomb || {})[id] >= u)) want.push(id); }
  return { give, want };
}
/* حماية الحفظ: الواجهة ترسل البيانات كاملة؛ ما وصل بالمزامنة بعد آخر تحميل لها لا يُمسح، والأحدث على القرص لا يُستبدل بأقدم.
   known: المعرّفات التي تعرفها الواجهة (حمّلتها أو حفظتها). يُرجع {arr, gone: المحذوفة فعلاً، kept: عدد ما أُبقي من القرص} */
function guard(disk, incoming, known) {
  const D = new Map((disk || []).filter(r => r && r.id != null).map(r => [String(r.id), r])), I = new Set(), out = []; let kept = 0;
  for (const r of incoming || []) { if (!r || r.id == null) continue; const id = String(r.id); I.add(id); const d = D.get(id); if (d && U(d) > U(r)) { out.push(d); kept++; } else out.push(r); }
  const gone = [];
  for (const [id, d] of D) if (!I.has(id)) { if (known && known.has(id)) gone.push(id); else { out.push(d); kept++; } }
  return { arr: out, gone, kept };
}

/* ---------------- التشفير ---------------- */
const KC = {};
const keyOf = k => KC[k] || (KC[k] = crypto.scryptSync(String(k), 'anbar-ct-sync-v1', 32));
function seal(obj, k) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keyOf(k), iv), d = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]); return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), d: d.toString('base64') }; }
function open(box, k) { const c = crypto.createDecipheriv('aes-256-gcm', keyOf(k), Buffer.from(box.iv, 'base64')); c.setAuthTag(Buffer.from(box.tag, 'base64')); return JSON.parse(Buffer.concat([c.update(Buffer.from(box.d, 'base64')), c.final()]).toString('utf8')); }
const sealBin = (buf, k) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keyOf(k), iv), d = Buffer.concat([c.update(buf), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]); };
const openBin = (buf, k) => { const c = crypto.createDecipheriv('aes-256-gcm', keyOf(k), buf.subarray(0, 12)); c.setAuthTag(buf.subarray(12, 28)); return Buffer.concat([c.update(buf.subarray(28)), c.final()]); };
const FID = /^[a-z0-9-]{8,64}$/i, FBATCH = 45 * 1024 * 1024;
const hk = k => crypto.createHash('sha256').update('ct-disc|' + k).digest('hex').slice(0, 16);

/* ctx: { dir(), version, sets: { ds: { label, get(): [سجلات], put(arr) } }, applied(قائمة ds), exportText(): نص ملخص العقود,
          importRegistry(text, mtimeMs): يحفظ سجل المشاريع الواصل ويرجع true إن تغيّر، log(m) } */
function createSync(ctx) {
  let cfg = { mode: 'off', name: '', key: '', server: '', folder: '', xdir: '', port: PORT };
  const st = { ok: null, last: 0, error: '', found: '', foundName: '', applied: 0, xLast: 0, xError: '', xReg: 0, xOut: 0, folderPeers: [] };
  let tombs = {}, server = null, udp = null, timer = null, kick = null, busy = null, onState = null, xHash = '', folderSig = '', seen = {};
  const peers = {};
  const cfgFile = () => path.join(ctx.dir(), 'sync-config.json'), tombFile = () => path.join(ctx.dir(), 'sync-tombs.json');
  const log = m => { try { ctx.log && ctx.log(m); } catch (_) {} };
  const DS = () => Object.keys(ctx.sets);
  function load() { try { cfg = Object.assign(cfg, JSON.parse(fs.readFileSync(cfgFile(), 'utf8'))); } catch (_) {} try { tombs = JSON.parse(fs.readFileSync(tombFile(), 'utf8')) || {}; } catch (_) { tombs = {}; } }
  const saveTombs = () => { try { fs.writeFileSync(tombFile(), JSON.stringify(tombs)); } catch (_) {} };
  const T = ds => (tombs[ds] = tombs[ds] || {});
  const notify = () => { try { onState && onState(state()); } catch (_) {} };
  const myName = () => cfg.name || os.hostname();
  function state() { return Object.assign({}, st, { mode: cfg.mode, name: myName(), port: cfg.port || PORT, addresses: addresses(), server: cfg.server, folder: cfg.folder, xdir: cfg.xdir, hasKey: !!cfg.key, peers: Object.values(peers).sort((a, b) => b.last - a.last) }); }
  function addresses() { const o = []; for (const L of Object.values(os.networkInterfaces())) for (const a of L || []) if (a.family === 'IPv4' && !a.internal) o.push(a.address); return o; }

  /* تطبيق ما وصل على مجموعة بيانات */
  function apply(ds, items, tin) {
    if (!(items && items.length) && !Object.keys(tin || {}).length) return 0;
    const set = ctx.sets[ds]; if (!set) return 0;
    const before = JSON.stringify(T(ds)), r = merge(set.get(), items, tin, T(ds));
    if (JSON.stringify(T(ds)) !== before) saveTombs();
    if (r.n) set.put(r.arr);
    return r.n;
  }
  const dig = ds => digest(ctx.sets[ds].get(), T(ds));
  const itemsOf = (ds, ids) => { const S = new Set(ids.map(String)); return ctx.sets[ds].get().filter(r => r && S.has(String(r.id))).map(r => ({ id: String(r.id), u: U(r), v: r })); };

  /* ---------------- المرفقات ---------------- */
  const FD = () => ctx.files && ctx.files.dir ? ctx.files.dir() : null;
  const fPath = id => path.join(FD(), id + '.pdf');
  const fHave = () => { const d = FD(); if (!d) return []; try { return fs.readdirSync(d).filter(x => /\.pdf$/.test(x)).map(x => x.slice(0, -4)).filter(id => FID.test(id)); } catch (_) { return []; } };
  const fWanted = () => { try { return ((ctx.files && ctx.files.wanted && ctx.files.wanted()) || []).filter(id => FID.test(id) && !fs.existsSync(fPath(id))); } catch (_) { return []; } };
  const fPut = (id, buf) => { if (!FID.test(id) || !Buffer.isBuffer(buf) || buf.subarray(0, 5).toString('latin1') !== '%PDF-') return false; fs.mkdirSync(FD(), { recursive: true }); const p = fPath(id); if (fs.existsSync(p)) return false; fs.writeFileSync(p + '.tmp', buf); fs.renameSync(p + '.tmp', p); st.files = (st.files || 0) + 1; return true; };
  /* ملفات مطلوبة بحد حجم للدفعة الواحدة (الباقي في الدورة التالية) */
  function fPack(ids) { const out = []; let size = 0; for (const id of ids) { if (!FID.test(id)) continue; const p = fPath(id); if (!fs.existsSync(p)) continue; const b = fs.readFileSync(p); if (out.length && size + b.length > FBATCH) break; size += b.length; out.push({ id, d: b.toString('base64') }); } return out; }

  /* ---------------- الخادم ---------------- */
  function handle(req, res) {
    const send = (code, o) => { const b = Buffer.from(JSON.stringify(o)); res.writeHead(code, { 'Content-Type': 'application/json', 'Content-Length': b.length }); res.end(b); };
    if (req.method === 'GET' && req.url === '/ct/ping') return send(200, { app: 'anbar-contracts', name: myName(), ver: String(ctx.version || '') });
    if (req.method === 'POST' && req.url === '/ct/cm') return cmHandle(req, send);
    if (req.method !== 'POST' || !/^\/ct\/(sync|push|files|fput)$/.test(req.url)) return send(404, { error: 'not found' });
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > 64 * 1024 * 1024) req.destroy(); else chunks.push(c); });
    req.on('end', () => {
      let body; try { body = open(JSON.parse(Buffer.concat(chunks).toString('utf8')), cfg.key); } catch (_) { return send(401, { error: 'رمز القسم غير مطابق' }); }
      if (req.url === '/ct/files') {   // العميل: ما عندي وما ينقصني ← الخادم: ما طلبته (بحد الدفعة) وما ينقصني منك
        if (!FD()) return send(200, seal({ items: [], need: [] }, cfg.key));
        const mine = new Set(fHave()), give = fPack((body.want || []).filter(id => mine.has(id)));
        return send(200, seal({ items: give, need: (body.have || []).filter(id => FID.test(id) && !mine.has(id)) }, cfg.key));
      }
      if (req.url === '/ct/fput') { try { if (FD() && fPut(String(body.id), Buffer.from(String(body.d || ''), 'base64'))) notify(); } catch (e) { log('fput: ' + e.message); } return send(200, seal({ ok: true }, cfg.key)); }
      const ds = body.ds; if (!ctx.sets[ds]) return send(400, { error: 'مجموعة غير معروفة' });
      const who = String(body.name || req.socket.remoteAddress || ''); peers[who] = { name: who, address: String(req.socket.remoteAddress || '').replace(/^::ffff:/, ''), ver: String(body.ver || ''), last: Date.now() };
      try {
        if (req.url === '/ct/sync') {
          const n = apply(ds, [], body.tomb); if (n) changedSets([ds]);
          const mine = dig(ds), d = diff(mine, { ids: body.ids || {}, tomb: body.tomb || {} });
          return send(200, seal({ items: itemsOf(ds, d.give), tomb: mine.tomb, want: d.want, at: Date.now(), name: myName() }, cfg.key));
        }
        const n = apply(ds, body.items, body.tomb); if (n) changedSets([ds]);
        return send(200, seal({ ok: true, n }, cfg.key));
      } catch (e) { log('server ' + ds + ': ' + e.message); return send(500, { error: e.message }); }
    });
  }
  /* حاسبة اللجنة: الطلب مشفّر برمز اللجنة (لا برمز القسم)، والرمز يُعرف من بصمته؛ والرد مناقصات الرمز فقط (ctx.committee) */
  function cmHandle(req, send) {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > 8 * 1024 * 1024) req.destroy(); else chunks.push(c); });
    req.on('end', () => {
      if (!ctx.committee) return send(404, { error: 'not found' });
      let body, code; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); code = ctx.committee.codes().find(x => hk('cm|' + x) === body.h); } catch (_) {}
      if (!code) return send(401, { error: 'الرمز غير صحيح أو انتهت صلاحيته أو أوقفه قسم العقود' });
      let p; try { p = open(body.box, code); } catch (_) { return send(401, { error: 'الرمز غير صحيح' }); }
      try {
        const r = p.op === 'push' ? ctx.committee.push(code, p) : ctx.committee.pull(code);
        peers['لجنة: ' + String(p.who || '')] = { name: 'لجنة: ' + String(p.who || '').slice(0, 60), address: String(req.socket.remoteAddress || '').replace(/^::ffff:/, ''), ver: String(p.ver || ''), last: Date.now() };
        return send(200, seal(r, code));
      } catch (e) { log('committee: ' + e.message); return send(500, { error: e.message }); }
    });
  }
  function startServer() {
    stopServer();
    server = http.createServer(handle);
    server.on('error', e => { st.ok = false; st.error = e.code === 'EADDRINUSE' ? 'المنفذ ' + (cfg.port || PORT) + ' مشغول: برنامج آخر يعمل خادماً على هذه الحاسبة' : e.message; notify(); });
    server.listen(cfg.port || PORT, () => { st.ok = true; st.error = ''; notify(); });
    try {
      udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      udp.on('message', (m, r) => { const t = String(m); if (cfg.key && t === 'ctsync?' + hk(cfg.key)) { const out = Buffer.from('ctsync!' + hk(cfg.key) + '|' + (cfg.port || PORT) + '|' + myName()); udp.send(out, r.port, r.address); } });
      udp.on('error', () => {}); udp.bind(DISC);
    } catch (_) {}
  }
  function stopServer() { try { server && server.close(); } catch (_) {} server = null; try { udp && udp.close(); } catch (_) {} udp = null; }

  /* ---------------- العميل ---------------- */
  function discover(key, ms) {
    return new Promise(res => {
      const found = []; let s;
      try { s = dgram.createSocket({ type: 'udp4', reuseAddr: true }); } catch (_) { return res([]); }
      const want = 'ctsync!' + hk(key || cfg.key) + '|';
      s.on('message', (m, r) => { const t = String(m); if (t.startsWith(want)) { const [port, name] = t.slice(want.length).split('|'); if (!found.some(f => f.address === r.address)) found.push({ address: r.address, port: +port || PORT, name: name || '' }); } });
      s.on('error', () => {});
      s.bind(0, () => {
        try { s.setBroadcast(true); } catch (_) {}
        const q = Buffer.from('ctsync?' + hk(key || cfg.key)), targets = new Set(['255.255.255.255', '127.0.0.1']);
        for (const L of Object.values(os.networkInterfaces())) for (const a of L || []) if (a.family === 'IPv4' && !a.internal && a.netmask) { const ip = a.address.split('.').map(Number), nm = a.netmask.split('.').map(Number); targets.add(ip.map((x, i) => (x & nm[i]) | (~nm[i] & 255)).join('.')); }
        for (const t of targets) try { s.send(q, DISC, t); } catch (_) {}
      });
      setTimeout(() => { try { s.close(); } catch (_) {} res(found); }, ms || 1500);
    });
  }
  function target() {
    const t = String(cfg.server || '').trim(); if (t) { const m = /^([^:\s/]+)(?::(\d+))?$/.exec(t); if (m) return { host: m[1], port: (+m[2] && !UNI_PORTS.includes(+m[2])) ? +m[2] : cfg.port || PORT }; }
    if (st.found) { const [h, p] = st.found.split(':'); return { host: h, port: +p || PORT }; }
    return null;
  }
  /* من حاسبة اللجنة إلى حاسبة الخادم */
  function cmCall(code, op, payload) {
    const t = target(); if (!t) return Promise.reject(new Error('لم تُحدَّد حاسبة الخادم: اكتب اسمها أو عنوانها'));
    code = String(code || '');
    const b = Buffer.from(JSON.stringify({ h: hk('cm|' + code), box: seal(Object.assign({ op, ver: String(ctx.version || '') }, payload || {}), code) }));
    return new Promise((res, rej) => {
      const req = http.request({ host: t.host, port: t.port, path: '/ct/cm', method: 'POST', timeout: 15000, headers: { 'Content-Type': 'application/json', 'Content-Length': b.length } }, r => {
        const ch = []; r.on('data', c => ch.push(c)); r.on('end', () => {
          const txt = Buffer.concat(ch).toString('utf8');
          if (r.statusCode !== 200) { let e = ''; try { e = JSON.parse(txt).error; } catch (_) {} return rej(new Error(e || (r.statusCode === 404 ? 'حاسبة الخادم لا تخدم اللجان (حدّث البرنامج عليها)' : 'خطأ من الخادم ' + r.statusCode))); }
          try { res(open(JSON.parse(txt), code)); } catch (_) { rej(new Error('رد غير مقروء من الخادم')); }
        });
      });
      const at = ' (' + t.host + ':' + t.port + ')';
      req.on('timeout', () => req.destroy(Object.assign(new Error('لا يصل الاتصال إلى حاسبة الخادم' + at), { code: 'CT_TIMEOUT' })));
      req.on('error', e => rej(new Error(e.code === 'CT_TIMEOUT' ? e.message : e.code === 'ECONNREFUSED' ? 'حاسبة الخادم لا تستقبل' + at + ': البرنامج مغلق عليها أو وضعها ليس «حاسبة الخادم»' : e.code === 'ENOTFOUND' ? 'لا توجد حاسبة بهذا الاسم على الشبكة' + at : 'تعذّر الاتصال' + at + ': ' + e.message)));
      req.end(b);
    });
  }
  function call(p, obj) {
    const t = target(); if (!t) return Promise.reject(new Error('لم يُعثر على حاسبة الخادم'));
    const b = Buffer.from(JSON.stringify(seal(Object.assign({ name: myName(), ver: String(ctx.version || '') }, obj), cfg.key)));
    return new Promise((res, rej) => {
      const req = http.request({ host: t.host, port: t.port, path: p, method: 'POST', timeout: 20000, headers: { 'Content-Type': 'application/json', 'Content-Length': b.length } }, r => {
        const ch = []; r.on('data', c => ch.push(c)); r.on('end', () => {
          const txt = Buffer.concat(ch).toString('utf8');
          if (r.statusCode === 401) return rej(new Error('رمز القسم في هذه الحاسبة لا يطابق حاسبة الخادم'));
          if (r.statusCode !== 200) { let e = ''; try { e = JSON.parse(txt).error; } catch (_) {} return rej(new Error(e || 'خطأ من الخادم ' + r.statusCode)); }
          try { res(open(JSON.parse(txt), cfg.key)); } catch (_) { rej(new Error('رد غير مقروء من الخادم')); }
        });
      });
      const at = ' (' + t.host + ':' + t.port + ')', blocked = 'لا يصل الاتصال إلى حاسبة الخادم' + at + ': الراوتر بين الشبكتين أو جدار الحماية على حاسبة الخادم يمنعه';
      req.on('timeout', () => { const e = new Error(blocked); e.code = 'CT_TIMEOUT'; req.destroy(e); });
      req.on('error', e => rej(new Error(e.code === 'CT_TIMEOUT' || e.code === 'ETIMEDOUT' ? blocked : e.code === 'ECONNREFUSED' ? 'حاسبة الخادم لا تستقبل' + at + ' (البرنامج مغلق عليها أو الوضع ليس «خادم»)' : e.code === 'EHOSTUNREACH' || e.code === 'ENETUNREACH' ? 'حاسبة الخادم غير موجودة على الشبكة' + at + ': تأكد من العنوان ومن اتصال الراوترين' : e.message)));
      req.end(b);
    });
  }
  async function clientOnce() {
    if (!target()) { const L = await discover(cfg.key); if (L.length) { st.found = L[0].address + ':' + L[0].port; st.foundName = L[0].name; } else throw new Error('لم يُعثر على حاسبة الخادم في الشبكة: تأكد أنها تعمل بوضع «حاسبة الخادم» وبرمز القسم نفسه، أو اكتب عنوانها'); }
    const changed = [];
    for (const ds of DS()) {
      const mine = dig(ds), r = await call('/ct/sync', { ds, ids: mine.ids, tomb: mine.tomb });
      if (apply(ds, r.items, r.tomb)) changed.push(ds);
      if (r.want && r.want.length) await call('/ct/push', { ds, items: itemsOf(ds, r.want), tomb: {} });
    }
    if (changed.length) changedSets(changed);
    if (FD()) {   // المرفقات بعد السجلات: تُعرف حينها الملفات المطلوبة
      const r = await call('/ct/files', { have: fHave(), want: fWanted() });
      for (const it of r.items || []) fPut(String(it.id), Buffer.from(String(it.d || ''), 'base64'));
      for (const id of r.need || []) { const P = fPack([id]); if (P.length) await call('/ct/fput', P[0]); }
    }
  }

  /* ---------------- المجلد المشترك ---------------- */
  const devId = () => { const f = path.join(ctx.dir(), 'sync-device.txt'); try { return fs.readFileSync(f, 'utf8').trim(); } catch (_) { const id = crypto.randomBytes(5).toString('hex'); try { fs.writeFileSync(f, id); } catch (_) {} return id; } };
  const syncDir = () => path.join(cfg.folder, 'قسم-العقود-مزامنة');
  async function folderOnce() {
    if (!cfg.folder || !fs.existsSync(cfg.folder)) throw new Error('المجلد المشترك غير موجود: ' + (cfg.folder || '—'));
    const dir = syncDir(); fs.mkdirSync(dir, { recursive: true });
    const me = devId(), mine = 'ct-' + me + '.ctsync', changed = [], seenPeers = [];
    for (const f of fs.readdirSync(dir).filter(x => /\.ctsync$/.test(x) && x !== mine)) {
      const p = path.join(dir, f); let stt; try { stt = fs.statSync(p); } catch (_) { continue; }
      let box; try { box = open(JSON.parse(fs.readFileSync(p, 'utf8')), cfg.key); } catch (_) { seenPeers.push({ name: f, error: 'رمز قسم مختلف أو ملف غير مكتمل' }); continue; }
      seenPeers.push({ name: box.name || f, last: box.at || stt.mtimeMs, ver: box.ver || '' });
      if (seen[f] === stt.mtimeMs + ':' + stt.size) continue;
      for (const ds of DS()) { const d = (box.data || {})[ds]; if (d && apply(ds, d.items, d.tomb) && !changed.includes(ds)) changed.push(ds); }
      seen[f] = stt.mtimeMs + ':' + stt.size;
    }
    st.folderPeers = seenPeers;
    if (changed.length) changedSets(changed);
    // نسخة هذه الحاسبة: تُكتب حين تتغير (مع إعادة كتابة كل ساعة ليُعرف أنها حية)
    const data = {}; for (const ds of DS()) data[ds] = { items: ctx.sets[ds].get().filter(r => r && r.id != null && !r.demo).map(r => ({ id: String(r.id), u: U(r), v: r })), tomb: T(ds) };
    const sig = crypto.createHash('sha1').update(JSON.stringify(data)).digest('hex'), p = path.join(dir, mine);
    let old = 0; try { old = fs.statSync(p).mtimeMs; } catch (_) {}
    if (sig !== folderSig || Date.now() - old > 3600000) { const tmp = p + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(seal({ name: myName(), at: Date.now(), ver: String(ctx.version || ''), data }, cfg.key))); fs.renameSync(tmp, p); folderSig = sig; }
  }

  function folderFiles() {
    if (!FD()) return;
    const fdir = path.join(syncDir(), 'files'); fs.mkdirSync(fdir, { recursive: true });
    const there = new Set(fs.readdirSync(fdir).filter(x => /\.ctf$/.test(x)).map(x => x.slice(0, -4)));
    for (const id of fHave()) if (!there.has(id)) { const p = path.join(fdir, id + '.ctf'); fs.writeFileSync(p + '.tmp', sealBin(fs.readFileSync(fPath(id)), cfg.key)); fs.renameSync(p + '.tmp', p); }
    for (const id of fWanted()) if (there.has(id)) { try { fPut(id, openBin(fs.readFileSync(path.join(fdir, id + '.ctf')), cfg.key)); } catch (e) { log('file ' + id + ': ' + e.message); } }
  }

  /* ---------------- التبادل مع القسم الهندسي ---------------- */
  function exchangeOnce() {
    if (!cfg.xdir || cfg.mode === 'client' || cfg.mode === 'committee') return;
    try {
      if (!fs.existsSync(cfg.xdir)) throw new Error('مجلد التبادل غير موجود: ' + cfg.xdir);
      const text = ctx.exportText ? ctx.exportText() : '', h = crypto.createHash('sha1').update(text).digest('hex'), out = path.join(cfg.xdir, 'Contracts-Export.json');
      if (text && (h !== xHash || !fs.existsSync(out))) { fs.writeFileSync(out + '.tmp', text, 'utf8'); fs.renameSync(out + '.tmp', out); xHash = h; st.xOut = Date.now(); }
      const reg = path.join(cfg.xdir, 'registry.json');
      if (fs.existsSync(reg)) { const m = fs.statSync(reg).mtimeMs; if (m > st.xReg) { const t = fs.readFileSync(reg, 'utf8'); JSON.parse(t); if (ctx.importRegistry && ctx.importRegistry(t, m)) changedSets(['eng']); st.xReg = m; } }
      st.xLast = Date.now(); st.xError = '';
    } catch (e) { st.xError = e.message; }
  }

  /* ---------------- الدورة ---------------- */
  let xKick = null;
  function changedSets(list) {
    st.applied += list.length; try { ctx.applied && ctx.applied(list); } catch (e) { log('applied: ' + e.message); }
    if (cfg.xdir && cfg.mode !== 'client' && !list.every(x => x === 'eng')) { clearTimeout(xKick); xKick = setTimeout(() => { exchangeOnce(); notify(); }, 1500); }   // ملخص العقود للقسم الهندسي يتبع ما وصل
  }
  async function once() {
    if (busy) return busy;
    busy = (async () => {
      try {
        if (cfg.mode === 'client') await clientOnce();
        else if (cfg.mode === 'folder') { await folderOnce(); folderFiles(); }
        if (cfg.mode === 'client' || cfg.mode === 'folder') { st.ok = true; st.error = ''; st.last = Date.now(); }
      } catch (e) { st.ok = false; st.error = e.message; if (cfg.mode === 'client' && !cfg.server) { st.found = ''; st.foundName = ''; } }
      exchangeOnce();
      notify();
    })();
    try { await busy; } finally { busy = null; }
  }
  function restart() {
    stopServer(); clearInterval(timer); clearTimeout(kick); st.ok = null; st.error = ''; st.found = ''; st.foundName = '';
    if (cfg.mode === 'committee') { notify(); return; }   // حاسبة اللجنة لا تزامن بيانات: تطلب مناقصات رمزها عند الدخول
    if (cfg.mode !== 'off' && !cfg.key) { st.ok = false; st.error = 'اكتب رمز القسم'; notify(); return; }
    if (cfg.mode === 'server') startServer();
    timer = setInterval(once, cfg.mode === 'folder' ? Math.max(EVERY, 60000) : EVERY);
    setTimeout(once, 300);
    notify();
  }
  return {
    init() { load(); restart(); },
    get: () => Object.assign({}, cfg),
    set(c) {
      c = c || {};
      cfg = { mode: MODES[c.mode] ? c.mode : 'off', name: String(c.name || '').trim().slice(0, 60), key: String(c.key || '').trim(), server: String(c.server || '').trim(), folder: String(c.folder || '').trim(), xdir: String(c.xdir || '').trim(), port: +c.port || PORT };
      try { fs.writeFileSync(cfgFile(), JSON.stringify(cfg, null, 1)); } catch (_) {}
      xHash = ''; folderSig = ''; seen = {}; restart(); return state();
    },
    state, now: () => once(), discover: k => discover(k, 1800), cmCall,
    /* حفظ محلي: مزامنة قريبة، وشواهد الحذف للمحذوف */
    changed() { if (cfg.mode === 'committee' || (cfg.mode === 'off' && !cfg.xdir)) return; clearTimeout(kick); kick = setTimeout(once, 3000); },
    tomb(ds, ids, at) { if (!ids || !ids.length) return; const t = T(ds), w = at || Date.now(); ids.forEach(id => { t[String(id)] = w; }); saveTombs(); },
    onState(cb) { onState = cb; },
    stop() { stopServer(); clearInterval(timer); clearTimeout(kick); clearTimeout(xKick); }
  };
}

module.exports = { createSync, digest, merge, diff, guard, seal, open, sealBin, openBin, MODES, PORT };
