// فترات التوقف (سجل التوقفات في الموقف) تظهر في السلف وأوامر التغيير والمدد ومشاريع التخطيط؛ المشروع المتوقف بلا استئناف: لا ترويج سلفة ولا أمر تغيير إلا بالتخطي — دون مساس العدادات
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'stsys-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'), RG = mk('r'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ ad: null, co: null, du: null }));
  const d0 = new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10);
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ app: 'anbar-projects-shared', version: 1, updated: 'u1', projects: [
    { fileNo: '1606', name: 'تأهيل شارع المعارض في قضاء الكرمة الحي العسكري', contractor: 'شركة أ', contractNo: '11', year: '2025', district: 'الكرمة',
      stops: [{ from: d0, to: '', days: '', reason: 'عدم توفر التخصيص', stopL: 'كتاب 5', resL: '' }] },
    { fileNo: '1411', name: 'انشاء مدرسة ثانوية في ناحية الصقلاوية الجديدة', contractor: 'شركة ب', contractNo: '12', year: '2024', district: 'الفلوجة',
      stops: [{ from: '2025-01-01', to: '2025-01-31', days: '30', reason: 'امطار' }, { from: '2025-03-01', to: '2025-04-14', days: '44', reason: 'تعارض خدمات' }] },
    { fileNo: '1500', name: 'تأهيل مدرسة الفرات في الرمادي', contractor: 'شركة س', contractNo: '9', year: '2024' }], links: {}, meta: {} }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48593', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await sleep(1500);
  const V = (k, c) => app.evaluate(async (_, [k, c]) => global.__uni.views[k].webContents.executeJavaScript(c), [k, c]);
  /* ===== السلف ===== */
  await pg.evaluate(() => window.desktop.go('ad')); await sleep(3000);
  const ad = async fn => V('ad', `(()=>{const r=newRecord();r.project.fileNo='${fn}';r.project.name=(AnbarReg.find('${fn}')||{}).name||'';DB.records.push(r);persist();openRec(r.id);
    const s0=JSON.stringify({ls:DB.settings.lastSerial,mx:maxSerial()}),n0=r.advances.length;let asked=0;
    window.confirm=()=>{asked++;return false;};document.querySelector('[data-act="addadv"]').click();const n1=r.advances.length,s1=JSON.stringify({ls:DB.settings.lastSerial,mx:maxSerial()});
    window.confirm=()=>{asked++;return true;};document.querySelector('[data-act="addadv"]').click();const n2=r.advances.length;
    return {box:(document.querySelector('#form .stopbar')||{}).textContent||'',n0,n1,n2,s0,s1,asked};})()`);
  const a1 = await ad('1606');
  ok('advances: stopped project shows the red «not resumed» bar in the form', /متوقف/.test(a1.box) && /لم يصدر الاستئناف/.test(a1.box) && /ترويج سلفة/.test(a1.box), a1.box.slice(0, 160));
  ok('advances: adding an advance is blocked (cancel) — counter untouched', a1.n1 === a1.n0 && a1.s1 === a1.s0, JSON.stringify(a1));
  ok('advances: «skip» adds the advance', a1.n2 === a1.n0 + 1 && a1.asked === 2);
  const a2 = await ad('1411'); ok('advances: resumed project — periods shown, no prompt, advance added', /فترات توقف سابقة/.test(a2.box) && /74/.test(a2.box) && a2.asked === 0 && a2.n1 === a2.n0 + 1, JSON.stringify(a2).slice(0, 200));
  const a3 = await ad('1500'); ok('advances: project without stops — no bar, no prompt', !a3.box && a3.asked === 0 && a3.n1 === a3.n0 + 1);
  /* ===== أوامر التغيير ===== */
  await pg.evaluate(() => window.desktop.go('co')); await sleep(3000);
  const co = async fn => V('co', `(()=>{const r=newRecord();r.orders[0].formNo=nextForm();r.project.fileNo='${fn}';r.project.name=(AnbarReg.find('${fn}')||{}).name||'';r.project.value=1000000000;r.project.duration=365;DB.records.push(r);persist();openRec(r.id);
    const f0=nextForm(),n0=r.orders.length;let asked=0;
    window.confirm=()=>{asked++;return false;};document.querySelector('[data-act="addorder"]').click();const n1=r.orders.length,f1=nextForm();
    window.confirm=()=>{asked++;return true;};document.querySelector('[data-act="addorder"]').click();
    return {box:(document.querySelector('#form .stopbar')||{}).textContent||'',n0,n1,n2:r.orders.length,f0,f1,asked};})()`);
  const c1 = await co('1606');
  ok('change orders: stopped project shows the bar', /لم يصدر الاستئناف/.test(c1.box) && /ترويج أمر تغيير/.test(c1.box), c1.box.slice(0, 160));
  ok('change orders: new order blocked (cancel) — form counter untouched', c1.n1 === c1.n0 && c1.f1 === c1.f0, JSON.stringify(c1).slice(0, 200));
  ok('change orders: «skip» adds the order', c1.n2 === c1.n0 + 1 && c1.asked === 2, JSON.stringify(c1).slice(0, 200));
  const c3 = await co('1500'); ok('change orders: project without stops — no bar, no prompt', !c3.box && c3.asked === 0 && c3.n1 === c3.n0 + 1, JSON.stringify(c3).slice(0, 200));
  /* ===== المدد ===== */
  await pg.evaluate(() => window.desktop.go('du')); await sleep(3000);
  const du = await V('du', `(()=>{S.p.fileNo='1606';S.p.name=AnbarReg.find('1606').name;mountReg();const a=$('stopSlot').textContent;S.p.fileNo='1500';S.p.name='';mountReg();return {a,b:$('stopSlot').textContent};})()`);
  ok('durations: project card shows the stop periods (ongoing)', /لم يصدر الاستئناف/.test(du.a) && /عدم توفر التخصيص/.test(du.a) && !du.b, JSON.stringify(du).slice(0, 200));
  /* ===== التخطيط (الواجهة) ===== */
  const pl = await pg.evaluate(() => ({ t: window.AnbarStops ? window.AnbarStops.text(window.AnbarReg.find('1606')) : null, tot: window.AnbarStops ? window.AnbarStops.total(window.AnbarReg.find('1411')) : null }));
  ok('planning page has the shared stops helper (1606 ongoing, 1411 = 74 days)', /متوقف منذ/.test(pl.t || '') && pl.tot === 74, JSON.stringify(pl));
  const reg = JSON.parse(fs.readFileSync(path.join(RG, 'registry.json'), 'utf8'));
  ok('registry stop periods unchanged by the systems', JSON.stringify(reg.projects.find(p => p.fileNo === '1411').stops).includes('تعارض خدمات') && reg.projects.find(p => p.fileNo === '1606').stops.length === 1);
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
