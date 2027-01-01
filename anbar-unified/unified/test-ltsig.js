// 2.43.2 المخاطبات: «المسافة بين المتن وصاحب التوقيع» لا تجعل التوقيع يتداخل مع «صورة عنه إلى» — بأي قيمة وأي طول للمتن.
// القيمة المطلوبة تُطبَّق كاملة إن اتسعت الصفحة، وإلا تُقلَّص بقدر الحاجة فقط مع ملاحظة بجانب الإعداد. بيانات تجريبية.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ltsig-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48549', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  try {
    const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('lt')); await sleep(2500);
    const lt = c => app.evaluate(async (_, c) => global.__uni.views.lt.webContents.executeJavaScript(c), c);
    const mkDoc = ex => lt(`(()=>{window.confirm=()=>true;renderHome();document.querySelector('[data-act=new][data-t=order]').click();const b=document.querySelector('[data-ot=blank]');if(b)b.click();const r=R();r.subject='تشكيل لجنة تجريبية';
      r.body=Array.from({length:${ex}},(_,i)=>(i+1)+'. السيد اسم تجريبي '+(i+1)+' / عضواً').join('\\n')+'\\nاستناداً إلى الصلاحيات المخولة لنا تقرر تشكيل لجنة من السادة المدرجة أسماؤهم أدناه:\\n[جدول1]\\nيُنفَّذ هذا الأمر من تاريخ صدوره.';
      r.tables=[{id:'t1',cols:['الاسم','الجهة','الصفة'],rows:Array.from({length:5},(_,i)=>['السيد اسم تجريبي '+(i+1),'جهة تجريبية','عضواً']),serial:true,shade:'D9D9D9',fit:'full'}];
      r.cc.forEach((x,i)=>{x.on=i<10;if(!x.t)x.t='جهة تجريبية '+i;});touch();renderForm();renderPreview(true);return 1})()`);
    const setSg = async v => { await lt(`(()=>{const el=document.querySelector('input[data-po=sgMm]');el.value=${v};el.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); await sleep(900); };
    const meas = () => lt(`(()=>{const p=document.querySelector('#pages .page'),pr=p.getBoundingClientRect(),MMs=pr.width/210,sg=p.querySelector('.sgs')||p.querySelector('.sig'),cc=p.querySelector('.ccb');
      const rs=e=>{const g=document.createRange();g.selectNodeContents(e);return [...g.getClientRects()].filter(x=>x.width>1&&x.height>1);};let ov=0;
      if(sg&&cc)for(const a of rs(sg))for(const b of rs(cc))if(a.left<b.right&&a.right>b.left&&a.bottom>b.top&&a.top<b.bottom)ov++;
      return {eff:window.__sgEff,sgMm:PO().sgMm,ov,lab:(document.getElementById('pov-sgMm')||{}).textContent||'',pages:Math.round(pr.height/(297*MMs))};})()`);
    await mkDoc(0); await sleep(1200);
    const res = {};
    for (const v of [3, 20, 30.5, 50]) { await setSg(v); res[v] = await meas(); }
    ok('متن قصير: 3 و20 و30.5 ملم تُطبَّق كاملة ولا تداخل', [3, 20, 30.5].every(v => res[v].ov === 0 && Math.abs(res[v].eff - v) < 0.01), JSON.stringify([res[3], res[20], res[30.5]]));
    ok('متن قصير: 50 ملم (أكبر مما تتسع له الصفحة) لا يتداخل مع «صورة عنه إلى»', res[50].ov === 0, JSON.stringify(res[50]));
    ok('عند التقليص: ملاحظة بجانب الإعداد بالقيمة المطبّقة', res[50].eff < 50 ? /طُبّق .* ملم لأن التوقيع يصل إلى «صورة عنه إلى»/.test(res[50].lab) : true, res[50].lab);
    ok('القيمة المحفوظة تبقى كما أدخلها المستخدم (50)', res[50].sgMm === 50);
    ok('بلا تقليص لا تظهر الملاحظة', !/طُبّق/.test(res[20].lab), res[20].lab);
    await mkDoc(7); await sleep(1200);
    const L = {}; for (const v of [20, 50]) { await setSg(v); L[v] = await meas(); }
    ok('متن طويل: لا تداخل بأي قيمة', L[20].ov === 0 && L[50].ov === 0, JSON.stringify(L));
    await mkDoc(40); await sleep(1500); await setSg(30); const M = await meas();
    ok('متن متعدد الصفحات: لا تداخل في الصفحة الأخيرة', M.ov === 0, JSON.stringify(M));
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  } catch (e) { ok('exception', false, String(e && e.stack || e).slice(0, 400)); }
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
