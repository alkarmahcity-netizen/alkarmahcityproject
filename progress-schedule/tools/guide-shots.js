// يلتقط صور دليل المستخدم من البرنامج نفسه: xvfb-run -a npx electron --no-sandbox tools/guide-shots.js
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'app', 'guide', 'img');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'psguide-'));
process.env.PS_TEST = '1';
process.env.PS_USERDATA = path.join(TMP, 'ud');
const { app, BrowserWindow } = require('electron');
require(path.join(ROOT, 'main.js'));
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
    const img = await win.webContents.capturePage(rect);
    fs.writeFileSync(path.join(OUT, n + '.jpg'), img.toJPEG(86));
    console.log('📷', n);
  };
  const box = sel => js(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:Math.max(0,Math.floor(r.x)-8),y:Math.max(0,Math.floor(r.y)-8),width:Math.ceil(r.width)+16,height:Math.ceil(r.height)+16}})()`);
  const fill = o => js(`(()=>{const o=${JSON.stringify(o)};for(const k in o){const e=document.querySelector(k);e.value=o[k];e.dispatchEvent(new Event('input',{bubbles:true}))}})()`);
  try {
    // الدخول
    await fill({ '#lg-name': 'م. سيف عبد الله', '#lg-user': 'saif' });
    await shot('01-setup', await box('#loginScr .lbox'));
    await fill({ '#lg-pass': 'abcd1234', '#lg-pass2': 'abcd1234' });
    await js(`document.querySelector('#lg-ok').click()`); await wait(400);
    await shot('02-code', await box('#codeDlg .box'));
    await js(`document.querySelector('#cd-ok').click()`); await wait(400);

    const sample = fs.readFileSync(path.join(ROOT, 'samples/karma-landscape.psj'), 'utf8');
    await js(`__ps.load(${sample}, 'D:\\\\الكرمة.psj')`); await wait(400);
    await js(`__ps.switchTab('tasks')`);
    await shot('03-main');
    await shot('04-toolbar', { x: 0, y: 0, width: 1440, height: 110 });
    await shot('05-tasksbar', await box('#tab-tasks .bar'));
    await shot('06-status', await box('#status'));

    // بيانات المشروع
    await js(`__ps.switchTab('info'); document.querySelector('main').scrollTop=0; document.querySelector('#tab-info').scrollTop=0`);
    await shot('07-info');
    await js(`__ps.commit(()=>{const P=__ps.P;P.calendar=P.calendar||{};P.calendar.on=true;P.calendar.work=[true,true,true,true,true,false,true];P.calendar.holidays=[{date:'2026-01-06',to:'',name:'عيد الجيش'},{date:'2026-03-20',to:'2026-03-22',name:'عيد الفطر'},{date:'2026-03-21',to:'',name:'نوروز'}]})`);
    await js(`document.querySelector('#calSet').scrollIntoView({block:'start'})`);
    await shot('08-calendar', await box('#calSet'));
    await js(`__ps.act('undo')`);

    // جديد
    await js(`__ps.act('new'); 0`); await wait(300);
    await fill({ '#nd-name': 'مشروع تأهيل طريق', '#nd-start': '2027-01-03', '#nd-dur': '240' });
    await shot('09-new', await box('#newDlg .box'));
    await js(`document.querySelector('#nd-cancel').click()`); await wait(200);

    // جدول الفقرات
    await js(`__ps.switchTab('tasks'); document.querySelector('#gridPane').scrollLeft=0`);
    await js(`(()=>{const el=document.querySelector('#grid tr[data-i="6"] [data-k="preds"]');el.value='2.1SS+30';el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    await js(`(()=>{const el=document.querySelector('#grid tr[data-i="8"] [data-k="preds"]');el.value='2.1';el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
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
    await js(`__ps.commit(()=>{__ps.P.stops=[{from:'2026-01-15',to:'2026-02-10',reason:'عدم توفر التخصيص المالي',ref:'كتاب 1234 في 14/01/2026'},{from:'2026-04-01',to:'2026-04-07',reason:'',ref:''}]})`);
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
    const wf = path.join(TMP, 'boq.docx'); fs.writeFileSync(wf, await require(path.join(ROOT, 'tools/mk-sample-docx.js'))());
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
    await js(`(()=>{const q=s=>document.querySelector(s);q('#u-user').value='ahmed';q('#u-name').value='م. أحمد خالد';q('#u-role').value='edit';q('#u-pass').value='pass1';q('#u-save').click()})()`); await wait(300);
    await js(`(()=>{const q=s=>document.querySelector(s);q('#u-user').value='lajna';q('#u-name').value='لجنة المتابعة';q('#u-role').value='view';q('#u-pass').value='view1';q('#u-save').click()})()`); await wait(300);
    await js(`(()=>{const q=s=>document.querySelector(s);q('#u-user').value='omar';q('#u-name').value='عمر';q('#u-role').value='view';q('#u-pass').value='';})()`);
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
    // الإنجليزية
    await js(`__ps.act('lang')`); await wait(400);
    await shot('30-english', { x: 0, y: 0, width: 1440, height: 520 });
    await js(`__ps.act('lang')`); await wait(200);
    app.exit(0);
  } catch (e) { console.error(e); app.exit(1); }
});
