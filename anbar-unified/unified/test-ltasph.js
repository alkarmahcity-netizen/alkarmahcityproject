// المخاطبات — «قرار لجنة الاسفلت (40-50)»: نوع مستند جديد بجانب الكتاب والمطالعة والأمر الإداري والمذكرة.
// النص الثابت والبنود والكتب المرفقة ومستطيل التوصيات وتواقيع الأعضاء ومدير القسم و«اصادق»، الصفحة الواحدة، Word، وانتقال الأعضاء الى القرار التالي.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const OUT = process.env.ASPH_OUT || '';
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ltasph-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d');
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48527', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  await pg.evaluate(() => window.desktop.go('lt')); await sleep(2500);
  const lt = c => app.evaluate(async (_, c) => global.__uni.views.lt.webContents.executeJavaScript(c), c);
  ok('زر «+ قرار لجنة الاسفلت» في الصفحة الرئيسية', await lt(`!!document.querySelector('[data-act=new][data-t=asph]')`));
  await lt(`(()=>{window.confirm=()=>true;document.querySelector('[data-act=new][data-t=asph]').click();return 1})()`); await sleep(1500);
  ok('نموذج إدخال القرار', await lt(`R().type==='asph'&&!!document.querySelector('[data-b="asph.project"]')&&document.querySelectorAll('[data-b^="asph.members."][data-b$=".name"]').length===8`));
  const typ = (b, v) => lt(`(()=>{const el=document.querySelector('[data-b="${b}"]');if(!el)return 'missing ${b}';el.value=${JSON.stringify(v)};el.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  const errs = []; const T1 = async (b, v) => { const x = await typ(b, v); if (x !== 1) errs.push(x); };
  await T1('asph.orderNo', '18244'); await T1('asph.orderDate', '2026-07-22');
  await T1('asph.project', 'تبليط طريق السجارية بطول 2000م / الرمادي'); await T1('asph.company', 'شركة الاختبار');
  await T1('asph.letters.0.no', '2879'); await T1('asph.letters.0.date', '2026-11-24'); await T1('asph.letters.1.no', '78'); await T1('asph.letters.1.date', '2026-11-24');
  await T1('asph.pct', '60'); await T1('asph.qty', '436');
  const names = ['عضو أول', 'عضو ثان', 'عضو ثالث', 'عضو رابع', 'عضو خامس', 'عضو سادس', 'معاون الرئيس', 'رئيس اللجنة'];
  for (let i = 0; i < 8; i++) await T1(`asph.members.${i}.name`, names[i]);
  await sleep(1200);
  ok('الحقول أُدخلت', errs.length === 0, errs.join('|'));
  ok('عنوان القرار يتبع اسم المشروع (للقائمة والبحث)', await lt(`R().subject`) === 'قرار لجنة الاسفلت – تبليط طريق السجارية بطول 2000م / الرمادي');
  await lt(`forOutput()`); await sleep(1500);
  const pv = await lt(`(()=>{const P=[...document.querySelectorAll('#pages .page')],t=P.map(p=>p.innerText).join('\\n').replace(/\\s+/g,' ');return {n:P.length,asph:P[0]&&P[0].classList.contains('asph'),t,
    rows:[...document.querySelectorAll('#pages .asmr')].map(x=>x.children.length),
    over:(()=>{const p=P[0],f=p.querySelector('.asf').getBoundingClientRect(),b=p.querySelector('.lhb').getBoundingClientRect();return f.bottom<=b.top+1;})(),
    noTo:!P[0].querySelector('.to,.subj,.sig'),box:!!P[0].querySelector('.asbox')}})()`);
  ok('صفحة واحدة بتصميم القرار', pv.n === 1 && pv.asph, String(pv.n));
  const A = s => s.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); const has = s => pv.t.includes(s) || pv.t.includes(A(s));
  ok('تحت الترويسة: «لجنة الاسفلت ٤٠-٥٠» على اليمين و«قرار لجنة الاسفلت ٤٠-٥٠» في الوسط', await lt(`(()=>{const p=document.querySelector('#pages .page'),c=p.querySelector('.mrow .cmt'),t=p.querySelector('.ordt');window.__dbg=JSON.stringify({c:c&&c.textContent,t:t&&t.textContent,ta:t&&getComputedStyle(t).textAlign,cr:c&&c.getBoundingClientRect().right,tr:t&&t.getBoundingClientRect().right});return !!c&&c.textContent==='لجنة الاسفلت ٤٠-٥٠'&&!!t&&t.textContent==='قرار لجنة الاسفلت ٤٠-٥٠'&&getComputedStyle(t).textAlign==='center'&&(()=>{const cr=c.getBoundingClientRect(),tr=t.getBoundingClientRect();return cr.right>=tr.right-1&&cr.width<tr.width/2&&cr.top<tr.top;})()})()`), await lt('window.__dbg'));
  ok('الديباجة', has('إشارة إلى الأمر الإداري ذي العدد (18244)') && has('والصادر من مكتب نائب المحافظ للشؤون الفنية تم تدقيق الطلب الخاص بتجهيز مادة الاسفلت (40-50) وكما يلي:'), pv.t.slice(0, 300));
  ok('البنود والكتب المرفقة', has('اسم المشروع: تبليط طريق السجارية') && has('الشركة المنفذة: شركة الاختبار') && has('مرفق بكتاب مديرية طرق وجسور الانبار المرقم ( 2879 )') && has('مرفق بكتاب (د.م.م) المرقم ( 78 )') && has('نسبة إنجاز المشروع الفعلية: 60 %') && has('كمية القير الكلية للمشروع: 436 طن'));
  ok('مستطيل التوصيات', pv.box && has('التوصيات:') && has('توصي اللجنة بتجهيز الكمية أعلاه.'));
  ok('التواقيع: 5 ثم 3، ثم مدير القسم و«اصادق» نائب المحافظ', JSON.stringify(pv.rows) === '[5,3]' && has('سكرتير اللجنة') && has('معاون رئيس اللجنة') && has('مدير القسم الهندسي') && has('اصادق') && has('نائب المحافظ للشؤون الفنية'), JSON.stringify(pv.rows));
  ok('لا «الى /» ولا «م /» ولا توقيع الكتاب', pv.noTo);
  ok('المحتوى فوق الترويسة السفلى', pv.over);
  // Word
  const dx = await lt(`(async()=>{const z=buildDocx(R());const u=z instanceof Blob?new Uint8Array(await z.arrayBuffer()):z instanceof Uint8Array?z:new Uint8Array(z);let b='';for(let i=0;i<u.length;i+=8192)b+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(b)})()`);
  const buf = Buffer.from(dx, 'base64'); fs.writeFileSync(path.join(T, 'a.docx'), buf);
  let xml = ''; try { xml = require('child_process').execSync(`unzip -p "${path.join(T, 'a.docx')}" word/document.xml`).toString('utf8'); } catch (e) { }
  const xt = (xml.match(/<w:t[^>]*>([^<]*)<\/w:t>/g) || []).map(x => x.replace(/<[^>]+>/g, '')).join('');
  ok('Word: النص والتوصيات والتواقيع', /تم تدقيق الطلب الخاص بتجهيز مادة الاسفلت/.test(xt) && /التوصيات:/.test(xt) && /قرار لجنة الاسفلت ٤٠-٥٠/.test(xt) && /اصادق/.test(xt) && /رئيس اللجنة/.test(xt) && !/الى \//.test(xt), xt.slice(0, 120));
  if (OUT) fs.writeFileSync(path.join(OUT, 'قرار-لجنة-الاسفلت-نموذج.docx'), buf);
  // 2.39.3: حجم وخط التواقيع لهذا القرار (لمنع نزول الاسم الطويل لسطر ثانٍ)
  const ctl = await lt(`!!document.querySelector('[data-b="asph.sgFz"]')&&!!document.querySelector('select[data-b="asph.sgFf"]')`);
  ok('حقلا «حجم خط التواقيع» و«خط التواقيع» في نموذج القرار', ctl);
  await T1('asph.members.0.name', 'اسم طويل جداً للاختبار مع لقب العائلة');
  const fz0 = await lt(`(()=>{forOutput();const c=document.querySelector('#pages .asm .asmc');return parseFloat(getComputedStyle(c).fontSize)})()`); await sleep(600);
  await T1('asph.sgFz', '10');
  await lt(`(()=>{const el=document.querySelector('select[data-b="asph.sgFf"]');el.value='Arial';el.dispatchEvent(new Event('change',{bubbles:true}));el.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); await sleep(900);
  const sg = await lt(`(()=>{forOutput();const c=document.querySelector('#pages .asm .asmc'),n=c.querySelector('.asn'),cs=getComputedStyle(c);return {fz:parseFloat(cs.fontSize),ff:cs.fontFamily,lines:Math.round(n.getBoundingClientRect().height/parseFloat(getComputedStyle(n).lineHeight)),v:R().asph.sgFz,f:R().asph.sgFf}})()`); await sleep(400);
  ok('تصغير حجم التواقيع يطبَّق على القرار (المعاينة والطباعة)', sg.fz < fz0 && sg.v == 10, JSON.stringify({ fz0, sg }));
  ok('تغيير خط التواقيع يطبَّق على القرار', /Arial/.test(sg.ff) && sg.f === 'Arial', sg.ff);
  const dx2 = await lt(`(async()=>{const z=buildDocx(R());const u=z instanceof Blob?new Uint8Array(await z.arrayBuffer()):z instanceof Uint8Array?z:new Uint8Array(z);let b='';for(let i=0;i<u.length;i+=8192)b+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(b)})()`);
  fs.writeFileSync(path.join(T, 'b.docx'), Buffer.from(dx2, 'base64')); let x2 = ''; try { x2 = require('child_process').execSync(`unzip -p "${path.join(T, 'b.docx')}" word/document.xml`).toString('utf8'); } catch (e) { }
  const k = x2.indexOf('اسم طويل جداً'), seg = x2.slice(Math.max(0, x2.lastIndexOf('<w:r>', k)), k);
  ok('Word: حجم وخط التواقيع نفسه', /w:sz w:val="20"/.test(seg) && /Arial/.test(seg), seg.slice(0, 300));
  await T1('asph.members.0.name', names[0]);
  if (OUT) { const pdf = await app.evaluate(async () => (await global.__uni.views.lt.webContents.printToPDF({ pageSize: 'A4', printBackground: true, margins: { marginType: 'none' } })).toString('base64')); fs.writeFileSync(path.join(OUT, 'قرار-لجنة-الاسفلت-نموذج.pdf'), Buffer.from(pdf, 'base64')); }
  // القرار التالي يأخذ الأعضاء والأمر الإداري
  await lt(`(()=>{persist();document.querySelector('[data-act=home]')&&document.querySelector('[data-act=home]').click();return 1})()`); await sleep(1000);
  await lt(`(()=>{document.querySelector('[data-act=new][data-t=asph]').click();return 1})()`); await sleep(1200);
  const n2 = await lt(`(()=>{const a=R().asph;return {o:a.orderNo,m:a.members.map(x=>x.name).join(','),p:a.project,l:a.letters.map(x=>x.from+'|'+x.no).join(',')}})()`);
  ok('القرار الجديد يأخذ الأمر الإداري والأعضاء من السابق، والمشروع والكتب فارغة', n2.o === '18244' && n2.m === names.join(',') && n2.p === '' && n2.l === 'مديرية طرق وجسور الانبار|,(د.م.م)|', JSON.stringify(n2));
  ok('السجلات تُحفظ بالنوع asph', await lt(`DB.records.filter(r=>r.type==='asph').length===2`));
  ok('بقية الأنواع كما هي', await lt(`JSON.stringify(Object.keys(TYPE_AR))`) === JSON.stringify(['letter', 'memo', 'order', 'note', 'asph']));
  await app.close();
  for (const [s, n, d] of R) console.log(s, n, d ? '— ' + d : '');
  const f = R.filter(x => x[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
