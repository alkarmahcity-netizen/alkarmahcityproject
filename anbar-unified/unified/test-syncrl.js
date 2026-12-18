// «☁ القناة الاحتياطية عبر Google Drive» داخل نافذة المزامنة: تظهر حالة الربط، وفي حاسبة القسم زر التفعيل (مشاركة الربط مع اللجان)
// بكلمة سر المدير؛ وفي حاسبة اللجنة شرح أن الربط يصل تلقائياً، مع إمكانية الربط اليدوي. كلمة سر المدير للاختبار فقط في مجلد مؤقت.
// الاستعمال: DISPLAY=:97 node test-syncrl.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const T = path.join(os.tmpdir(), 'uni-syncrl'); fs.rmSync(T, { recursive: true, force: true });
const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const prefsOf = d => { try { return JSON.parse(fs.readFileSync(path.join(d, 'prefs.json'), 'utf8')) || {}; } catch (_) { return {}; } };
const PW = 'test-only-master-' + crypto.randomBytes(3).toString('hex');
(async () => {
  const p64 = s => 'p:' + Buffer.from(s).toString('base64');
  const launch = async (dd, port) => electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u' + port), UNI_DATA_DIR: dd, ANBAR_REG_DIR: mk('r' + port), UNI_AC_PORT: String(port), UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_GD_API: 'http://127.0.0.1:9', UNI_GD_TOKEN: 'http://127.0.0.1:9/token', UNI_GD_NODE: '1', UNI_SYNC_PORT: '47977', UNI_CB_FIRST_MS: '99999999', UNI_RELAY_MS: '99999999' } });
  const txt = pg => pg.evaluate(() => (document.getElementById('syRl') || {}).textContent || '');
  // حاسبة القسم مربوطة بـ Drive
  const DD = mk('d1'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ master: crypto.createHash('sha256').update(`AnbarEng.v1:master:${PW}`).digest('hex') }));
  fs.writeFileSync(path.join(DD, 'gdrive-config.json'), JSON.stringify({ cid: p64('x.apps.googleusercontent.com'), cs: p64('secret-123456'), rt: p64('RT'), email: 'dept@example.com' }));
  let app = await launch(DD, 48531); let pg = await app.firstWindow(); await sleep(3000);
  await pg.evaluate(() => window.desktop.syncSet({ mode: 'server', key: 'TEST-KEY-1', name: 'حاسبة القسم' })); await sleep(800);
  await pg.evaluate(() => document.getElementById('bSync').click()); await sleep(900);
  let t = await txt(pg);
  ok('the sync dialog now shows «☁ القناة الاحتياطية عبر Google Drive» with the Drive account', /القناة الاحتياطية عبر Google Drive/.test(t) && /dept@example\.com/.test(t), t.slice(0, 200));
  ok('on the department PC: «تفعيل القناة الاحتياطية» button (off by default)', /غير مفعّلة/.test(t) && await pg.evaluate(() => !!document.getElementById('rlOn')));
  await pg.evaluate(() => { document.getElementById('rlPw').value = 'wrong'; document.getElementById('rlOn').click(); }); await sleep(600);
  ok('wrong manager password is refused', /المدير/.test(await txt(pg)) && !prefsOf(DD).gdShare);
  await pg.evaluate(pw => { document.getElementById('rlPw').value = pw; document.getElementById('rlOn').click(); }, PW); await sleep(800);
  t = await txt(pg);
  ok('with the manager password it is enabled (gdShare saved) and the box says so', prefsOf(DD).gdShare === true && /مفعّلة/.test(t) && await pg.evaluate(() => !!document.getElementById('rlOff')), t.slice(0, 200));
  if (process.env.UNI_TEST_SHOT2) { const el = await pg.$('#syOv .dlg'); fs.writeFileSync(process.env.UNI_TEST_SHOT2, await el.screenshot()); }
  await pg.evaluate(() => { const s = document.getElementById('syMode'); s.value = 'off'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(500);
  ok('hidden when the device is set to «معطّلة»', await pg.evaluate(() => document.getElementById('syRl').hidden));
  let e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors (department PC)', e.length === 0, JSON.stringify(e).slice(0, 300));
  await app.close();
  // حاسبة لجنة غير مربوطة
  const D2 = mk('d2'); app = await launch(D2, 48533); pg = await app.firstWindow(); await sleep(3000);
  await pg.evaluate(() => window.desktop.syncSet({ mode: 'client', key: 'TEST-KEY-1', name: 'لجنة', server: '127.0.0.1:47977' })); await sleep(600);
  await pg.evaluate(() => document.getElementById('bSync').click()); await sleep(900);
  t = await txt(pg);
  ok('on a committee PC: explains the link arrives automatically from the department PC, with manual linking (code / Client ID / sign-in)', /يصل الربط إلى هذه الحاسبة تلقائياً/.test(t) && await pg.evaluate(() => !!document.getElementById('rlImp') && !!document.getElementById('rlId') && document.getElementById('rlGo').disabled), t.slice(0, 250));
  await pg.evaluate(() => { document.querySelector('#syRl details').open = true; document.getElementById('rlImp').value = 'GD1.bad'; document.getElementById('rlImpGo').click(); }); await sleep(500);
  ok('a wrong setup code shows a clear error', /رمز إعداد Drive غير صحيح/.test(await txt(pg)));
  await pg.evaluate(() => { document.querySelectorAll('#syRl details').forEach(d => { d.open = true; }); document.getElementById('rlId').value = 'abc.apps.googleusercontent.com'; document.getElementById('rlSec').value = 'secret-abcdef-123'; document.getElementById('rlSave').click(); }); await sleep(600);
  ok('saving a Client ID enables «تسجيل الدخول ببريد القسم»', /بقي تسجيل الدخول/.test(await txt(pg)) && await pg.evaluate(() => !document.getElementById('rlGo').disabled));
  if (process.env.UNI_TEST_SHOT) { const el = await pg.$('#syOv .dlg'); fs.writeFileSync(process.env.UNI_TEST_SHOT, await el.screenshot()); }
  e = (await app.evaluate(() => (global.__uniErrors || []).slice())).filter(x => !/\[sync\]/.test(x)); ok('no JavaScript errors (committee PC; the expected «no server» sync message excluded)', e.length === 0, JSON.stringify(e).slice(0, 300));
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
