// ملف نظام الحسابات (ورقتا Projects وExpenses): مطابقة المشروع باسمه وبأسماء لجنة التنفيذ في خانة «اسم الشركة»، والسلف التشغيلية،
// والمصروف الكلي للسنوات السابقة، والمستندات المكررة، وتقدّم الملف التفصيلي على ملف المجاميع — xvfb-run -a node test-acc-sys.js   (بيانات وهمية)
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const D = path.join(os.tmpdir(), 'amana-accsys-test'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const t0 = Date.now() - 1e6, mk = (id, year, no, name, amount, exec, x) => Object.assign({ id, type: 'p', kind: 'p', year, orderNo: no, orderDate: year + '-03-01', name, district: 'الرمادي', amount, exec, recv: ['م.ر ر ر'], advances: [], progress: 0, status: 'run', updated: t0 }, x || {});
fs.writeFileSync(path.join(D, 'AmanaProjects-Data.json'), JSON.stringify({ records: [
  { id: 'am-settings', type: 's', updated: t0, dedupeV: 2 },
  /* سلفة من استيراد سابق للحسابات (الإصدار 1.13: رقم المستند في خانة الصك، منقولة من أمر مكرر) + مرفوع اللجنة من استمارة النواقص */
  mk('a', 2025, '501', 'تبليط شارع الربيع في حي الف', 150000000, ['م.سامر خالد ناجي', 'م. وليد حسن عبد الله', 'السيد ماهر علي صالح'], { advances: [
    { id: 'o1', no: '2', date: '2026-05-01', raised: 30000000, paid: 30000000, cheque: '', note: 'من ملف الحسابات — من الأمر 777', src: 'acc' },
    { id: 'o2', no: '1', date: '', raised: 120000000, paid: 70000000, cheque: '', note: 'من استمارة إكمال النواقص', src: 'fill' }] }),
  /* مشروعان بالمبلغ نفسه، وملف الحسابات يكتب لكليهما الاسم نفسه: لا يفرّق بينهما إلا لجنة التنفيذ */
  mk('b1', 2025, '502', 'انشاء جدار ساند بطول 100م في منطقة باء', 100000000, ['م.قاسم نوري جاسم', 'م.هالة سعد محمد', 'السيد بكر عمر داود']),
  mk('b2', 2026, '602', 'انشاء جدار ساند بطول 250م في منطقة باء', 100000000, ['م.قاسم نوري جاسم', 'م.نادية فارس حميد', 'السيد زيد طارق سالم']),
  /* سجل مكرر: المبلغ يذهب إلى المشروع الأصلي */
  mk('m', 2026, '610', 'تاهيل مدرسة جيم', 80000000, ['م.رافد صباح كريم', 'م.لمى عادل فاضل', 'السيد حمزة سالم عيد']),
  mk('d', 2026, '611', 'تأهيل مدرسة جيم الابتدائية', 80000000, ['م.فراس كامل سعيد', 'م.لمى عادل فاضل', 'السيد حمزة سالم عيد'], { dupOf: 'm' }),
  /* مشروع آخر بلجنة مشتركة في عضو واحد ولا يشبه الاسم: لا يطابق */
  /* مبالغ استمارة النواقص (تراكمية) مع نسخ منقولة من أوامر مكررة: تبقى مرة واحدة */
  mk('f', 2025, '630', 'تبليط طريق قرية هاء', 90000000, ['م.ياسين فهد علي'], { advances: [{ id: 'f1', no: '1', date: '', raised: 90000000, paid: 0, cheque: '', note: 'من استمارة إكمال النواقص' },
    { id: 'f2', no: '1', date: '', raised: 90000000, paid: 0, cheque: '', note: 'من استمارة إكمال النواقص — من الأمر 631' }, { id: 'f3', no: '1', date: '', raised: 89000000, paid: 0, cheque: '', note: 'من استمارة إكمال النواقص — من الأمر 632' }] }),
  /* بقايا استيراد الإصدار 1.13 لملف نظام الحسابات (رقم المستند في خانة الصك، وسطر فارغ) على مشروع لا يطابقه الملف: تُحذف عند الفتح */
  mk('q', 2026, '640', 'انشاء مظلة مدرسة كاف', 30000000, ['م.نزار حامد سعد'], { advances: [{ id: 'q1', no: '1', date: '2026-03-24', raised: 20000000, paid: 20000000, cheque: '05/ 0249', note: 'من ملف الحسابات — من الأمر 9', src: 'acc' },
    { id: 'q2', no: '2', date: '', raised: 0, paid: 0, cheque: '', note: 'من ملف الحسابات — منافذ حدودية', src: 'acc' }, { id: 'q3', no: '3', date: '2026-04-01', raised: 5000000, paid: 5000000, cheque: '7788', note: 'من ملف الحسابات', src: 'acc' }] }),
  /* حالة بطاقة الجزرة الوسطية: مرفوع منسوخ من المصروف في سلف الحسابات، وبقايا استيراد سابق بلا نظام الحسابات، ومرفوع استمارة النواقص */
  mk('u', 2025, '650', 'رفع ركام ساحة عين', 246500000, ['م.نزار حامد سعد'], { advances: [
    { id: 'u0', no: '0', date: '', raised: 49000000, paid: 49000000, cheque: '', note: 'مصروف سابق: الفرق', src: 'accprev', sys: 1 },
    { id: 'u2', no: '2', date: '', raised: 228300000, paid: 228300000, cheque: '', note: 'من ملف الحسابات', src: 'acc' },
    { id: 'u3', no: '3', date: '2026-12-14', raised: 18200000, paid: 18200000, cheque: '4822', note: 'من ملف الحسابات', src: 'acc', sys: 1 },
    { id: 'u4', no: '4', date: '2026-03-24', raised: 179300000, paid: 179300000, cheque: '4000', note: 'من ملف الحسابات', src: 'acc', sys: 1 },
    { id: 'u6', no: '6', date: '', raised: 444000000, paid: 444000000, cheque: '', note: 'مجموع المرفوع والمصروف (ملف الحسابات)', src: 'acct' },
    { id: 'u7', no: '7', date: '', raised: 246500000, paid: 0, cheque: '', note: 'من استمارة إكمال النواقص', src: 'fill' }] }),
  /* حالة 29147: الصرف نفسه مرتين (رقم المستند في خانة الصك + الصك) وكلاهما من نظام الحسابات */
  mk('w', 2025, '660', 'فك اختناق شبكة حي طاء', 162850000, ['م.نزار حامد سعد'], { advances: [
    { id: 'w2', no: '2', date: '2026-05-18', raised: 0, paid: 162850000, cheque: '11/ 0519', note: 'من ملف الحسابات', src: 'acc', sys: 1 },
    { id: 'w3', no: '3', date: '2026-05-18', raised: 0, paid: 162850000, cheque: '4283', note: 'من ملف الحسابات — كامل المبلغ', src: 'acc', sys: 1 }] }),
  /* أمر أصلي وملحقه بالاسم نفسه، والملحق بلا مبلغ ومكتوب في ملاحظاته «ملحق الامر الإداري 670» (حالة 18331/26425) */
  mk('k1', 2025, '670', 'انشاء بناية شعبة زراعة ياء', 248940000, ['م.حسام عنيد رشيد'], { orderDate: '2025-08-13', notes: 'ملحق الامر الإداري 680 في 2/11/2025' }),
  mk('k2', 2025, '680', 'انشاء بناية شعبة زراعة ياء', 0, ['م.حسام عنيد رشيد'], { orderDate: '2025-11-02', notes: 'ملحق الامر الإداري 670 في 13/8/2025' }),
  mk('v', 2026, '690', 'تبليط الطرق الفرعية لمنطقة واو', 181000000, ['م.ثامر حسين علي', 'م.رعد فالح كريم', 'السيد عمار ياسين طه']),
  mk('z', 2026, '620', 'صيانة مولدات دائرة الكهرباء', 40000000, ['م.قاسم نوري جاسم', 'م.غيث مالك حسن', 'السيد فادي ناصر علي'])] }));
(async () => {
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, AMANA_DATA_DIR: D } });
  let pg = null; for (let i = 0; i < 40 && !pg; i++) { pg = app.windows().find(w => /shell\.html/.test(w.url())); if (!pg) await sleep(250); }
  await sleep(3000);
  const am = c => app.evaluate(async (_, c) => global.__amana.views.am.webContents.executeJavaScript(c), c);
  const book = `(()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>v===''?t(''):({v,s:X.int});
    const PH=['اسم الخطة','اسم المشروع','اسم الشركة','الكلفة الكلية (مبلغ العقد)','مبلغ العقد بعد التغيير','مجموع المصروف الكلي','المصروف الكلي + الاشراف والمراقبة','مصروف 11319\\n(2026)','مصروف 11514\\n(2026)','امانات 11319\\n(2026)','امانات 11514\\n(2026)','السلف التشغيلية','حالة المشروع'];
    const pr=(plan,name,com,cost,prev,tot,c1,c2,op,stt)=>[t(plan),t(name),t(com),n(cost),n(cost),n(prev),n(tot),n(''),n(c1),n(''),n(c2),n(op),t(stt||'')];
    const Prj=[[t('')],PH.map(t),
      pr('إعادة الاستقرار','تبليط شارع الربيع / حي الف','سامر خالد ناجي / وليد حسن عبد الله / ماهر علي صالح',150000000,100000000,150000000,50000000,'',20000000),
      pr('تشغيلية','تبليط شارع الربيع / حي الف','سامر خالد ناجي / وليد حسن عبد الله / ماهر علي صالح',150000000,'','','','',20000000),
      pr('منافذ حدودية','انشاء جدار ساند في منطقة باء','قاسم نوري جاسم / هالة سعد محمد / بكر عمر داود',100000000,100000000,100000000,'','',''),
      pr('منافذ حدودية','انشاء جدار ساند في منطقة باء','قاسم نوري جاسم / نادية فارس حميد / زيد طارق سالم',100000000,'',60000000,'',60000000,''),
      pr('إعادة الاستقرار','تأهيل مدرسة جيم الابتدائية','فراس كامل سعيد / لمى عادل فاضل / حمزة سالم عيد',80000000,'',80000000,80000000,'',''),
      pr('إعادة الاستقرار','تجهيز منظومة كاميرات','شركة النور للمقاولات العامة / علي حسن',900000000,'',300000000,300000000,'',''),
      pr('تشغيلية','تبليط الطرق الفرعية لمنطقة واو','ثامر حسين علي / صباح نوري عدنان / عمار ياسين طه',181000000,'',0,'','','','فسخ عقد'),
      pr('تشغيلية','تبليط الطرق الفرعية لمنطقة واو','ثامر حسين علي / رعد فالح كريم / عمار ياسين طه',181000000,'',0,'','','',''),
      pr('تشغيلية','أجور تجهيز الوقود للدوائر لشهر اذار','قاسم نوري جاسم / ياسر عبد كريم / عمر داود سلمان',30000000,'',30000000,30000000,'','')];
    const EH=['ت','اسم المشروع','اسم الشركة','التبويب','الكلفة الكلية (مبلغ العقد)','مبلغ العقد بعد التغيير','المصروف التراكمي','مصروف 11319','امانات 11319','مصروف 11514','امانات 11514','سلفة تشغيلية','تفاصيل المستند','رقم المستند','تاريخ المستند','سنة المصروف','مبلغ المستند','رقم الصك','تاريخ الصك','مبلغ الصك','تأمينات نظامية','ضرائب','سلف تشغيلية'];
    const ex=(i,name,com,cost,c1,c2,op,det,no,dt,chq,ded)=>[t(i),t(name),t(com),t('6452'),n(cost),n(cost),n(''),n(''),n(''),n(c1),n(c2),n(op),t(det),t(no),t(dt),t('2026'),n((+c1||0)+(+c2||0)+(+op||0)),t(chq),t(dt),n(''),n(''),n(''),n(ded)];
    const Exp=[[t('|')],[t('|'),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t('معلومات المستند')],EH.map(t),
      [t(0),t('يجب عدم حذف هذا الصف'),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t(''),t('00/ 0000')],
      ex(1,'تبليط شارع الربيع / حي الف','سامر خالد ناجي / وليد حسن عبد الله / ماهر علي صالح',150000000,'','',20000000,'تشغيلية','02/ 0091','2026-02-01','3001',''),
      ex(2,'تبليط شارع الربيع / حي الف','سامر خالد ناجي / وليد حسن عبد الله / ماهر علي صالح',150000000,50000000,'','','السلفة الثانية','09/ 0413','2026-05-01','3002',20000000),
      ex(3,'انشاء جدار ساند في منطقة باء','قاسم نوري جاسم / نادية فارس حميد / زيد طارق سالم',100000000,'',60000000,'','السلفة الاولى','10/ 0500','2026-06-01','3003',''),
      ex(4,'تأهيل مدرسة جيم الابتدائية','فراس كامل سعيد / لمى عادل فاضل / حمزة سالم عيد',80000000,80000000,'','','كامل المبلغ','11/ 0600','2026-07-01','3004',''),
      ex(5,'تأهيل مدرسة جيم الابتدائية','فراس كامل سعيد / لمى عادل فاضل / حمزة سالم عيد',80000000,80000000,'','','كامل المبلغ','12/ 0700','2026-08-01','3005',''),
      ex(6,'أجور تجهيز الوقود للدوائر لشهر اذار','قاسم نوري جاسم / ياسر عبد كريم / عمر داود سلمان',30000000,30000000,'','','كامل المبلغ','13/ 0800','2026-03-01','3006',''),
      ex(8,'تبليط الطرق الفرعية لمنطقة واو','ثامر حسين علي / صباح نوري عدنان / عمار ياسين طه',181000000,'','',36000000,'تشغيلية','14/ 0680','2026-07-19','4449',''),
      ex(9,'تبليط الطرق الفرعية لمنطقة واو','ثامر حسين علي / رعد فالح كريم / عمار ياسين طه',181000000,'','',36000000,'تشغيلية','15/ 0731','2026-08-09','4502',''),
      ex(7,'تجهيز منظومة كاميرات','شركة النور للمقاولات العامة / علي حسن',900000000,300000000,'','','سلفة اولى','14/ 0900','2026-04-01','3007','')];
    return XLW.book([{name:'Projects',rows:Prj},{name:'Expenses',rows:Exp}]);})()`;
  const imp = (nm, src) => am(`(async()=>{await importFiles([new File([${src}],'${nm}')]);await new Promise(r=>setTimeout(r,400));const m=document.getElementById('accm');const t=m?m.textContent:'';if(m)m.querySelector('[data-x=ok]').click();await new Promise(r=>setTimeout(r,400));return t})()`);
  const st = () => am(`(()=>{const o={};['a','b1','b2','m','d','z','v'].forEach(id=>{const p=P().find(x=>x.id===id),c=calc(p);o[id]={paid:c.paid,raised:c.raised,n:p.advances.length,adv:p.advances.map(a=>[a.src,a.paid,a.date,a.cheque].join('|'))};});return o})()`);
  const uu = await am(`(()=>{const c=calc(P().find(x=>x.id==='u'));return [c.raised,c.paid,c.rem,P().find(x=>x.id==='u').advances.map(a=>a.id).join(',')].join('|')})()`);
  ok('on opening: raised only from the shortages form (copies of paid in accounts lines cleared), leftovers of earlier imports removed', uu === '246500000|246500000|0|u0,u3,u4,u7', uu);
  const ww = await am(`(()=>{const p=P().find(x=>x.id==='w');return p.advances.map(a=>a.id).join(',')+'|'+calc(p).paid})()`);
  ok('the same payment recorded twice (document number as cheque and the cheque) kept once on opening', ww === 'w3|162850000', ww);
  const kk = await am(`(()=>{dedupe();const a=P().find(x=>x.id==='k1'),b=P().find(x=>x.id==='k2');return [a.kind,a.dupOf||'',b.kind,b.addOf,b.dupOf||''].join('|')})()`);
  ok('an addendum named like its order with no amount (noted «ملحق الامر الإداري N») is an addendum of the older order; the order stays a project', kk === 'p||add|670|', kk);
  const qq = await am(`(()=>{const p=P().find(x=>x.id==='q');return p.advances.map(a=>a.id).join(',')})()`);
  ok('leftovers of the 1.13 accounts-system import (document number as cheque, empty lines) removed once on opening; other accounts advances kept', qq === 'q3', qq);
  const mg = await am(`(()=>{const p=P().find(x=>x.id==='f');return {n:p.advances.length,src:p.advances.map(a=>a.src).join(','),r:calc(p).raised}})()`);
  ok('shortages-form raised amounts copied from duplicate orders are kept once (raised no longer multiplied)', mg.n === 1 && mg.src === 'fill' && mg.r === 90000000, JSON.stringify(mg));
  const sum0 = `(()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>({v,s:X.int});return XLW.book([{name:'المرفوع والمصروف',rows:[[t('السنة'),t('عدد الأمر الإداري'),t('اسم المشروع'),t('المبلغ المرفوع'),t('المبلغ المصروف'),t('المعرّف')],[t(2025),t('501'),t('تبليط شارع الربيع في حي الف'),n(300000000),n(300000000),t('a')],[t(2025),t('630'),t('تبليط طريق قرية هاء'),n(90000000),n(40000000),t('f')]]}]);})()`;
  const t1 = await am(`(async()=>{await importFiles([new File([${sum0}],'old.xlsx'),new File([${book}],'Projects_2026.xlsx')]);await new Promise(r=>setTimeout(r,400));const m=document.getElementById('accm');const t=m?m.textContent:'';if(m)m.querySelector('[data-x=ok]').click();await new Promise(r=>setTimeout(r,400));return t})()`);
  const s1 = await st(); const fz = await am(`(()=>{const p=P().find(x=>x.id==='f'),c=calc(p);return [c.raised,c.paid,p.advances.length]})()`);
  ok('both files imported together: the accounts-system documents win for the same project (summary row left), other projects take the summary; shortages-form raised kept, its paid from the accounts',
    /في الملفين معاً[^:]*: 1/.test(t1) && JSON.stringify(fz) === JSON.stringify([90000000, 40000000, 2]), JSON.stringify(fz));
  ok('accounts-system file recognised (Projects + Expenses), company and ledger rows left out', /ملف نظام الحسابات: المصروف الكلي لكل مشروع/.test(t1) && /ملف نظام الحسابات: مستندات الصرف/.test(t1) && /سطور شركات وقيود \(ليست تنفيذ أمانة\) تُركت: 2/.test(t1), t1.slice(0, 400));
  ok('project with operating advance + later payment + prior-year spending: paid = its total once (150M), no double counting',
    s1.a.paid === 150000000 && s1.a.adv.includes('accprev|100000000||') && s1.a.adv.some(x => /^acc\|20000000\|2026-02-01\|3001$/.test(x)) && s1.a.adv.some(x => /^acc\|30000000\|2026-05-01\|3002$/.test(x)), JSON.stringify(s1.a));
  ok('an old accounts-import copy of the same payment is removed (no double payment); raised only from the shortages form (120M; the 300M in the finance file not added), paid only from the documents; raised is not set equal to paid',
    s1.a.paid === 150000000 && s1.a.raised === 120000000 && s1.a.n === 4 && !s1.a.adv.some(x => /09\/ 0413/.test(x)) && s1.a.adv.includes('fill|0||') && /سلف من استيراد سابق للحسابات حُذفت[^:]*: 1/.test(t1), JSON.stringify(s1.a));
  ok('same name and amount: matched by execution committee (2025 → 100M total, 2026 → 60M document)', s1.b1.paid === 100000000 && s1.b2.paid === 60000000 && s1.b2.adv.length === 1, JSON.stringify([s1.b1, s1.b2]));
  ok('a cheque of a «فسخ عقد» row with zero total (re-issued after a committee member left) is not counted: the operating advance counted once', s1.v.paid === 36000000 && s1.v.adv.join() === 'acc|36000000|2026-08-09|4502' && /فسخ عقد/.test(t1), JSON.stringify(s1.v));
  ok('duplicate record: the amount goes to the original project; documents above the total (repeated document) → the total is taken', s1.m.paid === 80000000 && s1.d.paid === 0 && /اعتُمد المصروف الكلي: 610/.test(t1), JSON.stringify([s1.m, s1.d]));
  ok('a project sharing one committee member but with another name is not matched; committee expenses that are not projects are reported, not applied',
    s1.z.paid === 0 && /سطر لم يُعثر على مشروعه/.test(t1) && /أجور تجهيز الوقود/.test(t1), JSON.stringify(s1.z));
  ok('operating advances counted once (deducted part subtracted from the later payment)', /سلف تشغيلية حُسبت مصروفاً[^:]*: 3/.test(t1) && /مصروف السنوات السابقة: 1/.test(t1), '');
  const t2 = await imp('Projects_2026.xlsx', book); const s2 = await st();
  ok('re-importing the same file changes nothing (documents updated, not added again)', JSON.stringify(s2) === JSON.stringify(s1) && /سلف أُضيفت: 0/.test(t2), t2.slice(0, 300));
  /* ملف مجاميع (استمارة الحسابات) بعده: لا يغيّر ما جاء من المستندات */
  const sum = `(()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>({v,s:X.int});return XLW.book([{name:'المرفوع والمصروف',rows:[[t('السنة'),t('عدد الأمر الإداري'),t('اسم المشروع'),t('المبلغ المرفوع'),t('المبلغ المصروف'),t('المعرّف')],[t(2025),t('501'),t('تبليط شارع الربيع في حي الف'),n(300000000),n(300000000),t('a')],[t(2026),t('620'),t('صيانة مولدات دائرة الكهرباء'),n(10000000),n(10000000),t('z')]]}]);})()`;
  const t3 = await imp('fin.xlsx', sum); const s3 = await st();
  ok('raised stays from the shortages form when a summary file with another raised amount is imported later', s3.a.raised === 120000000 && s3.a.paid === 300000000, JSON.stringify(s3.a));
  ok('the filled accounts form (with the ID) imported afterwards is applied and reported (others still updated)', s3.a.paid === 300000000 && s3.z.paid === 10000000 && /حُدِّث مصروفه من استمارة الحسابات/.test(t3) && /150,000,000 ← 300,000,000/.test(t3), JSON.stringify([s3.a.paid, s3.z.paid]) + t3.slice(0, 300));
  /* ملف المستندات وحده (Expenses فقط) */
  /* استمارة الحسابات المملوءة (بالمعرّف) تُطبَّق وإن سبق تحديث المشروع من ملف نظام الحسابات */
  const fm1 = await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>({v,s:X.int});const rows=[[t('عدد الأمر الإداري'),t('اسم المشروع'),t('السلف التشغيلية'),t('المسدد من السلف التشغيلية'),t('المبلغ المصروف'),t('المعرّف')],[t('501'),t('x'),t(''),t(''),n(175000000),t('a')]];
    await importFiles([new File([XLW.book([{name:'المرفوع والمصروف',rows}])],'f.xlsx')]);await new Promise(r=>setTimeout(r,400));const m=document.getElementById('accm'),tx=m.textContent;m.querySelector('[data-x=ok]').click();await new Promise(r=>setTimeout(r,400));
    return {tx:tx.slice(0,400),paid:calc(P().find(x=>x.id==='a')).paid}})()`);
  ok('filled accounts form (with the ID) is applied even to a project updated from the accounts-system file', fm1.paid === 175000000 && /حُدِّث مصروفه من استمارة الحسابات/.test(fm1.tx), JSON.stringify(fm1));
  /* ملفان فيهما «المرفوع» فقط للمشروع نفسه: لا يُمسّ مرفوع الاستمارة ولا المصروف */
  const ro = await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>({v,s:X.int});const mk=v=>XLW.book([{name:'المرفوع والمصروف',rows:[[t('عدد الأمر الإداري'),t('اسم المشروع'),t('المبلغ المرفوع'),t('المبلغ المصروف'),t('المعرّف')],[t('501'),t('x'),n(v),t(''),t('a')]]}]);
    const c0=calc(P().find(x=>x.id==='a'));await importFiles([new File([mk(600000000)],'n1.xlsm'),new File([mk(120000000)],'n2.xlsm')]);await new Promise(r=>setTimeout(r,400));const m=document.getElementById('accm'),tx=m?m.textContent:'';if(m)m.querySelector('[data-x=ok]').click();await new Promise(r=>setTimeout(r,400));
    const c=calc(P().find(x=>x.id==='a'));return {r0:c0.raised,p0:c0.paid,r:c.raised,p:c.paid,w:/فيه المبلغ المرفوع فقط/.test(tx)}})()`);
  ok('two files with raised only for the same project: the shortages-form raised and the spending are not touched', ro.r === ro.r0 && ro.p === ro.p0 && ro.r0 > 0 && ro.w, JSON.stringify(ro));
  /* كشف المطابقة وبدء الحسابات من جديد */
  await imp('Projects_2026.xlsx', book);
  const rc2 = await am(`(async()=>{let B;const o=saveFile;saveFile=(n,b)=>{B=b};exportRecon(window.__accLast);saveFile=o;const bk=await readBook(new File([B],'r.xlsx'));const s1=bk[0].rows,H=s1[3],ia=H.indexOf('المصروف حسب ملف الحسابات'),ip=H.indexOf('المصروف في البرنامج'),io=H.indexOf('عدد الأمر الإداري');
    const ra=s1.find(r=>r&&String(r[io])==='501');return {sheets:bk.map(x=>x.name).join(','),a:ra?[ra[ia],ra[ip]]:null,none:bk[1].rows.length-4,vd:bk[2].rows.length-4}})()`);
  ok('reconciliation workbook: per project accounts vs program (project a 150M = 150M), unmatched rows, voided cheques', rc2.sheets === 'المطابقة,صرفيات بلا مشروع,صكوك لم تُحسب' && rc2.a && +rc2.a[0] === 150000000 && +rc2.a[1] === 150000000 && rc2.none >= 1 && rc2.vd === 1, JSON.stringify(rc2));
  const rs = await am(`(()=>{const r=resetAcc();const a=P().find(x=>x.id==='a'),c=calc(a);return [r.n>0,c.paid,c.raised,a.advances.every(x=>x.src==='fill'||x.audit)].join('|')})()`);
  ok('reset accounts: all accounts spending removed, shortages-form raised kept', rs === 'true|0|120000000|true', rs);
  const t4 = await am(`(async()=>{const bk=${book};const L=await readBook(new File([bk],'x.xlsx'));const e=L.find(s=>s.name==='Expenses');const r=parseAccSys(e),p=parseAccSys(L.find(s=>s.name==='Projects'));
    return {d:r.detail,n:r.rows.length,other:r.other,ops:r.ops,pd:p.detail,pn:p.rows.length,net:r.rows.find(x=>x.cheque==='3002').paid,reg:r.rows.find(x=>x.cheque==='3002').reg}})()`);
  /* سجل البرنامج: المرفوع، السلفة التشغيلية، المسدد منها، المصروف، والمتبقي = الأمر − التشغيلية + المسدد − المصروف */
  const rc = await am(`(()=>{const p={id:'r1',amount:100000000,advances:[{raised:40000000,op:20000000,ded:15000000,reg:30000000,paid:35000000},{raised:10000000,paid:5000000}]};const c=calc(p);return [c.raised,c.op,c.ded,c.spent,c.rem].join(',')})()`);
  ok('record: raised, operating advance, settled from it, spent; remaining = order − operating + settled − spent', rc === '50000000,20000000,15000000,35000000,60000000', rc);
  ok('Expenses sheet parsed alone: each document a payment, net of the deducted operating advance', t4.d && t4.n === 8 && t4.other === 1 && t4.ops === 3 && !t4.pd && t4.pn === 6 && t4.net === 30000000 && t4.reg === 50000000, JSON.stringify(t4));
  await app.close();
  R.forEach(r => console.log(r[0], '-', r[1], r[0] === 'FAIL' ? '\n   ' + r[2] : ''));
  const f = R.filter(r => r[0] === 'FAIL').length; console.log(f ? f + ' FAILED' : 'ALL PASS (' + R.length + ')'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
