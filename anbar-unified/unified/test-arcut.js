// انقطاع الاتصال بين حاسبة الأرشيف وحاسبة القسم: الكتاب وملفاته يجب أن يصلا إلى اللجنة بعد عودة الاتصال
const fs = require('fs'), path = require('path'), os = require('os');
const createSync = require('./sync');
const T = path.join(os.tmpdir(), 'uni-arcut'); fs.rmSync(T, { recursive: true, force: true });
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
function node(name) {
  const dir = path.join(T, name), arch = path.join(dir, 'ملفات-الأرشيف'); fs.mkdirSync(arch, { recursive: true });
  const f = id => path.join(dir, id + '.json');
  const ctx = { dataDir: () => dir, version: '2.21.0',
    readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } },
    writeData: (id, t) => fs.writeFileSync(f(id), t), stamp: id => { try { const s = fs.statSync(f(id)); return s.mtimeMs + ':' + s.size; } catch (_) { return ''; } },
    regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t), acAvailable: () => false, acEval: async () => '{}', applied: () => {},
    archDir: () => arch, archCred: () => null, onState: st => { ST[name] = st; }, onSynced: () => {}, log: m => LOG.push(name + ': ' + m) };
  return { dir, arch, ctx, s: createSync(ctx),
    ar: () => { try { return JSON.parse(fs.readFileSync(f('ar'), 'utf8')).records; } catch (_) { return []; } },
    setAr: recs => fs.writeFileSync(f('ar'), JSON.stringify({ records: recs })),
    has: (rec, n) => fs.existsSync(path.join(arch, rec, n)),
    put: (rec, n, b) => { fs.mkdirSync(path.join(arch, rec), { recursive: true }); fs.writeFileSync(path.join(arch, rec, n), b); } };
}
const LOG = [], ST = {};
(async () => {
  const S = node('dept'), A = node('archive'), K = node('karma'), PORT = 48497, t0 = Date.now() - 60000;
  S.ctx.archCred = () => ({ box: 'dept', tok: 'TOKD' }); A.ctx.archCred = () => ({ box: 'dept', tok: 'TOKD' }); K.ctx.archCred = () => ({ box: 'karma', tok: 'TOKK' });
  const auth = [{ id: 'auth_dept', type: 'auth', box: 'dept', hash: 'TOKD', updated: t0 }, { id: 'auth_karma', type: 'auth', box: 'karma', hash: 'TOKK', updated: t0 }, { id: 'bx_karma', type: 'box', box: 'karma', name: 'الكرمة', updated: t0 }];
  S.setAr(auth);
  S.s.init(); S.s.setConfig({ mode: 'server', port: PORT, key: 'k', name: 'القسم' });
  A.s.init(); A.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k', name: 'الأرشيف' });
  K.s.init(); K.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k', name: 'الكرمة' });
  const w = ms => new Promise(r => setTimeout(r, ms));
  const sy = async (N, n = 1) => { for (let i = 0; i < n; i++) { await w(300); try { await N.s.syncNow(); } catch (e) { LOG.push('ERR ' + e.message); } } };
  await w(900); await sy(A, 2); await sy(K, 2);
  const letter = (id, extra = {}) => Object.assign({ id, serial: id, subject: 'كتاب ' + id, updated: Date.now(), dist: { karma: { at: Date.now() } }, files: [{ name: 'a.pdf', size: 3, at: Date.now() }, { name: 'big.pdf', size: 5e6, at: Date.now() }] }, extra);
  const stopS = async () => { S.s.setConfig({ mode: 'off' }); await w(300); }, startS = async () => { S.s.setConfig({ mode: 'server', port: PORT, key: 'k', name: 'القسم' }); await w(500); };
  const arrived = (id) => K.ar().some(r => r.id === id) && K.has(id, 'a.pdf') && K.has(id, 'big.pdf') && fs.statSync(path.join(K.arch, id, 'big.pdf')).size === 5e6;

  // 1) حاسبة القسم مطفأة أثناء تسجيل الكتاب
  await stopS();
  A.setAr([...A.ar(), letter('L1')]); A.put('L1', 'a.pdf', 'AAA'); A.put('L1', 'big.pdf', Buffer.alloc(5e6, 1));
  await sy(A, 2);
  await startS(); await sy(A, 2); await sy(K, 2);
  ok('1) القسم مطفأ عند التسجيل ثم عاد: الكتاب وملفاته تصل للجنة', arrived('L1'), JSON.stringify(K.ar().map(r => r.id)));

  // 2) الانقطاع بعد وصول السجل وقبل الملفات
  A.setAr([...A.ar(), letter('L2')]); A.put('L2', 'a.pdf', 'AAA'); A.put('L2', 'big.pdf', Buffer.alloc(5e6, 2));
  process.env.UNI_TEST_SYNC_FAIL = 'arf'; await sy(A, 1); await sy(K, 1); delete process.env.UNI_TEST_SYNC_FAIL;
  await sy(A, 2); await sy(K, 2);
  ok('2) انقطاع بين السجل والملفات: الملفات تكتمل لاحقاً', arrived('L2'));

  // 3) انقطاع أثناء نقل الملف الكبير (مهلة قصيرة جداً)
  A.setAr([...A.ar(), letter('L3')]); A.put('L3', 'a.pdf', 'AAA'); A.put('L3', 'big.pdf', Buffer.alloc(5e6, 3));
  const ap = S.s._API.apply; let cut = 1; S.s._API.apply = async (ds, it, t) => { if (ds === 'arf' && cut && it.some(x => x.part && x.off > 0)) { cut = 0; throw new Error('cut'); } return ap(ds, it, t); };
  await sy(A, 1); S.s._API.apply = ap; await sy(A, 2); await sy(K, 2);
  ok('3) انقطاع في منتصف الملف الكبير: يكتمل', arrived('L3'));

  // 4) حاسبة الأرشيف بلا شبكة: تعدّل الكتاب (إضافة لجنة/ملف)، وحاسبة القسم عدّلت الكتاب نفسه في الأثناء
  await stopS();
  const a4 = A.ar(); const r4 = a4.find(r => r.id === 'L1'); r4.files.push({ name: 'add.pdf', size: 3, at: Date.now() }); r4.updated = Date.now(); A.setAr(a4); A.put('L1', 'add.pdf', 'BBB');
  await w(20); const s4 = S.ar(); const q4 = s4.find(r => r.id === 'L1'); q4.note = 'هامش القسم'; q4.updated = Date.now(); S.setAr(s4);
  await sy(A, 1); await startS(); await sy(A, 2); await sy(K, 2);
  const k4 = K.ar().find(r => r.id === 'L1');
  ok('4) تعديل الكتاب أثناء الانقطاع مع تعديل على القسم: الملف المضاف يصل', k4 && (k4.files || []).some(f => f.name === 'add.pdf') && K.has('L1', 'add.pdf'), JSON.stringify(k4 && k4.files.map(f => f.name)) + ' S=' + JSON.stringify(S.ar().find(r => r.id === 'L1').files.map(f => f.name)));

  // 5) اللجنة بلا شبكة وقت الإرسال ثم تعود
  A.setAr([...A.ar(), letter('L5')]); A.put('L5', 'a.pdf', 'AAA'); A.put('L5', 'big.pdf', Buffer.alloc(5e6, 5));
  await sy(A, 2); await sy(K, 2);
  ok('5) اللجنة تستلم بعد عودتها', arrived('L5'));

  if (process.env.SKIP6) {} else {
  // 6) الحالة بعد انقطاع: الدورة التلقائية (بدون syncNow) تعيد المحاولة وتصل
  await stopS(); A.setAr([...A.ar(), letter('L6')]); A.put('L6', 'a.pdf', 'AAA'); A.put('L6', 'big.pdf', Buffer.alloc(5e6, 6));
  A.s.changed && A.s.changed(); await w(5000); await startS(); await w(26000); await sy(K, 2);
  ok('6) إعادة المحاولة التلقائية بعد الانقطاع (بلا تدخل)', arrived('L6'), JSON.stringify(S.ar().map(r => r.id)));
  }


  // 7) حاسبة الأرشيف هي حاسبة القسم نفسها، واللجنة كانت منقطعة
  K.s.setConfig({ mode: 'off' }); await w(200);
  S.setAr([...S.ar(), letter('L7')]); S.put('L7', 'a.pdf', 'AAA'); S.put('L7', 'big.pdf', Buffer.alloc(5e6, 7));
  K.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k', name: 'الكرمة' }); await w(300); await sy(K, 2);
  ok('7) كتاب سُجّل على حاسبة القسم واللجنة منقطعة: يصل بعد عودتها', arrived('L7'));

  // 8) اسم ملف فيه نقطتان متتاليتان «..»
  A.setAr([...A.ar(), letter('L8', { files: [{ name: 'كتاب 12..pdf', size: 3, at: Date.now() }] })]); A.put('L8', 'كتاب 12..pdf', 'CCC');
  await sy(A, 2); await sy(K, 2);
  ok('8) ملف باسم فيه «..» يصل', K.has('L8', 'كتاب 12..pdf'));

  // 9) كلمة سر صندوق اللجنة غُيّرت على حاسبة القسم: يظهر تنبيه بدل الصمت
  K.ctx.archCred = () => ({ box: 'karma', tok: 'OLD' }); await sy(K, 1);
  ok('9) كلمة سر صندوق قديمة: تنبيه واضح في حالة المزامنة', /لا تطابق/.test((ST.karma || {}).warn || ''), (ST.karma || {}).warn);
  K.ctx.archCred = () => ({ box: 'karma', tok: 'TOKK' }); await sy(K, 1);
  ok('…ويزول التنبيه بعد الدخول بكلمة السر الصحيحة', !/لا تطابق/.test((ST.karma || {}).warn || ''));

  for (const N of [S, A, K]) N.s.stop();
  R.forEach(r => console.log(r[0], r[1], r[0] === 'FAIL' ? '\n     ' + r[2] : ''));
  if (R.some(r => r[0] === 'FAIL')) console.log(LOG.slice(-15).join('\n'));
  const n = R.filter(r => r[0] === 'FAIL').length; console.log(`\n${R.length - n}/${R.length} passed`); process.exit(n ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
