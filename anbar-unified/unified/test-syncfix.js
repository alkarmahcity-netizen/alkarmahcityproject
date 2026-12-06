// (1) إعدادات المزامنة ورابط/رمز التقارير الشهرية لا تضيع عند تشغيل نسخة جديدة من مجلد آخر (نسخة في ملف المستخدم)
// (2) العنوان الثابت لحاسبة القسم يُجرَّب أولاً في البحث والاتصال، و(3) حاسبة القسم تشارك رابط ورمز التقارير الشهرية تلقائياً — برنامجان حقيقيان
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const URL0 = 'https://script.google.com/macros/s/AKfyTESTfix_1/exec', PORT = 48751;
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'syfix-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const launch = (U, D, env = {}) => { fs.writeFileSync(path.join(D, 'auth.json'), JSON.stringify({ mr: null })); return electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: U, UNI_DATA_DIR: D, UNI_AC_PORT: String(48700 + Math.floor(Math.random() * 40)), UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', ...env } }); };
  const mrSet = async (app, pg, url, code) => { await pg.evaluate(() => window.desktop.go('mr')); await sleep(2500); return app.evaluate(async (_, [u, c]) => global.__uni.views.mr.webContents.executeJavaScript(`window.desktop.mrCfg({url:${JSON.stringify(u)},code:${JSON.stringify(c)}})`), [url, code]); };
  const prefsOf = D => { try { return JSON.parse(fs.readFileSync(path.join(D, 'prefs.json'), 'utf8')); } catch (_) { return {}; } };
  /* (1) */
  const U1 = mk('u1'), D1 = mk('d1'), D2 = mk('d2');
  let a = await launch(U1, D1), pg = await a.firstWindow(); await sleep(1500);
  await pg.evaluate(() => window.desktop.syncSet({ mode: 'client', key: 'k-fix', server: '10.9.8.7:47900', name: 'لجنة' })); await mrSet(a, pg, URL0, 'CODE-FIX'); await a.close();
  a = await launch(U1, D2); pg = await a.firstWindow(); await sleep(1500);
  const c2 = await pg.evaluate(() => window.desktop.syncGet()); const p2 = prefsOf(D2);
  ok('new copy run from another folder: the department-PC address is kept', c2 && c2.server === '10.9.8.7:47900' && c2.mode === 'client' && c2.key === 'k-fix', JSON.stringify({ server: c2 && c2.server, mode: c2 && c2.mode }));
  ok('new copy run from another folder: the monthly-reports link and code are kept', p2.mrUrl === URL0 && p2.mrCode === 'CODE-FIX', JSON.stringify({ u: p2.mrUrl, c: !!p2.mrCode }));
  await a.close();
  /* (2) + (3) */
  const S = await launch(mk('us'), mk('ds'), { UNI_SYNC_PORT: String(PORT) }), spg = await S.firstWindow(); await sleep(1500);
  await spg.evaluate(() => window.desktop.syncSet({ mode: 'server', key: 'k-dept', name: 'حاسبة القسم' })); await sleep(800);
  await mrSet(S, spg, URL0, 'DEPT-CODE');   // لا زر «مشاركة»: تلقائي
  const DC = mk('dc'), C = await launch(mk('uc'), DC, { UNI_SYNC_PORT: String(PORT), UNI_SYNC_FIXED: '127.0.0.1:' + PORT }), cpg = await C.firstWindow(); await sleep(1500);
  const disc = await cpg.evaluate(() => window.desktop.syncDiscover('k-dept'));
  ok('«بحث»: the fixed department address is found first', Array.isArray(disc) && disc[0] && disc[0].address === '127.0.0.1' && disc[0].fixed === true, JSON.stringify(disc));
  await cpg.evaluate(() => window.desktop.syncSet({ mode: 'client', key: 'k-dept', server: '', name: 'لجنة 1' }));
  let st = null; for (let i = 0; i < 20; i++) { await sleep(1000); st = await C.evaluate(() => global.__uni && global.__uni.syncState ? global.__uni.syncState() : null); if (prefsOf(DC).mrCode) break; }
  try { await cpg.evaluate(() => window.desktop.syncNow()); } catch (_) {} await sleep(1500);
  const pc = prefsOf(DC);
  ok('committee PC (address empty) connects to the fixed department address and receives the monthly-reports link and code automatically', pc.mrUrl === URL0 && pc.mrCode === 'DEPT-CODE', JSON.stringify({ u: pc.mrUrl, c: pc.mrCode ? 'set' : '' }));
  const e1 = await S.evaluate(() => (global.__uniErrors || []).slice()), e2 = await C.evaluate(() => (global.__uniErrors || []).slice());
  ok('no JavaScript errors', !e1.length && !e2.length, e1.concat(e2).join(' | ').slice(0, 300));
  await C.close(); await S.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
