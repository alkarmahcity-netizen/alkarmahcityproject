// مزامنة برنامج «مشاريع التنفيذ أمانة» المستقل مع حاسبة القسم (البرنامج الموحد خادماً):
// السجلات تصل الخادم وحاسبة أمانة أخرى، والحذف ينتقل، وخادم بإصدار أقدم يعطي رسالة واضحة
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const createSync = require('./sync');
const T = path.join(os.tmpdir(), 'uni-amsync'); fs.rmSync(T, { recursive: true, force: true });
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
function node(name, sets) {
  const dir = path.join(T, name); fs.mkdirSync(dir, { recursive: true }); const f = id => path.join(dir, id + '.json');
  const ctx = { dataDir: () => dir, version: sets ? '1.8.0' : '2.21.2', sets, readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } },
    writeData: (id, t) => fs.writeFileSync(f(id), t), stamp: id => { try { const s = fs.statSync(f(id)); return s.mtimeMs + ':' + s.size; } catch (_) { return ''; } },
    regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t), acAvailable: () => false, acEval: async () => '{}', applied: () => {},
    onState: () => {}, onSynced: () => {} };
  return { f, s: createSync(ctx), read: id => { try { return JSON.parse(fs.readFileSync(f(id), 'utf8')).records || []; } catch (_) { return []; } } };
}
(async () => {
  const PORT = 48493, t0 = Date.now() - 60000;
  const U = node('dept'), A = node('amana1', ['am', 'aml']), B = node('amana2', ['am', 'aml']);
  fs.writeFileSync(U.f('co'), JSON.stringify({ records: [{ id: 'c1', updated: t0, name: 'عقد' }] }));
  fs.writeFileSync(A.f('am'), JSON.stringify({ records: [{ id: 'p1', type: 'p', updated: t0, name: 'مشروع أمانة 1' }, { id: 'p2', type: 'p', updated: t0, name: 'مشروع أمانة 2' }] }));
  fs.writeFileSync(A.f('aml'), JSON.stringify({ records: [{ id: 'l1', updated: t0, subject: 'أمر إداري' }] }));
  U.s.init(); U.s.setConfig({ mode: 'server', port: PORT, key: 'k-am', name: 'القسم' });
  A.s.init(); A.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k-am', name: 'أمانة 1' });
  B.s.init(); B.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k-am', name: 'أمانة 2' });
  await new Promise(r => setTimeout(r, 600));
  await A.s.syncNow(); const sa = A.s.state();
  ok('Amana client syncs with the unified server without error', sa.ok && !sa.error, JSON.stringify({ ok: sa.ok, error: sa.error }));
  ok('Amana projects and letters reach the department computer', U.read('am').length === 2 && U.read('aml').length === 1);
  await B.s.syncNow();
  ok('they reach a second Amana computer', B.read('am').length === 2 && B.read('aml').length === 1);
  ok('the Amana program does not pull the unified systems’ data (contracts etc.)', !fs.existsSync(A.f('co')) && !fs.existsSync(B.f('co')));
  /* تعديل في الحاسبة الثانية وحذف في الأولى */
  const bl = B.read('am'); bl.find(r => r.id === 'p1').name = 'معدّل'; bl.find(r => r.id === 'p1').updated = Date.now(); fs.writeFileSync(B.f('am'), JSON.stringify({ records: bl }));
  await B.s.syncNow(); await A.s.syncNow();
  ok('an edit on one Amana computer reaches the other', (A.read('am').find(r => r.id === 'p1') || {}).name === 'معدّل');
  const al = A.read('am').filter(r => r.id !== 'p2'); fs.writeFileSync(A.f('am'), JSON.stringify({ records: al })); A.s.tomb('am', 'p2', Date.now()); A.s.changed();
  await A.s.syncNow(); await B.s.syncNow();
  ok('a deletion reaches the department and the other Amana computer', !U.read('am').some(r => r.id === 'p2') && !B.read('am').some(r => r.id === 'p2'));
  A.s.stop && A.s.stop(); B.s.stop && B.s.stop(); U.s.stop && U.s.stop();
  /* حاسبة القسم ببرنامج موحد أقدم لا يعرف «am» */
  const P2 = 48494; const srv = http.createServer((q, s) => { let b = ''; q.on('data', c => b += c); q.on('end', () => { const J = (c, o) => { s.writeHead(c, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(o)); };
    if (q.url === '/sync/ping') return J(200, { ok: true, time: Date.now(), name: 'قديم', sets: ['co', 'du', 'zc'] }); return J(404, { error: 'nf' }); }); });
  await new Promise(r => srv.listen(P2, '127.0.0.1', r));
  const C = node('amana3', ['am', 'aml']); C.s.init(); C.s.setConfig({ mode: 'client', server: '127.0.0.1:' + P2, key: 'k-am', name: 'أمانة 3' });
  await new Promise(r => setTimeout(r, 300)); await C.s.syncNow(); const s3 = C.s.state();
  ok('an older unified server gives a clear «update to 2.21.2» message', s3.ok === false && /2\.21\.2/.test(s3.error || ''), s3.error);
  C.s.stop && C.s.stop(); srv.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
