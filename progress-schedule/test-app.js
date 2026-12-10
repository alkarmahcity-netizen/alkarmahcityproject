// اختبار البرنامج كاملاً: xvfb-run -a npx electron test-app.js
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = process.env.PS_OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'pstest-'));
process.env.PS_TEST = '1';
process.env.PS_USERDATA = path.join(OUT, 'ud');
const { app, BrowserWindow } = require('electron');
const __S = require('./app/schedule.js');
require('./main.js');
const fail = m => { console.error('✘', m); app.exit(1); };
const wait = ms => new Promise(r => setTimeout(r, ms));
app.whenReady().then(async () => {
  await wait(1500);
  const win = BrowserWindow.getAllWindows()[0];
  win.setSize(1500, 900);
  const js = s => win.webContents.executeJavaScript(s, true);
  const shot = async n => { await wait(300); fs.writeFileSync(path.join(OUT, n + '.png'), (await win.webContents.capturePage()).toPNG()); };
  try {
    const sample = fs.readFileSync(path.join(__dirname, 'samples/karma-landscape.psj'), 'utf8');
    await js(`__ps.load(${sample}, null)`);
    await wait(300);
    const st = await js(`document.querySelector('#status').innerText`);
    if (!/81\.1%/.test(st) || !/488/.test(st)) fail('شريط الحالة: ' + st);
    const nrows = await js(`document.querySelectorAll('#grid tbody tr[data-i]').length`);
    if (nrows !== 92) fail('عدد الصفوف ' + nrows);
    const bars = await js(`document.querySelectorAll('#gantt .bar-t').length`);
    if (bars < 70) fail('الأشرطة ' + bars);
    // محاذاة صفوف المخطط مع الجدول
    const al = await js(`(()=>{const tr=[...document.querySelectorAll('#grid tbody tr[data-i]')];const g=[...document.querySelectorAll('#gantt .g-row')];return tr.slice(0,50).every((t,i)=>Math.abs(t.getBoundingClientRect().top-g[i].getBoundingClientRect().top)<1.5)})()`);
    if (!al) fail('صفوف المخطط غير محاذية للجدول');
    await shot('1-tasks');
    // تعديل مدة فقرة عبر الجدول
    await js(`(()=>{const el=document.querySelector('#grid tr[data-i="5"] [data-k="dur"]');el.value='100';el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    const d5 = await js(`__ps.R.rows[5].dur`);
    if (d5 !== 100) fail('تعديل المدة ' + d5);
    await js(`__ps.act('undo')`);
    if (await js(`__ps.R.rows[5].dur`) !== 90) fail('التراجع');
    // ربط الفقرات: 2.2 تبدأ بعد بداية 2.1 بـ30 يوماً (= تاريخها الأصلي)، و3.1 بعد نهاية 2.1
    const setPred = (i, v) => js(`(()=>{const el=document.querySelector('#grid tr[data-i="${i}"] [data-k="preds"]');el.value=${JSON.stringify(v)};el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    await setPred(6, '2.1ss+30');
    await setPred(8, '2.1');
    const lk = await js(`[__ps.R.rows[6].driven, __ps.R.rows[6].start, __ps.R.rows[8].start, __ps.R.rows[5].end, document.querySelectorAll('#gantt .g-links path[marker-end]').length, document.querySelector('#grid tr[data-i="6"] [data-k="preds"]').value, document.querySelector('#grid tr[data-i="8"] td.drv')!=null]`);
    if (!lk[0] || lk[1] !== __S.toDay('2025-09-28') || lk[2] !== lk[3] + 1 || lk[4] !== 2 || lk[5] !== '2.1SS+30' || !lk[6]) fail('الربط ' + JSON.stringify(lk));
    await shot('1b-links');
    await setPred(8, '');
    if (await js(`__ps.R.rows[8].driven`)) fail('حذف العلاقة');
    await setPred(8, '99.9, 2');   // رقم غير موجود + مجموعة
    if (await js(`__ps.P.tasks[8].preds.length`) !== 0) fail('رفض الأرقام الخاطئة');
    // قيود التواريخ عبر محرر الخلية
    const setCons = (i, ty, d) => js(`(()=>{document.querySelector('#grid tr[data-i="${i}"] [data-cons]').click(); document.querySelector('#cpType').value='${ty}'; document.querySelector('#cpDate').value='${d}'; document.querySelector('#cpOk').click();})()`);
    await setCons(8, 'SNET', '2026-01-10');
    const cs = await js(`[__ps.R.rows[8].start, document.querySelector('#grid tr[data-i="8"] [data-cons]').textContent, document.querySelectorAll('#gantt .g-cons').length, __ps.P.tasks[8].cons.type, document.querySelector('#grid tr[data-i="8"] td.drv').textContent]`);
    if (cs[0] !== __S.toDay('2026-01-10') || cs[1] !== 'لا تبدأ قبل 10/01/2026' || cs[2] !== 1 || cs[3] !== 'SNET' || cs[4] !== '📌 10/01/2026') fail('قيد لا تبدأ قبل ' + JSON.stringify(cs));
    await js(`document.querySelector('#gridPane').scrollLeft = -2000`); await shot('1c-cons');
    await js(`document.querySelector('#grid tr[data-i="9"] [data-cons]').click()`); await shot('1d-cons-pop'); await js(`document.querySelector('#cpX').click()`);
    await setCons(8, 'MFO', '2026-02-28');
    const cm = await js(`[__ps.R.rows[8].end, document.querySelector('#grid tr[data-i="8"] td.drv')!=null]`);
    if (cm[0] !== __S.toDay('2026-02-28') || !cm[1]) fail('قيد تنتهي في ' + JSON.stringify(cm));
    await js(`(()=>{document.querySelector('#grid tr[data-i="8"] [data-cons]').click(); document.querySelector('#cpDel').click();})()`);
    if (await js(`!!__ps.P.tasks[8].cons || document.querySelectorAll('#gantt .g-cons').length`)) fail('حذف القيد');
    await js(`__ps.act('undo')`);
    if (await js(`__ps.P.tasks[8].cons && __ps.P.tasks[8].cons.type`) !== 'MFO') fail('التراجع عن حذف القيد');
    await js(`__ps.act('redo')`);
    // إضافة توقف
    await js(`__ps.switchTab('stops'); __ps.act('addStop')`);
    await wait(100);
    await js(`(()=>{const set=(k,v)=>{const el=document.querySelector('#stopsTbl [data-s="'+k+'"]');el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};set('from','2026-06-01');set('to','2026-06-30');set('reason','توقف بسبب عدم توفر التخصيص المالي')})()`);
    const c = await js(`[__ps.R.contract.formula, __ps.R.contract.end]`);
    if (!/30 \(توقف\) = 518/.test(c[0])) fail('صيغة المدة بعد التوقف ' + c[0]);
    await shot('2-stops');
    // مدة إضافية
    await js(`__ps.switchTab('ext')`); await wait(100); await shot('3-ext');
    await js(`__ps.switchTab('tasks')`); await wait(200); await shot('4-tasks-stop');
    // الإنجاز الفعلي
    await js(`__ps.P.tasks.forEach((t,i)=>{ if(t.level===1 && i<30) t.actual=100; }); __ps.commit(()=>{__ps.P.progressLog.push({date:'2026-03-01',pct:30},{date:'2026-07-01',pct:45})}); __ps.act('logNow')`);
    await js(`__ps.switchTab('actual')`); await wait(100); await shot('5-actual');
    await js(`__ps.switchTab('curve')`); await wait(200); await shot('6-curve');
    await js(`__ps.switchTab('info')`); await wait(100); await shot('7-info');
    // التقرير و PDF
    await js(`__ps.switchTab('report'); document.querySelector('#repActual').checked=true; document.querySelector('#repActual').dispatchEvent(new Event('change'))`);
    await wait(300); await shot('8-report');
    const pdf = await js(`window.api.pdfTest({file:${JSON.stringify(path.join(OUT, 'report-A3.pdf'))},size:'A3',landscape:true})`);
    if (!pdf || pdf.error) fail('PDF ' + JSON.stringify(pdf));
    await js(`document.querySelector('#paper').value='A4'; document.querySelector('#paper').dispatchEvent(new Event('change'))`);
    await wait(200);
    await js(`window.api.pdfTest({file:${JSON.stringify(path.join(OUT, 'report-A4.pdf'))},size:'A4',landscape:true})`);
    // Excel: تصدير ثم استيراد
    const xf = path.join(OUT, 'export.xlsx');
    await js(`window.api.xlsxExport({ sheets: window.__psSheets(), file: ${JSON.stringify(xf)} })`);
    if (!fs.existsSync(xf)) fail('لم يُنشأ ملف Excel');
    await js(`__ps.load({tasks:[]}, null)`);
    await js(`__ps.importXlsx(${JSON.stringify(xf)})`);
    await wait(200);
    const imp = await js(`[__ps.P.tasks.length, __ps.R.sumItems, __ps.R.rows.filter(r=>r.group).length]`);
    if (imp[0] !== 92 || imp[1] !== 5438265000 || imp[2] !== 12) fail('الاستيراد من Excel ' + JSON.stringify(imp));
    const ip = await js(`[JSON.stringify(__ps.P.tasks[6].preds.map(l=>[__ps.P.tasks.findIndex(t=>t.id===l.id),l.type,l.lag])), __ps.R.rows[6].driven]`);
    if (ip[0] !== '[[5,"SS",30]]' || !ip[1]) fail('العلاقات بعد الاستيراد من Excel ' + JSON.stringify(ip));
    // ملف الإدخال: تصدير القالب من المشروع الحالي ثم استيراده في مشروع فارغ
    const inf = path.join(OUT, 'input.xlsx');
    await js(`__ps.load(${sample}, null)`);
    await js(`__ps.commit(()=>{__ps.P.stops.push({from:'2026-06-01',to:'2026-06-30',reason:'عدم توفر التخصيص المالي',ref:''}); __ps.P.tasks[6].preds=[{id:__ps.P.tasks[5].id,type:'SS',lag:30}];__ps.P.extensions.push({label:'م.إ 3',reason:'مدة إضافية للأمطار',days:12,ref:'العدد 55 في 1/2/2026'}); __ps.P.engineer='م. سيف'; __ps.P.contractNo='12/2025'; __ps.P.tasks[10].cons={type:'FNLT',date:'2026-03-15'}})`);
    const before = await js(`JSON.stringify([__ps.R.contract.formula, __ps.R.plannedStatus.toFixed(2), __ps.P.stops.length, __ps.R.links.length])`);
    await js(`window.api.xlsxExport({ sheets: window.__psInput(), file: ${JSON.stringify(inf)} })`);
    await js(`__ps.load({tasks:[], name:'', company:'', engineer:'', startDate:'', duration:'', stops:[], extensions:[]}, null)`);
    await js(`__ps.importXlsx(${JSON.stringify(inf)})`);
    await wait(200);
    const after = await js(`JSON.stringify([__ps.R.contract.formula, __ps.R.plannedStatus.toFixed(2), __ps.P.stops.length, __ps.R.links.length])`);
    const flds = await js(`[__ps.P.name, __ps.P.company, __ps.P.engineer, __ps.P.contractNo, __ps.P.startDate, __ps.P.duration, __ps.P.contractAmount, __ps.P.statusDate, __ps.P.extensions[2]&&__ps.P.extensions[2].ref, __ps.P.stops[0]&&__ps.P.stops[0].reason, __ps.P.tasks.length]`);
    if (before !== after || flds[0] !== 'مشروع تطوير لاند سكيب الطرق من نهر التميمي الى فلكة النافورة' || flds[2] !== 'م. سيف' || flds[3] !== '12/2025' || flds[4] !== '2025-08-14' || flds[5] !== 360 || flds[6] !== 4995910000 || flds[7] !== '2026-11-05' || flds[8] !== 'العدد 55 في 1/2/2026' || !/التخصيص/.test(flds[9]) || flds[10] !== 92)
      fail('ملف الإدخال ' + before + ' / ' + after + ' / ' + JSON.stringify(flds));
    const ic = await js(`JSON.stringify(__ps.P.tasks[10].cons)`);
    if (ic !== '{"type":"FNLT","date":"2026-03-15"}') fail('القيد في ملف الإدخال ' + ic);
    // تقسيم المخطط بالأيام والأسابيع
    await js(`__ps.switchTab('tasks'); document.querySelector('#zoom').value='week'; document.querySelector('#zoom').dispatchEvent(new Event('change'))`);
    await wait(200); await shot('9-week');
    const wk = await js(`[...document.querySelectorAll('#gantt .g-head .t2')].slice(0,3).map(e=>e.textContent)`);
    if (wk.join() !== '26/07,02/08,09/08') fail('رأس الأسابيع ' + wk);
    await js(`document.querySelector('#zoom').value='day'; document.querySelector('#zoom').dispatchEvent(new Event('change'))`);
    await wait(200); await shot('10-day');
    // المنحني يتبع التقسيم
    await js(`__ps.switchTab('curve')`); await wait(200);
    const cw = await js(`[document.querySelector('#curveScale').value, document.querySelectorAll('#curveBox polyline')[0].getAttribute('points').split(' ').length, document.querySelectorAll('#curveBox table.ptab').length, document.querySelector('#curveBox table.ptab tr td b').textContent]`);
    if (cw[0] !== 'day' || cw[1] < 480 || cw[2] < 15 || !/اليومية/.test(cw[3])) fail('المنحني اليومي ' + cw);
    await js(`{ const q=document.querySelector('#curveScale'); q.value='week'; q.dispatchEvent(new Event('change')) }`); await wait(200);
    const cwk = await js(`[document.querySelector('#zoom').value, document.querySelectorAll('#curveBox polyline')[0].getAttribute('points').split(' ').length]`);
    if (cwk[0] !== 'week' || cwk[1] < 70 || cwk[1] > 85) fail('المنحني الأسبوعي ' + cwk);
    await shot('12-curve-week');
    // التقرير أسبوعياً لنطاق محدد
    await js(`__ps.switchTab('report'); { const q=s=>document.querySelector(s); q('#repScale').value='week'; q('#repFrom').value='2026-09-01'; q('#repTo').value='2026-12-15'; q('#repTo').dispatchEvent(new Event('change')) }`);
    await wait(300); await shot('11-report-week');
    const rw = await js(`[document.querySelectorAll('#report table.rp thead tr:nth-child(2) th').length, document.querySelectorAll('#report table.rp tbody tr:not(.tot)').length]`);
    if (rw[0] < 15 || rw[0] > 17 || rw[1] >= 92) fail('التقرير الأسبوعي ' + rw);
    const rc = await js(`[document.querySelectorAll('#report svg polyline')[0].getAttribute('points').split(' ').length, document.querySelector('#report .page.pbreak h1').textContent]`);
    if (rc[0] < 15 || rc[0] > 18 || !/أسبوعياً/.test(rc[1])) fail('منحني التقرير الأسبوعي ' + rc);
    await js(`window.api.pdfTest({file:${JSON.stringify(path.join(OUT, 'report-week.pdf'))},size:'A3',landscape:true})`);
    await js(`{ const q=s=>document.querySelector(s); q('#repScale').value='month'; q('#repFrom').value=''; q('#repTo').value=''; q('#repTo').dispatchEvent(new Event('change')) }`);
    // حفظ وفتح
    const pf = path.join(OUT, 'saved.psj');
    await js(`window.api.save({path:${JSON.stringify(pf)}, data:__ps.P})`);
    const back = await js(`window.api.open(${JSON.stringify(pf)})`);
    if (!back || back.data.tasks.length !== 92) fail('الحفظ والفتح');
    const errs = global.__psErrors.filter(e => !/^ASK:/.test(e));
    if (errs.length) fail('أخطاء في الواجهة:\n' + errs.join('\n'));
    console.log('✔ كل اختبارات الواجهة ناجحة —', OUT);
    app.exit(0);
  } catch (e) { fail(e.stack || e); }
});
