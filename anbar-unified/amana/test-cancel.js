// إلغاء الأمر الإداري: من ملف Excel («ملغي» في الملاحظات أو الموقف) ويدوياً من بطاقة المشروع — xvfb-run -a node test-cancel.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const D = path.join(os.tmpdir(), 'amana-cancel-test'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, AMANA_DATA_DIR: D } });
  let pg = null; for (let i = 0; i < 40 && !pg; i++) { pg = app.windows().find(w => /shell\.html/.test(w.url())); if (!pg) await sleep(250); }
  await sleep(3000);
  const am = c => app.evaluate(async (_, c) => global.__amana.views.am.webContents.executeJavaScript(c), c);
  /* سجل أوامر فيه أمر «ملغي» في الملاحظات، وورقة موقف فيها «تم الغاء الامر» وأخرى «الغاء الامر 5003» (تلغي غيرها: لا تُلغى هي) */
  const r = await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt});
    const hd=['ت','عدد الصادر','تاريخه','اسم المشروع','مبلغ الامر الإداري','لجنة التنفيذ','لجنة الاستلام','القضاء','الملاحظات'].map(t);
    const row=(i,no,nm,ex,note)=>[t(i),t(no),t('2026-02-0'+i),t(nm),{v:100000000,s:X.int},t(ex),t('م.ز ز ز\\nم.ح ح ح'),t('الرمادي'),t(note)];
    const reg=[hd,row(1,'5001','صيانة طريق الف','م.أ أ أ\\nم.ب ب ب',''),row(2,'5002','اكساء شارع باء','م.أ أ أ\\nالسيد ج ج ج','ملغي'),row(3,'5003','ترميم مدرسة جيم','م.أ أ أ\\nم.د د د',''),row(4,'5004','انارة حي دال','م.ب ب ب','')];
    const hs=['ت','عدد الصادر','تاريخه','اسم المشروع','مبلغ الامر الإداري','لجنة التنفيذ','لجنة الاستلام','القضاء','الموقف'].map(t);
    const sit=[hs,row(1,'5001','صيانة طريق الف','م.أ أ أ\\nم.ب ب ب','مستمر 40%'),row(2,'5002','اكساء شارع باء','م.أ أ أ\\nالسيد ج ج ج','ملغي'),row(3,'5003','ترميم مدرسة جيم','م.أ أ أ\\nم.د د د','تم الغاء الامر لعدم توفر التخصيص'),row(4,'5004','انارة حي دال','م.ب ب ب','الغاء الامر 5003 والعمل بهذا')];
    const buf=XLW.book([{name:'الصادر 2026',rows:reg},{name:'موقف مشاريع 2026',rows:sit}]);
    await importFiles([new File([buf],'reg.xlsx')]);await new Promise(r=>setTimeout(r,500));
    const q=n=>P().find(p=>p.orderNo===n)||{};return {a:q('5001').status,b:q('5002').status,c:q('5003').status,d:q('5004').status,cr:(q('5003').cancel||{}).by};})()`);
  ok('Excel: «ملغي» in the notes and «تم الغاء الامر» in the situation sheet cancel the order', r.b === 'cancel' && r.c === 'cancel' && r.cr === 'xl', JSON.stringify(r));
  ok('Excel: «الغاء الامر 5003» (cancels another order) does not cancel its own order', r.d !== 'cancel' && r.a === 'run', JSON.stringify(r));
  await am(`(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());YEAR='all';TAB='proj';F.kind='p';render();return 1})()`); await sleep(300);
  ok('project list keeps cancelled orders, marked «⛔ الأمر ملغى» and struck through', await am(`(()=>{const tr=[...document.querySelectorAll('tr.cx')];return tr.length===2&&tr.every(x=>/الأمر ملغى/.test(x.textContent))&&getComputedStyle(tr[0].querySelector('.nm')).textDecorationLine==='line-through'})()`));
  ok('cancelled orders are not in the totals', await am(`/المجموع \\(2\\) — و2 أمر ملغى لا يُحسب/.test(document.querySelector('tfoot').textContent)&&/200,000,000/.test(document.querySelector('tfoot').textContent)`));
  const pm = await am(`(()=>{const m=people(),e=m.get(memberInfo('م.أ أ أ').key),j=m.get(memberInfo('السيد ج ج ج').key),z=m.get(memberInfo('م.ز ز ز').key);return {act:e.act.length,can:e.can.length,j:j.act.length,jc:j.can.length,zr:z.recv.length,zc:z.canR.length}})()`);
  ok('members: cancelled orders not counted as running, kept in a «cancelled» list (execution and receipt)', pm.act === 1 && pm.can === 2 && pm.j === 0 && pm.jc === 1 && pm.zr === 2 && pm.zc === 2, JSON.stringify(pm));
  await am(`(()=>{TAB='eng';ENG.role='';ENG.q='';ENG.over=false;render();return 1})()`); await sleep(200);
  ok('engineers tab marks «⛔ … (الأمر ملغى — لجنة تنفيذ / تسلم)»', await am(`/الأمر ملغى — لجنة تنفيذ/.test(document.body.textContent)&&/الأمر ملغى — لجنة تسلم/.test(document.body.textContent)`));
  await am(`(()=>{TAB='dash';render();return 1})()`); await sleep(200);
  ok('dashboard: cancelled orders KPI and status count', await am(`(()=>{const k=document.querySelector('[data-a=goCancel]');return !!k&&/\(2 أمر ملغى\)/.test(k.textContent)&&/ملغى: 2/.test(document.body.textContent)})()`));
  /* إلغاء يدوي من بطاقة المشروع */
  await am(`(()=>{openProj(P().find(p=>p.orderNo==='5001').id);document.querySelector('#pm [data-pa=cancel]').click();const m=document.getElementById('cxm');m.querySelector('[data-c=no]').value='6100';m.querySelector('[data-c=date]').value='2026-05-10';m.querySelector('[data-c=reason]').value='لعدم توفر التخصيص المالي';m.querySelector('[data-c=ok]').click();return 1})()`); await sleep(600);
  const m1 = await am(`(()=>{const p=P().find(p=>p.orderNo==='5001');return {st:p.status,by:p.cancel&&p.cancel.by,no:p.cancel&&p.cancel.no,prev:p.cancel&&p.cancel.prev,banner:!!document.querySelector('#pm .cxl')&&/6100/.test(document.querySelector('#pm .cxl').textContent),btn:!!document.querySelector('#pm [data-pa=unCancel]')}})()`);
  ok('«⛔ إلغاء الأمر الإداري»: number, date, reason saved; card shows the red banner and «التراجع»', m1.st === 'cancel' && m1.by === 'manual' && m1.no === '6100' && m1.prev === 'run' && m1.banner && m1.btn, JSON.stringify(m1));
  await am(`(()=>{document.querySelector('#pm [data-pa=letCancel]').click();return 1})()`); await sleep(300);
  const doc = await am(`(()=>{const p=P().find(p=>p.orderNo==='5001'),o=buildDoc(p,'cancel');return {no:o.no,date:o.date,full:o.full,t:o.tables.length,kind:LET.kind}})()`);
  ok('«✉️ أمر الإلغاء»: cancellation order numbered with the cancellation order, both committees released', doc.kind === 'cancel' && doc.no === '6100' && doc.date === '2026-05-10' && /إلغاء الأمر الإداري المرقم \(5001\)/.test(doc.full) && /إعفاء السادة أعضاء لجنة تنفيذ العمل ولجنة التسلم/.test(doc.full) && /التخصيص المالي/.test(doc.full) && doc.t === 2, doc.full.slice(0, 200));
  await am(`(()=>{letAct('lt');return 1})()`); await sleep(4000);
  const lf = path.join(D, 'AmanaLetters-Data.json'), L = fs.existsSync(lf) ? JSON.parse(fs.readFileSync(lf, 'utf8')).records.filter(x => x.type === 'order') : [];
  ok('the cancellation order opens in the letters editor with its number', L.some(o => o.no === '6100' && /إلغاء الأمر الإداري/.test(o.body || '')), JSON.stringify(L.map(o => o.no)));
  await pg.evaluate(() => document.querySelector('[data-go=am]').click()); await sleep(500);
  /* Excel لا يعيد إلغاء أمر تراجع عنه المستخدم */
  await am(`(()=>{const p=P().find(p=>p.orderNo==='5002');openProj(p.id);window.confirm=()=>true;document.querySelector('#pm [data-pa=unCancel]').click();return 1})()`); await sleep(500);
  const u = await am(`(()=>{const p=P().find(p=>p.orderNo==='5002');return {st:p.status,off:!!p.cancelOff}})()`);
  ok('«↩ التراجع عن الإلغاء» restores the order', u.st !== 'cancel' && u.off, JSON.stringify(u));
  await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt});const buf=XLW.book([{name:'الصادر 2026',rows:[['ت','عدد الصادر','تاريخه','اسم المشروع','مبلغ الامر الإداري','لجنة التنفيذ','لجنة الاستلام','القضاء','الملاحظات'].map(t),[t(2),t('5002'),t('2026-02-02'),t('اكساء شارع باء'),{v:100000000,s:X.int},t('م.أ أ أ'),t(''),t('الرمادي'),t('ملغي')]]}]);await importFiles([new File([buf],'r2.xlsx')]);return 1})()`); await sleep(500);
  ok('re-importing Excel does not re-cancel an order the user restored', await am(`P().find(p=>p.orderNo==='5002').status!=='cancel'`));
  /* Excel export: ورقة «الأوامر الملغاة» */
  const sh = await am(`(()=>{let names=[];const o=XLW.book;XLW.book=(s,m)=>{names=s.map(x=>x.name+':'+x.rows.length);return o(s,m);};const sf=window.saveFile;window.saveFile=()=>{};try{exportXlsx();}finally{XLW.book=o;window.saveFile=sf;}return names})()`);
  ok('Excel export has a «الأوامر الملغاة» sheet with the cancelled orders', sh.includes('الأوامر الملغاة:5'), JSON.stringify(sh));
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
