// القناة الاحتياطية عبر الانترنت: حاسبة لجنة لا تصل إلى حاسبة القسم عبر الشبكة الداخلية تتبادل عبر Drive (هنا Drive وهمي في الذاكرة)
process.env.UNI_RELAY_MS = '300'; process.env.UNI_RELAY_PUB_MS = '200'; process.env.UNI_RELAY_AFTER = '1';
const fs = require('fs'), path = require('path'), os = require('os');
const createSync = require('./sync');
const T = path.join(os.tmpdir(), 'uni-relay'); fs.rmSync(T, { recursive: true, force: true });
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
/* Drive وهمي: مجلد واحد، ملفات بمعرّفات */
const DRV = new Map(); let seq = 0, calls = 0, down = false;
const fake = { rlFolder: async () => 'FOLDER000001',
  rlList: async p => { calls++; if (down) throw new Error('offline'); return [...DRV.entries()].map(([id, f]) => ({ id, name: f.name, modified: f.m, size: f.b.length })); },
  rlPut: async (name, b, id) => { calls++; if (down) throw new Error('offline'); id = id || ('ID' + String(++seq).padStart(10, '0')); DRV.set(id, { name, b: Buffer.from(b), m: Date.now() + seq }); return id; },
  rlGet: async id => { calls++; if (down) throw new Error('offline'); const f = DRV.get(id); if (!f) { const e = new Error('gone'); e.gone = true; throw e; } return f.b; },
  rlDel: async id => { DRV.delete(id); return true; } };
function node(name, box, tok) {
  const dir = path.join(T, name), arch = path.join(dir, 'ملفات-الأرشيف'); fs.mkdirSync(arch, { recursive: true });
  const f = id => path.join(dir, id + '.json'); const applied = [];
  const ctx = { dataDir: () => dir, version: '2.21.1',
    readData: id => { try { return fs.readFileSync(f(id), 'utf8'); } catch (_) { return null; } },
    writeData: (id, t) => fs.writeFileSync(f(id), t), stamp: () => '', regFile: () => f('reg'), writeReg: t => fs.writeFileSync(f('reg'), t),
    acAvailable: () => false, acEval: async () => '{}', applied: ds => applied.push(ds), archDir: () => arch, archCred: () => ({ box, tok }),
    onState: st => { N.st = st; }, onSynced: () => {}, relayDrive: () => fake, log: m => LOG.push(name + ': ' + m) };
  const N = { dir, arch, ctx, applied, s: createSync(ctx),
    get: ds => { try { return JSON.parse(fs.readFileSync(f(ds), 'utf8')).records || []; } catch (_) { return []; } },
    set: (ds, recs) => fs.writeFileSync(f(ds), JSON.stringify({ records: recs })),
    has: (rec, n) => fs.existsSync(path.join(arch, rec, n)),
    put: (rec, n, b) => { fs.mkdirSync(path.join(arch, rec), { recursive: true }); fs.writeFileSync(path.join(arch, rec, n), b); } };
  return N;
}
const LOG = [];
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const PORT = 48531, t0 = Date.now() - 60000;
  const S = node('dept', 'dept', 'TOKD'), K = node('karma', 'karma', 'TOKK'), O = node('other', 'other', 'TOKO');
  S.set('ar', [{ id: 'auth_dept', type: 'auth', box: 'dept', hash: 'TOKD', updated: t0 }, { id: 'auth_karma', type: 'auth', box: 'karma', hash: 'TOKK', updated: t0 }, { id: 'auth_other', type: 'auth', box: 'other', hash: 'TOKO', updated: t0 }]);
  S.s.init(); S.s.setConfig({ mode: 'server', port: PORT, key: 'k', name: 'القسم' });
  await w(4600);   // أول دورة للقناة على حاسبة القسم
  for (const N of [K, O]) { N.s.init(); N.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k', name: N === K ? 'الكرمة' : 'أخرى' }); }
  await w(600); for (const N of [K, O]) { try { await N.s.syncNow(); } catch (_) {} }
  ok('حاسبة القسم تعلن مجلد القناة، واللجنة تحفظه بعد اتصال الشبكة', K.s._relay.folder() === 'FOLDER000001', K.s._relay.folder());
  // انقطاع الشبكة الداخلية عن حاسبة اللجنة (عنوان لا يجيب) — الانترنت متاح
  K.s.setConfig({ mode: 'client', server: '127.0.0.1:' + (PORT + 7), key: 'k', name: 'الكرمة' });
  const now = Date.now();
  S.set('ar', [...S.get('ar'), { id: 'L1', serial: '701', subject: 'كتاب سري للكرمة', updated: now, dist: { karma: { at: now } }, files: [{ name: 'k.pdf', size: 4, at: now }] },
    { id: 'L2', serial: '702', subject: 'كتاب لجنة أخرى', updated: now, dist: { other: { at: now } }, files: [{ name: 'o.pdf', size: 4, at: now }] }]);
  S.put('L1', 'k.pdf', 'KKKK'); S.put('L2', 'o.pdf', 'OOOO');
  K.set('at', [{ id: 'stf:c05:e1', t: 'stf', cid: 'c05', name: 'منتسب تجريبي', updated: Date.now() }]);
  const tick = async (n) => { for (let i = 0; i < n; i++) { try { await K.s.syncNow(); } catch (_) {} await w(450); } };
  await tick(6);
  ok('الكتاب الموزّع إلى اللجنة يصل عبر الانترنت مع مرفقه', K.get('ar').some(r => r.id === 'L1') && K.has('L1', 'k.pdf'), JSON.stringify(K.get('ar').map(r => r.id)) + ' | ' + LOG.slice(-3).join(' / '));
  ok('كتاب لجنة أخرى لا يصل إلى هذه اللجنة', !K.get('ar').some(r => r.id === 'L2') && !K.has('L2', 'o.pdf'));
  ok('إدخال اللجنة (الحضور) يصل إلى حاسبة القسم عبر الانترنت', S.get('at').some(r => r.id === 'stf:c05:e1'), JSON.stringify(S.get('at')));
  // اللجنة ترفق ملفاً بالكتاب وتعلّم الاستلام أثناء الانقطاع
  const kr = K.get('ar'), l1 = kr.find(r => r.id === 'L1'); l1.dist.karma.recvAt = Date.now(); l1.files.push({ name: 'رد اللجنة.pdf', size: 3, at: Date.now() }); l1.updated = Date.now(); K.set('ar', kr); K.put('L1', 'رد اللجنة.pdf', 'RRR');
  await tick(6);
  const s1 = S.get('ar').find(r => r.id === 'L1');
  ok('استلام اللجنة ومرفقها يصلان إلى حاسبة القسم', s1 && s1.dist.karma.recvAt && S.has('L1', 'رد اللجنة.pdf'), JSON.stringify(s1 && s1.dist));
  ok('حالة المزامنة تقول «عبر الانترنت (احتياطي)»', K.st && K.st.ok === false && K.st.relay && K.st.relay.ok === true, JSON.stringify(K.st && K.st.relay));
  // لا نص مقروء في Drive
  const all = Buffer.concat([...DRV.values()].map(f => f.b)).toString('latin1');
  ok('ملفات Drive مشفّرة (لا يظهر فيها نص ولا رمز)', !/701|KKKK|RRR|stf:c05|karma/.test(all) && !all.includes(Buffer.from('كتاب').toString('latin1')));
  ok('حاسبة القسم تحذف ما رفعته اللجنة بعد دمجه', ![...DRV.values()].some(f => /^(up|bu)-/.test(f.name)), [...DRV.values()].map(f => f.name).join(','));
  // تعديل اللجنة الأخرى وصل؟ (لم تنقطع) — وعودة الشبكة للكرمة
  K.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k', name: 'الكرمة' }); await w(400); const c0 = calls; await K.s.syncNow();
  ok('عودة الشبكة الداخلية: يُعرض «متصل» ولا يُستعمل الانترنت', K.st.ok === true && !K.st.relay && calls === c0, JSON.stringify({ ok: K.st.ok, relay: K.st.relay }));
  // انقطاع الانترنت والشبكة معاً: لا تعطل ولا فقد
  K.s.setConfig({ mode: 'client', server: '127.0.0.1:' + (PORT + 7), key: 'k', name: 'الكرمة' }); down = true;
  K.set('at', [...K.get('at'), { id: 'stf:c05:e2', t: 'stf', cid: 'c05', name: 'منتسب ثان', updated: Date.now() }]);
  await tick(3);
  ok('انقطاع الشبكة والانترنت معاً: لا خطأ برمجي، ويبقى الإدخال محلياً', K.get('at').some(r => r.id === 'stf:c05:e2') && K.st.relay && K.st.relay.ok === false);
  down = false; K.s.setConfig({ mode: 'client', server: '127.0.0.1:' + PORT, key: 'k', name: 'الكرمة' }); await w(400); await K.s.syncNow();
  ok('…ويصل عند عودة أي من الطريقين', S.get('at').some(r => r.id === 'stf:c05:e2'));
  // حاسبة بلا ربط Drive: لا أثر للقناة
  const Z = node('noDrive', 'karma', 'TOKK'); Z.ctx.relayDrive = () => null; Z.s.init(); Z.s.setConfig({ mode: 'client', server: '127.0.0.1:' + (PORT + 9), key: 'k', name: 'ز' }); const c1 = calls;
  for (let i = 0; i < 3; i++) { try { await Z.s.syncNow(); } catch (_) {} } await w(300);
  ok('حاسبة غير مربوطة بـ Drive: لا محاولة اتصال بالانترنت', !Z.s.relayInfo().on && !Z.s.relayInfo().at && !(Z.st && Z.st.relay));
  for (const N of [S, K, O, Z]) N.s.stop();
  R.forEach(r => console.log(r[0], r[1], r[0] === 'FAIL' ? '\n     ' + r[2] : ''));
  if (R.some(r => r[0] === 'FAIL')) console.log(LOG.slice(-12).join('\n'));
  const n = R.filter(r => r[0] === 'FAIL').length; console.log(`\n${R.length - n}/${R.length} passed`); process.exit(n ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
