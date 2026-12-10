// يلتقط صور دليل المستخدم من البرنامج نفسه: xvfb-run -a npx electron --no-sandbox tools/guide-shots.js
// النسخة الإنجليزية: GUIDE_LANG=en (الصور في app/guide/img-en ببيانات مشروع إنجليزية)
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const ROOT = path.join(__dirname, '..');
const EN = process.env.GUIDE_LANG === 'en';
const OUT = path.join(ROOT, 'app', 'guide', EN ? 'img-en' : 'img');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'psguide-'));
process.env.PS_TEST = '1';
process.env.PS_USERDATA = path.join(TMP, 'ud');
const { app, BrowserWindow } = require('electron');
require(path.join(ROOT, 'main.js'));
/* مشروع إنجليزي لصور الدليل الإنجليزي (يُجدوَل بالجدول السريع) */
const EN_PROJECT = (() => {
  let id = 1; const g = n => ({ id: id++, level: 0, name: n }), t = (n, unit, qty, amount) => ({ id: id++, level: 1, name: n, unit, qty, amount, start: '', dur: 30, actual: '' });
  const tasks = [g('Preliminary works'), t('Mobilization and site handover', 'LS', '', 45e6), t('Shop drawings and material submittals', 'LS', '', 15e6),
    g('Earthworks'), t('Excavation in all soils including disposal', 'm3', 18000, 270e6), t('Backfilling with selected fill in 25 cm layers', 'm3', 14000, 245e6),
    g('Drainage'), t('Supply and lay UPVC sewer pipes 315 mm', 'm', 2400, 336e6), t('Precast concrete manholes', 'No.', 48, 120e6), t('Gully inlets', 'No.', 96, 57.6e6),
    g('Pavement'), t('Sub-base course 25 cm thick', 'm2', 32000, 480e6), t('Precast concrete kerbs', 'm', 5200, 182e6), t('Asphalt binder course 6 cm thick', 'm2', 30000, 540e6),
    t('Asphalt wearing course 5 cm thick', 'm2', 30000, 510e6), t('Interlocking paving for sidewalks', 'm2', 9000, 315e6),
    g('Landscaping'), t('Supply and spread agricultural topsoil', 'm3', 2500, 62.5e6), t('Irrigation network with drip lines', 'm', 6000, 96e6), t('Planting palm trees and shrubs', 'No.', 450, 135e6),
    g('Finishing'), t('Road marking with reflective paint', 'm', 11000, 44e6), t('Testing and commissioning', 'LS', '', 20e6), t('Final handover', 'LS', '', 0)];
  return { format: 'progress-schedule', version: 1, org1: 'Anbar Governorate', org2: 'Office of the Deputy Governor for Technical Affairs', org3: 'Resident Engineer Office', title: 'Planned progress schedule',
    name: 'Rehabilitation of Al-Nakheel Street', company: 'Al-Rafidain General Contracting Co.', engineer: 'Eng. Saif Abdullah', companyRep: 'Eng. Mustafa Ali', committeeHead: 'Eng. Khalid Hamad', contractNo: '14/2026 dated 20/01/2026',
    startDate: '2026-02-01', duration: 300, countStartDay: false, contractAmount: 3473100000, revisedAmount: 3620000000, revisedLabel: 'Project cost after variation order No. (1)', statusDate: '2026-09-15', weightBase: 'items',
    country: 'IQ', currency: 'IQD', extensions: [], stops: [], progressLog: [], notes: 'Durations are in calendar days.\nWeight = item amount ÷ total of item amounts; monthly distribution is linear over each item duration.', tasks };
})();
const wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

app.whenReady().then(async () => {
  await wait(1500);
  const win = BrowserWindow.getAllWindows()[0];
  win.setContentSize(1440, 860);
  const js = s => win.webContents.executeJavaScript(s, true);
  /* صورة كاملة أو مقطع {x,y,width,height} */
  const shot = async (n, rect) => {
    await wait(350);
    await js(`document.querySelector('#toast').classList.remove('on')`); await wait(250);
    const img = await win.webContents.capturePage(rect);
    fs.writeFileSync(path.join(OUT, n + '.jpg'), img.toJPEG(86));
    console.log('📷', n);
  };
  const box = sel => js(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:Math.max(0,Math.floor(r.x)-8),y:Math.max(0,Math.floor(r.y)-8),width:Math.ceil(r.width)+16,height:Math.ceil(r.height)+16}})()`);
  const fill = o => js(`(()=>{const o=${JSON.stringify(o)};for(const k in o){const e=document.querySelector(k);e.value=o[k];e.dispatchEvent(new Event('input',{bubbles:true}))}})()`);
  const T = (ar, en) => (EN ? en : ar);
  try {
    // الدخول
    if (EN) { await js(`document.querySelector('#lg-lang').click()`); await wait(300); }
    await fill({ '#lg-name': T('م. سيف عبد الله', 'Eng. Saif Abdullah'), '#lg-user': 'saif' });
    await shot('01-setup', await box('#loginScr .lbox'));
    await fill({ '#lg-pass': 'abcd1234', '#lg-pass2': 'abcd1234' });
    await js(`document.querySelector('#lg-ok').click()`); await wait(400);
    await shot('02-code', await box('#codeDlg .box'));
    await js(`document.querySelector('#cd-ok').click()`); await wait(400);

    let sample = fs.readFileSync(path.join(ROOT, 'samples/karma-landscape.psj'), 'utf8');
    if (EN) {
      await js(`__ps.load(${JSON.stringify(EN_PROJECT)}, null)`); await wait(300);
      await js(`__ps.quickBuild({ start: '2026-02-01', dur: 300, amt: ${EN_PROJECT.contractAmount}, ratio: 0.9, overlap: 'mid' })`); await wait(300);
      await js(`__ps.commit(()=>{const P=__ps.P;P.statusDate='2026-09-15';P.extensions=[{label:'VO 1',days:30,ref:'Letter 2056 dated 27/04/2026',reason:'Variation order No. 1'},{label:'EOT 1',days:21,ref:'Letter 3110 dated 02/07/2026',reason:'Extension of time — weather'}];P.progressLog=[{date:'2026-03-31',pct:6.5,note:'Monthly report 1'},{date:'2026-05-31',pct:24,note:'Monthly report 3'},{date:'2026-07-31',pct:47.5,note:'Monthly report 5'}];P.tasks.forEach(t=>{if(t.level&&t.start&&t.start<'2026-06-01')t.actual=100;else if(t.level&&t.start&&t.start<'2026-08-15')t.actual=55})})`);
      sample = await js(`JSON.stringify(__ps.P)`);
    }
    await js(`__ps.load(${sample}, ${JSON.stringify(EN ? 'D:\\\\Projects\\\\Al-Nakheel.psj' : 'D:\\\\الكرمة.psj')})`); await wait(400);
    await js(`__ps.switchTab('tasks')`);
    await shot('03-main');
    await shot('04-toolbar', { x: 0, y: 0, width: 1440, height: 110 });
    await shot('05-tasksbar', await box('#tab-tasks .bar'));
    await shot('06-status', await box('#status'));

    // بيانات المشروع
    await js(`__ps.switchTab('info'); document.querySelector('main').scrollTop=0; document.querySelector('#tab-info').scrollTop=0`);
    await shot('07-info');
    await js(`__ps.commit(()=>{const P=__ps.P;P.calendar=P.calendar||{};P.calendar.on=true;P.calendar.work=[true,true,true,true,true,false,true];P.calendar.holidays=${EN ? `[{date:'2026-01-06',to:'',name:'Army Day'},{date:'2026-03-20',to:'2026-03-22',name:'Eid al-Fitr'},{date:'2026-03-21',to:'',name:'Nowruz'}]` : `[{date:'2026-01-06',to:'',name:'عيد الجيش'},{date:'2026-03-20',to:'2026-03-22',name:'عيد الفطر'},{date:'2026-03-21',to:'',name:'نوروز'}]`}})`);
    await js(`document.querySelector('#calSet').scrollIntoView({block:'start'})`);
    await shot('08-calendar', await box('#calSet'));
    await js(`__ps.act('undo')`);

    // جديد
    await js(`__ps.act('new'); 0`); await wait(300);
    await fill({ '#nd-name': T('مشروع تأهيل طريق', 'Road rehabilitation project'), '#nd-start': '2027-01-03', '#nd-dur': '240' });
    await shot('09-new', await box('#newDlg .box'));
    await js(`document.querySelector('#nd-cancel').click()`); await wait(200);

    // جدول الفقرات
    await js(`__ps.switchTab('tasks'); document.querySelector('#gridPane').scrollLeft=0`);
    if (!EN) {
      await js(`(()=>{const el=document.querySelector('#grid tr[data-i="6"] [data-k="preds"]');el.value='2.1SS+30';el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
      await js(`(()=>{const el=document.querySelector('#grid tr[data-i="8"] [data-k="preds"]');el.value='2.1';el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    }
    await js(`__ps.select(6); document.querySelector('#grid tr[data-i="6"]').classList.add('sel')`);
    await shot('10-grid', { x: 0, y: 105, width: 1440, height: 520 });
    await js(`document.querySelector('#gridPane').scrollLeft=-2000`); await wait(200);
    await js(`document.querySelector('#grid tr[data-i="9"] [data-cons]').click()`); await wait(200);
    await js(`document.querySelector('#cpType').value='SNET'; document.querySelector('#cpDate').value='2026-01-10'`);
    await shot('11-cons');
    await js(`document.querySelector('#cpX').click(); document.querySelector('#gridPane').scrollLeft=0`);
    // مقياس أسبوعي
    await js(`{const q=document.querySelector('#zoom');q.value='week';q.dispatchEvent(new Event('change'))}`); await wait(300);
    await shot('12-week', { x: 0, y: 105, width: 1440, height: 420 });
    await js(`{const q=document.querySelector('#zoom');q.value='month';q.dispatchEvent(new Event('change'))}`);

    // التوقف والمدد والإنجاز
    await js(`__ps.commit(()=>{__ps.P.stops=${EN ? `[{from:'2026-04-12',to:'2026-05-05',reason:'Funding not available',ref:'Letter 1234 dated 11/04/2026'},{from:'2026-06-01',to:'2026-06-07',reason:'',ref:''}]` : `[{from:'2026-01-15',to:'2026-02-10',reason:'عدم توفر التخصيص المالي',ref:'كتاب 1234 في 14/01/2026'},{from:'2026-04-01',to:'2026-04-07',reason:'',ref:''}]`}})`);
    await js(`__ps.switchTab('stops')`); await shot('13-stops', { x: 0, y: 60, width: 1440, height: 380 });
    await js(`__ps.switchTab('tasks')`); await shot('14-stop-gantt', { x: 0, y: 105, width: 1440, height: 520 });
    await js(`__ps.act('undo')`);
    await js(`__ps.switchTab('ext')`); await shot('15-ext', { x: 0, y: 60, width: 1440, height: 340 });
    await js(`__ps.switchTab('actual')`); await shot('16-actual', { x: 0, y: 60, width: 1440, height: 420 });
    await js(`__ps.switchTab('curve')`); await shot('17-curve');
    await js(`__ps.switchTab('report')`); await shot('18-report');
    await shot('19-reportbar', await box('#tab-report .bar'));
    await js(`__ps.switchTab('tasks')`);

    // جدول الكميات من Word ثم التنبيه الذكي
    let wf = path.join(TMP, 'boq.docx'); fs.writeFileSync(wf, await require(path.join(ROOT, 'tools/mk-sample-docx.js'))());
    if (EN) {
      const XLSX = require('xlsx'), wb = XLSX.utils.book_new(); wf = path.join(TMP, 'boq.xlsx');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['No.', 'Description', 'Unit', 'Qty', 'Unit rate', 'Amount'], ['', 'Section 1 — Earthworks'],
        [1, 'Excavation in all soils including disposal to approved dumps', 'm3', 1500, 4000, ''], [2, 'Backfilling with selected fill in 25 cm layers, watered and compacted', 'm3', 2000, 3500, ''],
        ['', 'Section 2 — Road works'], [3, 'Sub-base course 25 cm thick', 'm2', 5000, 8000, ''], [4, 'Asphalt binder course 6 cm thick', 'm2', 5000, 12000, ''],
        [5, 'Precast concrete kerbs', 'm', 1200, 25000, ''], [6, 'Road marking with reflective paint', 'm', 3000, 2000, ''], ['', 'TOTAL', '', '', '', 149000000]]), 'BOQ');
      XLSX.writeFile(wb, wf);
    }
    await js(`__ps.commit(()=>{__ps.P.startDate='2027-01-03';__ps.P.duration=240;__ps.P.statusDate='2027-01-03';__ps.P.stops=[];__ps.P.extensions=[];__ps.P.progressLog=[];__ps.P.contractAmount=''})`);
    await js(`__ps.importBoq(${JSON.stringify(wf)})`); await wait(500);
    await js(`document.querySelector('#quickDlg').classList.remove('on')`);
    await shot('20-boq', { x: 0, y: 60, width: 1440, height: 520 });
    await js(`document.querySelector('#warnBtn').click()`); await wait(300);
    await shot('21-checks');
    await js(`document.querySelector('#chkClose') && document.querySelector('#chkClose').click()`);
    // الجدول السريع
    await js(`__ps.act('quick')`); await wait(300);
    await shot('22-quick', await box('#quickDlg .box'));
    await js(`document.querySelector('#q-ok').click()`); await wait(500);
    await shot('23-quick-result', { x: 0, y: 60, width: 1440, height: 560 });

    // المستخدمون
    await js(`__ps.act('users')`); await wait(300);
    await js(`(()=>{const q=s=>document.querySelector(s);q('#u-user').value='ahmed';q('#u-name').value='${T('م. أحمد خالد', 'Eng. Ahmed Khalid')}';q('#u-role').value='edit';q('#u-pass').value='pass1';q('#u-save').click()})()`); await wait(300);
    await js(`(()=>{const q=s=>document.querySelector(s);q('#u-user').value='lajna';q('#u-name').value='${T('لجنة المتابعة', 'Follow-up committee')}';q('#u-role').value='view';q('#u-pass').value='view1';q('#u-save').click()})()`); await wait(300);
    await js(`(()=>{const q=s=>document.querySelector(s);q('#u-user').value='omar';q('#u-name').value='${T('عمر', 'Omar')}';q('#u-role').value='view';q('#u-pass').value='';})()`);
    await shot('24-users', await box('#usersDlg .box'));
    await js(`document.querySelector('#u-close').click(); __ps.act('userMenu')`); await wait(200);
    await shot('25-usermenu', { x: 0, y: 30, width: 520, height: 230 });
    await js(`__ps.act('password')`); await wait(200);
    await shot('26-password', await box('#passDlg .box'));
    await js(`document.querySelector('#pw-cancel').click()`);
    await js(`__ps.load(${sample}, null)`); await wait(200);
    await js(`__ps.act('logout')`); await wait(500);
    await shot('27-login', await box('#loginScr .lbox'));
    await js(`document.querySelector('#lg-forgot').click()`); await wait(200);
    await shot('28-recover', await box('#loginScr .lbox'));
    await js(`document.querySelector('#lg-forgot').click()`); await wait(200);
    await fill({ '#lg-user': 'lajna', '#lg-pass': 'view1' });
    await js(`document.querySelector('#lg-ok').click()`); await wait(500);
    await js(`__ps.load(${sample}, null)`); await wait(300);
    await shot('29-viewonly', { x: 0, y: 0, width: 1440, height: 420 });
    // اللغة الأخرى
    await js(`__ps.act('lang')`); await wait(400);
    await shot('30-english', { x: 0, y: 0, width: 1440, height: 520 });
    await js(`__ps.act('lang')`); await wait(200);
    if (EN) await js(`localStorage.setItem('psLang','ar')`);
    app.exit(0);
  } catch (e) { console.error(e); app.exit(1); }
});
