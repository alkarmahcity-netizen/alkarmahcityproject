// المالية: «المصروف الكلي» (المجموع التراكمي) في ملف «الموقف الشامل» = «السلف المصروفة» في البرنامج، ومطابقة «💰 ربط المالية» تُعتمد في المقارنة: node test-finxlspent.js
// يُنشأ ملف Excel تجريبي (بيانات مثال) بـ python3 + openpyxl؛ يُتخطى الاختبار إن لم يتوفرا
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'fxs-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const X = path.join(T, 'full-status-sample.xlsx');
  const py = `import openpyxl,sys\nwb=openpyxl.Workbook();ws=wb.active\nws.append(['اسم الخطة','اسم المشروع','اسم الشركة','الكلفة الكلية (مبلغ العقد)','مبلغ العقد بعد التغيير','الكلفة المصادقة','نسبة الانجار المالي ','المصروف الكلي','رقم السلفة','المتبقي من مبلغ السلف الغير مصروفة'])\nws.append(['خطة مثال','تاهيل بناية مركز مثال مع بناء السياج الخارجي','شركة مثال أ',104850000,115250000,150000000,1,115250000,'',''])\nws.append(['خطة مثال','انشاء عبارة مياه مثال على المبزل الرئيسي','شركة مثال ب',213844000,213844000,215000000,0.93,199467550,'2',10000000])\nwb.save(sys.argv[1])`;
  try { cp.execFileSync('python3', ['-c', py, X]); } catch (e) { console.log('SKIP: python3/openpyxl not available'); process.exit(0); }
  const DD = mk('d'), RG = mk('r');
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ app: 'anbar-projects-shared', version: 1, projects: [
    { fileNo: '700', name: 'تاهيل بناية مركز مثال مع بناء السياج الخارجي', contractor: 'شركة مثال أ', year: '2024', orig: '104850000', advPaid: '100000000', advRaised: '100000000' },
    { fileNo: '701', name: 'انشاء عبارة مياه مثال على المبزل', contractor: 'شركة مثال ب', year: '2024', orig: '213844000', advPaid: '150000000', advRaised: '150000000' },
    { fileNo: '702', name: 'مشروع ليس في المالية', contractor: 'شركة س', year: '2024' }] }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48621', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  try { const pg = await app.firstWindow(); await sleep(2000); const dl = []; pg.on('dialog', d => { dl.push(d.message()); d.accept(); });
    await pg.evaluate(() => window.desktop.go('sit')); await sleep(2500);
    const P = await pg.evaluate(() => { const L = FinXl.parse([{ name: 'S', rows: [['اسم المشروع', 'اسم الشركة', 'المصروف الكلي', 'المتبقي من مبلغ السلف الغير مصروفة'], ['مشروع مثال للقراءة', 'شركة', '115,250,000', ''], ['مشروع مثال ثان للقراءة', 'شركة', 199467550, 10000000]] }]); return JSON.stringify(L.items.map(i => [i.paid, i.raised])); });
    ok('«المصروف الكلي» is read as paid advances; raised = paid + «المتبقي من مبلغ السلف الغير مصروفة» (empty = not written)', P === JSON.stringify([[115250000, null], [199467550, 209467550]]), P);
    await pg.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'tstF'; document.body.appendChild(i); });
    await pg.setInputFiles('#tstF', X);
    await pg.evaluate(() => { window.__imp = FinXl.importFile(document.getElementById('tstF').files[0]); return 1; }); await sleep(4000);
    ok('the full-status file is offered for linking first, mentioning the spent / paid-advances comparison', dl.length === 1 && /الموقف الشامل/.test(dl[0]) && /بالسلف المصروفة/.test(dl[0]), dl.join(' | ').slice(0, 300));
    const pv = await pg.evaluate(() => { const o = document.getElementById('finXlOv'); return o ? o.innerText.replace(/\s+/g, ' ') : ''; });
    ok('preview compares paid advances: situation 100,000,000 / finance 115,250,000 (project 700)', /700/.test(pv) && /100,000,000 \/ 115,250,000/.test(pv), pv.slice(0, 600));
    ok('project 701 matched via the «ربط المالية» matching (name differs slightly) with raised = 199,467,550 + 10,000,000', /701/.test(pv) && /209,467,550/.test(pv) && /199,467,550/.test(pv), pv.slice(0, 900));
    await pg.evaluate(() => { const b = document.querySelector('#finXlOv [data-fxl=ok]'); if (b) b.click(); return 1; });
    const n = await Promise.race([pg.evaluate(() => window.__imp), sleep(8000).then(() => 'TIMEOUT')]); await sleep(1500);
    const m = await pg.evaluate(() => JSON.stringify([AnbarReg.getMeta('700'), AnbarReg.getMeta('701'), AnbarReg.getMeta('702')]));
    ok('saved for comparison: 700 finPaid 115,250,000; 701 finPaid 199,467,550 / finRaised 209,467,550; 702 untouched', n === 2 && /"finPaid":115250000/.test(m) && /"finPaid":199467550/.test(m) && /"finRaised":209467550/.test(m) && !/finPaid[^}]*\}\]$/.test(m.split('},{').pop()), m);
    const sit = await pg.evaluate(() => JSON.stringify(AnbarReg.state().projects.map(p => [p.fileNo, p.advPaid])));
    ok('the committee situation itself is not changed', sit === JSON.stringify([['700', '100000000'], ['701', '150000000'], ['702', undefined]].map(x => x[2] === undefined && x[1] === undefined ? [x[0]] : x)) || /"700","100000000"/.test(sit) && /"701","150000000"/.test(sit), sit);
    ok('the «💰 ربط المالية» window opens afterwards with the linked file', await pg.evaluate(() => { const d = document.getElementById('finxDlg'); return !!d && /full-status-sample\.xlsx/.test(d.innerText); }));
  } catch (e) { ok('no exception', false, String(e)); } finally { await app.close(); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(R.filter(x => x[0] === 'PASS').length + '/' + R.length); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})();
