// صور شاشة بدقة مضاعفة لمنشورات التسويق، على مشروع تجريبي بأسماء غير حقيقية:
// xvfb-run -a npx electron --no-sandbox tools/marketing-shots.js   ← marketing/shots/*.png
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'marketing', 'shots');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'psmkt-'));
process.env.PS_TEST = '1';
process.env.PS_USERDATA = path.join(TMP, 'ud');
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('force-device-scale-factor', '2');
require(path.join(ROOT, 'main.js'));

const DEMO = (() => {
  let id = 1; const g = n => ({ id: id++, level: 0, name: n }), t = (n, unit, qty, amount) => ({ id: id++, level: 1, name: n, unit, qty, amount, start: '', dur: 30, actual: '' });
  const tasks = [g('الأعمال التحضيرية'), t('التحشيد وتسليم الموقع', 'مقطوعة', '', 45e6), t('تقديم المخططات التنفيذية والمواد للمصادقة', 'مقطوعة', '', 15e6),
    g('الأعمال الترابية'), t('الحفريات بمختلف أنواع التربة مع نقل المخلفات', 'م3', 18000, 270e6), t('الدفن بالتربة المختارة بطبقات 25 سم', 'م3', 14000, 245e6),
    g('أعمال المجاري وتصريف الأمطار'), t('مد أنابيب UPVC قطر 315 ملم', 'م.ط', 2400, 336e6), t('المنهولات الخرسانية الجاهزة', 'عدد', 48, 120e6), t('مشبكات تصريف مياه الأمطار', 'عدد', 96, 57.6e6),
    g('أعمال الطرق'), t('طبقة ما تحت الأساس سمك 25 سم', 'م2', 32000, 480e6), t('الكربستون الخرساني الجاهز', 'م.ط', 5200, 182e6), t('طبقة الإسفلت الرابطة سمك 6 سم', 'م2', 30000, 540e6),
    t('طبقة الإسفلت السطحية سمك 5 سم', 'م2', 30000, 510e6), t('تبليط الأرصفة بالمقرنص', 'م2', 9000, 315e6),
    g('الأعمال الزراعية'), t('تجهيز وفرش التربة الزراعية', 'م3', 2500, 62.5e6), t('شبكة الري بالتنقيط', 'م.ط', 6000, 96e6), t('زراعة النخيل والشجيرات', 'عدد', 450, 135e6),
    g('الأعمال الختامية'), t('التخطيط المروري بالصبغ العاكس', 'م.ط', 11000, 44e6), t('الفحص والتشغيل التجريبي', 'مقطوعة', '', 20e6), t('الاستلام الأولي', 'مقطوعة', '', 0)];
  return { format: 'progress-schedule', version: 1, org1: 'الجهة المستفيدة', org2: 'القسم الهندسي', org3: 'دائرة المهندس المقيم', title: 'جدول تقدم العمل المخطط',
    name: 'مشروع تأهيل شارع النخيل (مشروع تجريبي)', company: 'شركة تجريبية للمقاولات العامة', engineer: 'م. المهندس المقيم', companyRep: 'م. ممثل الشركة', committeeHead: 'م. رئيس لجنة المتابعة', contractNo: '1/2026',
    startDate: '2026-02-01', duration: 300, countStartDay: false, contractAmount: 3473100000, revisedAmount: 3620000000, revisedLabel: 'كلفة المشروع بعد أمر الغيار رقم (1)', statusDate: '2026-06-15', weightBase: 'items',
    country: 'IQ', currency: 'IQD', extensions: [], stops: [], progressLog: [], notes: 'المدد بالأيام التقويمية.', tasks };
})();
const wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

app.whenReady().then(async () => {
  await wait(1500);
  const win = BrowserWindow.getAllWindows()[0];
  win.setContentSize(1440, 860);
  const js = s => win.webContents.executeJavaScript(s, true);
  const shot = async (n, rect) => {
    await wait(400);
    await js(`document.querySelector('#toast').classList.remove('on')`); await wait(250);
    const img = await win.webContents.capturePage(rect);
    fs.writeFileSync(path.join(OUT, n + '.png'), img.toPNG());
    console.log('📷', n, img.getSize());
  };
  const box = sel => js(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:Math.max(0,Math.floor(r.x)-8),y:Math.max(0,Math.floor(r.y)-8),width:Math.ceil(r.width)+16,height:Math.ceil(r.height)+16}})()`);
  const fill = o => js(`(()=>{const o=${JSON.stringify(o)};for(const k in o){const e=document.querySelector(k);e.value=o[k];e.dispatchEvent(new Event('input',{bubbles:true}))}})()`);
  try {
    await fill({ '#lg-name': 'م. المهندس', '#lg-user': 'demo' });
    await fill({ '#lg-pass': 'abcd1234', '#lg-pass2': 'abcd1234' });
    await js(`document.querySelector('#lg-ok').click()`); await wait(400);
    await js(`document.querySelector('#cd-ok').click()`); await wait(400);

    await js(`__ps.load(${JSON.stringify(DEMO)}, null)`); await wait(300);
    await js(`__ps.quickBuild({ start: '2026-02-01', dur: 300, amt: ${DEMO.contractAmount}, ratio: 0.9, overlap: 'mid' })`); await wait(300);
    await js(`__ps.commit(()=>{const P=__ps.P;P.statusDate='2026-06-15';P.extensions=[{label:'أ.ت 1',days:30,ref:'كتاب 2056 في 27/04/2026',reason:'أمر غيار رقم 1'},{label:'ت 1',days:21,ref:'كتاب 3110 في 02/07/2026',reason:'تمديد بسبب الظروف الجوية'}];P.progressLog=[{date:'2026-02-28',pct:3.5,note:'التقرير الشهري 1'},{date:'2026-03-31',pct:15,note:'التقرير الشهري 2'},{date:'2026-04-30',pct:30,note:'التقرير الشهري 3'},{date:'2026-05-31',pct:45,note:'التقرير الشهري 4'}];const rows=__ps.R.rows||__ps.R;const d0=rows.find(r=>!r.group&&r.start!=null).start;const S=d0+(new Date('2026-06-15')-new Date('2026-02-01'))/864e5;P.tasks.forEach((t,i)=>{const r=rows[i];if(!t.level||!r||r.start==null)return;t.actual=r.end<S?100:r.start<S?Math.round(Math.min(90,(S-r.start)/(r.end-r.start+1)*75)):0})})`);
    const demo = await js(`JSON.stringify(__ps.P)`);
    await js(`__ps.load(${demo}, 'D:\\\\مشاريع\\\\شارع-النخيل.psj')`); await wait(400);

    await js(`__ps.switchTab('tasks')`);
    await shot('main');
    await shot('gantt', { x: 0, y: 105, width: 1440, height: 560 });

    await js(`__ps.commit(()=>{__ps.P.stops=[{from:'2026-04-12',to:'2026-05-05',reason:'عدم توفر التخصيص المالي',ref:'كتاب 1234 في 11/04/2026'},{from:'2026-06-01',to:'2026-06-07',reason:'',ref:''}]})`);
    await js(`__ps.switchTab('stops')`); await shot('stops', { x: 0, y: 60, width: 1440, height: 300 });
    await js(`__ps.switchTab('tasks')`); await shot('stop-gantt', { x: 0, y: 105, width: 1440, height: 560 });
    await js(`__ps.act('undo')`);
    await js(`__ps.switchTab('ext')`); await shot('ext', { x: 0, y: 60, width: 1440, height: 300 });
    await js(`__ps.switchTab('actual')`); await shot('actual', { x: 0, y: 60, width: 1440, height: 420 });
    await js(`__ps.switchTab('curve')`); await shot('curve');
    await js(`__ps.switchTab('report')`); await shot('report');
    await js(`__ps.switchTab('tasks')`);

    // جدول كميات Word ← التنبيه الذكي ← الجدول السريع
    const wf = path.join(TMP, 'boq.docx'); fs.writeFileSync(wf, await require(path.join(ROOT, 'tools/mk-sample-docx.js'))());
    await js(`__ps.commit(()=>{Object.assign(__ps.P,{startDate:'2027-01-03',duration:240,statusDate:'2027-01-03',stops:[],extensions:[],progressLog:[],contractAmount:''})})`);
    await js(`__ps.importBoq(${JSON.stringify(wf)})`); await wait(500);
    await js(`document.querySelector('#quickDlg').classList.remove('on')`);
    await shot('boq', { x: 0, y: 60, width: 1440, height: 560 });
    await js(`document.querySelector('#warnBtn').click()`); await wait(300);
    await shot('checks');
    await js(`document.querySelector('#chkClose') && document.querySelector('#chkClose').click()`);
    await js(`__ps.act('quick')`); await wait(300);
    await shot('quick', await box('#quickDlg .box'));
    await js(`document.querySelector('#q-ok').click()`); await wait(500);
    await shot('quick-result', { x: 0, y: 60, width: 1440, height: 560 });

    await js(`__ps.load(${demo}, null)`); await wait(300);
    await js(`__ps.act('lang')`); await wait(400);
    await shot('english', { x: 0, y: 0, width: 1440, height: 560 });
    await js(`__ps.act('lang')`); await wait(300);
    await js(`__ps.act('logout')`); await wait(500);
    await fill({ '#lg-user': 'demo' });
    await shot('login', await box('#loginScr .lbox'));
    await js(`localStorage.setItem('psLang','ar')`);
    app.exit(0);
  } catch (e) { console.error(e); app.exit(1); }
});
