// 2.20.8: المدد — موضوع الأمر يدوياً («أمر إداري»)، وإصدار الأمر الإداري رغم عدم مصادقة المركزية (افتراضياً للمشروع المنجز)، وتجاوز سؤال «المشروع منجز»
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'duiss-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ du: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48523', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  await pg.evaluate(() => window.desktop.go('du')); await sleep(2500);
  const V = c => app.evaluate(async (_, c) => global.__uni.views.du.webContents.executeJavaScript(c), c);
  await V(`window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)));window.confirm=()=>true;document.getElementById('bDemo').click();1`); await sleep(2500);
  // طلب مدة إضافية يحتاج المركزية وقرارها رفض ← صفر يوم
  await V(`(()=>{S.p.prior=String(Math.ceil(num(S.p.dur)*0.3));const e=S.exts[0];e.kind='ext';e.z=e.z||{};e.z.decision='reject';selExt(0);const ps=document.getElementById('printSel');ps.value='o';upd();return 1})()`); await sleep(1500);
  const st = () => V(`JSON.stringify({stamp:!!document.querySelector('#out .pd .stamp'),subj:(document.querySelector('#out .pd .dsub')||{}).textContent||'',box:!!document.getElementById('oIssue'),chk:(document.getElementById('oIssue')||{}).checked,items:[...document.querySelectorAll('#out .pd #ordBox .lt')].map(x=>x.textContent.trim())})`).then(JSON.parse);
  let s = await st();
  ok('عدم مصادقة المركزية: ختم «لا يصدر الأمر» كما كان، وخيار الإصدار ظاهر وغير مفعّل', s.stamp && s.box && s.chk === false && /عدم منح الشركة مدة إضافية/.test(s.items.join(' ')), JSON.stringify(s));
  await V(`document.getElementById('oIssue').click();1`); await sleep(1200); s = await st();
  ok('«يصدر الأمر الإداري» يزيل الختم ويبقي نص القرار', !s.stamp && /عدم منح/.test(s.items.join(' ')), JSON.stringify(s));
  ok('الموضوع التلقائي «منح مدة إضافية»', /منح مدة إضافية/.test(s.subj), s.subj);
  await V(`[...document.querySelectorAll('#ordSec button')].find(b=>b.textContent==='أمر إداري').click();1`); await sleep(1200); s = await st();
  ok('زر «أمر إداري»: العنوان «(أمر إداري)» عريض بلا «م /» وبلا خط ولا نقاط', s.subj.trim() === '(أمر إداري)' && await V(`(()=>{const d=document.querySelector('#out .pd .dsub');const cs=getComputedStyle(d);return !d.querySelector('span,u')&&cs.textDecorationLine==='none'&&+cs.fontWeight>=700})()`) && !/منح مدة/.test(s.subj) && await V(`S.exts[0].oSubj`) === 'أمر إداري', s.subj);
  await V(`(()=>{const i=document.getElementById('oSubj');i.value='تنظيم المدد';i.dispatchEvent(new Event('input'));return 1})()`); await sleep(1200); s = await st();
  ok('موضوع حر يُكتب يدوياً', /تنظيم المدد/.test(s.subj), s.subj);
  await V(`[...document.querySelectorAll('#ordSec button')].find(b=>b.textContent==='تلقائي').click();1`); await sleep(1200); s = await st();
  ok('«تلقائي» يعيد «منح مدة إضافية»', /منح مدة إضافية/.test(s.subj), s.subj);
  // المشروع المنجز في الموقف الشهري (بلا محضر استلام): لا سؤال، والأمر يصدر افتراضياً
  await V(`(()=>{window.accOf=()=>({rank:0,lbl:'منجز في الموقف الشهري',full:true});const e=S.exts[0];delete e.oIssue;window.__asked=0;window.confirm=()=>{__asked++;return false};selExt(0);upd();return 1})()`); await sleep(1500); s = await st();
  ok('المشروع المنجز: الأمر يصدر افتراضياً (الخيار مفعّل، بلا ختم)', !s.stamp && s.chk === true, JSON.stringify(s));
  const n0 = await V(`S.exts.length`); await V(`addExtNew();1`); await sleep(1000);
  ok('المشروع المنجز: إضافة طلب بلا سؤال «لا تجيز منح مدد»', await V(`S.exts.length`) === n0 + 1 && await V(`__asked`) === 0);
  await V(`window.accOf=()=>({rank:2,lbl:'مستلم استلاماً أولياً',full:true});window.__asked=0;addExtNew();1`); await sleep(800);
  ok('المستلم بمحضر استلام: السؤال كما كان (ورفضه يمنع الإضافة)', await V(`__asked`) === 1 && await V(`S.exts.length`) === n0 + 1);
  ok('no JavaScript errors', (await V(`__errs.length`)) === 0, await V(`JSON.stringify(__errs)`));
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[0] === 'FAIL' ? '— ' + String(x[2]).slice(0, 400) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
