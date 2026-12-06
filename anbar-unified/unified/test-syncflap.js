// تقطّع عابر في المزامنة: فشل دورة واحدة لا يُظهر «غير متصل» وتُعاد المحاولة بعد 10 ثوانٍ؛ يظهر الانقطاع إن تكرر؛
// خطأ المفتاح يظهر فوراً؛ وكل فشل وعودة يُكتبان في errors.log (ctx.log) للتشخيص
const fs = require('fs'), path = require('path'), os = require('os');
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const createSync = require('./sync'); const T = fs.mkdtempSync(path.join(os.tmpdir(), 'flap-')); const sleep = ms => new Promise(r => setTimeout(r, ms));
function node(name, logs) {
  const dir = path.join(T, name); fs.mkdirSync(path.join(dir, 'ملفات-الأرشيف'), { recursive: true }); const f = id => path.join(dir, id + '.json');
  const ctx = { dataDir: () => dir, version: '2.19.29', readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } }, writeData: (id, t) => fs.writeFileSync(f(id), t), stamp: () => '', regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t),
    acAvailable: () => false, acEval: async () => '{}', applied: () => {}, archDir: () => path.join(dir, 'ملفات-الأرشيف'), archCred: () => null, onState: () => {}, onSynced: () => {}, log: m => logs && logs.push(m) };
  return createSync(ctx);
}
(async () => {
  const PORT = 48921, logs = [];
  let A = node('dept'); A.init(); A.setConfig({ mode: 'server', port: PORT, key: 'k-f', name: 'القسم' });
  const B = node('c', logs); B.init(); B.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k-f', name: 'لجنة' });
  await sleep(1500); await B.syncNow();   // بعد الدورة التلقائية الأولى (0.8 ثانية)
  ok('connected', B.state().ok === true, B.state().error);
  A.stop(); await sleep(300); await B.syncNow();
  ok('one failed round (department PC briefly unreachable): status stays «متصل»', B.state().ok === true, JSON.stringify({ ok: B.state().ok, e: B.state().error }));
  ok('the failure is written to errors.log with the address and reason', logs.some(m => /فشل دورة مزامنة \(1\) مع 127\.0\.0\.1:48921/.test(m)), logs.join(' | ').slice(0, 300));
  A = node('dept'); A.init(); A.setConfig({ mode: 'server', port: PORT, key: 'k-f', name: 'القسم' }); await sleep(400);
  await sleep(11000);   // إعادة المحاولة التلقائية بعد 10 ثوانٍ
  ok('automatic retry after ~10 s reconnects (without waiting 50 s), and the recovery is logged', B.state().ok === true && logs.some(m => /عادت المزامنة بعد 1/.test(m)), logs.join(' | ').slice(0, 300));
  A.stop(); await sleep(300); await B.syncNow(); await B.syncNow();
  ok('two failed rounds in a row → «غير متصل» shown with the reason', B.state().ok === false && !!B.state().error, B.state().error);
  A = node('dept'); A.init(); A.setConfig({ mode: 'server', port: PORT, key: 'other-key', name: 'القسم' }); await sleep(400);
  const C = node('c2', []); C.init(); C.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k-f', name: 'لجنة 2' }); await sleep(300);
  await C.syncNow(); await C.syncNow();   // الأولى قد تمر بوقت «لم تتصل بعد»
  ok('wrong department key → shown immediately (no masking)', C.state().ok === false && /مفتاح/.test(C.state().error), C.state().error);
  for (const X of [A, B, C]) try { X.stop(); } catch (_) {}
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
