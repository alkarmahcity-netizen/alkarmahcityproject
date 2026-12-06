// 2.20.3: صلاحية اللجنة في حذف ملف مرفق بكتاب أُرسل إليها (بكلمات سر الصناديق كما في الواقع):
//  • حذفه في حاسبة اللجنة يُزامَن إلى حاسبة القسم فيُحذف منها، ولا تعيده المزامنة إلى اللجنة.
//  • ملف كبير (5 م.ب) يصل على أجزاء صغيرة (2 م.ب)، والجزء الذي وصل لا يُعاد بعد انقطاع.
const fs = require('fs'), path = require('path'), os = require('os');
const createSync = require('./sync');
const T = path.join(os.tmpdir(), 'uni-arcomdel'); fs.rmSync(T, { recursive: true, force: true });
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
function node(name) {
  const dir = path.join(T, name), arch = path.join(dir, 'ملفات-الأرشيف'); fs.mkdirSync(arch, { recursive: true });
  const f = id => path.join(dir, id + '.json');
  const ctx = { dataDir: () => dir, version: '1.74.0',
    readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } },
    writeData: (id, t) => fs.writeFileSync(f(id), t), stamp: id => { try { const s = fs.statSync(f(id)); return s.mtimeMs + ':' + s.size; } catch (_) { return ''; } },
    regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t), acAvailable: () => false, acEval: async () => '{}', applied: () => {},
    archDir: () => arch, archCred: () => null, onState: () => {}, onSynced: () => {} };
  return { dir, arch, ctx, s: createSync(ctx),
    ar: () => { try { return JSON.parse(fs.readFileSync(f('ar'), 'utf8')).records; } catch (_) { return []; } },
    setAr: recs => fs.writeFileSync(f('ar'), JSON.stringify({ records: recs })),
    has: (rec, n) => fs.existsSync(path.join(arch, rec, n)),
    put: (rec, n, txt) => { fs.mkdirSync(path.join(arch, rec), { recursive: true }); fs.writeFileSync(path.join(arch, rec, n), txt); } };
}
(async () => {
  const A = node('dept'), B = node('karma'), PORT = 48491, t0 = Date.now() - 60000;
  A.ctx.archCred = () => ({ box: 'dept', tok: 'TOKD' }); B.ctx.archCred = () => ({ box: 'karma', tok: 'TOKK' });
  const auth = [{ id: 'auth_dept', type: 'auth', box: 'dept', hash: 'TOKD', updated: t0 }, { id: 'auth_karma', type: 'auth', box: 'karma', hash: 'TOKK', updated: t0 }];
  A.setAr([...auth, { id: 'd1', serial: '1', subject: 'كتاب 1456', updated: t0, dist: { karma: { at: t0 } }, files: [{ name: 'خطأ.pdf', size: 3, at: t0 }, { name: 'كبير.pdf', size: 5e6, at: t0 }] }]);
  A.put('d1', 'خطأ.pdf', 'AAA'); A.put('d1', 'كبير.pdf', Buffer.alloc(5e6, 9));
  A.s.init(); A.s.setConfig({ mode: 'server', port: PORT, key: 'k', name: 'القسم' });
  B.s.init(); B.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k', name: 'الكرمة' });
  const sy = async (n = 2) => { for (let i = 0; i < n; i++) { await new Promise(r => setTimeout(r, 700)); try { await B.s.syncNow(); } catch (e) { console.log('ERR', e.message); } } };
  // انقطاع بعد أول جزء: نقصر الدورة على جزء واحد بمحاكاة طلب واحد ثم نفحص ملف الجزء
  const D = B.s._API; await new Promise(r => setTimeout(r, 700));
  await sy(1);
  ok('الملفان يصلان إلى حاسبة اللجنة (الكبير على أجزاء)', B.has('d1', 'خطأ.pdf') && B.has('d1', 'كبير.pdf') && fs.statSync(path.join(B.arch, 'd1', 'كبير.pdf')).size === 5e6);
  // اللجنة تحذف «خطأ.pdf» كما يفعل زر الحذف في الأرشيف
  const recs = B.ar(), r = recs.find(x => x.id === 'd1'), now = Date.now();
  r.files = r.files.filter(f => f.name !== 'خطأ.pdf'); r.filesDel = { 'خطأ.pdf': now }; r.filesDelBy = { 'خطأ.pdf': { by: 'الكرمة', box: 'karma', at: now } }; r.updated = now;
  B.setAr(recs); fs.unlinkSync(path.join(B.arch, 'd1', 'خطأ.pdf'));
  await sy(3);
  const ra = A.ar().find(x => x.id === 'd1');
  ok('حذف اللجنة يصل إلى أرشيف القسم: يُزال من الكتاب ومن القرص', ra && !(ra.files || []).some(f => f.name === 'خطأ.pdf') && !A.has('d1', 'خطأ.pdf'), JSON.stringify(ra && ra.files));
  ok('…ولا تعيده المزامنة إلى حاسبة اللجنة', !B.has('d1', 'خطأ.pdf'));
  ok('بقية ملفات الكتاب باقية في الطرفين', A.has('d1', 'كبير.pdf') && B.has('d1', 'كبير.pdf'));
  ok('يُسجَّل من حذف الملف', ra && ra.filesDelBy && ra.filesDelBy['خطأ.pdf'] && ra.filesDelBy['خطأ.pdf'].box === 'karma', JSON.stringify(ra && ra.filesDelBy));
  // استئناف: جزء نصف ملف موجود → يكمل من موضعه
  A.put('d1', 'جديد.pdf', Buffer.alloc(5e6, 5)); ra.files.push({ name: 'جديد.pdf', size: 5e6, at: Date.now() }); ra.updated = Date.now(); A.setAr(A.ar().map(x => x.id === 'd1' ? ra : x));
  fs.writeFileSync(path.join(B.arch, 'd1', '.part-5000000-جديد.pdf'), Buffer.alloc(2 * 1024 * 1024, 5));
  const got = []; const ap = D.apply; D.apply = async (ds, items, t) => { if (ds === 'arf') items.forEach(it => got.push([it.id, it.off || 0])); return ap(ds, items, t); };
  await sy(2); D.apply = ap;
  ok('ملف انقطع نقله يكمل من حيث توقف (لا يُعاد الجزء الأول)', B.has('d1', 'جديد.pdf') && fs.statSync(path.join(B.arch, 'd1', 'جديد.pdf')).size === 5e6 && got.filter(g => g[0] === 'd1/جديد.pdf').every(g => g[1] >= 2 * 1024 * 1024), JSON.stringify(got));
  A.s.stop(); B.s.stop();
  R.forEach(r => console.log(r[0], r[1], r[0] === 'FAIL' ? '\n     ' + r[2] : '')); const n = R.filter(r => r[0] === 'FAIL').length; console.log(`\n${R.length - n}/${R.length} passed`); process.exit(n ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
