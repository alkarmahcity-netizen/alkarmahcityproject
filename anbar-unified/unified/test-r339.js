// اختبار «📋 تقرير القرار 339» في أوامر التغيير: حالات الاحتساب الثمانية في الوصف، التحقق ومنع المصادقة، موعد الرفع،
// ترقيم صفحات التقرير وكتاب الرفع (لا شيء يتجاوز الترويسة السفلى)، تصدير Word، وعدم تغيّر احتسابات أوامر التغيير (ex339).
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const T = path.join(os.tmpdir(), 'uni-r339'); fs.rmSync(T, { recursive: true, force: true });
const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = process.env.R339_OUT || '';
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ co: null }));   // قفل أوامر التغيير مُعطّل في مجلد بيانات الاختبار المؤقت فقط
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48493', UNI_NO_INTRO: '1', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  await pg.evaluate(() => window.desktop.go('co')); await sleep(2500);
  const co = s => app.evaluate(async (_, s) => global.__uni.views.co.webContents.executeJavaScript(s), s);
  // حالات الاحتساب (القسم 8)
  const cases = await co(`(()=>{const mkR=(V,kind,items,o)=>{const r=migrate(newRecord());r.project.value=V;r.d339={on:true,kind};r.orders[0].add=items.reduce((a,x)=>a+Math.max(0,x[0]),0);r.orders[0].del=items.reduce((a,x)=>a+Math.max(0,-x[0]),0);
      r.r339=r339Mig(Object.assign({items:items.map(x=>({orderIdx:0,amount:x[0],cls:x[1]}))},o||{}));return r;};
    const K=r=>{const k=r339Calc(r);return {lim:k.lim,acc:k.accountable,err:k.errAttrib,dA:k.designerAmt,aA:k.auditorAmt,exc:k.sumExc,gap:k.gap,un:k.unclassified,M:r339Check(r,k)};};
    const out={};
    out.c1=K(mkR(2994775000,'rehab',[[150000000,'S']]));
    out.c2=K(mkR(2000000000,'new',[[160000000,'S']],{split:{designerPct:70,auditorPct:30}}));
    out.c3=K(mkR(2000000000,'new',[[160000000,'S']],{split:{designerPct:70,auditorPct:30},preAudit2017:true}));
    out.c4=K(mkR(2000000000,'new',[[160000000,'S']],{split:{designerPct:70,auditorPct:30},joint:{on:true,party:'جهة أخرى',pct:25}}));
    out.c5=K(mkR(2000000000,'rehab',[[160000000,'S']],{split:{designerPct:70,auditorPct:30}}));
    out.c6=r3addWork('2026-12-06',15);
    out.c7=K(mkR(2000000000,'new',[[10,'']]));
    const r8=mkR(2000000000,'new',[[200000000,'S'],[-50000000,'X2']]);out.c8=K(r8);out.c8net=r339Calc(r8).totNet;
    return out;})()`);
  const has = (M, re) => M.some(m => re.test(m[1]));
  ok('حالة 1: الحد 209,634,250 والخاضع 0 ورسالة «ضمن الحد»', cases.c1.lim === 209634250 && cases.c1.acc === 0 && has(cases.c1.M, /ضمن الحد/), JSON.stringify([cases.c1.lim, cases.c1.acc]));
  ok('حالة 2: 100,000,000 / 60,000,000 / 42,000,000 / 18,000,000', cases.c2.lim === 1e8 && cases.c2.acc === 6e7 && cases.c2.dA === 42e6 && cases.c2.aA === 18e6, JSON.stringify(cases.c2));
  ok('حالة 3 (م40): المصمم 0 والمدقق 60,000,000', cases.c3.dA === 0 && cases.c3.aA === 6e7);
  ok('حالة 4 (م41): 120,000,000 / 20,000,000 / 14,000,000 / 6,000,000', Math.round(cases.c4.err) === 12e7 && Math.round(cases.c4.acc) === 2e7 && cases.c4.dA === 14e6 && Math.round(cases.c4.aA) === 6e6, JSON.stringify(cases.c4));
  ok('حالة 5 (تأهيل): الحد 140,000,000 والخاضع 20,000,000', cases.c5.lim === 14e7 && cases.c5.acc === 2e7);
  ok('حالة 6: موعد الرفع 2026-12-27', cases.c6 === '2026-12-27', cases.c6);
  ok('حالة 7: فقرة غير مصنفة تمنع المصادقة', cases.c7.un === 1 && cases.c7.M.some(m => m[0] === 'block' && /توجد 1 فقرة غير مصنفة/.test(m[1])));
  ok('حالة 8: 200,000,000 / −50,000,000 / الفرق 0', cases.c8.err === 2e8 && cases.c8.exc === -5e7 && cases.c8.gap === 0 && cases.c8net === 15e7, JSON.stringify([cases.c8.err, cases.c8.exc, cases.c8.gap, cases.c8net]));

  // سجل فعلي في الواجهة
  await co(`(()=>{window.confirm=()=>true;document.querySelector('[data-act=new]').click();return 1})()`); await sleep(1200);
  const hint = await co(`(()=>{const r=R();Object.assign(r.project,{fileNo:'9339',name:'تأهيل مدرسة الاختبار الابتدائية',contractNo:'45/ت',contractDate:'2026-03-01',contractor:'شركة الاختبار للمقاولات',supervisor:'دائرة المهندس المقيم',fund:'تنمية الأقاليم',value:2000000000,duration:300});
    const o=r.orders[0];o.add=120000000;o.nw=60000000;o.del=20000000;o.decNo='501';o.decDate='2026-09-10';o.reason='إضافة أعمال عزل وتعديل أسس';
    r.orders.push(Object.assign(newOrder(),{add:30000000,del:0,nw:0,decNo:'640',decDate:'2026-11-02',reason:'زيادة كميات اللبخ'}));touch();renderBar();renderForm();renderPreview(true);
    return {hint:!!document.querySelector('#edBar .r3hint'),btn:!!document.querySelector('#edBar [data-r3a=open]')};})()`);
  ok('بدون تفعيل القرار: نص رمادي ولا زر', hint.hint && !hint.btn);
  const before = await co(`JSON.stringify(calc(R()).rows.map(y=>[y.net,y.cumNet,y.newValue,y.ex339,y.lim339,y.exceeds]))`);
  const btn = await co(`(()=>{const el=document.querySelector('[data-b="d339.on"]');el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));el.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await sleep(600);
  ok('عند التفعيل يظهر الزر', await co(`!!document.querySelector('#edBar [data-r3a=open]')`));
  const before2 = await co(`JSON.stringify(calc(R()).rows.map(y=>[y.net,y.cumNet,y.newValue,y.ex339,y.lim339,y.exceeds]))`);
  await co(`document.querySelector('#edBar [data-r3a=open]').click()`); await sleep(1500);
  ok('فتح صفحة التقرير', await co(`!!document.getElementById('r3Ov')&&document.querySelectorAll('#r3Ov .r3tabs button').length===6`));
  // إدخال البيانات كما يفعل المستخدم (عبر الحقول)
  const typ = (sel, v) => co(`(()=>{const el=document.querySelector('#r3Ov ${sel}');if(!el)return 'missing ${sel.replace(/'/g, '')}';el.value=${JSON.stringify(v)};el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));el.dispatchEvent(new Event('focusout',{bubbles:true}));return 1})()`);
  const tab = async t => { await co(`document.querySelector('#r3Ov [data-r3a=tab][data-t=${t}]').click()`); await sleep(300); };
  const errs = [];
  const T1 = async (sel, v) => { const x = await typ(sel, v); if (x !== 1) errs.push(x); };
  await T1('[data-r3="estCost"]', '1,850,000,000'); await T1('[data-r3="progress"]', '62'); await T1('[data-r3="progressDate"]', '2026-11-25');
  await tab('c');
  await T1('[data-r3="committee.orderNo"]', '1180'); await T1('[data-r3="committee.orderDate"]', '2026-11-12'); await T1('[data-r3="committee.meetDates"]', '16/11/2026 و 20/11/2026');
  const mem = [['م. رئيس اللجنة', 'رئيس مهندسين أقدم', 'مدني'], ['م. العضو الأول', 'رئيس مهندسين', 'كهرباء'], ['ق. الممثل القانوني', 'مشاور قانوني', 'قانوني']];
  for (let i = 0; i < 3; i++) { await T1(`[data-r3="committee.members.${i}.name"]`, mem[i][0]); await T1(`[data-r3="committee.members.${i}.title"]`, mem[i][1]); }
  await tab('g');
  await T1('[data-r3="designer.name"]', 'مكتب التصميم الاستشاري'); await T1('[data-r3="designer.kind"]', 'consultant'); await T1('[data-r3="designer.org"]', 'مكتب التصميم الاستشاري'); await T1('[data-r3="designer.refNo"]', '77');
  await T1('[data-r3="auditor.name"]', 'شعبة التدقيق'); await T1('[data-r3="auditor.org"]', 'شعبة التدقيق الهندسي');
  await T1('[data-r3="notice.designer.no"]', '2210'); await T1('[data-r3="notice.designer.date"]', '2026-11-17'); await T1('[data-r3="notice.designer.days"]', '7');
  await tab('i');
  await co(`document.querySelector('#r3Ov [data-r3a=iimp]').click()`); await sleep(400);
  const nItems = await co(`R().r339.items.length`);
  ok('«استيراد سبب الأمر» ينشئ صفاً لكل أمر', nItems === 2, String(nItems));
  // محاولة المصادقة والفقرات غير مصنفة + إشعار المدقق فارغ → تُمنع
  await tab('a');
  await T1('[data-r3="approval.date"]', '2026-12-06'); await T1('[data-r3="approval.name"]', 'رئيس جهة التعاقد');
  await T1('[data-r3="status"]', 'approved');
  const st1 = await co(`R().r339.status`);
  ok('المصادقة ممنوعة مع فقرات غير مصنفة وإشعار ناقص', st1 === 'draft', st1);
  // تصنيف الفقرات: الأمر الأول 160 مليون خطأ تصميم (صافيه) والثاني مستثنى
  await tab('i');
  await T1('[data-r3="items.0.cls"]', 'S'); await T1('[data-r3="items.1.cls"]', 'X2');
  await tab('g'); await T1('[data-r3="notice.auditor.no"]', '2211'); await T1('[data-r3="notice.auditor.date"]', '2026-11-17'); await T1('[data-r3="notice.auditor.days"]', '7');
  await tab('l'); await T1('[data-r3="split.designerPct"]', '70'); await T1('[data-r3="liability.party"]', 'both'); await T1('[data-r3="liability.basis"]', 'إغفال أعمال العزل في جداول الكميات وتعارض مخطط الأسس مع تقرير التربة');
  await co(`(()=>{const el=document.querySelector('#r3Ov [data-r3="evidence.drawings"]');el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`); await sleep(300);
  await co(`(()=>{const el=document.querySelector('#r3Ov [data-r3="evidence.orders"]');el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`); await sleep(300);
  await tab('a'); await T1('[data-r3="@circ339No"]', '');
  await T1('[data-r3="status"]', 'approved');
  const K = await co(`(()=>{const r=R(),k=r339Calc(r);return {st:r.r339.status,err:k.sumErr,exc:k.sumExc,lim:k.lim,acc:k.accountable,d:k.designerAmt,a:k.auditorAmt,due:k.due,gap:k.gap,ap:r.r339.split.auditorPct,M:r339Check(r,k)}})()`);
  ok('بعد استكمال الشروط تتم المصادقة', K.st === 'approved', JSON.stringify(K.M.filter(m => m[0] === 'block')));
  ok('الاحتساب في الواجهة: أخطاء 160,000,000 مستثنى 30,000,000 الحد 140,000,000 (تأهيل 7%) الخاضع 20,000,000 = 14,000,000 + 6,000,000', K.err === 16e7 && K.exc === 3e7 && K.lim === 14e7 && K.acc === 2e7 && K.d === 14e6 && K.a === 6e6 && K.ap === 30, JSON.stringify(K));
  ok('موعد الرفع 27/12/2026', K.due === '2026-12-27');
  ok('مطابقة مجموع الفقرات مع صافي الأوامر', K.gap === 0);
  ok('لا تحذير لعضوية المقيم أو المصمم (أسماء مختلفة) ويوجد ممثل قانوني', !K.M.some(m => /لا يجوز أن يكون|ممثل القسم القانوني/.test(m[1])));
  ok('الحقول أُدخلت', errs.length === 0, errs.join(' | '));
  await T1('[data-r3="status"]', 'sent');
  ok('«رُفع للمركزية» يتطلب عدد الكتاب وتاريخه', (await co(`R().r339.status`)) === 'approved');
  // المستند
  await sleep(800);
  const doc = await co(`(()=>{const P=[...document.querySelectorAll('#r3Pages .page')];
    const over=P.map((p,i)=>{const b=p.querySelector('.r3body').getBoundingClientRect(),g=p.querySelector('.gbar').getBoundingClientRect();return b.bottom<=g.top+0.5?null:i;}).filter(x=>x!=null);
    const txt=P.map(p=>p.innerText).join('\\n');
    return {n:P.length,rep:P.filter(p=>p.dataset.k==='rep').length,let:P.filter(p=>p.dataset.k==='let').length,over,lh:P[0].querySelector('.hd.lhd img.lh')!=null,sub:(P[0].querySelector('.r3sub')||{}).textContent,
      latin:(txt.match(/.{0,30}[0-9].{0,10}/g)||[]).slice(0,4),rlm:/[\\u200e\\u200f]/.test(document.getElementById('r3Pages').innerHTML),
      secs:['أولاً','ثانياً','ثالثاً','رابعاً','خامساً','سادساً','سابعاً','ثامناً','تاسعاً','مصادقة رئيس جهة التعاقد'].filter(s=>!txt.includes(s)),
      letter:/رفع تقرير أولي/.test(txt)&&/المادة \\( ٣٩ \\)/.test(txt),amt:/١٤,٠٠٠,٠٠٠/.test(txt)&&/٢٠,٠٠٠,٠٠٠/.test(txt),blank:/\\(\\s{10}\\)/.test(txt.replace(/\\u00a0/g,' '))}})()`);
  ok('صفحات التقرير وكتاب الرفع', doc.rep >= 2 && doc.let === 1, JSON.stringify([doc.n, doc.rep, doc.let]));
  ok('لا محتوى يتجاوز الترويسة السفلى', doc.over.length === 0, JSON.stringify(doc.over));
  ok('الترويسة الرسمية وتحتها اسم اللجنة', doc.lh && doc.sub === 'لجنة تدقيق الدراسات والتصاميموتحديد المسؤولية عن الأخطاء الفنية', doc.sub);
  ok('الأقسام التسعة والمصادقة', doc.secs.length === 0, doc.secs.join(','));
  ok('كل الأرقام عربية ولا علامات اتجاه مخفية', !doc.latin.length && !doc.rlm, JSON.stringify(doc.latin)+doc.rlm);
  ok('كتاب الرفع بالمادة (39) والمبالغ', doc.letter && doc.amt);
  ok('الحقل الفارغ يُطبع «(          )»', doc.blank);
  ok('لا نص تحت ترويسة كتاب الرفع', await co(`!document.querySelector('#r3Pages .r3let .r3sub')`));
  const after = await co(`JSON.stringify(calc(R()).rows.map(y=>[y.net,y.cumNet,y.newValue,y.ex339,y.lim339,y.exceeds]))`);
  ok('احتسابات أوامر التغيير (ex339 والحدود) لم تتغير', after === before2 && JSON.parse(before).map(x => x[0]).join() === JSON.parse(after).map(x => x[0]).join(), after);
  // اختيار ما يُطبع
  await T1('[data-r3="pw"]', 'let'); await sleep(500);
  ok('«كتاب الرفع فقط» يخفي صفحات التقرير', await co(`[...document.querySelectorAll('#r3Pages .page')].filter(p=>!p.classList.contains('skip')).every(p=>p.dataset.k==='let')`));
  await T1('[data-r3="pw"]', 'all'); await sleep(600);
  // Word
  const w = await co(`(()=>{const r=R(),s=r339Word(r,r339Calc(r));return {mime:/^MIME-Version: 1.0/.test(s)&&/multipart\\/related/.test(s)&&/Content-Type: image\\//.test(s),len:s.length,s}})()`);
  ok('تصدير Word (MHTML بالترويسة)', w.mime && w.len > 5000, String(w.len));
  if (OUT) fs.writeFileSync(path.join(OUT, 'تقرير-القرار-339-نموذج.doc'), w.s);
  const html = Buffer.from(w.s.split('Content-Transfer-Encoding: base64')[1].split('\r\n\r\n')[1].split('\r\n--')[0].replace(/\r\n/g, ''), 'base64').toString('utf8');
  ok('Word: التقرير والكتاب والتواقيع', /التقرير الأولي/.test(html) && /رفع تقرير أولي/.test(html) && /رئيس اللجنة/.test(html) && /لجنة تدقيق الدراسات والتصاميم<br>وتحديد المسؤولية/.test(html));
  // الطباعة: الصفحات الظاهرة فقط
  const pdf = await app.evaluate(async () => { const wc = global.__uni.views.co.webContents; await wc.executeJavaScript(`document.body.classList.add('pr339')`); const b = await wc.printToPDF({ pageSize: 'A4', printBackground: true, margins: { marginType: 'none' } }); await wc.executeJavaScript(`document.body.classList.remove('pr339')`); return b.toString('base64'); });
  const pb = Buffer.from(pdf, 'base64'); const np = (pb.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  ok('PDF: صفحات التقرير وكتاب الرفع فقط', np === doc.rep + doc.let, `${np} vs ${doc.rep + doc.let}`);
  if (OUT) fs.writeFileSync(path.join(OUT, 'تقرير-القرار-339-نموذج.pdf'), pb);
  if (OUT) { const img = await app.evaluate(async () => (await global.__uni.views.co.webContents.capturePage()).toPNG().toString('base64')); fs.writeFileSync(path.join(OUT, 'r339-ui.png'), Buffer.from(img, 'base64')); }
  // الحفظ في ملف البيانات
  await co(`document.querySelector('#r3Ov [data-r3a=close]').click()`); await sleep(1500);
  const saved = JSON.parse(fs.readFileSync(path.join(DD, 'ChangeOrders-Data.json'), 'utf8'));
  const rec = saved.records.find(x => x.project && x.project.fileNo === '9339');
  ok('حُفظ r339 مع السجل', rec && rec.r339 && rec.r339.status === 'approved' && rec.r339.items.length === 2 && rec.r339.split.designerPct === 70);
  ok('سجل بلا تفعيل القرار لا يُضاف إليه r339', await co(`(()=>{const r=migrate(newRecord());return !('r339' in r)})()`));
  await app.close();
  for (const [s, n, d] of R) console.log(s, n, d ? '— ' + d : '');
  const f = R.filter(x => x[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
