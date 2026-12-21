// 2.33.0 — تقوية الأمان: node test-sec233.js (يحتاج DISPLAY للجزء الثاني)
// 1) حاسبة لجنة نجحت معها المزامنة الموقّعة لا ترسل رمز القسم أبداً لجهاز ينتحل عنوان حاسبة القسم ويطلب الطريقة القديمة
// 2) الأنظمة لا تشغّل برامج/اختصارات ولا مسارات شبكية عبر «فتح الملف»  3) صناديق الحماية مفعّلة  4) لوحة القاعة تحت مسار سري
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');
const createSync = require('./sync');
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]); const wait = ms => new Promise(r => setTimeout(r, ms));
function node(T, name) {
  const dir = path.join(T, name); fs.mkdirSync(path.join(dir, 'ملفات-الأرشيف'), { recursive: true }); const f = id => path.join(dir, id + '.json');
  const ctx = { dataDir: () => dir, version: '2.33.0', readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } }, writeData: (id, t) => fs.writeFileSync(f(id), t),
    stamp: id => { try { const x = fs.statSync(f(id)); return x.mtimeMs + ':' + x.size; } catch (_) { return ''; } }, regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t), acAvailable: () => false, acEval: async () => '{}', applied: () => {},
    archDir: () => path.join(dir, 'ملفات-الأرشيف'), archCred: () => null, onState: () => {}, onSynced: () => {} };
  return { dir, s: createSync(ctx) };
}
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'sec233-')); const PORT = 48811, KEY = 'k' + crypto.randomBytes(8).toString('hex');
  const D = node(T, 'dept'), C = node(T, 'com'), N = node(T, 'new');
  D.s.init(); D.s.setConfig({ mode: 'server', port: PORT, key: KEY, name: 'القسم' });
  C.s.init(); C.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: KEY, name: 'لجنة' }); await wait(400);
  await C.s.syncNow().catch(() => {});
  const cfgC = JSON.parse(fs.readFileSync(path.join(C.dir, 'sync-config.json'), 'utf8'));
  ok('بعد أول مزامنة موقّعة ناجحة تتذكر حاسبة اللجنة ذلك', cfgC.v2ok === 1, JSON.stringify({ v2ok: cfgC.v2ok }));
  // 2.33.1 (CodeQL): حاسبة تملك الرمز وتُرسل اسماً مثل __proto__ لا تلوّث كائنات البرنامج في حاسبة القسم
  const X = node(T, 'proto'); X.s.init(); X.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: KEY, name: '__proto__' }); await wait(200);
  await X.s.syncNow().catch(() => {}); await wait(200); const pol = ['name', 'ip', 'ver', 'last', 'n', 'first'].filter(k => k in {});
  ok('اسم حاسبة مثل __proto__ لا يلوّث كائنات البرنامج (CodeQL)', pol.length === 0, JSON.stringify(pol)); X.s.stop && X.s.stop();
  const su = fs.readFileSync(path.join(__dirname, 'shell/softui.js'), 'utf8');
  ok('اسم المعدِّل في المظهر الجديد يُعرض نصاً لا HTML (CodeQL)', !/\$\{label\(w\.textContent/.test(su) && /sp\.textContent = nm/.test(su));
  D.s.stop(); await wait(300);
  // جهاز منتحل على عنوان حاسبة القسم: يرد 403 بلا علامة البروتوكول الموقّع ويسجّل ما يصله
  const seen = []; const fake = http.createServer((req, res) => { seen.push(req.headers['x-sync-key'] || ''); req.resume(); res.writeHead(403, { 'Content-Type': 'application/json' }); res.end('{"error":"key"}'); });
  await new Promise(r => fake.listen(PORT, '127.0.0.1', r));
  await C.s.syncNow().catch(() => {}); await C.s.syncNow().catch(() => {}); const st = C.s.state();
  ok('حاسبة اللجنة لا ترسل رمز القسم للجهاز المنتحل', seen.length > 0 && seen.every(k => !k), JSON.stringify({ requests: seen.length, leaked: seen.filter(Boolean).length }));
  ok('وتُظهر سبباً واضحاً (جهاز منتحل محتمل)', /منتحل/.test(st.error || ''), st.error);
  // حاسبة لم تتصل بعد بحاسبة القسم المحدّثة (تثبيت جديد) تبقى قادرة على الاتصال بحاسبة قسم قديمة — السلوك السابق، للتوافق
  N.s.init(); N.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: KEY, name: 'جديدة' }); await wait(200);
  const c0 = JSON.parse(fs.readFileSync(path.join(N.dir, 'sync-config.json'), 'utf8')); ok('تغيير الرمز/الإعداد الجديد يبدأ بلا علامة (يُعاد التحقق)', !c0.v2ok);
  // تغيير رمز القسم على حاسبة اللجنة يمسح العلامة
  C.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: KEY + 'x', name: 'لجنة' }); const c2 = JSON.parse(fs.readFileSync(path.join(C.dir, 'sync-config.json'), 'utf8'));
  ok('رمز قسم جديد ← يُمسح التذكّر ويُعاد التحقق', !c2.v2ok);
  [C, N].forEach(x => x.s.stop && x.s.stop()); fake.close();
  // الجزء الثاني: داخل البرنامج
  let electron = null; try { electron = require('playwright')._electron; } catch (_) {}
  if (electron && process.env.DISPLAY) {
    const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
    const DD = mk('d'); const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
    fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify({ wfWeb: true }));
    const WP = 48913; const app = await electron.launch({ executablePath: path.join(__dirname, 'node_modules/electron/dist/electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48598', UNI_WF_PORT: String(WP), UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_SYNC_FIXED: '' } });
    try {
      const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await wait(2500);
      await app.evaluate(async () => { await global.__uni.go('lt'); }); await wait(2500);
      const tmp = path.join(T, 'تقرير.pdf'); fs.writeFileSync(tmp, '%PDF-1.4\n%%EOF\n'); const bad = path.join(T, 'x.exe'); fs.writeFileSync(bad, 'MZ');
      const V = c => app.evaluate(async (_, c) => global.__uni.views.lt.webContents.executeJavaScript(c), c);
      const rExe = await V(`window.desktop.openFile(${JSON.stringify(bad)})`), rLnk = await V(`window.desktop.openFile(${JSON.stringify(bad.replace(/exe$/, 'LNK '))})`), rUnc = await V(`window.desktop.openFile('\\\\\\\\10.0.0.9\\\\s\\\\a.pdf')`), rRel = await V(`window.desktop.openFile('a.pdf')`);
      ok('«فتح الملف» من نظام يرفض ملفاً تنفيذياً (يعرضه في مجلده فقط)', rExe && rExe.ok === false && /لا يُفتح/.test(rExe.msg), JSON.stringify(rExe));
      ok('ويرفض الاختصار حتى مع مسافة/نقطة في آخر الاسم', rLnk && rLnk.ok === false, JSON.stringify(rLnk));
      ok('ويرفض المسار الشبكي \\\\جهاز\\… والمسار غير الكامل', rUnc && rUnc.ok === false && rRel && rRel.ok === false);
      const sb = await app.evaluate(({ webContents }) => webContents.getAllWebContents().filter(w => /\/(app|shell)\/[a-z]+\.html/.test(w.getURL()) && !/atalert|intro/.test(w.getURL())).map(w => ({ u: w.getURL().replace(/.*\//, ''), sb: w.getLastWebPreferences().sandbox })));
      ok('صناديق الحماية مفعّلة للواجهة والأنظمة', sb.length >= 2 && sb.every(x => x.sb === true), JSON.stringify(sb));
      const get = p => new Promise(r => http.get({ host: '127.0.0.1', port: WP, path: p }, res => { let b = ''; res.on('data', c => b += c); res.on('end', () => r({ s: res.statusCode, b })); }).on('error', () => r({ s: 0 })));
      const a = await get('/data'), b = await get('/');
      const k = (await app.evaluate(() => JSON.parse(process.mainModule.require('fs').readFileSync(process.mainModule.require('path').join(process.env.UNI_DATA_DIR, 'prefs.json'), 'utf8')).wfWebKey || ''));
      const c = await get('/' + k + '/data'), d = await get('/' + k + '/');
      ok('لوحة القاعة: بلا الرمز لا بيانات ولا صفحة', a.s === 404 && b.s === 404 && !/cards/.test(a.b), JSON.stringify({ data: a.s, root: b.s }));
      ok('لوحة القاعة: بالعنوان الكامل تعمل كما كانت', /^[a-z0-9]{12}$/.test(k) && c.s === 200 && /cards/.test(c.b) && d.s === 200, JSON.stringify({ k: k.length, data: c.s, page: d.s }));
    } finally { await Promise.race([app.close(), wait(15000)]); }
  } else ok('الجزء الثاني يحتاج شاشة (DISPLAY) و playwright', false);
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 240) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})();
