// 2.27.0 أمان مزامنة الشبكة وكلمات السر:
//  • رمز القسم لا يمر على الشبكة، والمحتوى مشفّر (يُلتقط ما بين الحاسبتين عبر وسيط ويُفحص)
//  • حاسبة لجنة بإصدار قديم (الرمز في الطلب) تبقى تُقبل في الفترة الانتقالية
//  • حاسبة لا تعرف الرمز تنتحل حاسبة القسم: يُرفض ردها، ولا يُرسل لها الرمز، ولا يُقبل منها «تحديث»
//  • 10 محاولات برمز خاطئ ← إيقاف العنوان (429)
//  • كلمة سر بالهاش القديم تُقبل وتتحول إلى scrypt عند أول دخول صحيح
// كلمة السر هنا كلمة اختبار فقط (لا علاقة لها بكلمات القسم)
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), net = require('net'), crypto = require('crypto');
process.env.UNI_DISC_PORT = '48720';   // منفذ اكتشاف خاص بالاختبار
const createSync = require('./sync'), createUpdater = require('./updater'), lan = require('./lanauth');
const T = path.join(os.tmpdir(), 'uni-lansec'); fs.rmSync(T, { recursive: true, force: true });
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const KEY = 'test-code-' + crypto.randomBytes(4).toString('hex');
function node(name) {
  const dir = path.join(T, name); fs.mkdirSync(path.join(dir, 'ملفات-الأرشيف'), { recursive: true }); const f = id => path.join(dir, id + '.json');
  const ctx = { dataDir: () => dir, version: '2.27.0', readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } },
    writeData: (id, t) => fs.writeFileSync(f(id), t), stamp: id => { try { const s = fs.statSync(f(id)); return s.mtimeMs + ':' + s.size; } catch (_) { return ''; } },
    regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t), acAvailable: () => false, acEval: async () => '{}', applied: () => {},
    archDir: () => path.join(dir, 'ملفات-الأرشيف'), archCred: () => null, onState: () => {}, onSynced: () => {}, log: () => {} };
  return { f, s: createSync(ctx) };
}
const raw = (port, p, headers, body) => new Promise(res => { const rq = http.request({ hostname: '127.0.0.1', port, path: p, method: body ? 'POST' : 'GET', headers, timeout: 3000 }, r => { const ch = []; r.on('data', c => ch.push(c)); r.on('end', () => res({ code: r.statusCode, h: r.headers, b: Buffer.concat(ch).toString('utf8') })); }); rq.on('error', () => res({ code: 0 })); rq.end(body); });
(async () => {
  const A = node('dept'), B = node('com'), PORT = 48711, PROXY = 48712, t0 = Date.now() - 60000;
  const NAME = 'مشروع-سري-' + crypto.randomBytes(3).toString('hex');
  fs.writeFileSync(A.f('du'), JSON.stringify({ recs: [{ id: 'd1', created: t0, updated: t0, data: { p: { name: NAME } } }] }));
  A.s.init(); A.s.setConfig({ mode: 'server', port: PORT, key: KEY, name: 'القسم' });
  // وسيط يلتقط كل ما يمر بين حاسبة اللجنة وحاسبة القسم
  const cap = []; const px = net.createServer(c => { const s = net.connect(PORT, '127.0.0.1'); c.on('data', d => { cap.push(d); s.write(d); }); s.on('data', d => { cap.push(d); c.write(d); }); c.on('error', () => {}); s.on('error', () => {}); c.on('close', () => s.destroy()); s.on('close', () => c.destroy()); });
  await new Promise(r => px.listen(PROXY, '127.0.0.1', r));
  B.s.init(); B.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PROXY, key: KEY, name: 'لجنة' });
  await sleep(500); await B.s.syncNow(); await B.s.syncNow();
  const st = B.s.state(), du = fs.readFileSync(B.f('du'), 'utf8'), wire = Buffer.concat(cap);
  ok('sync works with the new protocol (data reaches the committee PC)', st.ok && !st.error && du.includes(NAME), JSON.stringify({ ok: st.ok, error: st.error }));
  ok('the department code never crosses the network', wire.length > 500 && !wire.includes(Buffer.from(KEY)) && !wire.includes(Buffer.from(encodeURIComponent(KEY))), 'captured ' + wire.length + ' bytes');
  ok('project data on the network is encrypted (project name not readable in captured traffic)', !wire.includes(Buffer.from(NAME)) && !wire.includes(Buffer.from(JSON.stringify(NAME).slice(1, -1))));
  ok('no x-sync-key header on the wire', !/x-sync-key/i.test(wire.toString('latin1')));
  // حاسبة لجنة بإصدار قديم: الرمز في الطلب — مقبول مؤقتاً
  const old = await raw(PORT, '/sync/ping', { 'x-sync-key': KEY });
  ok('an old committee PC (code in the request) is still accepted during the transition', old.code === 200 && /"ok":true/.test(old.b), String(old.code));
  const wrongV2 = await raw(PORT, '/sync/ping', { 'x-sync-v': '2', 'x-sync-ts': String(Date.now()), 'x-sync-nonce': '0'.repeat(32), 'x-sync-mac': 'a'.repeat(64) });
  ok('a forged signature is refused (403) and the refusal marks the new protocol', wrongV2.code === 403 && !!wrongV2.h['x-sync-v2']);
  // حاسبة تنتحل حاسبة القسم: ترد 200 على كل شيء دون أن تعرف الرمز
  let gotKey = false; const FAKE = 48713;
  const fake = http.createServer((q, s) => { if (q.headers['x-sync-key']) gotKey = true; q.resume(); q.on('end', () => { s.writeHead(200, { 'Content-Type': 'application/json' });
    s.end(JSON.stringify(/update\/info/.test(q.url) ? { ver: '9.9.9', size: 5000, sha256: 'a'.repeat(64), name: 'x-9.9.9.exe' } : /ping/.test(q.url) ? { ok: true, time: Date.now(), name: 'منتحل', sets: ['du'] } : /digest/.test(q.url) ? { items: [{ id: 'evil', u: Date.now(), v: { id: 'evil', updated: Date.now() } }], tomb: { d1: Date.now() }, want: [] } : { ok: true })); }); });
  await new Promise(r => fake.listen(FAKE, '127.0.0.1', r));
  const C = node('com2'); fs.writeFileSync(C.f('du'), du); C.s.init(); C.s.setConfig({ mode: 'client', server: '127.0.0.1:' + FAKE, key: KEY, name: 'لجنة2' });
  await sleep(300); await C.s.syncNow(); const st3 = C.s.state(), du3 = fs.readFileSync(C.f('du'), 'utf8');
  ok('a fake «department PC» that does not know the code: its replies are refused', !st3.ok && /غير موثوق/.test(st3.error || ''), st3.error);
  ok('the fake PC could not delete or inject records', du3.includes(NAME) && !du3.includes('evil'));
  ok('the code was not sent to the fake PC', !gotKey);
  const U = createUpdater({ version: '2.27.0', exePath: () => null, platform: 'win32', quit: () => {}, log: () => {} });
  const av = await U.check('http://127.0.0.1:' + FAKE, KEY, '9.9.9');
  ok('a fake PC cannot offer an «update»', !av && !gotKey, JSON.stringify(av));
  // تخمين الرمز: 10 محاولات خاطئة ← إيقاف
  const G = node('dept2'), GP = 48714; G.s.init(); G.s.setConfig({ mode: 'server', port: GP, key: KEY, name: 'القسم2' }); await sleep(300);
  for (let i = 0; i < 10; i++) await raw(GP, '/sync/ping', { 'x-sync-key': 'wrong' + i });
  const blk = await raw(GP, '/sync/ping', { 'x-sync-key': KEY });
  ok('10 wrong-code attempts block the address (429), even with the right code afterwards', blk.code === 429, String(blk.code));
  { // حاسبة لجنة برمز قديم تحاول 2–3 مرات في الدقيقة لا تُوقف العنوان (فلا تُوقف معها حاسبات تصل من العنوان نفسه)
    const Lm = lan.limiter(), real = Date.now, t1 = real(); let f = t1; Date.now = () => f;
    for (let i = 0; i < 60; i++) { f = t1 + i * 20000; Lm.fail('x'); } const slow = Lm.blocked('x');
    for (let i = 0; i < 10; i++) { f += 100; Lm.fail('y'); } const fast = Lm.blocked('y'); Date.now = real;
    ok('slow repeated failures (old code, ~3/min for 20 min) do not block the address; fast guessing does', !slow && fast, JSON.stringify({ slow, fast })); }
  // ساعة غير مضبوطة (فرق أكثر من شهر): رسالة واضحة، ولا تُحسب محاولة خاطئة
  const realNow = Date.now; Date.now = () => realNow() - 40 * 864e5; const sgOld = lan.sign(KEY, 'GET', '/sync/ping'); Date.now = realNow;
  const clk = await raw(PORT, '/sync/ping', sgOld.headers);
  ok('a PC whose clock is off by more than a month gets «clock», not «wrong code»', clk.code === 403 && /"clock"/.test(clk.b), clk.b);
  for (let i = 0; i < 11; i++) await raw(PORT, '/sync/ping', sgOld.headers);
  const after = await lan.getJSON(KEY, '127.0.0.1', PORT, '/sync/ping', 3000);
  ok('clock mismatches are not counted as wrong-code attempts (no block)', after.status === 200 && after.json && after.json.ok, String(after.status));
  A.s.stop && A.s.stop(); B.s.stop && B.s.stop(); C.s.stop && C.s.stop(); G.s.stop && G.s.stop(); px.close(); fake.close();
  await sleep(300);
  // حاسبة بإصدار قديم وُجدت بالبث (لا بالعنوان الثابت ولا اليدوي): لا رجوع إلى الطريقة القديمة، فلا يُرسل لها الرمز، ورسالة «حدّث حاسبة القسم»
  const dgram = require('dgram'), OLDP = 48721; let oldGotKey = false;
  const oldSrv = http.createServer((q, s) => { if (q.headers['x-sync-key']) oldGotKey = true; q.resume(); s.writeHead(403, { 'Content-Type': 'application/json' }); s.end('{"error":"key"}'); });
  await new Promise(r => oldSrv.listen(OLDP, '127.0.0.1', r));
  const tag = crypto.createHash('sha256').update('anbar-disc-v1:' + KEY).digest('hex').slice(0, 20);
  const beacon = dgram.createSocket({ type: 'udp4', reuseAddr: true }); beacon.on('message', (m, r) => { if (String(m) === 'ANBAR?' + tag) beacon.send(Buffer.from(JSON.stringify({ t: 'ANBAR!', tag, port: OLDP, name: 'قديم' })), r.port, r.address); });
  await new Promise(r => beacon.bind(48720, '127.0.0.1', r));
  const D = node('com3'); D.s.init(); D.s.setConfig({ mode: 'client', key: KEY, name: 'لجنة3' });
  await sleep(300); await D.s.syncNow(); const st4 = D.s.state();
  ok('an old-version PC found by broadcast never receives the code', !oldGotKey);
  ok('…and the message says to update the department PC (not «wrong code»)', /إصدار أقدم من 2\.27\.0/.test(st4.error || ''), st4.error);
  D.s.stop && D.s.stop(); oldSrv.close(); beacon.close();

  // كلمات السر: هاش قديم مقبول ويتحول إلى scrypt
  const { _electron: electron } = require('playwright');
  const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const DD = mk('auth'), PW = 'kalimat-ikhtibar-' + crypto.randomBytes(3).toString('hex');
  const legacy = crypto.createHash('sha256').update(`AnbarEng.v1:ad:${PW}`).digest('hex');
  fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ ad: legacy }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48715', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_SYNC_FIXED: '' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  const bad = await pg.evaluate(() => window.desktop.unlock('ad', 'خطأ'));
  const good = await pg.evaluate(pw => window.desktop.unlock('ad', pw), PW);
  const j = JSON.parse(fs.readFileSync(path.join(DD, 'auth.json'), 'utf8'));
  ok('old-format password still opens the system; a wrong one does not', good === true && bad === false, JSON.stringify({ good, bad }));
  ok('after a correct login the stored password is converted to scrypt (salted)', /^s2\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(j.ad || ''), String(j.ad).slice(0, 12));
  await pg.evaluate(() => window.desktop.lockAll());
  const again = await pg.evaluate(pw => window.desktop.unlock('ad', pw), PW);
  ok('the converted password opens the system again', again === true);
  const ch = await pg.evaluate(pw => window.desktop.changePw('ad', pw, pw + 'x'), PW);
  const j2 = JSON.parse(fs.readFileSync(path.join(DD, 'auth.json'), 'utf8'));
  ok('a changed password is stored as scrypt with a new salt', ch === 'ok' && /^s2\$/.test(j2.ad) && j2.ad.split('$')[1] !== j.ad.split('$')[1]);
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
