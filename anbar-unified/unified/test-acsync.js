// مزامنة محاضر الاستلام مع النوع الجديد «الاستلام (واقع حال)» (rac): تنتقل بين حاسبتين بالإصدار الجديد،
// ومع حاسبة بإصدار أقدم لا تُرسل إليها ولا تتعطل مزامنة الاستلام في أي طرف (المحاضر الأخرى تنتقل كالمعتاد) — مزامنة حقيقية
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm');
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const NEW = require('./sync'), OLD = process.env.UNI_TEST_OLD_SYNC ? require(process.env.UNI_TEST_OLD_SYNC) : null;
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'acsync-'));
function node(name, create) {
  const dir = path.join(T, name); fs.mkdirSync(path.join(dir, 'ملفات-الأرشيف'), { recursive: true }); const f = id => path.join(dir, id + '.json');
  const store = {}, ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const ctx = { dataDir: () => dir, version: '2.19.29', readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } }, writeData: (id, t) => fs.writeFileSync(f(id), t), stamp: () => '', regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t),
    acAvailable: () => true, acEval: async code => vm.runInNewContext(code, { localStorage: ls, window: {}, JSON, Math, Date, parseInt, Object, String }), applied: () => {}, archDir: () => path.join(dir, 'ملفات-الأرشيف'), archCred: () => null, onState: () => {}, onSynced: () => {} };
  return { ls, store, s: (create || NEW)(ctx) };
}
const put = (n, k, serial, o) => { const cur = JSON.parse(n.ls.getItem(k) || '{}'); cur[serial] = Object.assign({ serial }, o); n.ls.setItem(k, JSON.stringify(cur)); };
const has = (n, k, serial) => !!JSON.parse(n.ls.getItem(k) || '{}')[serial];
const st = n => (n.s.state ? n.s.state() : {});
(async () => {
  let port = 48881;
  const pair = async (srvCreate, cliCreate, tag) => { const p = port++; const A = node('a' + tag, srvCreate), B = node('b' + tag, cliCreate);
    A.s.init(); A.s.setConfig({ mode: 'server', port: p, key: 'k-ac', name: 'القسم' }); B.s.init(); B.s.setConfig({ mode: 'client', server: '127.0.0.1:' + p, key: 'k-ac', name: 'لجنة' });
    await new Promise(r => setTimeout(r, 400)); return { A, B }; };
  { const { A, B } = await pair(NEW, NEW, 'nn');
    put(B, 'rac_records_v1', 'RA-2026-001', { pName: 'واقع حال من اللجنة' }); put(B, 'pac_records_v1', 'PA-2026-001', { pName: 'أولي من اللجنة' }); put(A, 'rac_records_v1', 'RA-2026-002', { pName: 'واقع حال من القسم' });
    await B.s.syncNow(); await B.s.syncNow();
    ok('new ↔ new: «واقع حال» certificates travel both ways (and initial-acceptance ones as before)', has(A, 'rac_records_v1', 'RA-2026-001') && has(B, 'rac_records_v1', 'RA-2026-002') && has(A, 'pac_records_v1', 'PA-2026-001'), JSON.stringify({ A: Object.keys(A.store), B: Object.keys(B.store) }));
    ok('new ↔ new: sync status OK', st(B).ok === true, st(B).error);
    A.s.stop(); B.s.stop(); }
  if (OLD) {
    { const { A, B } = await pair(OLD, NEW, 'on');
      put(B, 'rac_records_v1', 'RA-2026-010', { pName: 'واقع حال' }); put(B, 'pac_records_v1', 'PA-2026-010', { pName: 'أولي' }); put(A, 'fac_records_v1', 'FA-2026-010', { pName: 'نهائي من القسم' });
      await B.s.syncNow(); await B.s.syncNow();
      ok('old department PC ← new committee PC: no error, other certificates still sync, «واقع حال» not sent to the old PC', st(B).ok === true && has(A, 'pac_records_v1', 'PA-2026-010') && has(B, 'fac_records_v1', 'FA-2026-010') && !A.store['rac_records_v1'], JSON.stringify({ err: st(B).error, A: Object.keys(A.store) }));
      A.s.stop(); B.s.stop(); }
    { const { A, B } = await pair(NEW, OLD, 'no');
      put(A, 'rac_records_v1', 'RA-2026-020', { pName: 'واقع حال' }); put(A, 'pac_records_v1', 'PA-2026-020', { pName: 'أولي من القسم' }); put(B, 'pap_records_v1', 'PAP-2026-020', { pName: 'جزئي' });
      await B.s.syncNow(); await B.s.syncNow();
      ok('new department PC → old committee PC: no error, other certificates still sync, «واقع حال» not sent to the old PC', st(B).ok === true && has(B, 'pac_records_v1', 'PA-2026-020') && has(A, 'pap_records_v1', 'PAP-2026-020') && !B.store['rac_records_v1'], JSON.stringify({ err: st(B).error, B: Object.keys(B.store) }));
      A.s.stop(); B.s.stop(); }
  } else console.log('NOTE: UNI_TEST_OLD_SYNC not set — mixed-version checks skipped');
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
