// 2.35.1: «🏢 الشركات» (المدير المفوض والهاتف) تُزامَن لكل شركة ولكل حقل: ما حمّلته لجنة يصل حاسبة القسم حتى لو عُدّلت فيها شركة أخرى بعده،
// ومدخل أحدث بهاتف فارغ لا يمحو هاتفاً موجوداً، والحذف (إفراغ) يصل — برنامجان حقيقيان (حاسبة القسم + حاسبة لجنة)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const PORT = 48763;
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'syco-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const reg = () => { const d = mk('r' + Math.random().toString(36).slice(2, 7)); fs.writeFileSync(path.join(d, 'registry.json'), JSON.stringify({ projects: [{ fileNo: '1', name: 'م', contractor: 'شركة أ', district: 'هيت', status: 'مستمر' }], source: 't', updated: '2026-12-01' })); return d; };
  const launch = (env) => { const D = mk('d' + Math.random().toString(36).slice(2, 7)); fs.writeFileSync(path.join(D, 'auth.json'), JSON.stringify({ mr: null }));
    return electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u' + Math.random().toString(36).slice(2, 7)), UNI_DATA_DIR: D, ANBAR_REG_DIR: reg(), UNI_AC_PORT: String(48770 + Math.floor(Math.random() * 20)), UNI_NO_INTRO: '1', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_SYNC_PORT: String(PORT), ...env } }); };
  const S = await launch({}), sp = await S.firstWindow(); await sleep(1500);
  const C = await launch({ UNI_SYNC_FIXED: '127.0.0.1:' + PORT }), cp = await C.firstWindow(); await sleep(1500);
  const errs = []; [sp, cp].forEach(p => p.on('pageerror', e => errs.push(e.message)));
  for (const p of [sp, cp]) { await p.evaluate(() => window.desktop.go('sit')); } await sleep(1500);
  const set = (p, m) => p.evaluate(m => { const o = {}; for (const [n, v] of Object.entries(m)) o[AnbarReg.coKey(n)] = v === null ? null : Object.assign({ name: n }, v); return AnbarReg.setCompanies(o); }, m);
  const get = p => p.evaluate(() => { AnbarReg.invalidate && AnbarReg.invalidate(); const C = AnbarReg.companies(), o = {}; for (const k in C) o[C[k].name] = (C[k].manager || '') + '|' + (C[k].phone || ''); return o; });
  // قبل الاتصال: اللجنة تحمّل هواتف شركتين، ثم حاسبة القسم تعدّل شركة أخرى بعدها (وقتها أحدث) ومدخلاً لشركة ج بمدير فقط
  await set(cp, { 'شركة ب': { manager: 'مدير ب', phone: '07700000001' }, 'شركة ج': { phone: '07700000002' } }); await sleep(50);
  await set(sp, { 'شركة أ': { manager: 'مدير أ', phone: '07800000000' }, 'شركة ج': { manager: 'مدير ج' } });
  await sp.evaluate(() => window.desktop.syncSet({ mode: 'server', key: 'k-co', name: 'حاسبة القسم' })); await sleep(800);
  await cp.evaluate(() => window.desktop.syncSet({ mode: 'client', key: 'k-co', server: '', name: 'لجنة' }));
  const round = async () => { for (let i = 0; i < 3; i++) { await sleep(2500); try { await cp.evaluate(() => window.desktop.syncNow()); } catch (_) {} } await sleep(1500); };
  await round();
  let s = await get(sp), c = await get(cp);
  ok('committee phones reach the department although the department edited another company later', s['شركة ب'] === 'مدير ب|07700000001', JSON.stringify(s));
  ok('department company reaches the committee', c['شركة أ'] === 'مدير أ|07800000000', JSON.stringify(c));
  ok('field merge: the committee phone and the department manager of «شركة ج» both kept, on both PCs', s['شركة ج'] === 'مدير ج|07700000002' && c['شركة ج'] === 'مدير ج|07700000002', JSON.stringify({ s: s['شركة ج'], c: c['شركة ج'] }));
  // الحذف من حاسبة القسم يصل اللجنة ولا يعود
  await set(sp, { 'شركة ب': null }); await round();
  s = await get(sp); c = await get(cp);
  ok('clearing a company on the department reaches the committee and does not come back', s['شركة ب'] === '|' && c['شركة ب'] === '|', JSON.stringify({ s: s['شركة ب'], c: c['شركة ب'] }));
  // تعديل هاتف في اللجنة لاحقاً يصل
  await set(cp, { 'شركة أ': { phone: '07811111111' } }); await round(); s = await get(sp);
  ok('a later phone edit on the committee reaches the department (manager untouched)', s['شركة أ'] === 'مدير أ|07811111111', s['شركة أ']);
  ok('no JavaScript errors', !errs.length, errs.join(' | ').slice(0, 300));
  await C.close(); await S.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
