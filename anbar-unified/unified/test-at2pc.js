// node test-at2pc.js (يحتاج DISPLAY) — حاسبتان حقيقيتان: A حاسبة القسم (خادم، المدير) — B حاسبة اللجنة (عميل).
// اللجنة تقدّم واجباً، المدير يوافق، فيعود القرار الى B بالمزامنة الدورية ويظهر في جدول طلباتها حتى والمؤشر في حقل، ومعه بطاقة «وافق مدير القسم»
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'at2-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const MP = crypto.randomBytes(6).toString('hex'), CP = 'c' + crypto.randomBytes(5).toString('hex'), KEY = 'k' + crypto.randomBytes(8).toString('hex'), PORT = 48731;
  const auth = JSON.stringify({ master: crypto.createHash('sha256').update(`AnbarEng.v1:master:${MP}`).digest('hex') });
  const DA = mk('da'), DB = mk('db'); fs.writeFileSync(path.join(DA, 'auth.json'), auth); fs.writeFileSync(path.join(DB, 'auth.json'), auth);
  fs.writeFileSync(path.join(DA, 'sync-config.json'), JSON.stringify({ mode: 'server', port: PORT, key: KEY, name: 'القسم' }));
  fs.writeFileSync(path.join(DB, 'sync-config.json'), JSON.stringify({ mode: 'client', server: '127.0.0.1:' + PORT, key: KEY, name: 'السلف' }));
  const launch = (D, n) => electron.launch({ executablePath: path.join(__dirname, 'node_modules/electron/dist/electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u' + n), UNI_DATA_DIR: D, ANBAR_REG_DIR: mk('r' + n), UNI_AC_PORT: String(48660 + n), UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_SYNC_FIXED: '' } });
  const A = await launch(DA, 1); const pa = await A.firstWindow(); await pa.waitForLoadState('domcontentloaded');
  const B = await launch(DB, 2); const pb = await B.firstWindow(); await pb.waitForLoadState('domcontentloaded'); await sleep(2500);
  const R = []; let code = 1;
  try {
    const V = (X, c) => X.evaluate(async (_, c) => global.__uni.views.at.webContents.executeJavaScript(c), c);
    const syncB = () => B.evaluate(async () => { const s = global.__uni.sync(); await s.syncNow(); return s.state(); });
    const AW = X => X.evaluate(async ({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed() && /atalert\.html/.test(x.webContents.getURL())); return w ? w.webContents.executeJavaScript('document.body.innerText') : null; });
    await pa.evaluate(() => window.desktop.go('at')); await pb.evaluate(() => window.desktop.go('at')); await sleep(2500);
    await V(A, `(()=>{document.getElementById('toMgr').click();mp.value=${JSON.stringify(MP)};document.getElementById('fMgr').requestSubmit();return 1})()`); await sleep(1200);
    const cid = await A.evaluate(() => global.__uni.attStore().list().find(c => c.name === 'لجنة تدقيق السلف').id);
    await A.evaluate((_, [cid, CP]) => global.__uni.attStore().setCom(cid, { user: 'salaf', pw: CP }), [cid, CP]);
    await syncB();
    await V(B, `(()=>{lu.value='salaf';lp.value=${JSON.stringify(CP)};document.getElementById('fCom').requestSubmit();return 1})()`); await sleep(1500);
    await V(B, `window.desktop.atStaff([{id:'e1',name:'منتسب تجريبي',title:'مهندس'}])`);
    // اللجنة على تبويب «الطلبات» والمؤشر في حقل التاريخ (الحالة المعتادة بعد إرسال الطلب)
    await V(B, `(async()=>{document.querySelector('[data-tab=creq]').click();await new Promise(r=>setTimeout(r,600));document.getElementById('aF').focus();return 1})()`);
    const tm = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    const rq = await V(B, `window.desktop.atReq({type:'d',emp:'e1',from:'${tm}',reason:'كشف موقعي',place:'موقع تجريبي'})`);
    await sleep(4500); await syncB();
    const onA = await A.evaluate((_, cid) => Object.keys(global.__uni.attStore().one(cid).reqs), cid);
    R.push([onA.includes(rq.id), 'الطلب يصل الى حاسبة القسم']);
    const dr = await V(A, `window.desktop.atDecide(${JSON.stringify(cid)},${JSON.stringify(rq.id)},true,'يُعتمد')`);
    R.push([dr && dr.ok, 'المدير يوافق على حاسبة القسم']);
    // المزامنة الدورية الطبيعية (بلا مزامنة يدوية) حتى 70 ثانية
    let got = null; for (let i = 0; i < 14 && !got; i++) { await sleep(5000); got = await B.evaluate((_, [cid, id]) => (global.__uni.attStore().one(cid).dec || {})[id] || null, [cid, rq.id]); }
    R.push([!!got && got.ok === true, 'قرار المدير يصل الى حاسبة اللجنة بالمزامنة الدورية']);
    await sleep(1500);
    const pg = await V(B, `[...document.querySelectorAll('#reqT .dc')].map(x=>x.textContent).join(',')+' | '+document.activeElement.id`);
    R.push([/موافق/.test(pg) && !/بانتظار/.test(pg) && /aF$/.test(pg), 'جدول طلبات اللجنة يُظهر «موافق» والمؤشر ما زال في حقل التاريخ: ' + pg]);
    const al = String(await AW(B));
    R.push([/وافق مدير القسم/.test(al) && /يُعتمد/.test(al), 'بطاقة «وافق مدير القسم» تظهر على حاسبة اللجنة']);
    code = R.every(x => x[0]) ? 0 : 1;
  } finally { await Promise.race([Promise.all([A.close(), B.close()]), sleep(15000)]); }
  R.forEach(([c, m]) => console.log(c ? 'PASS' : 'FAIL', m)); console.log(`${R.filter(x => x[0]).length}/${R.length}`); process.exit(code);
})().catch(e => { console.error(e); process.exit(1); });
