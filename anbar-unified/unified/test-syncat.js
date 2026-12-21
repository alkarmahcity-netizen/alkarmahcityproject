// الحضور والدوام على الشبكة الداخلية: حاسبة القسم (خادم) + حاسبتان للجنة نفسها (عميلان)، مع انقطاع الاتصال ثم عودته
const fs = require('fs'), path = require('path'), os = require('os');
const createSync = require('./sync'); const A = require('./attendance');
const T = path.join(os.tmpdir(), 'uni-syncat'); fs.rmSync(T, { recursive: true, force: true });
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
function node(name) {
  const dir = path.join(T, name); fs.mkdirSync(path.join(dir, 'ملفات-الأرشيف'), { recursive: true }); const f = id => path.join(dir, id + '.json');
  let s = null;
  const ctx = { dataDir: () => dir, version: '2.21.0', readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } },
    writeData: (id, t) => fs.writeFileSync(f(id), t), stamp: id => { try { const x = fs.statSync(f(id)); return x.mtimeMs + ':' + x.size; } catch (_) { return ''; } },
    regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t), acAvailable: () => false, acEval: async () => '{}', applied: () => {},
    archDir: () => path.join(dir, 'ملفات-الأرشيف'), archCred: () => null, onState: () => {}, onSynced: () => {} };
  s = createSync(ctx);
  const st = A.createStore({ read: () => ctx.readData('at'), write: t => { fs.writeFileSync(f('at'), t); s.changed(); } });
  return { f, s, st };
}
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const PORT = 48495; const D = node('dept'), B1 = node('salaf1'), B2 = node('salaf2');
  D.s.init(); D.s.setConfig({ mode: 'server', port: PORT, key: 'k-at', name: 'القسم' });
  for (const B of [B1, B2]) { B.s.init(); B.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k-at', name: 'السلف' }); }
  await wait(500);
  const cid = D.st.list().find(c => c.name === 'لجنة تدقيق السلف').id;
  D.st.setCom(cid, { user: 'salaf', pw: 'pass-123' });
  await B1.s.syncNow(); await B2.s.syncNow();
  ok('the committee account reaches both committee PCs over the LAN (login works there)', B1.st.login('salaf', 'pass-123') === cid && B2.st.login('salaf', 'pass-123') === cid);
  ok('no duplicate committees after sync (same default ids everywhere)', B1.st.list().length === 17 && D.st.list().length === 17, B1.st.list().length);
  B1.st.setStaff(cid, [{ id: 'e1', name: 'منتسبة أ' }, { id: 'e2', name: 'منتسبة ب' }, { id: 'e3', name: 'منتسب ج' }]);
  await B1.s.syncNow(); await B2.s.syncNow();
  const DAY = '2026-12-14';
  B1.st.setDay(cid, DAY, { e1: 'p' }); await new Promise(r => setTimeout(r, 5)); B2.st.setDay(cid, DAY, { e2: 'p' });   // حاسبتان سجّلتا منتسبين مختلفين لليوم نفسه
  await B1.s.syncNow(); await B2.s.syncNow(); await B1.s.syncNow(); await B2.s.syncNow();
  const dd = D.st.one(cid).days[DAY] || {}, d1 = B1.st.one(cid).days[DAY] || {}, d2 = B2.st.one(cid).days[DAY] || {};
  ok('the same day marked on two PCs of one committee is merged (nobody lost) on the department PC and both PCs', dd.e1 && dd.e2 && d1.e1 && d1.e2 && d2.e1 && d2.e2, JSON.stringify({ dd, d1, d2 }));
  const rq = B1.st.request(cid, { type: 'd', emp: 'e3', from: DAY, reason: 'كشف موقعي', place: 'الرمادي' });
  await B1.s.syncNow();
  ok('a duty request reaches the department PC', !!(D.st.one(cid).reqs[rq.id]) && D.st.one(cid).days[DAY].e3.s === 'd');
  D.st.decide(cid, rq.id, true, 'يُعتمد', 'مدير القسم'); await B2.s.syncNow();
  ok('the manager decision reaches the other committee PC', (B2.st.one(cid).dec[rq.id] || {}).ok === true);
  // انقطاع الاتصال: حاسبة القسم متوقفة، اللجنة تسجّل، ثم يعود الاتصال
  D.s.stop(); await wait(300);
  B1.st.setDay(cid, '2026-12-15', { e1: 'a', e2: 'p' });
  const lv = B1.st.request(cid, { type: 'l', emp: 'e3', from: '2026-12-15', to: '2026-12-16', kind: 'اعتيادية' });
  // تقطّع عابر واحد لا يُظهر «غير متصل» (بالتصميم) — الانقطاع الثابت يظهر من المحاولة الثانية
  await B1.s.syncNow().catch(() => {}); await B1.s.syncNow().catch(() => {}); const off = B1.s.state();
  ok('while the department PC is unreachable: the committee keeps working and sees «not connected»', off.ok === false && !!B1.st.one(cid).reqs[lv.id], JSON.stringify({ ok: off.ok, error: off.error }));
  D.s.init(); D.s.setConfig({ mode: 'server', port: PORT, key: 'k-at', name: 'القسم' }); await wait(500);
  await B1.s.syncNow(); const on = B1.s.state();
  const D15 = D.st.one(cid).days['2026-12-15'] || {};
  ok('when the connection returns, what was entered offline arrives (attendance + leave request)', on.ok && D15.e1 && D15.e1.s === 'a' && !!D.st.one(cid).reqs[lv.id], JSON.stringify({ ok: on.ok, err: on.error, D15 }));
  [D, B1, B2].forEach(x => x.s.stop && x.s.stop());
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
