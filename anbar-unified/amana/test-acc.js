// ملف الحسابات (المرفوع والمصروف)، استمارة التدقيق بلا الرقابة المالية، وقالب أمر الإلغاء في المخاطبات — xvfb-run -a node test-acc.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const D = path.join(os.tmpdir(), 'amana-acc-test'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
/* إعدادات محفوظة من إصدار سابق فيها توقيع «قسم الرقابة والتدقيق الداخلي» */
const t0 = Date.now() - 1e6, mk = (id, no, name, adv) => ({ id, type: 'p', kind: 'p', year: 2025, orderNo: no, orderDate: '2025-03-01', name, district: 'الرمادي', amount: 200000000, exec: ['م.أ أ أ'], recv: ['م.ب ب ب'], advances: adv || [], progress: 0, status: 'new', updated: t0 });
fs.writeFileSync(path.join(D, 'AmanaProjects-Data.json'), JSON.stringify({ records: [
  { id: 'am-settings', type: 's', updated: t0, dedupeV: 2, audApp: [{ mark: 'دققت /', name: 'س', title: 'قسم الرقابة والتدقيق الداخلي' }, { mark: '', name: '', title: 'مدير قسم الشؤون الهندسية' }, { mark: 'اصادق', name: '', title: 'نائب المحافظ للشؤون الفنية' }] },
  mk('a', '101', 'صيانة طريق الف'), mk('b', '102', 'اكساء شارع باء', [{ id: 'x1', no: '1', date: '2025-04-01', raised: 30000000, paid: 30000000, cheque: '', note: '' }]),
  mk('c', '103', 'ترميم مدرسة جيم', [{ id: 'x2', src: 'xl', no: '1', date: '', raised: 50000000, paid: 50000000, cheque: '', note: 'السلف التشغيلية (ملف التخصيصات)' }]),
  mk('d', '104', 'انارة حي دال', [{ id: 'x3', no: '1', date: '', raised: 90000000, paid: 90000000 }])] }));
(async () => {
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, AMANA_DATA_DIR: D } });
  let pg = null; for (let i = 0; i < 40 && !pg; i++) { pg = app.windows().find(w => /shell\.html/.test(w.url())); if (!pg) await sleep(250); }
  await sleep(3000);
  const am = c => app.evaluate(async (_, c) => global.__amana.views.am.webContents.executeJavaScript(c), c);
  /* 1) استمارة قرار التدقيق */
  const au = await am(`(()=>{const s=S();const p=P().find(x=>x.id==='b'),a=p.advances[0];audObj(a);const h=audHtml(p,a);return {app:s.audApp.map(m=>m.title),ctl:/الرقابة|رقابة/.test(h)}})()`);
  ok('audit decision form: the financial-control signature is removed (also from saved settings)', !au.ctl && au.app.length === 4 && !au.app.some(t => /رقابة/.test(t)), JSON.stringify(au));
  ok('audit form approval: the Governor instead of the deputy (saved settings migrated too)', au.app[3] === 'محافظ الأنبار' && au.app[2] === 'معاون المحافظ للشؤون الفنية' && au.app[0] === 'مدير شعبة تنفيذ العمل أمانة' && !au.app.some(t => /نائب/.test(t)), JSON.stringify(au.app));
  const ce = await am(`(()=>{const p=P().find(x=>x.id==='b');p.status='done';p.doneDate='2025-09-01';certObj(p);const h=certPages(p);const L=document.createElement('div');L.innerHTML=h;const a3=L.querySelector('.appr3').textContent;return {gov:/السيد محافظ الأنبار/.test(a3),dep:/نائب المحافظ/.test(a3),adv:buildDoc(p,'adv').to}})()`);
  ok('completion certificate approvals: the Governor replaces the deputy governor', ce.gov && !ce.dep, JSON.stringify(ce));
  ok('advance request memo is addressed to the Governor', /محافظ الأنبار/.test(ce.adv) && !/نائب/.test(ce.adv), ce.adv);
  /* 2) ملف الحسابات بسلف مفصّلة (ترويسة في سطرين) */
  const r1 = await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>({v,s:X.int});
    const rows=[[t('مديرية الحسابات — سلف التنفيذ أمانة 2025')],[t('ت'),t('عدد الأمر الإداري'),t('اسم المشروع'),t('السلفة'),t(''),t('المبالغ'),t(''),t('رقم الصك')],[t(''),t(''),t(''),t('رقم السلفة'),t('تاريخ الصرف'),t('المرفوع'),t('المصروف'),t('')],
      [t(1),t('101'),t('صيانة طريق الف'),t(1),t('2025-05-02'),n(40000000),n(40000000),t('5501')],[t(2),t('101'),t('صيانة طريق الف'),t(2),t('2025-06-10'),n(30000000),n(25000000),t('5602')],
      [t(3),t('102'),t('اكساء شارع باء'),t(1),t('2025-04-01'),n(30000000),n(30000000),t('5410')],[t(4),t('102'),t('اكساء شارع باء'),t(2),t('2025-07-01'),n(20000000),n(20000000),t('5711')],
      [t(5),t('103'),t('ترميم مدرسة جيم'),t(1),t('2025-05-05'),n(60000000),n(55000000),t('5505')],[t(6),t('999'),t('مشروع غير موجود'),t(1),t(''),n(1000),n(1000),t('')],[t(''),t(''),t('المجموع'),t(''),t(''),n(150001000),n(140001000),t('')]];
    await importFiles([new File([XLW.book([{name:'سلف 2025',rows}])],'acc.xlsx')]);await new Promise(r=>setTimeout(r,300));
    const m=document.getElementById('accm');return {modal:!!m,txt:m?m.textContent:''}})()`);
  ok('accounts file recognised (two-row header) with a preview before applying', r1.modal && /سطور مقروءة: 6/.test(r1.txt) && /مشاريع طوبقت: 3/.test(r1.txt) && /لم يُعثر على مشروعه/.test(r1.txt) && /999/.test(r1.txt), r1.txt.slice(0, 300));
  await am(`(()=>{document.querySelector('#accm [data-x=no]').click();return 1})()`); await sleep(200);
  ok('«إلغاء» leaves the data unchanged', await am(`P().find(x=>x.id==='a').advances.length===0&&P().find(x=>x.id==='c').advances[0].src==='xl'`));
  await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>({v,s:X.int});const rows=[[t('ت'),t('عدد الأمر الإداري'),t('اسم المشروع'),t('رقم السلفة'),t('تاريخ الصرف'),t('المرفوع'),t('المصروف'),t('رقم الصك')],
      [t(1),t('101'),t('صيانة طريق الف'),t(1),t('2025-05-02'),n(40000000),n(40000000),t('5501')],[t(2),t('101'),t('صيانة طريق الف'),t(2),t('2025-06-10'),n(30000000),n(25000000),t('5602')],
      [t(3),t('102'),t('اكساء شارع باء'),t(1),t('2025-04-01'),n(30000000),n(30000000),t('5410')],[t(4),t('102'),t('اكساء شارع باء'),t(2),t('2025-07-01'),n(20000000),n(20000000),t('5711')],[t(5),t('103'),t('ترميم مدرسة جيم'),t(1),t('2025-05-05'),n(60000000),n(55000000),t('5505')]];
    await importFiles([new File([XLW.book([{name:'سلف 2025',rows}])],'acc.xlsx')]);await new Promise(r=>setTimeout(r,300));document.querySelector('#accm [data-x=ok]').click();return 1})()`); await sleep(800);
  const v = await am(`(()=>{const c=id=>calc(P().find(x=>x.id===id));const A=P().find(x=>x.id==='a');return {a:[c('a').raised,c('a').paid,c('a').n,A.status,A.advances[1].cheque,A.advances[1].date],b:[c('b').raised,c('b').paid,c('b').n],c:[c('c').raised,c('c').paid,c('c').n,P().find(x=>x.id==='c').advances.some(x=>x.src==='xl')]}})()`);
  ok('raised not taken from the accounts file (only the shortages form); per-advance rows: advances added with date and cheque; status «لم يباشر» → «قيد التنفيذ»', JSON.stringify(v.a) === JSON.stringify([0, 65000000, 2, 'run', '5602', '2025-06-10']), JSON.stringify(v.a));
  ok('an existing advance with the same number is updated, not duplicated', JSON.stringify(v.b) === JSON.stringify([30000000, 50000000, 2]), JSON.stringify(v.b));
  ok('detailed advances replace the «السلف التشغيلية» total from the allocation file', JSON.stringify(v.c) === JSON.stringify([0, 55000000, 1, false]), JSON.stringify(v.c));
  const saved = JSON.parse(fs.readFileSync(path.join(D, 'AmanaProjects-Data.json'), 'utf8')).records.find(r => r.id === 'a');
  ok('applied amounts are saved to the data file', saved && saved.advances.length === 2);
  /* 3) ملف حسابات بمجموع تراكمي لكل مشروع (بلا رقم سلفة) */
  await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>({v,s:X.int});const rows=[[t('رقم الامر'),t('المشروع'),t('المبلغ المرفوع'),t('المبلغ المسدد')],[t('102'),t('اكساء شارع باء'),n(80000000),n(70000000)],[t('104'),t('انارة حي دال'),n(50000000),n(50000000)]];
    await importFiles([new File([XLW.book([{name:'المصروف 2025',rows}])],'tot.xlsx')]);await new Promise(r=>setTimeout(r,300));window.__accTxt=document.getElementById('accm').textContent;document.querySelector('#accm [data-x=ok]').click();return 1})()`); await sleep(600);
  const w = await am(`(()=>{const c=id=>calc(P().find(x=>x.id===id));return {b:[c('b').raised,c('b').paid,c('b').n],d:[c('d').raised,c('d').paid],txt:window.__accTxt}})()`);
  ok('cumulative totals: a higher total adds the difference as an advance', JSON.stringify(w.b) === JSON.stringify([30000000, 70000000, 3]), JSON.stringify(w.b));
  ok('cumulative totals: a lower total is reported, not applied', JSON.stringify(w.d) === JSON.stringify([90000000, 90000000]) && /أقل من مجموع سلفه/.test(w.txt), JSON.stringify(w.d));
  await am(`(()=>{TAB='adv';render();return 1})()`); await sleep(200);
  /* 3ب) استمارة الحسابات المُصدَّرة: سطر بالمرفوع فقط، وسطر مطابق — يُذكر سبب كل منهما في التقرير */
  const fx = await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>({v,s:X.int});const rows=[[t('عدد الأمر الإداري'),t('اسم المشروع'),t('المبلغ المرفوع'),t('المبلغ المصروف')],[t('102'),t('اكساء شارع باء'),n(95000000),n(70000000)],[t('104'),t('انارة حي دال'),n(60000000),t('')]];
    await importFiles([new File([XLW.book([{name:'المرفوع والمصروف',rows}])],'2026.xlsx')]);await new Promise(r=>setTimeout(r,300));const tx=document.getElementById('accm').textContent;document.querySelector('#accm [data-x=r2p]').click();await new Promise(r=>setTimeout(r,300));const t2=document.getElementById('accm').textContent;document.querySelector('#accm [data-x=no]').click();window.__t2=t2;return tx})()`); await sleep(400);
  const t2 = await am(`window.__t2`);
  ok('accounts form: rows with raised only and rows equal to the program are explained in the report', /1 مشروع مصروفه في الملف مطابق/.test(fx) && /1 سطر في الملف فيه المبلغ المرفوع فقط/.test(fx) && /انارة حي دال/.test(fx), fx.slice(0, 600));
  ok('«اعتبر مبالغ عمود المرفوع مصروفاً» re-reads the raised-only rows as spent (preview before applying)', /عُدَّ المبلغ في عمود «المرفوع» مصروفاً في 1 سطر/.test(t2) && !/فيه المبلغ المرفوع فقط/.test(t2) && await am(`calc(P().find(x=>x.id==='d')).paid===90000000`), t2.slice(0, 500));
  ok('«💰 استيراد ملف الحسابات» button in the advances tab with the last import', await am(`/استيراد ملف الحسابات/.test(document.body.textContent)&&/آخر استيراد: tot\\.xlsx/.test(document.body.textContent)`));
  /* 4) قالب أمر الإلغاء في المخاطبات */
  await pg.evaluate(() => document.querySelector('[data-go=aml]').click()); await sleep(3500);
  const lt = c => app.evaluate(async (_, c) => global.__amana.views.aml.webContents.executeJavaScript(c), c);
  const tp = await lt(`(()=>{const r=DB.records.find(x=>x.id==='aml-tpl-cancel');return {tpl:!!(r&&r.tpl),name:r&&r.tplName,body:r&&r.body,t:r&&r.tables.length,box:(document.getElementById('hTpls')||{}).textContent||''}})()`);
  ok('«📁 القوالب» has the cancellation order template', tp.tpl && /إلغاء أمر إداري/.test(tp.name) && /إلغاء أمرنا الإداري/.test(tp.body) && /إعفاء السادة رئيس وأعضاء لجنة تنفيذ العمل ولجنة التسلم/.test(tp.body) && tp.t === 2 && /إلغاء أمر إداري/.test(tp.box), JSON.stringify({ name: tp.name, t: tp.t, box: tp.box.slice(0, 120) }));
  await lt(`(()=>{showAmanaOrder();const m=document.getElementById('otModal');m.querySelector('input[name=otk][value=amx]').click();const s=m.querySelector('#amP');s.value='a';s.dispatchEvent(new Event('change',{bubbles:true}));m.querySelector('[data-otf=reason]').value='لعدم توفر التخصيص المالي';m.querySelector('[data-ot=go]').click();return 1})()`); await sleep(3000);
  const lf = JSON.parse(fs.readFileSync(path.join(D, 'AmanaLetters-Data.json'), 'utf8')).records.filter(r => r.type === 'order' && !r.tpl).pop() || {};
  ok('«+ أمر إداري» ← «إلغاء أمر إداري»: filled from the project, both committees listed and released', /إلغاء أمرنا الإداري ذي العدد 101/.test(lf.body || '') && /صيانة طريق الف/.test(lf.body || '') && /لعدم توفر التخصيص المالي/.test(lf.body || '') && (lf.tables || []).length === 2 && /أ أ أ/.test(JSON.stringify(lf.tables)), (lf.body || '').slice(0, 260));
  const n0 = JSON.parse(fs.readFileSync(path.join(D, 'AmanaLetters-Data.json'), 'utf8')).records.filter(r => r.id === 'aml-tpl-cancel').length;
  await app.close();
  /* إعادة التشغيل لا تكرر القالب */
  const app2 = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, AMANA_DATA_DIR: D } }); await sleep(3500);
  await app2.evaluate(async () => global.__amana.go('aml')); await sleep(2500); await app2.close();
  const n1 = JSON.parse(fs.readFileSync(path.join(D, 'AmanaLetters-Data.json'), 'utf8')).records.filter(r => /إلغاء أمر إداري/.test(r.tplName || '')).length;
  ok('the template is created once (not duplicated on restart)', n0 === 1 && n1 === 1, `${n0}/${n1}`);
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
