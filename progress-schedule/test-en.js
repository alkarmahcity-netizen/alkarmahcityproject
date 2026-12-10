// اختبار الواجهة الإنجليزية والدولة والعملة: xvfb-run -a npx electron --no-sandbox test-en.js
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = process.env.PS_OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'psen-'));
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
  // كل نص عربي ظاهر (عدا حقول الإدخال وبيانات المستخدم) = ترجمة ناقصة
  const arabicLeft = () => js(`(() => {
    const out = new Set(), AR = /[\\u0600-\\u06FF]/;
    const tw = document.createTreeWalker(document.body, 5);
    let n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) { const p = n.parentElement; if (!p || p.closest('script,style,textarea,[data-nt]') || p.closest('.hidden')) continue; if (AR.test(n.nodeValue)) out.add(n.nodeValue.trim().slice(0, 140)); }
      else for (const a of ['title', 'placeholder']) { const v = n.getAttribute(a); if (v && AR.test(v) && !n.closest('[data-nt]')) out.add('@' + a + ': ' + v.slice(0, 140)); }
    }
    return [...out];
  })()`);
  try {
    const sample = JSON.parse(fs.readFileSync(path.join(__dirname, 'samples/karma-landscape.psj'), 'utf8'));
    // بيانات إنجليزية حتى يبقى العربي الظاهر من الواجهة فقط
    sample.tasks.forEach((t, i) => { t.name = (t.level ? 'Task ' : 'Group ') + (i + 1); if (t.unit) t.unit = 'm3'; });
    Object.assign(sample, { name: 'Karma landscape', company: 'ACME', engineer: 'Eng. Saif', org1: 'Republic of Iraq', org2: 'Anbar', org3: 'RE office', title: 'Planned schedule', companyRep: 'Rep', committeeHead: 'Head', revisedLabel: 'Revised', notes: 'Note one' });
    sample.extensions.forEach((x, i) => { x.label = 'EOT ' + (i + 1); x.reason = 'Weather'; x.ref = 'L-' + i; });
    sample.stops = [{ from: '2026-06-01', to: '2026-06-30', reason: 'Funding', ref: 'L-9' }];
    sample.progressLog = [{ date: '2026-03-01', pct: 30, note: 'ok' }];
    sample.tasks[8].cons = { type: 'SNET', date: '2026-01-10' };
    sample.tasks[6].preds = [{ id: sample.tasks[5].id, type: 'SS', lag: 30 }];
    // شاشة الدخول بالإنجليزية (زر اللغة فيها) ثم إنشاء المدير
    await js(`document.querySelector('#lg-lang').click()`); await wait(200);
    await js(`I18N.MISSED.clear()`);
    const missing0 = await arabicLeft();
    if (await js(`document.querySelector('#lg-title').textContent`) !== 'Create the administrator account') fail('شاشة الدخول بالإنجليزية');
    await shot('en-setup');
    await js(`(()=>{const q=s=>document.querySelector(s);q('#lg-user').value='admin';q('#lg-pass').value='abcd';q('#lg-pass2').value='abcd';q('#lg-ok').click()})()`); await wait(400);
    await shot('en-code');
    await js(`document.querySelector('#cd-ok').click()`); await wait(300);
    if (!(await js(`__ps.ME && __ps.ME.role === 'admin'`))) fail('دخول المدير');
    await js(`__ps.act('users')`); await wait(300); await shot('en-users');
    missing0.push(...await arabicLeft()); await js(`document.querySelector('#u-close').click()`);
    await js(`__ps.act('logout')`); await wait(400); await shot('en-login');
    missing0.push(...await arabicLeft());
    await js(`(()=>{const q=s=>document.querySelector(s);q('#lg-pass').value='abcd';q('#lg-ok').click()})()`); await wait(400);
    if (await js(`I18N.lang`) !== 'en') await js(`__ps.act('lang')`);   // الى الإنجليزية
    await js(`__ps.load(${JSON.stringify(sample)}, null)`);
    await wait(300);
    await js(`I18N.MISSED.clear()`);
    if (await js(`document.documentElement.dir`) !== 'ltr') fail('اتجاه الصفحة');
    const missing = new Set(missing0.map(x => 'login | ' + x));
    for (const t of ['info', 'tasks', 'stops', 'ext', 'actual', 'curve', 'report']) {
      await js(`__ps.switchTab('${t}')`); await wait(250);
      (await arabicLeft()).forEach(x => missing.add(t + ' | ' + x));
      await shot('en-' + t);
    }
    // محرر القيد، والمخطط بالأيام والأسابيع
    await js(`document.querySelector('#grid tr[data-i="9"] [data-cons]').click()`);
    (await arabicLeft()).forEach(x => missing.add('pop | ' + x));
    await shot('en-pop'); await js(`document.querySelector('#cpX').click()`);
    for (const z of ['week', 'day', 'quarter', 'month']) { await js(`__ps.switchTab('tasks'); { const q=document.querySelector('#zoom'); q.value='${z}'; q.dispatchEvent(new Event('change')) }`); await wait(150); (await arabicLeft()).forEach(x => missing.add(z + ' | ' + x)); }
    // لوحة الفحص ونافذة المشروع الجديد وتقويم العمل بالإنجليزية
    await js(`__ps.commit(()=>{__ps.P.calendar.on=true;__ps.P.calendar.holidays=[{date:'2026-01-06',to:'',name:'Army Day'}]}); document.querySelector('#warnBtn').click(); document.querySelector('#chkPanel').classList.add('on'); document.querySelector('#seqAlert').classList.remove('hidden')`); await wait(200);
    (await arabicLeft()).forEach(x => missing.add('checks | ' + x));
    await shot('en-checks');
    await js(`document.querySelector('#chkClose').click(); document.querySelector('#seqAlert').classList.add('hidden'); __ps.switchTab('info'); document.querySelector('#calSet').scrollIntoView()`); await wait(200);
    (await arabicLeft()).forEach(x => missing.add('cal | ' + x));
    await shot('en-cal');
    await js(`document.querySelector('#newDlg').classList.add('on')`); await wait(150);
    (await arabicLeft()).forEach(x => missing.add('new | ' + x));
    await shot('en-new');
    await js(`document.querySelector('#newDlg').classList.remove('on'); __ps.act('quick')`); await wait(150);
    (await arabicLeft()).forEach(x => missing.add('quick | ' + x));
    await shot('en-quick');
    await js(`document.querySelector('#q-cancel').click()`);
    await js(`document.querySelector('#newDlg').classList.remove('on'); __ps.commit(()=>{__ps.P.calendar.on=false;__ps.P.calendar.holidays=[]}); __ps.switchTab('tasks')`);
    const mis = await js(`[...I18N.MISSED]`);
    mis.forEach(x => missing.add('missed | ' + x));
    // دليل المستخدم بالإنجليزية
    await js(`__ps.act('help')`); await wait(1200);
    const hw = BrowserWindow.getAllWindows().find(w => w !== win);
    if (!hw) fail('نافذة الدليل');
    const hg = await hw.webContents.executeJavaScript(`[document.documentElement.lang, document.querySelectorAll('h2').length, [...document.images].filter(i=>!i.complete||!i.naturalWidth).length, [...document.querySelectorAll('.toc a')].filter(a=>!document.querySelector(a.getAttribute('href'))).length, /[\\u0600-\\u06FF]/.test([...document.querySelectorAll('h2,h3,th')].map(e=>e.textContent).join(''))]`);
    if (hg[0] !== 'en' || hg[1] < 26 || hg[2] || hg[3] || hg[4]) fail('الدليل الإنجليزي ' + JSON.stringify(hg));
    hw.destroy();
    if (missing.size) { fs.writeFileSync(path.join(OUT, 'missing.txt'), [...missing].join('\n')); fail(missing.size + ' نص بلا ترجمة:\n' + [...missing].slice(0, 80).join('\n')); }
    // التخطيط من اليسار الى اليمين: بداية الفقرة اللاحقة أبعد يميناً
    const lx = await js(`(() => { const a = document.querySelector('#gantt [data-bar="5"]').getBoundingClientRect(), b = document.querySelector('#gantt [data-bar="80"]').getBoundingClientRect(); return [a.left, b.left, document.querySelector('#gridPane').getBoundingClientRect().left < document.querySelector('#ganttPane').getBoundingClientRect().left]; })()`);
    if (!(lx[1] > lx[0]) || !lx[2]) fail('اتجاه المخطط ' + lx);
    // الأشهر والقيود والصيغة بالإنجليزية
    const st = await js(`[document.querySelector('#status').innerText, __ps.R.contract.formula, document.querySelector('#grid tr[data-i="8"] [data-cons]').textContent, [...document.querySelectorAll('#gantt .g-head .t2')].slice(0,2).map(e=>e.textContent).join(',')]`);
    if (!/days$/.test(st[1]) || !/suspension/.test(st[1]) || st[2] !== 'Start no earlier than 10/01/2026' || st[3] !== 'Aug,Sep') fail('النصوص الإنجليزية ' + JSON.stringify(st));
    // العملة: دولار بمنزلتين عشريتين، والدولة تغيّر العملة وبداية الأسبوع
    await js(`__ps.switchTab('info'); { const q = document.querySelector('#selCountry'); q.value = 'SA'; q.dispatchEvent(new Event('change', { bubbles: true })) }`);
    await wait(150);
    const cu = await js(`[__ps.P.currency, document.querySelector('.cur').textContent, document.querySelector('[data-f="contractAmount"]').value]`);
    if (cu[0] !== 'SAR' || cu[1] !== 'SAR' || !/\.00$/.test(cu[2])) fail('العملة ' + cu);
    await js(`__ps.switchTab('tasks'); { const q=document.querySelector('#zoom'); q.value='week'; q.dispatchEvent(new Event('change')) }`); await wait(150);
    const wk = await js(`[...document.querySelectorAll('#gantt .g-head .t2')].slice(0,2).map(e=>e.textContent).join(',')`);
    if (wk !== '27/07,03/08') fail('بداية الأسبوع (الأحد) ' + wk);   // المخطط يبدأ من بداية الشهر: الأحد 27/07 (في العراق السبت 26/07)
    await shot('en-week-sa');
    await js(`{ const q=document.querySelector('#zoom'); q.value='month'; q.dispatchEvent(new Event('change')) }`);
    // Excel بالإنجليزية: قالب الإدخال يُستورد كما هو
    const inf = path.join(OUT, 'input-en.xlsx');
    const before = await js(`JSON.stringify([__ps.R.contract.formula, __ps.R.plannedStatus.toFixed(2), __ps.P.stops.length, __ps.R.links.length, __ps.P.currency, __ps.P.country, __ps.P.tasks[8].cons])`);
    const sh = await js(`window.__psInput()`);
    const arCells = sh.flatMap(x => [x.name].concat(...x.rows)).filter(c => typeof c === 'string' && /[؀-ۿ]/.test(c));
    if (arCells.length) fail('خلايا عربية في ملف الإدخال الإنجليزي: ' + arCells.slice(0, 10).join(' | '));
    await js(`window.api.xlsxExport({ sheets: window.__psInput(), file: ${JSON.stringify(inf)} })`);
    await js(`__ps.load({tasks:[], name:'', company:'', engineer:'', startDate:'', duration:'', stops:[], extensions:[]}, null)`);
    await js(`__ps.importXlsx(${JSON.stringify(inf)})`);
    await wait(200);
    const after = await js(`JSON.stringify([__ps.R.contract.formula, __ps.R.plannedStatus.toFixed(2), __ps.P.stops.length, __ps.R.links.length, __ps.P.currency, __ps.P.country, __ps.P.tasks[8].cons])`);
    if (before !== after) fail('ملف الإدخال الإنجليزي\n' + before + '\n' + after);
    const ex = await js(`window.__psBook().then(b => b.map(x => ({ name: x.name, rows: x.rows.map(r => (r || []).filter(v => v != null)), images: (x.images || []).length })))`);
    if (ex[0].name !== 'Progress schedule' || ex[1].name !== 'S-curve' || ex[1].images !== 1) fail('Excel المرسوم بالإنجليزية ' + ex.slice(0, 2).map(x => x.name));
    const arEx = ex.flatMap(x => [x.name].concat(...x.rows)).filter(c => typeof c === 'string' && /[؀-ۿ]/.test(c) && !/محافظة|مكتب|دائرة/.test(c));
    { const xf = path.join(OUT, 'export-en.xlsx'); await js(`window.__psBook().then(sheets => window.api.xlsxExport({ sheets, file: ${JSON.stringify(xf)} }))`);
      const ExcelJS = require('exceljs'), wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(xf); if (wb.worksheets[0].views[0].rightToLeft) fail('اتجاه Excel الإنجليزي'); }
    if (arEx.length) fail('خلايا عربية في التصدير الإنجليزي: ' + arEx.slice(0, 10).join(' | '));
    await js(`__ps.switchTab('report')`); await wait(300);
    await js(`window.api.pdfTest({file:${JSON.stringify(path.join(OUT, 'report-en.pdf'))},size:'A3',landscape:true})`);
    // العودة للعربية: لا يبقى نص إنجليزي من الواجهة الثابتة
    await js(`__ps.act('lang')`); await wait(300);
    const back = await js(`[document.documentElement.dir, document.querySelector('[data-tab="tasks"]') ? document.querySelector('[data-tab="tasks"]').textContent : '', __ps.R.contract.formula]`);
    if (back[0] !== 'rtl' || !/الفقرات/.test(back[1]) || !/يوماً/.test(back[2])) fail('العودة للعربية ' + back);
    await js(`__ps.switchTab('tasks')`); await shot('ar-back');
    const errs = global.__psErrors.filter(e => !/^ASK:/.test(e));
    if (errs.length) fail('أخطاء في الواجهة:\n' + errs.join('\n'));
    console.log('✔ اختبار الإنجليزية والدولة والعملة ناجح —', OUT);
    app.exit(0);
  } catch (e) { fail(e.stack || e); }
});
