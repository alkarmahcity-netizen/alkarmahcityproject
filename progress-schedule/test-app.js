// اختبار البرنامج كاملاً: xvfb-run -a npx electron test-app.js
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = process.env.PS_OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'pstest-'));
process.env.PS_TEST = '1';
process.env.PS_USERDATA = path.join(OUT, 'ud');
const { app, BrowserWindow } = require('electron');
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
