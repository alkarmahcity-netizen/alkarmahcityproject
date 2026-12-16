// أرقام هواتف أعضاء اللجان وتنبيههم، ومدير الشعبة في استمارة تدقيق السلف — xvfb-run -a node test-phones.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const D = path.join(os.tmpdir(), 'amana-phones-test'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const t0 = Date.now() - 1e6;
fs.writeFileSync(path.join(D, 'AmanaProjects-Data.json'), JSON.stringify({ records: [
  { id: 'am-settings', type: 's', updated: t0, dedupeV: 2, audNoCtl: 1, audGov: 1, audApp: [{ mark: '', name: '', title: 'مدير قسم الشؤون الهندسية' }, { mark: 'اصادق', name: '', title: 'محافظ الأنبار' }] },
  { id: 'p1', type: 'p', kind: 'p', year: 2026, orderNo: '7001', orderDate: '2026-03-01', name: 'صيانة طريق الف', district: 'الرمادي', amount: 100000000, exec: ['م.سالم كريم حسن', 'م.نور علي جاسم', 'السيد رعد فاضل'], recv: ['م.هدى سعد عمر'], advances: [{ id: 'a1', no: '1', date: '2026-04-01', raised: 1e7, paid: 1e7 }], progress: 20, status: 'run', updated: t0 }] }));
(async () => {
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, AMANA_DATA_DIR: D } });
  await sleep(3500);
  await app.evaluate(({ shell }) => { global.__ext = []; shell.openExternal = async u => { global.__ext.push(u); }; });
  const am = c => app.evaluate(async (_, c) => global.__amana.views.am.webContents.executeJavaScript(c), c);
  /* مدير الشعبة في استمارة التدقيق وشهادة الإنجاز */
  const au = await am(`(()=>{const p=P()[0],a=p.advances[0];audObj(a);const h=audHtml(p,a);const c=(()=>{p.status='done';certObj(p);const L=document.createElement('div');L.innerHTML=certPages(p);return L.querySelector('.appr2').textContent})();p.status='run';delete p.cert;return {app:S().audApp.map(m=>m.title+':'+m.name),h:/وسام محمود حسان/.test(h)&&/مدير شعبة تنفيذ العمل أمانة/.test(h),c}})()`);
  ok('audit decision form: «مدير شعبة تنفيذ العمل أمانة — وسام محمود حسان» added (saved settings too)', au.h && au.app[0] === 'مدير شعبة تنفيذ العمل أمانة:وسام محمود حسان' && au.app.length === 3, JSON.stringify(au.app));
  ok('completion certificate: division manager name filled by default', /وسام محمود حسان/.test(au.c));
  /* قائمة موظفين بأرقام الهواتف (أسماء رباعية، رقم بلا صفر، رقم خاطئ، اسمان متشابهان) */
  const r = await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt}),n=v=>({v,s:X.int});
    const rows=[[t('أسماء موظفي القسم')],[],[],[t('ت'),t('الاسم'),t('الاختصاص'),t('العنوان الوظيفي'),t('اللجنة'),t('رقم الهاتف'),t('السيارة'),t('ملاحظات')],
      [t(1),t('سالم كريم حسن عبد '),t('هندسة مدني'),t('مهندس'),t('تنفيذ امانة'),n(7801112233)],[t(2),t('نور علي جاسم'),t('هندسة'),t('مهندس'),t(''),t('07702223344')],
      [t(3),t('رعد فاضل محمود'),t('اعدادية'),t('موظف'),t(''),t('٠٧٥٠٣٣٣٤٤٥٥')],[t(4),t('رعد فاضل جواد'),t('اعدادية'),t('موظف'),t(''),t('07504445566')],[t(5),t('هدى سعد عمر'),t(''),t(''),t(''),n(78129909103)]];
    await importFiles([new File([XLW.book([{name:'ورقة1',rows}])],'staff.xlsx')]);await new Promise(r=>setTimeout(r,300));const m=[...document.querySelectorAll('.modal')].pop();const txt=m?m.textContent:'';if(m)m.remove();
    const f=k=>{const c=contactOf(memberInfo(k).key);return c?(c.amb?'amb':normPhone(c.phone).disp||'bad'):null;};return {txt,a:f('م.سالم كريم حسن'),b:f('م.نور علي جاسم'),c:f('السيد رعد فاضل'),d:f('م.هدى سعد عمر'),n:CT().length}})()`);
  ok('staff list imported: 5 names with a report', r.n === 5 && /أسماء مقروءة: 5/.test(r.txt) && /أرقام غير صحيحة: 1/.test(r.txt), r.txt.slice(0, 260));
  ok('3-part committee name matched to the 4-part staff name; number normalised (0 added)', r.a === '07801112233' && r.b === '07702223344', JSON.stringify(r));
  ok('two staff with the same 3-part start are not guessed («أكثر من شخص»)', r.c === 'amb', r.c);
  ok('a wrong number (11 digits after 7) is kept but not used for sending', r.d === '78129909103', r.d);
  /* بطاقة المشروع: الرقم والجرس */
  await am(`(()=>{openProj('p1');return 1})()`); await sleep(300);
  ok('project card: phone beside each member and 🔔 per member and per committee', await am(`/07801112233/.test(document.querySelector('#memX').textContent)&&document.querySelectorAll('#memX [data-pa=alert]').length===3&&!!document.querySelector('#pm [data-pa=alert][data-role=recv]:not([data-k])')`));
  await am(`(()=>{document.querySelector('#pm [data-pa=alert][data-role=exec]:not([data-k])').click();return 1})()`); await sleep(300);
  const dl = await am(`(()=>{const m=document.getElementById('alm');return {rows:m.querySelectorAll('#alB tr').length,wa:m.querySelectorAll('[data-al=wa]').length,pv:m.querySelector('#alPv').textContent,k:m.querySelector('#alK').value}})()`);
  ok('alert dialog: committee members with numbers; WhatsApp only where a valid number exists', dl.rows === 3 && dl.wa === 2 && dl.k === 'order' && /المهندس\/ سالم كريم حسن المحترم/.test(dl.pv) && /رئيساً في لجنة تنفيذ العمل أمانة لمشروع \(صيانة طريق الف\) \/ قضاء الرمادي بموجب الأمر الإداري ذي العدد \(7001\)/.test(dl.pv), dl.pv);
  await am(`(()=>{document.querySelector('#alm #alB tr[data-i="1"] [data-al=wa]').click();return 1})()`); await sleep(500);
  const ext = await app.evaluate(() => global.__ext);
  ok('«واتساب» opens wa.me with the member\u2019s number and the message (عضواً)', ext.length === 1 && /^https:\/\/wa\.me\/9647702223344\?text=/.test(ext[0]) && /عضواً/.test(decodeURIComponent(ext[0])), ext[0] && decodeURIComponent(ext[0]).slice(0, 160));
  ok('the alert is logged on the project and shown in the dialog', await am(`(()=>{const a=P()[0].alerts||[];return a.length===1&&a[0].kind==='order'&&a[0].via==='واتساب'&&/آخر تنبيه/.test(document.querySelector('#alm #alB tr[data-i="1"]').textContent)})()`));
  /* رقم يُكتب يدوياً من النافذة */
  await am(`(()=>{window.prompt=()=>'0750 999 8877';document.querySelector('#alm #alB tr[data-i="2"] [data-al=ph]').click();return 1})()`); await sleep(300);
  ok('a missing number is typed in the alert dialog and saved for that member', await am(`phoneOf(memberInfo('السيد رعد فاضل').key).disp==='07509998877'&&document.querySelectorAll('#alm [data-al=wa]').length===3`));
  /* لجنة التسلم: قالب الموعد، وSMS، وتطبيق واتساب من الإعدادات */
  await am(`(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());setS({waMode:'app',divPhone:'7801234567'});alertDlg('p1','recv');const m=document.getElementById('alm');m.querySelector('#alD').value='2026-12-20';m.querySelector('#alD').dispatchEvent(new Event('change'));window.prompt=()=>'07801119999';m.querySelector('#alB tr [data-al=ph]').click();return 1})()`); await sleep(300);
  await am(`(()=>{const m=document.getElementById('alm');m.querySelector('#alB tr [data-al=wa]').click();setTimeout(()=>m.querySelector('#alB tr [data-al=sms]').click(),100);return 1})()`); await sleep(700);
  const ext2 = await app.evaluate(() => global.__ext);
  ok('receipt committee: «موعد التسلم» with the date; WhatsApp app link; division phone in the signature', /^whatsapp:\/\/send\?phone=9647801119999&text=/.test(ext2[1] || '') && /يوم 20.{0,2}\/12.{0,2}\/2026/.test(decodeURIComponent(ext2[1] || '')) && /للتواصل: 07801234567/.test(decodeURIComponent(ext2[1] || '')), decodeURIComponent(ext2[1] || '').slice(0, 300));
  ok('«SMS» opens an sms: link to the member', /^sms:\+9647801119999\?body=/.test(ext2[2] || ''), ext2[2]);
  /* تبويب المهندسين */
  await am(`(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());TAB='eng';ENG.role='';ENG.noPh=false;render();return 1})()`); await sleep(200);
  ok('engineers tab: phone under each name with ✏ and 🔔', await am(`/07801112233/.test(document.getElementById('main').textContent)&&document.querySelectorAll('[data-ph]').length===4&&document.querySelectorAll('[data-al1]').length===4`));
  await am(`(()=>{document.querySelector('[data-al1]').click();return 1})()`); await sleep(200);
  ok('🔔 from the engineers tab asks for the project, then opens the alert for that member only', await am(`(()=>{const m=[...document.querySelectorAll('.modal')].pop();m.querySelector('[data-pi]').click();const a=document.getElementById('alm');return !!a&&a.querySelectorAll('#alB tr').length===1})()`));
  await am(`(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());TAB='set';render();return 1})()`); await sleep(200);
  ok('settings: phones card (division manager, division phone, WhatsApp mode, counts)', await am(`/أرقام محفوظة: 6/.test(document.body.textContent)&&document.querySelector('[data-s=divMgr]').value==='وسام محمود حسان'&&document.querySelector('[data-s=waMode]').value==='app'`));
  const saved = JSON.parse(fs.readFileSync(path.join(D, 'AmanaProjects-Data.json'), 'utf8')).records;
  ok('phones saved as records in the data file (synced with the projects)', saved.filter(r => r.type === 'c').length === 6);
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
