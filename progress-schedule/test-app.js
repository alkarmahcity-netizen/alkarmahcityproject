// اختبار البرنامج كاملاً: xvfb-run -a npx electron test-app.js
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = process.env.PS_OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'pstest-'));
process.env.PS_TEST = '1';
process.env.PS_USERDATA = path.join(OUT, 'ud');
fs.rmSync(path.join(OUT, 'ud', 'users.json'), { force: true });   // كل اختبار يبدأ بلا حسابات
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
    // أول تشغيل: شاشة إنشاء حساب مدير النظام ثم رمز الاسترجاع
    const lg = await js(`[document.querySelector('#loginScr').classList.contains('on'), document.querySelector('#lg-title').textContent, document.querySelector('#lg-nameRow').hidden]`);
    if (!lg[0] || !/مدير النظام/.test(lg[1]) || lg[2]) fail('شاشة إنشاء المدير ' + lg);
    await js(`(()=>{const q=s=>document.querySelector(s);q('#lg-name').value='سيف المهندس';q('#lg-user').value='admin';q('#lg-pass').value='abcd1';q('#lg-pass2').value='abcd2';q('#lg-ok').click()})()`); await wait(200);
    if (!/غير متطابقتين/.test(await js(`document.querySelector('#lg-err').textContent`))) fail('تطابق كلمتي السر');
    await shot('00-setup');
    await js(`(()=>{const q=s=>document.querySelector(s);q('#lg-pass').value='abcd1';q('#lg-pass2').value='abcd1';q('#lg-ok').click()})()`); await wait(400);
    const code = await js(`document.querySelector('#codeDlg').classList.contains('on') && document.querySelector('#cd-code').textContent`);
    if (!/^[0-9A-F]{6}-[0-9A-F]{6}-[0-9A-F]{6}$/.test(code || '')) fail('رمز الاسترجاع ' + code);
    await shot('00-code');
    await js(`document.querySelector('#cd-ok').click()`); await wait(300);
    const me = await js(`[document.querySelector('#loginScr').classList.contains('on'), __ps.ME && __ps.ME.role, document.querySelector('#userName').textContent, document.body.classList.contains('admin')]`);
    if (me[0] || me[1] !== 'admin' || me[2] !== 'سيف المهندس' || !me[3]) fail('الدخول بعد الإنشاء ' + me);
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
    const xr = await js(`window.__psBook().then(sheets => window.api.xlsxExport({ sheets, file: ${JSON.stringify(xf)} }))`);
    if (!fs.existsSync(xf)) fail('لم يُنشأ ملف Excel ' + JSON.stringify(xr));
    {
      const ExcelJS = require('exceljs'), wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(xf);
      const names = wb.worksheets.map(w => w.name), ws = wb.worksheets[0];
      let blue = 0, grp = 0; ws.eachRow(r => r.eachCell({ includeEmpty: true }, c => { const f = c.fill && c.fill.fgColor && c.fill.fgColor.argb; if (f === 'FF2E75B6') blue++; if (f === 'FF1B2B3C') grp++; }));
      const imgs = wb.worksheets[1].getImages().length;
      if (names.slice(0, 3).join('|') !== 'جدول التقدم|المنحني S|الفقرات' || blue < 60 || grp < 12 || imgs !== 1 || !ws.views[0].rightToLeft) fail('Excel المرسوم ' + JSON.stringify([names, blue, grp, imgs]));
    }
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
    // توقف بلا سبب: غير معتمد ولا يُحتسب
    await js(`__ps.switchTab('stops'); __ps.act('addStop')`); await wait(100);
    const f0 = await js(`__ps.R.contract.formula`);
    await js(`(()=>{const set=(k,v)=>{const tr=[...document.querySelectorAll('#stopsTbl tbody tr')].pop();const el=tr.querySelector('[data-s="'+k+'"]');el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};set('from','2026-08-01');set('to','2026-08-10')})()`);
    const pend = await js(`[__ps.R.contract.formula, __ps.R.stops.pending.length, !!document.querySelector('#stopsTbl tr.pend .badge-no'), document.querySelector('#stopsSummary').innerText, __ps.R.warnings.some(w=>/غير معتمد/.test(w.msg))]`);
    if (pend[0] !== f0 || pend[1] !== 1 || !pend[2] || !/غير معتمدة/.test(pend[3]) || !pend[4]) fail('التوقف بلا سبب ' + pend);
    await shot('13-stop-pending');
    await js(`__ps.commit(()=>__ps.P.stops.pop())`);
    // فحص التسلسل: تقديم الدفن على الحفريات يُظهر تنبيهاً فورياً، والإصلاح يزيله
    await js(`__ps.switchTab('tasks')`); await wait(150);
    const i22 = await js(`__ps.P.tasks.findIndex(t => /^الدفن/.test(t.name))`);
    await js(`__ps.commit(()=>{const t=__ps.P.tasks[${i22}];t.start='2025-08-20';t.preds=[];delete t.cons})`);
    await wait(150);
    const al1 = await js(`[document.querySelector('#seqAlert').classList.contains('hidden'), document.querySelector('#seqAlert .sa-msg').textContent, !!document.querySelector('#grid tr[data-i="${i22}"] td.c-code.flag'), document.querySelector('#warnBtn').textContent, !!document.querySelector('#gantt .bar-t.flag')]`);
    if (al1[0] || !/خطأ تسلسل: الفقرة 2.2/.test(al1[1]) || !al1[2] || !/ملاحظة/.test(al1[3]) || !al1[4]) fail('التنبيه الفوري لخطأ التسلسل ' + al1);
    await shot('14-seq-alert');
    await js(`document.querySelector('#seqAlert [data-sa="fix"]').click()`); await wait(150);
    const al2 = await js(`[document.querySelector('#seqAlert').classList.contains('hidden'), JSON.stringify(__ps.P.tasks[${i22}].preds), document.querySelectorAll('#grid td.c-code.flag').length]`);
    if (!al2[0] || !/"type":"SS","lag":15/.test(al2[1]) || al2[2]) fail('الإصلاح ' + al2);
    // لوحة الفحص: التجاهل
    await js(`__ps.act('undo')`); await wait(100);
    await js(`document.querySelector('#warnBtn').click()`); await wait(150);
    const pn = await js(`[document.querySelector('#chkPanel').classList.contains('on'), document.querySelectorAll('#chkList .ck.warn').length, document.querySelector('#chkList').innerText]`);
    if (!pn[0] || pn[1] !== 1 || !/أخطاء تسلسل/.test(pn[2])) fail('لوحة الفحص ' + pn);
    await shot('15-checks');
    await js(`document.querySelector('#chkList [data-ck-ign]').click()`); await wait(100);
    const ig = await js(`[__ps.P.ignoreChecks.length, document.querySelectorAll('#chkList .ck.warn').length, document.querySelector('#chkReset').classList.contains('hidden')]`);
    if (ig[0] !== 1 || ig[1] !== 0 || ig[2]) fail('التجاهل ' + ig);
    await js(`document.querySelector('#chkClose').click(); __ps.act('undo'); __ps.act('undo')`);
    if (await js(`__ps.P.tasks[${i22}].start`) === '2025-08-20') fail('التراجع عن تغيير التسلسل');
    // تقويم العمل: التفعيل والعطل الرسمية
    await js(`__ps.switchTab('info')`); await wait(150);
    const pe0 = await js(`__ps.R.projEnd`);
    await js(`(()=>{const c=document.querySelector('#calOn');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    await js(`{ const y=document.querySelector('#holYear'); y.value='2026'; } __ps.act('offHol')`); await wait(150);
    const cl = await js(`[__ps.R.cal.on && __ps.R.leaves.some(r => !r.milestone && r.offDays > 0), __ps.P.calendar.holidays.length, document.querySelectorAll('#holTbl tbody tr[data-i]').length, __ps.R.projEnd, document.querySelectorAll('#calWeek input').length, document.querySelector('#calInfo').textContent, __ps.R.contract.formula]`);
    if (!cl[0] || cl[1] < 10 || cl[2] !== cl[1] || cl[4] !== 7 || !/6 أيام عمل/.test(cl[5]) || cl[6] !== f0) fail('تقويم العمل ' + cl);
    await js(`document.querySelector('#calSet').scrollIntoView()`);
    await shot('16-calendar');
    await js(`__ps.switchTab('tasks'); { const q=document.querySelector('#zoom'); q.value='day'; q.dispatchEvent(new Event('change')) }`); await wait(200);
    if (!(await js(`document.querySelectorAll('#gantt .g-hol').length`))) fail('العطل في المخطط اليومي');
    await js(`{ const q=document.querySelector('#zoom'); q.value='month'; q.dispatchEvent(new Event('change')) } __ps.commit(()=>{__ps.P.calendar.on=false})`);
    // حفظ وفتح
    const pf = path.join(OUT, 'saved.psj');
    await js(`window.api.save({path:${JSON.stringify(pf)}, data:__ps.P})`);
    const back = await js(`window.api.open(${JSON.stringify(pf)})`);
    if (!back || back.data.tasks.length !== 92) fail('الحفظ والفتح');
    // مشروع جديد: نافذة الإعدادات قبل البدء (أيام العمل والعطل)
    await js(`__ps.load(${sample}, null)`); await wait(200);
    await js(`__ps.act('new'); 0`); await wait(200);
    if (!(await js(`document.querySelector('#newDlg').classList.contains('on')`))) fail('نافذة مشروع جديد');
    await js(`(()=>{const q=s=>document.querySelector(s);q('#nd-name').value='مشروع اختبار';q('#nd-start').value='2027-01-03';q('#nd-dur').value='200';const th=q('#nd-week input[data-nw="4"]');th.checked=false;th.dispatchEvent(new Event('change',{bubbles:true}));q('#nd-ok').click()})()`);
    await wait(300);
    const nd = await js(`[__ps.P.name, __ps.P.startDate, __ps.P.duration, JSON.stringify(__ps.P.calendar.work), __ps.P.calendar.on, __ps.P.calendar.holidays.length, document.querySelector('#newDlg').classList.contains('on')]`);
    if (nd[0] !== 'مشروع اختبار' || nd[1] !== '2027-01-03' || nd[2] !== 200 || nd[3] !== '[true,true,true,true,false,false,true]' || !nd[4] || nd[5] < 10 || nd[6]) fail('مشروع جديد ' + nd);
    await shot('17-new');
    // استيراد جدول الكميات
    {
      const XLSX = require('xlsx'), wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['ت', 'وصف الفقرة', 'الوحدة', 'الكمية', 'سعر الوحدة', 'المبلغ'], ['', 'الأعمال الترابية'], [1, 'حفريات', 'م3', 1000, 5000, ''], [2, 'دفن', 'م3', 800, 4000, ''], ['', 'أعمال الإسفلت'], [3, 'طبقة سب بيس', 'م2', 3000, 9000, 27000000], ['', 'المجموع', '', '', '', 35200000]]), 'جدول الكميات');
      const bf = path.join(OUT, 'boq.xlsx'); XLSX.writeFile(wb, bf);
      await js(`__ps.importBoq(${JSON.stringify(bf)})`); await wait(300);
      const bq = await js(`[__ps.P.tasks.length, __ps.P.tasks.map(t=>t.level).join(''), __ps.R.sumItems, __ps.P.tasks[1].unit, __ps.P.tasks[1].qty, document.querySelectorAll('#grid tbody tr[data-i]').length, __ps.R.leaves.every(r=>r.start!=null)]`);
      if (bq[0] !== 5 || bq[1] !== '01101' || bq[2] !== 35200000 || bq[3] !== 'م3' || bq[4] !== 1000 || bq[5] !== 5 || !bq[6]) fail('استيراد جدول الكميات ' + bq);
      await shot('18-boq');
      // الجدول السريع الذكي من الفقرات المستوردة
      await js(`__ps.act('quick')`); await wait(150);
      const qd = await js(`[document.querySelector('#quickDlg').classList.contains('on'), document.querySelector('#q-sum').innerText]`);
      if (!qd[0] || !/3 فقرة/.test(qd[1]) || !/الحفريات/.test(qd[1])) fail('نافذة الجدول السريع ' + qd);
      await shot('19-quick-dlg');
      await js(`document.querySelector('#q-dur').value='120'; document.querySelector('#q-ratio').value='0.9'; document.querySelector('#q-ok').click()`); await wait(300);
      const qs = await js(`[__ps.P.duration, __ps.R.links.length, JSON.stringify(__ps.P.tasks.filter(t=>!t.preds||!t.preds.length).map(t=>t.name)), Math.max(...__ps.R.leaves.map(r=>r.end)) - __ps.R.contract.start + 1, document.querySelector('#quickDlg').classList.contains('on')]`);
      if (qs[0] !== 120 || qs[1] < 4 || !/حفريات/.test(qs[2]) || /دفن/.test(qs[2]) || Math.abs(qs[3] - 108) > 3 || qs[4]) fail('الجدول السريع ' + qs);
      await shot('20-quick');
      // استيراد جدول الكميات من ملف Word (جدولان بعنوان مكرر وخلايا مدمجة)
      const wf = path.join(OUT, 'boq.docx'); fs.writeFileSync(wf, await require('./tools/mk-sample-docx.js')());
      await js(`__ps.importBoq(${JSON.stringify(wf)})`); await wait(300);
      const wq = await js(`[__ps.P.tasks.length, __ps.P.tasks.map(t=>t.level).join(''), __ps.R.sumItems, __ps.P.tasks[2].unit, __ps.P.tasks[2].qty]`);
      if (wq[0] !== 8 || wq[1] !== '01101111' || wq[2] !== 149e6 || wq[3] !== 'م3' || wq[4] !== 2000) fail('استيراد Word ' + wq);
      await shot('21-boq-word');
      const df = path.join(OUT, 'old.doc'); fs.writeFileSync(df, 'x');
      const de = await js(`window.api.xlsxImport(${JSON.stringify(df)})`);
      if (!de || !/docx/.test(de.error || '')) fail('ملف doc القديم ' + JSON.stringify(de));
    }
    // المستخدمون: إضافة مستخدم بصلاحية المشاهدة فقط، ثم الخروج والدخول به
    await js(`__ps.load(${sample}, null)`); await wait(200);
    await js(`__ps.act('users')`); await wait(300);
    await js(`(()=>{const q=s=>document.querySelector(s);q('#u-user').value='ahmed';q('#u-name').value='أحمد';q('#u-role').value='edit';q('#u-pass').value='pass1';q('#u-save').click()})()`); await wait(300);
    await js(`(()=>{const q=s=>document.querySelector(s);q('#u-user').value='viewer';q('#u-name').value='مشاهد';q('#u-role').value='view';q('#u-pass').value='12';q('#u-save').click()})()`); await wait(300);
    if (!/4/.test(await js(`document.querySelector('#u-err').textContent`))) fail('طول كلمة السر');
    await js(`(()=>{const q=s=>document.querySelector(s);q('#u-pass').value='view1';q('#u-save').click()})()`); await wait(300);
    const ul = await js(`[...document.querySelectorAll('#u-list tr')].map(r=>r.dataset.u+':'+r.querySelector('.rolebadge').className.split(' ')[1]).join(',')`);
    if (ul !== 'admin:admin,ahmed:edit,viewer:view') fail('قائمة المستخدمين ' + ul);
    await js(`document.querySelector('[data-ue="ahmed"]').click()`); await wait(100);
    await shot('22-users');
    await js(`document.querySelector('#u-close').click(); __ps.act('userMenu')`); await wait(150);
    await shot('23-usermenu');
    await js(`__ps.act('logout')`); await wait(400);
    const lo = await js(`[document.querySelector('#loginScr').classList.contains('on'), document.querySelector('#lg-user').value, document.querySelector('#lg-nameRow').hidden, __ps.ME]`);
    if (!lo[0] || lo[1] !== 'admin' || !lo[2] || lo[3]) fail('تسجيل الخروج ' + JSON.stringify(lo));
    await js(`(()=>{const q=s=>document.querySelector(s);q('#lg-user').value='viewer';q('#lg-pass').value='bad';q('#lg-ok').click()})()`); await wait(300);
    if (!/غير صحيحة/.test(await js(`document.querySelector('#lg-err').textContent`))) fail('كلمة سر خاطئة');
    await shot('24-login');
    await js(`(()=>{const q=s=>document.querySelector(s);q('#lg-pass').value='view1';q('#lg-ok').click()})()`); await wait(400);
    await js(`__ps.load(${sample}, null)`); await wait(300);
    const ro = await js(`[__ps.ME.role, document.body.classList.contains('ro'), document.querySelector('[data-act="save"]').hidden, document.querySelector('[data-act="addTask"]').hidden, document.querySelector('[data-act="pdf"]').hidden, document.querySelector('#roBadge').offsetWidth>0]`);
    if (ro[0] !== 'view' || !ro[1] || !ro[2] || !ro[3] || ro[4] || !ro[5]) fail('المشاهدة فقط ' + ro);
    await js(`(()=>{const el=document.querySelector('#grid tr[data-i="5"] [data-k="dur"]');el.value='100';el.dispatchEvent(new Event('change',{bubbles:true}))})()`); await wait(100);
    const rv = await js(`[__ps.R.rows[5].dur, __ps.dirty, document.querySelector('#grid tr[data-i="5"] [data-k="dur"]').value]`);
    if (rv[0] !== 90 || rv[1] || rv[2] !== '90') fail('منع التعديل ' + rv);
    const sv = await js(`window.api.save({path:${JSON.stringify(path.join(OUT, 'ro.psj'))}, data:__ps.P})`);
    if (!sv.error || fs.existsSync(path.join(OUT, 'ro.psj'))) fail('منع الحفظ ' + JSON.stringify(sv));
    await shot('25-viewonly');
    // مهندس: يعدّل ويحفظ، والملف يسجل من حفظه
    await js(`__ps.act('logout')`); await wait(400);
    await js(`(()=>{const q=s=>document.querySelector(s);q('#lg-user').value='Ahmed';q('#lg-pass').value='pass1';q('#lg-ok').click()})()`); await wait(400);
    const ed = await js(`[__ps.ME.role, document.body.classList.contains('ro'), document.body.classList.contains('admin'), document.querySelector('[data-act="save"]').hidden]`);
    if (ed[0] !== 'edit' || ed[1] || ed[2] || ed[3]) fail('صلاحية المهندس ' + ed);
    const sv2 = await js(`window.api.save({path:${JSON.stringify(path.join(OUT, 'eng.psj'))}, data:__ps.P})`);
    if (!sv2.savedBy || JSON.parse(fs.readFileSync(path.join(OUT, 'eng.psj'), 'utf8')).savedBy.u !== 'ahmed') fail('تسجيل من حفظ الملف');
    // حقول التاريخ: يوم/شهر/سنة دائماً
    await js(`__ps.switchTab('info')`); await wait(200);
    const dt = await js(`(()=>{const el=document.querySelector('[data-f="startDate"]'),t=el.parentNode.querySelector('.dtxt');
      el.value='2026-03-05'; const a=t.value; t.value='7/4/2027'; t.dispatchEvent(new Event('change',{bubbles:true}));
      const b=[el.value, __ps.P.startDate, t.value]; t.value='31/02/2027'; t.dispatchEvent(new Event('change',{bubbles:true}));
      return [a, ...b, t.classList.contains('bad'), __ps.P.startDate, DateInput.parse('05032026'), DateInput.parse('٠٥/٠٣/٢٠٢٦'), document.querySelectorAll('input[type=date]:not([data-dx])').length]})()`);
    if (JSON.stringify(dt) !== JSON.stringify(['05/03/2026', '2027-04-07', '2027-04-07', '07/04/2027', true, '2027-04-07', '2026-03-05', '2026-03-05', 0])) fail('حقول التاريخ ' + JSON.stringify(dt));
    // التواقيع: الافتراضية من حقول المشروع، ثم إضافة وتحريك وحذف
    await js(`__ps.commit(()=>{__ps.P.engineer='م. أحمد';delete __ps.P.signers})`); await wait(150);
    let sg = await js(`[...document.querySelectorAll('#sigTbl [data-sg="role"]')].map(e=>e.value).join('|')`);
    if (sg !== 'المهندس المقيم|ممثل الشركة المنفذة|رئيس لجنة المتابعة') fail('التواقيع الافتراضية ' + sg);
    await js(`__ps.act('addSig')`); await wait(150);
    await js(`(()=>{const tr=[...document.querySelectorAll('#sigTbl tbody tr')].pop();const set=(k,v)=>{const e=tr.querySelector('[data-sg="'+k+'"]');e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};set('role','مدير المشاريع');})()`); await wait(100);
    await js(`(()=>{const tr=[...document.querySelectorAll('#sigTbl tbody tr')].pop();const e=tr.querySelector('[data-sg="name"]');e.value='م. سعد';e.dispatchEvent(new Event('change',{bubbles:true}));})()`); await wait(100);
    await js(`(()=>{const tr=[...document.querySelectorAll('#sigTbl tbody tr')].pop();const e=tr.querySelector('[data-sg="pos"]');e.value='قسم المشاريع';e.dispatchEvent(new Event('change',{bubbles:true}));})()`); await wait(100);
    await js(`[...document.querySelectorAll('#sigTbl tbody tr')].pop().querySelector('[data-sgmv="-1"]').click()`); await wait(100);
    await js(`document.querySelector('#sigTbl tbody tr[data-i="1"] [data-sgdel]').click()`); await wait(100);
    sg = await js(`JSON.stringify(__ps.P.signers)`);
    if (sg !== JSON.stringify([{ role: 'المهندس المقيم', name: 'م. أحمد', pos: '' }, { role: 'مدير المشاريع', name: 'م. سعد', pos: 'قسم المشاريع' }, { role: 'رئيس لجنة المتابعة', name: '', pos: '' }])) fail('تحرير التواقيع ' + sg);
    await js(`__ps.switchTab('report')`); await wait(300);
    const rs = await js(`[...document.querySelectorAll('#tab-report .sigs > div')].map(d=>d.innerText.replace(/\\s+/g,' ').trim()).join('|')`);
    if (rs !== 'المهندس المقيم م. أحمد|مدير المشاريع م. سعد قسم المشاريع|رئيس لجنة المتابعة') fail('التواقيع في التقرير ' + rs);
    await js(`__ps.switchTab('tasks')`);
    // دليل المستخدم في نافذة مستقلة
    await js(`__ps.act('help')`); await wait(1200);
    const hw = BrowserWindow.getAllWindows().find(w => w !== win);
    if (!hw) fail('نافذة دليل المستخدم');
    const hg = await hw.webContents.executeJavaScript(`[document.querySelectorAll('h2').length, [...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src), [...document.querySelectorAll('.toc a')].filter(a=>!document.querySelector(a.getAttribute('href'))).length]`);
    if (hg[0] < 26 || hg[1].length || hg[2]) fail('محتوى الدليل ' + JSON.stringify(hg));
    hw.destroy();
    const errs = global.__psErrors.filter(e => !/^ASK:/.test(e));
    if (errs.length) fail('أخطاء في الواجهة:\n' + errs.join('\n'));
    console.log('✔ كل اختبارات الواجهة ناجحة —', OUT);
    app.exit(0);
  } catch (e) { fail(e.stack || e); }
});
