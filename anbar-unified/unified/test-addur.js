// لجنة تدقيق السلف: المدد (الجمع 42+589+31، فترة التوقف، المدة الكلية، تاريخ الانجاز المخطط، المدة التأخيرية)، والأمر الإداري الثابت للجنة، وتخطيط الاستمارة
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'addur-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ ad: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48524', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  await pg.evaluate(() => window.desktop.go('ad')); await sleep(2500);
  const V = c => app.evaluate(async (_, c) => global.__uni.views.ad.webContents.executeJavaScript(c), c);
  await V(`window.confirm=()=>true;document.querySelector('[data-act=new]').click();1`); await sleep(1500);
  const o0 = await V(`JSON.stringify(R().order)`);
  ok('a new file gets the fixed committee order 18243 / 2026-07-22', /18243/.test(o0) && /2026-07-22/.test(o0), o0);
  const typ = async (path, val) => V(`(()=>{const el=document.querySelector('#form input[data-b="${path}"]');el.value=${JSON.stringify(val)};el.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await typ('project.startContract', '2024-08-19'); await typ('project.duration', '169'); await typ('project.extraExpr', '42+589+31'); await typ('project.stopExpr', '20+10'); await typ('project.finishActual', '2026-11-01'); await sleep(600);
  const P = JSON.parse(await V(`JSON.stringify(R().project)`));
  // 169+662+30 = 861 يوماً من 2024-08-19 ← 2026-12-28 ؛ الانجاز الفعلي 2026-11-01 قبلها ← لا تأخير
  ok('«42+589+31» is summed: extra days 662 (number kept for other systems), text kept as typed', P.extraDays === 662 && P.extraExpr === '42+589+31', JSON.stringify({ e: P.extraDays, x: P.extraExpr }));
  ok('stop period field: 20+10 = 30', P.stopDays === 30, String(P.stopDays));
  const info = await V(`document.getElementById('durInfo').textContent.replace(/\\s+/g,' ')`);
  ok('total = 169 + 662 + 30 = 861 days, planned completion 28/12/2026, delay 0', /861/.test(info) && /28\/12\/2026/.test(info) && /0 يوم/.test(info), info);
  await typ('project.finishActual', '2027-01-10'); await sleep(500);
  const P2 = JSON.parse(await V(`JSON.stringify(R().project)`));
  ok('actual completion 10/1/2027 → delay 13 days, saved in the delay field', P2.delayDays === 13, String(P2.delayDays));
  await V(`renderPreview(true);1`); await sleep(1200);
  const pr = await V(`(()=>{const p=document.querySelector('#pages .pg');const en=x=>x.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));const t=en(p.innerText).replace(/\\s+/g,' ');const pc=p.querySelector('.pcts');const kv=p.querySelector('.kv b');return {t,pcH:pc.getBoundingClientRect().height/(96/25.4)/(parseFloat(getComputedStyle(document.getElementById('pages')).transform.split(',')[3])||1),kvFs:parseFloat(getComputedStyle(kv).fontSize),dec:en(p.querySelector('.dec').innerText)}})()`);
  ok('print: extra 662, stop 30, total 861, planned & actual completion, delay 13', /المدة الاضافية الممنوحة\s*662 يوم/.test(pr.t) && /فترة التوقف\s*30 يوم/.test(pr.t) && /المدة الكلية\s*861 يوم/.test(pr.t) && /المدة التأخيرية\s*13 يوم/.test(pr.t), pr.t.slice(0, 600));
  ok('print: completion strip about half height (≈10 mm)', pr.pcH > 8 && pr.pcH < 12, String(pr.pcH));
  ok('print: decision text uses the committee order 18243 في 2026/7/22', /18243/.test(pr.dec), pr.dec.slice(0, 160));
  // ملف قديم بلا أمر: يأخذ الأمر الثابت في العرض
  const old = await V(`(()=>{const r=R();r.order={no:'',date:''};return defRec(r,0)})()`);
  ok('an old file with no order shows the fixed order', /18243/.test(old), old.slice(0, 120));
  // الأمر الإداري ثابت في التوصية: ملف فيه أمر مختلف، وتوصية مكتوبة يدوياً بأمر آخر ← تُطبع بالأمر الثابت
  const fx = await V(`(()=>{const r=R();r.order={no:'555',date:'2025-01-05'};const a=r.advances[0];const d1=defRec(r,0);a.rec='توصي لجنة تدقيق السلف والمشكلة بموجب الامر الاداري ذي العدد ( 777 ) في 2025/3/1 بترويج السلفة';renderPreview(true);return JSON.stringify({d1,a:a.rec})})()`); await sleep(1200);
  const FX = JSON.parse(fx); const dec2 = await V(`document.querySelector('#pages .pg .dec').innerText.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))`);
  ok('file with a different order (555): recommendation still uses 18243', /18243/.test(FX.d1) && !/555/.test(FX.d1), FX.d1.slice(0, 120));
  ok('hand-typed recommendation with order 777 prints with 18243 في 2026/7/22, typed text kept as saved', /18243/.test(dec2) && /2026\/7\/22/.test(dec2) && !/777/.test(dec2) && /777/.test(FX.a), dec2.slice(0, 160));
  // 2.26.5: سطر «اجتمعت اللجنة» يستعمل الأمر الثابت، وأمر ثابت قديم مضبوط قبل الإصدار يُصحَّح إلى 18243 في 2026/7/22
  const mn = await V(`(()=>{const r=R();r.order={no:'555',date:'2025-01-05'};const d=document.createElement('div');d.innerHTML=pageMinutes(r,calc(r),0);return d.textContent.replace(/\\s+/g,' ')})()`);
  ok('minutes line uses 18243 في 2026/7/22 even when the file has order 555', /اجتمعت اللجنة المشكلة بموجب الأمر الإداري ذي العدد 18243 في 2026\/7\/22/.test(mn) && !/555/.test(mn), (mn.match(/اجتمعت اللجنة.{0,90}/)||[''])[0]);
  const sf = await V(`(()=>{DB.settings.ordDef={no:'9999',date:'2025-02-02'};delete DB.settings.ordDefV;ordFix();const a=JSON.stringify(DB.settings.ordDef);DB.settings.ordDef={no:'30000',date:'2028-01-01'};ordFix();const b=DB.settings.ordDef.no;DB.settings.ordDef={no:'18243',date:'2026-07-22'};return a+'|'+b})()`);
  ok('a stale fixed order (9999) from before is corrected once to 18243/2026-07-22; a later adopted order stays', sf === '{"no":"18243","date":"2026-07-22"}|30000', sf);
  const ro = await V(`(()=>{const r=R();r.order={no:'555',date:'2025-01-05'};_ordSeen=null;renderForm();return JSON.stringify(R().order)})()`);
  ok('opening a file with an old order shows the fixed order in the field', ro === '{"no":"18243","date":"2026-07-22"}', ro);
  // تعديل الأمر الإداري عند صدور أمر جديد: يظهر تنبيه الاختلاف، والاعتماد يغيّر التوصية في كل الملفات
  const w1 = await V(`(()=>{const r=R();r.order={no:'20500',date:'2027-01-10'};renderForm();const w=document.querySelector('#form .ordwarn');return w?w.textContent:''})()`);
  ok('typing a new order shows a warning that the recommendation still uses the fixed order', /20500/.test(w1) && /اعتماده أمراً ثابتاً/.test(w1), w1.slice(0, 160));
  const w2 = await V(`(()=>{document.querySelector('[data-act=orddef]').click();const r=R();r.advances[0].rec='';return JSON.stringify({f:DB.settings.ordDef,rec:defRec(r,0),warn:!!document.querySelector('#form .ordwarn'),hint:document.querySelector('[data-act=orddef]').parentNode.textContent})})()`);
  const W2 = JSON.parse(w2);
  ok('«اعتماده أمراً ثابتاً» changes the fixed order; recommendation prints 20500 في 2027/1/10; warning gone', W2.f.no === '20500' && /20500/.test(W2.rec) && /2027\/1\/10/.test(W2.rec) && !W2.warn && /20500/.test(W2.hint), JSON.stringify({rec:W2.rec.slice(60,200),warn:W2.warn,hint:W2.hint.slice(0,200)}));
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
