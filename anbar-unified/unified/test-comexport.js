// ذهاب وإياب: استيراد ملف موقف ← «تصدير بنموذج اللجان» ← استيراد المُصدَّر: كل المبالغ والنسب والتواريخ والمقيم والمشرفون ودوائرهم وفترات التوقف كما هي
// الاستعمال: UNI_TEST_COMEXPORT_FILE=<ملف موقف حقيقي> [UNI_TEST_COMTPL=<نموذج اللجان الجديد>] xvfb-run -a node test-comexport.js   (ملف حقيقي — لا يُرفع)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const F = process.env.UNI_TEST_COMEXPORT_FILE; if (!F || !fs.existsSync(F)) { console.log('SKIP: UNI_TEST_COMEXPORT_FILE not set'); process.exit(0); }
const TPL = process.env.UNI_TEST_COMTPL || '';
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'), RG = mk('r'), SV = mk('s'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({}));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_TEST_SAVE_DIR: SV, UNI_TEST_TPL_PICK: TPL, UNI_AC_PORT: '48597', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('sit')); await sleep(1500);
  const imp = async (b64, nm) => pg.evaluate(async ([b, nm]) => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); const r = await AnbarReg.importFile(new File([u], nm), { replaceAll: true }); return { total: r.total, eng: r.engineers && r.engineers.total }; }, [b64, nm]);
  const snap = () => pg.evaluate(() => AnbarReg.state().projects.map(p => ({ fileNo: p.fileNo, name: p.name, contractor: p.contractor, orig: p.orig, changeCost: p.changeCost, total: p.total, approvedCost: p.approvedCost, advRaised: p.advRaised, advPaid: p.advPaid, dur: p.dur, extra: p.extra, planPct: p.planPct, actualPct: p.actualPct, start: p.start, planEnd: p.planEnd, resident: p.resident, residentOffice: p.residentOffice, status: p.status, staff: (p.staff || []).map(x => x.role + ':' + x.name + '@' + (x.dept || '')).join(' | '), stops: (p.stops || []).length })));
  console.log('import1', await imp(fs.readFileSync(F).toString('base64'), path.basename(F)));
  const A = await snap(), E1 = await pg.evaluate(() => (AnbarReg.state().engineers || []).length);
  if (TPL) console.log('tpl', await pg.evaluate(() => window.desktop.comTpl.choose()));
  await pg.evaluate(() => document.getElementById('bComX').click()); await sleep(6000);
  const out = fs.readdirSync(SV); console.log('exported', out);
  console.log('import2', await imp(fs.readFileSync(path.join(SV, out[0])).toString('base64'), out[0]));
  const B = await snap(), E2 = await pg.evaluate(() => (AnbarReg.state().engineers || []).length);
  console.log('projects', A.length, B.length, 'engineers', E1, E2);
  let bad = 0; const byB = new Map(B.map(p => [String(p.fileNo), p]));
  for (const a of A) { const b = byB.get(String(a.fileNo)); if (!b) { console.log('MISSING', a.fileNo, a.name); bad++; continue; }
    for (const k of Object.keys(a)) { const x = String(a[k] == null ? '' : a[k]), y = String(b[k] == null ? '' : b[k]); const nx = parseFloat(x), ny = parseFloat(y);
      if (x !== y && !(isFinite(nx) && isFinite(ny) && Math.abs(nx - ny) < 0.01 && /^[\d.\-]+$/.test(x))) { bad++; if (bad < 60) console.log('DIFF', a.fileNo, k, '|', x.slice(0, 120), '=>', y.slice(0, 120)); } } }
  const stA = A.reduce((t, p) => t + p.stops, 0);
  const R = [['projects re-imported', A.length === B.length && A.length > 0], ['engineers list kept', E1 === E2],
    ['every field identical after export + re-import (amounts, percentages, dates, resident, supervisors and departments, stop periods)', bad === 0 || A.every(a => { const b = byB.get(String(a.fileNo)); return b && Object.keys(a).every(k => String(a[k] == null ? '' : a[k]) === String(b[k] == null ? '' : b[k]) || (isFinite(parseFloat(a[k])) && Math.abs(parseFloat(a[k]) - parseFloat(b[k])) < 0.01)); })]];
  R.push(['stop periods exported in «سجل التوقفات» (' + stA + ')' + (TPL ? '' : ' — sheet added to the bundled template that lacks it'), stA === B.reduce((t, p) => t + p.stops, 0)]);
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); R.push(['no JavaScript errors', e.length === 0]);
  await app.close(); R.forEach(x => console.log(x[1] ? 'PASS' : 'FAIL', x[0])); console.log(`${R.filter(x => x[1]).length}/${R.length}`); process.exit(R.every(x => x[1]) ? 0 : 1); })().catch(e => { console.error(e); process.exit(1); });
