// استيراد Excel بكل الصيغ (xlsx/xls/ods/csv/HTML)، ربط المالية (المرفوع والمصروف والمتبقي)، ومصادقات استمارة تدقيق السلف — xvfb-run -a node test-import-fin.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const D = path.join(os.tmpdir(), 'amana-impfin-test'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const t0 = Date.now() - 1e6, mk = (id, no, name, adv) => ({ id, type: 'p', kind: 'p', year: 2025, orderNo: no, orderDate: '2025-03-01', name, district: 'الرمادي', amount: 200000000, exec: ['م.أ أ أ'], recv: [], advances: adv || [], progress: 0, status: 'run', updated: t0 });
/* إعدادات محفوظة من الإصدار السابق: ثلاث مصادقات بلا معاون المحافظ */
fs.writeFileSync(path.join(D, 'AmanaProjects-Data.json'), JSON.stringify({ records: [
  { id: 'am-settings', type: 's', updated: t0, dedupeV: 2, audNoCtl: 1, audGov: 1, audDiv: 1, audApp: [{ mark: '', name: 'س ص ع', title: 'مدير شعبة تنفيذ العمل أمانة' }, { mark: '', name: '', title: 'مدير قسم الشؤون الهندسية' }, { mark: 'اصادق', name: '', title: 'محافظ الأنبار' }] },
  mk('a', '201', 'صيانة طريق الف', [{ id: 'x1', no: '1', date: '2025-04-01', raised: 50000000, paid: 30000000, cheque: '', note: '' }]),
  mk('b', '202', 'اكساء شارع باء'), mk('c', '203', 'ترميم مدرسة جيم')] }));
(async () => {
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, AMANA_DATA_DIR: D } });
  let pg = null; for (let i = 0; i < 40 && !pg; i++) { pg = app.windows().find(w => /shell\.html/.test(w.url())); if (!pg) await sleep(250); }
  await sleep(3000);
  const am = c => app.evaluate(async (_, c) => global.__amana.views.am.webContents.executeJavaScript(c), c);
  const clear = () => am(`(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());return 1})()`);
  /* 1) المصادقات */
  const au = await am(`(()=>{const p=P().find(x=>x.id==='a'),a=p.advances[0];audObj(a);const L=document.createElement('div');L.innerHTML=audPage(p,a);
    const ap=[...L.querySelectorAll('.apps .sg')];return {t:S().audApp.map(m=>m.title),gv:ap.map(x=>x.classList.contains('gv'))}})()`);
  ok('audit approvals: شعبة التنفيذ ← قسم الشؤون الهندسية ← معاون المحافظ للشؤون الفنية ← محافظ الأنبار (saved settings migrated)',
    JSON.stringify(au.t) === JSON.stringify(['مدير شعبة تنفيذ العمل أمانة', 'مدير قسم الشؤون الهندسية', 'معاون المحافظ للشؤون الفنية', 'محافظ الأنبار']), JSON.stringify(au.t));
  ok('only the Governor box is emphasised', JSON.stringify(au.gv) === JSON.stringify([false, false, false, true]), JSON.stringify(au.gv));
  const fit = await am(`(async()=>{const p=P().find(x=>x.id==='a'),a=p.advances[0];const w=document.createElement('div');w.style.cssText='position:absolute;left:0;top:0;width:220mm';w.innerHTML=audPage(p,a);document.body.appendChild(w);fitPg(w);await new Promise(r=>setTimeout(r,300));fitPg(w);
    const pgE=w.querySelector('.pg'),pb=pgE.getBoundingClientRect(),ab=w.querySelector('.apps').getBoundingClientRect(),gv=w.querySelector('.apps .sg.gv .rl'),n=w.querySelector('.apps .sg .rl');
    const r={fits:ab.bottom<=pb.bottom+1&&pgE.scrollHeight<=pgE.clientHeight+1,data:parseFloat(getComputedStyle(w.querySelector('.kv b')).fontSize),big:parseFloat(getComputedStyle(gv).fontSize)>parseFloat(getComputedStyle(n).fontSize),w:getComputedStyle(gv).fontWeight};w.remove();return r})()`);
  ok('audit form fits one A4 page with larger fonts (data ≥ 11.5px after fitting); the Governor line is larger and bolder', fit.fits && fit.big && +fit.w >= 800 && fit.data >= 11.5, JSON.stringify(fit));
  /* 2) استمارة النواقص بصيغة CSV وبلا عمود «المعرّف» وبعناوين فيها تطويل */
  const csv = '\ufeffعدد الأمر الإداري,السنة,اسم المشروع,النـواقص,خط العرض,خط الطول,نسبة الإنجاز الفعلي %\n202,2025,اكساء شارع باء,الإحداثيات,33.41,43.29,35\n';
  await am(`(async()=>{await importFiles([new File([new TextEncoder().encode(${JSON.stringify(csv)})],'nawaqis.csv')]);await new Promise(r=>setTimeout(r,300));return 1})()`);
  const b = await am(`(()=>{const p=P().find(x=>x.id==='b');return [p.lat,p.lng,p.progress,!!document.querySelector('.modal h3')&&document.querySelector('.modal h3').textContent]})()`);
  ok('shortages form imported from CSV, without the المعرّف column, header typed with tatweel', b[0] === 33.41 && b[1] === 43.29 && b[2] === 35 && /استمارة اللجان/.test(b[3]), JSON.stringify(b));
  await clear();
  /* 2ب) استمارة من حاسبة أخرى: مشاريع ليست في البرنامج (معرّفات غريبة) تُضاف من بيانات الاستمارة، والموجود يُطابق برقم الأمر */
  const csv2 = '\ufeffت,السنة,عدد الأمر الإداري,تاريخه,اسم المشروع,القضاء,مبلغ الأمر الإداري,النواقص,خط العرض,خط الطول,نسبة الإنجاز الفعلي %,لجنة التنفيذ — الرئيس,المعرّف\n'
    + '1,2025,203,1/3/2025,ترميم مدرسة جيم,الرمادي,200000000,الإحداثيات,33.5,43.1,,,zz-other-pc-1\n'
    + '2,2026,301,15/2/2026,تبليط شارع دال,هيت,150000000,الإحداثيات,33.6,42.8,20,م.ح ح ح,zz-other-pc-2\n'
    + '3,2024,203,5/5/2024,مشروع آخر بالرقم نفسه,عنه,90000000,الإحداثيات,,,,,\n';
  const n2 = await am(`(async()=>{const n0=P().length;await importFiles([new File([new TextEncoder().encode(${JSON.stringify(csv2)})],'other.csv')]);await new Promise(r=>setTimeout(r,300));
    const t=document.querySelector('.modal')?document.querySelector('.modal').textContent:'';const c=P().find(x=>x.id==='c'),d=P().find(x=>x.orderNo==='301'),e=P().find(x=>x.orderNo==='203'&&yearOf(x)===2024);
    return {add:P().length-n0,t:/أُضيفت من الاستمارة: 2/.test(t),none:/لم يُعثر/.test(t),c:[c.lat,c.lng],d:d&&[d.id,d.year,d.orderDate,d.name,d.district,d.amount,d.progress,d.status,d.exec.length,d.lat],e:e&&[e.name,e.district]}})()`);
  ok('form rows whose projects are not in the program are added (not skipped); existing ones matched by order number and year', n2.add === 2 && n2.t && !n2.none && n2.c[0] === 33.5
    && JSON.stringify(n2.d) === JSON.stringify(['zz-other-pc-2', 2026, '2026-02-15', 'تبليط شارع دال', 'هيت', 150000000, 20, 'run', 1, 33.6]) && n2.e && n2.e[0] === 'مشروع آخر بالرقم نفسه', JSON.stringify(n2));
  await clear();
  /* 3) xls (Excel 97–2003) — يُصنع بـ LibreOffice إن وُجد */
  let soffice = ''; try { soffice = execFileSync('which', ['soffice']).toString().trim(); } catch (_) {}
  if (soffice) {
    const b64 = await am(`(()=>{let B;const o=saveFile;saveFile=(n,b)=>{B=b};YEAR='all';exportFill('all','');saveFile=o;let s='';const u=new Uint8Array(B);for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s)})()`);
    const X = path.join(D, 'xl'); fs.mkdirSync(X, { recursive: true }); fs.writeFileSync(path.join(X, 'fill.xlsx'), Buffer.from(b64, 'base64'));
    execFileSync(soffice, ['--headless', '--convert-to', 'xls', '--outdir', X, path.join(X, 'fill.xlsx')], { stdio: 'ignore' });
    const xb = fs.readFileSync(path.join(X, 'fill.xls')).toString('base64');
    const r = await am(`(async()=>{const u=Uint8Array.from(atob('${xb}'),c=>c.charCodeAt(0));const bk=await readBook(new File([u],'fill.xls'));const f=parseFill(bk[0]);return {n:f&&f.length,ids:f&&f.map(x=>x.id).sort().join(','),name:bk[0].rows[4]&&bk[0].rows[4][4]}})()`);
    ok('xls (Excel 97–2003) shortages form is read: rows, ids and Arabic text', r.n === 5 && ['a','b','c','zz-other-pc-2'].every(i => r.ids.split(',').includes(i)) && /[ء-ي]/.test(r.name || ''), JSON.stringify(r));
  } else ok('xls test skipped (no LibreOffice)', true);
  /* 4) جدول HTML محفوظ باسم .xls (تصدير نظام آخر) = ملف حسابات */
  const html = '<html><body><table><tr><td>رقم الامر</td><td>المشروع</td><td>المبلغ المرفوع</td><td>المبلغ المصروف</td></tr><tr><td>203</td><td>ترميم مدرسة جيم</td><td>40,000,000</td><td>25,000,000</td></tr></table></body></html>';
  const h = await am(`(async()=>{await importFiles([new File([new TextEncoder().encode(${JSON.stringify(html)})],'acc.xls')]);await new Promise(r=>setTimeout(r,300));const m=document.getElementById('accm');const t=m?m.textContent:'';if(m)m.querySelector('[data-x=ok]').click();await new Promise(r=>setTimeout(r,300));const c=calc(P().find(x=>x.id==='c'));return {t:/مشاريع طوبقت: 1/.test(t),r:c.raised,p:c.paid}})()`);
  ok('HTML table saved as .xls (from another system) read as an accounts file', h.t && h.r === 40000000 && h.p === 25000000, JSON.stringify(h));
  await clear();
  /* 5) ملف غير معروف أو تالف: نافذة واضحة لا صمت */
  const u = await am(`(async()=>{const X=XLW.S,t=v=>({v:String(v),s:X.txt});await importFiles([new File([XLW.book([{name:'ورقة',rows:[[t('الاسم الكامل'),t('العمر'),t('المدينة')],[t('أ'),t('3'),t('ب')]]}])],'x.xlsx'),new File([new Uint8Array([0x50,0x4B,1,2,3,4,5])],'bad.xlsx')]);await new Promise(r=>setTimeout(r,300));
    const m=document.getElementById('impErr');return m?m.textContent:''})()`);
  ok('unknown or damaged file shows «لم يُستورد الملف» with the headers read and the reason', /لم يُستورد الملف/.test(u) && /الاسم الكامل \| العمر \| المدينة/.test(u) && /bad\.xlsx/.test(u), u.slice(0, 200));
  await clear();
  ok('file picker accepts xls, ods and csv', await am(`/\\.xls,/.test(document.getElementById('fileIn').accept)&&/\\.ods/.test(document.getElementById('fileIn').accept)&&/\\.csv/.test(document.getElementById('fileIn').accept)`));
  /* 6) ربط المالية */
  const fd = await am(`(()=>{YEAR='all';document.getElementById('bFin').click();const m=document.getElementById('finm');return m?m.textContent:''})()`);
  ok('«💰 ربط المالية» on the top bar: raised, paid, remaining of raised and of the order amounts', /المتبقي من المرفوع/.test(fd) && /المتبقي من مبالغ الأوامر/.test(fd) && /استمارة الحسابات/.test(fd) && /صيانة طريق الف/.test(fd), fd.slice(0, 160));
  await clear();
  const ex = await am(`(async()=>{let B;const o=saveFile;saveFile=(n,b)=>{B=b};exportFin();saveFile=o;const bk=await readBook(new File([B],'fin.xlsx'));const rows=bk[0].rows,H=rows[3];
    const col=h=>H.indexOf(h),ra=col('المبلغ المرفوع'),pa=col('المبلغ المصروف');
    /* قسم الحسابات يملأ: «باء» مرفوع 60 مليون ومصروف 45 مليون، و«الف» أقل مما في البرنامج */
    const X=XLW.S,cell=v=>typeof v==='number'?{v,s:X.int}:{v:v==null?'':String(v),s:X.txt};
    const out=rows.map((r,i)=>(r||[]).map(v=>cell(v)));const ix=id=>rows.findIndex(r=>r&&r.includes(id));
    out[ix('b')][ra]=cell(60000000);out[ix('b')][pa]=cell(45000000);out[ix('a')][ra]=cell(10000000);
    const f=parseAcc({name:'x',rows});await importFiles([new File([XLW.book([{name:'المرفوع والمصروف',rows:out}])],'fin-back.xlsx')]);await new Promise(r=>setTimeout(r,300));
    const m=document.getElementById('accm'),t=m?m.textContent:'';if(m)m.querySelector('[data-x=ok]').click();await new Promise(r=>setTimeout(r,400));
    const cb=calc(P().find(x=>x.id==='b')),ca=calc(P().find(x=>x.id==='a'));return {hdr:H.join('|'),pid:f&&f.every(x=>x.pid),low:/أقل من مجموع سلفه/.test(t),b:[cb.raised,cb.paid],a:[ca.raised,ca.paid]}})()`);
  ok('accounts form has المرفوع / المصروف / المتبقي columns and the project id', /المتبقي من المرفوع/.test(ex.hdr) && /المتبقي من مبلغ الأمر/.test(ex.hdr) && /المعرّف/.test(ex.hdr) && ex.pid, ex.hdr);
  ok('the filled accounts form comes back: amounts applied by project id; a lower total is reported, not applied', JSON.stringify(ex.b) === JSON.stringify([60000000, 45000000]) && JSON.stringify(ex.a) === JSON.stringify([50000000, 30000000]) && ex.low, JSON.stringify(ex));
  await am(`(()=>{TAB='adv';render();return 1})()`); await sleep(200);
  ok('advances tab: remaining KPIs and the «ربط المالية» button', await am(`/المتبقي من المرفوع/.test(document.getElementById('main').textContent)&&!!document.querySelector('#main [data-a=fin]')`));
  /* 7) لقطة الاستمارة */
  await am(`(()=>{TAB='aud';const p=P().find(x=>x.id==='a');AUD.pid='a';AUD.aid=p.advances[0].id;render();return 1})()`);
  await app.close();
  R.forEach(([s, n, d]) => console.log(s, n, s === 'FAIL' ? '— ' + d : ''));
  const f = R.filter(x => x[0] === 'FAIL').length; console.log(`${R.length - f}/${R.length}`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
