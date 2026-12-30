// 2.40.2 — القناة الاحتياطية (الانترنت): مرفق أرشيف تعذّر نقله مرة يُعاد في الدورة التالية ولا يُفقد.
// كان: يصل الكتاب إلى اللجنة ويظهر مرفقه في القائمة، لكن الملف نفسه لا يصل أبداً («يصل ولا يُفتح») لأن ملف الصندوق يُعلَّم مستلماً
// رغم فشل تنزيل المرفق؛ وكذلك رفع حاسبة القسم أو اللجنة لمرفق فشل مرة كان يُتجاوز نهائياً.
process.env.UNI_RELAY_MS = '300'; process.env.UNI_RELAY_PUB_MS = '200'; process.env.UNI_RELAY_AFTER = '1';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const createSync = require('./sync');
const T = path.join(os.tmpdir(), 'uni-relayretry'); fs.rmSync(T, { recursive: true, force: true });
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const DRV = new Map(); let seq = 0; const FAIL = { get: {}, put: {} };   // FAIL.get['bf-'] = عدد مرات الفشل المتبقية لتنزيل مرفقات بهذا البادئ
const pre = n => String(n).slice(0, 3);
const fake = { rlFolder: async () => 'FOLDER000001',
  rlList: async () => [...DRV.entries()].map(([id, f]) => ({ id, name: f.name, modified: f.m, size: f.b.length })),
  rlPut: async (name, b, id) => { if (FAIL.put[pre(name)] > 0) { FAIL.put[pre(name)]--; throw new Error('upload timeout (test)'); } id = id || ('ID' + String(++seq).padStart(10, '0')); DRV.set(id, { name, b: Buffer.from(b), m: Date.now() + seq }); return id; },
  rlGet: async id => { const f = DRV.get(id); if (!f) { const e = new Error('gone'); e.gone = true; throw e; } if (FAIL.get[pre(f.name)] > 0) { FAIL.get[pre(f.name)]--; throw new Error('download timeout (test)'); } return f.b; },
  rlDel: async id => { DRV.delete(id); return true; } };
const LOG = [];
function node(name, box, tok) {
  const dir = path.join(T, name), arch = path.join(dir, 'ملفات-الأرشيف'); fs.mkdirSync(arch, { recursive: true });
  const f = id => path.join(dir, id + '.json');
  const ctx = { dataDir: () => dir, version: '2.40.2',
    readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } },
    writeData: (id, t) => fs.writeFileSync(f(id), t), stamp: id => { try { const s = fs.statSync(f(id)); return s.mtimeMs + ':' + s.size; } catch (_) { return ''; } }, regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t),
    acAvailable: () => false, acEval: async () => '{}', applied: () => {}, archDir: () => arch, archCred: () => ({ box, tok }),
    onState: () => {}, onSynced: () => {}, relayDrive: () => fake, log: m => LOG.push(name + ': ' + m) };
  return { dir, arch, s: createSync(ctx),
    get: ds => { try { return JSON.parse(fs.readFileSync(f(ds), 'utf8')).records || []; } catch (_) { return []; } },
    set: (ds, recs) => fs.writeFileSync(f(ds), JSON.stringify({ records: recs })),
    hash: (rec, n) => { try { return crypto.createHash('sha256').update(fs.readFileSync(path.join(arch, rec, n))).digest('hex'); } catch (_) { return ''; } },
    put: (rec, n, b) => { fs.mkdirSync(path.join(arch, rec), { recursive: true }); fs.writeFileSync(path.join(arch, rec, n), b); } };
}
const w = ms => new Promise(r => setTimeout(r, ms));
const H = b => crypto.createHash('sha256').update(b).digest('hex');
(async () => {
  const PORT = 48541, t0 = Date.now() - 60000;
  const S = node('dept', 'dept', 'TOKD'), K = node('karma', 'karma', 'TOKK');
  S.set('ar', [{ id: 'auth_dept', type: 'auth', box: 'dept', hash: 'TOKD', updated: t0 }, { id: 'auth_karma', type: 'auth', box: 'karma', hash: 'TOKK', updated: t0 }]);
  S.s.init(); S.s.setConfig({ mode: 'server', port: PORT, key: 'k', name: 'القسم' });
  await w(4600);
  K.s.init(); K.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k', name: 'الكرمة' }); await w(600); try { await K.s.syncNow(); } catch (_) {}
  K.s.setConfig({ mode: 'client', server: '127.0.0.1:' + (PORT + 7), key: 'k', name: 'الكرمة' });   // الشبكة الداخلية منقطعة، الانترنت متاح
  const tick = async n => { for (let i = 0; i < n; i++) { try { await K.s.syncNow(); } catch (_) {} await w(450); } };
  const letter = (id, files) => { const now = Date.now(); return { id, serial: id, subject: 'كتاب ' + id, updated: now, dist: { karma: { at: now } }, files: files.map(([n, b]) => ({ name: n, size: b.length, at: now })) }; };

  // ١) تنزيل المرفق في اللجنة يفشل مرتين: الكتاب يصل، ثم الملف يكتمل في الدورات التالية بمحتواه الصحيح
  const b1 = crypto.randomBytes(300000); FAIL.get['bf-'] = 2;
  S.set('ar', [...S.get('ar'), letter('D1', [['مخطط الموقع.pdf', b1]])]); S.put('D1', 'مخطط الموقع.pdf', b1);
  await tick(3);
  const recFirst = K.get('ar').some(r => r.id === 'D1');
  await tick(6);
  ok('١) فشل تنزيل المرفق مرتين: الكتاب يصل، ثم يُعاد التنزيل ويصل الملف بمحتواه الصحيح', recFirst && K.hash('D1', 'مخطط الموقع.pdf') === H(b1), 'rec=' + recFirst + ' fileOk=' + (K.hash('D1', 'مخطط الموقع.pdf') === H(b1)) + ' | ' + LOG.filter(l => /تنزيل مرفق/.test(l)).slice(-2).join(' / '));

  // ٢) رفع حاسبة القسم للمرفق يفشل مرة: يُعاد النشر في الدورة التالية فيصل
  const b2 = crypto.randomBytes(200000); FAIL.put['bf-'] = 1;
  S.set('ar', [...S.get('ar'), letter('D2', [['كتاب الإحالة.pdf', b2]])]); S.put('D2', 'كتاب الإحالة.pdf', b2);
  await tick(10);
  ok('٢) فشل رفع المرفق من حاسبة القسم مرة: يُعاد النشر ويصل الملف للجنة', K.hash('D2', 'كتاب الإحالة.pdf') === H(b2), LOG.filter(l => /رفع مرفق/.test(l)).slice(-2).join(' / '));

  // ٣) رفع اللجنة لمرفقها يفشل مرة: يُعاد في الدورة التالية فيصل إلى حاسبة القسم
  const b3 = crypto.randomBytes(150000); FAIL.put['bu-'] = 1;
  const kr = K.get('ar'), d1 = kr.find(r => r.id === 'D1'); d1.files.push({ name: 'رد اللجنة.pdf', size: b3.length, at: Date.now() }); d1.updated = Date.now(); K.set('ar', kr); K.put('D1', 'رد اللجنة.pdf', b3);
  await tick(10);
  ok('٣) فشل رفع مرفق اللجنة مرة: يُعاد ويصل إلى حاسبة القسم بمحتواه الصحيح', S.hash('D1', 'رد اللجنة.pdf') === H(b3), LOG.filter(l => /رفع مرفق/.test(l)).slice(-2).join(' / '));

  // ٤) مرفق تالف/محذوف نهائياً من Drive لا يُعاد تنزيله بلا نهاية (حد المحاولات) ولا يوقف بقية المرفقات
  const b4 = crypto.randomBytes(1000), b5 = crypto.randomBytes(1000); FAIL.get['bf-'] = 1e9;
  S.set('ar', [...S.get('ar'), letter('D4', [['تالف.pdf', b4]])]); S.put('D4', 'تالف.pdf', b4);
  await tick(12); const tries = LOG.filter(l => /تنزيل مرفق «تالف\.pdf»/.test(l)).length; FAIL.get['bf-'] = 0;
  S.set('ar', [...S.get('ar'), letter('D5', [['سليم.pdf', b5]])]); S.put('D5', 'سليم.pdf', b5); await tick(6);
  ok('٤) مرفق لا يُنزَّل أبداً: محاولات محدودة (لا تكرار بلا نهاية) والمرفقات الأخرى تصل', tries >= 1 && tries <= 7 && K.hash('D5', 'سليم.pdf') === H(b5), 'tries=' + tries);

  for (const N of [S, K]) N.s.setConfig({ mode: 'off' }); await w(300);
  for (const [s, n, d] of R) console.log(s, n, d ? '— ' + d : '');
  const f = R.filter(r => r[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
