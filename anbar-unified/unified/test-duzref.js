// المدد: الإحالة الى اللجنة المركزية — تلقائي (25%) أو يدوياً «لا تُحال» (يُلغى قرار اللجنة المركزية من القرار والأمر) أو «تُحال»: node test-duzref.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'duzr-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ du: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48614', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  try { const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
    await pg.evaluate(() => window.desktop.go('du')); await sleep(2500);
    const V = c => app.evaluate(async (_, c) => global.__uni.views.du.webContents.executeJavaScript(c), c);
    await V(`window.confirm=()=>true;document.getElementById('bDemo').click();1`); await sleep(2500);
    const st = () => V(`(()=>{const c=calc();const pz=document.querySelector('#out .page.pz'),pd=document.querySelector('#out .page.pd');return JSON.stringify({need:c.needCentral,zc:!!document.querySelector('#out .dec.zc'),pz:!!pz,pdT:pd?pd.textContent.replace(/\\s+/g,' '):'',scr:c.scr,msg:c.msg,note:(document.querySelector('#out .note')||{}).textContent||''})})()`).then(JSON.parse);
    // إعفاء والمدد الإضافية السابقة 106 يوماً من 365 (29%) → تلقائياً يُحال
    await V(`(()=>{S.p.dur='365';S.p.prior='106';S.p.regime='2025';const e=newExt(1);e.kind='fine';e.granted='34';S.exts=[e];selExt(0);return 1})()`); await sleep(1800);
    let s = await st();
    ok('تلقائي: المدد التراكمية 29% → يُحال ويظهر مربع اللجنة المركزية', s.need && s.zc, JSON.stringify({ need: s.need }));
    ok('الشرح على الشاشة يبين النسبة ومكوناتها', /106 يوم = 29\.0% من مدة العقد 365/.test(s.scr), s.scr);
    ok('اختيار «الإحالة الى اللجنة المركزية» موجود في المحرر', await V(`!!document.querySelector('select.zref')`));
    await V(`(()=>{const z=document.querySelector('select.zref');z.value='no';z.dispatchEvent(new Event('change'));return 1})()`); await sleep(1800); s = await st();
    ok('«لا تُحال»: لا مربع ولا صفحة للجنة المركزية', !s.need && !s.zc && !s.pz, JSON.stringify({ need: s.need, zc: s.zc, pz: s.pz }));
    ok('«لا تُحال»: الأمر الإداري لا يذكر اللجنة المركزية ولجنة المصادقة', s.pdT && !/اللجنة المركزية|لجنة المصادقة/.test(s.pdT), s.pdT.slice(0, 300));
    ok('«لا تُحال»: الرسالة المطبوعة عادية والتنبيه على الشاشة فقط', !/اختيار يدوي/.test(s.msg) && /اختيار يدوي/.test(s.scr) && /تنبيه/.test(s.scr), s.msg);
    ok('الشرح لا يُطبع (مخفي في الطباعة)', await V(`[...document.styleSheets].some(ss=>{try{return [...ss.cssRules].some(r=>r.media&&/print/.test(r.media.mediaText)&&/\\.nscr/.test(r.cssText))}catch(_){return false}})`));
    ok('الاختيار محفوظ في القرار', (await V(`S.exts[0].zRef`)) === 'no');
    // تمديد 30% مع «لا تُحال» → لا مربع
    await V(`(()=>{S.p.prior='0';const a=newExt(1);a.granted='110';a.zRef='no';S.exts=[a];selExt(0);return 1})()`); await sleep(1800); s = await st();
    ok('مدة إضافية 30% مع «لا تُحال» → لا قرار للجنة المركزية', !s.need && !s.zc && !s.pz, JSON.stringify(s).slice(0, 200));
    // «تُحال» يدوياً لنسبة منخفضة
    await V(`(()=>{const e=newExt(1);e.kind='fine';e.granted='10';e.zRef='yes';S.exts=[e];selExt(0);return 1})()`); await sleep(1800); s = await st();
    ok('«تُحال» يدوياً لنسبة 0% → يظهر مربع اللجنة المركزية', s.need && s.zc, JSON.stringify({ need: s.need }));
    // تلقائي ونسبة منخفضة → لا إحالة (كما في 2.33.4)
    await V(`(()=>{delete S.exts[0].zRef;upd();return 1})()`); await sleep(1500); s = await st();
    ok('تلقائي ونسبة 0% → لا إحالة', !s.need && !s.zc, JSON.stringify({ need: s.need }));
    const er = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', er.length === 0, er.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
