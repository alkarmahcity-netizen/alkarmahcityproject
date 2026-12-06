// تقرير Excel: عمود «المصروف المتبقي» = السلف المرفوعة − السلف المصروفة، مع مجموع كل قضاء والإجمالي، وورقة لكل قضاء، وعمودا المرفوعة والمتبقي في الملخص
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'advrem-')), mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const RG = mk('r'), SV = mk('s');
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: [
    { fileNo: '901', name: 'مدرسة أ', district: 'الرمادي', status: 'مستمر', orig: 1000000000, advRaised: 500000000, advPaid: 300000000, actualPct: 50 },
    { fileNo: '902', name: 'طريق ب', district: 'الرمادي', status: 'مستمر', orig: 800000000, advRaised: 200000000, actualPct: 20 },
    { fileNo: '903', name: 'جسر ج', district: 'الفلوجة', status: 'مستمر', orig: 600000000, advRaised: 100000000, advPaid: 150000000, actualPct: 30 },
    { fileNo: '904', name: 'مستوصف د', district: 'الفلوجة', status: 'مستمر', orig: 400000000, actualPct: 10 }], source: 'test', updated: '2026-12-01' }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: RG, UNI_AC_PORT: '48461', UNI_NO_INTRO: '1', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_TEST_SAVE_DIR: SV } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.evaluate(() => window.desktop.go('sit')); await sleep(1500);
  await pg.evaluate(() => window.SitReport.reportDlg()); await sleep(500);
  const lbl = await pg.evaluate(() => { const L = [...document.querySelectorAll('label.rc input[data-col]')].map(x => x.parentElement.textContent.trim()); const i = L.findIndex(t => /السلف المصروفة/.test(t)); return [L[i], L[i + 1], L.length]; });
  ok('the column option appears right after «السلف المصروفة»', /المصروف المتبقي/.test(lbl[1]) && lbl[2] === 35, JSON.stringify(lbl));
  await pg.evaluate(() => { document.querySelector('[name=repDim][value=district]').click(); document.getElementById('repEach').checked = true; document.querySelector('[data-cols="fin"]').click(); }); await sleep(200);
  await pg.evaluate(() => document.querySelector('[data-r="go"]').click()); await sleep(2500);
  const f = fs.readdirSync(SV).find(x => x.endsWith('.xlsx'));
  ok('the report is saved', !!f, fs.readdirSync(SV).join(','));
  if (f) {
    const J = JSON.parse(execFileSync('python3', ['-I', '-c', `
import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1]);o={}
for ws in wb.worksheets: o[ws.title]=[[c for c in r] for r in ws.iter_rows(values_only=True)]
print(json.dumps(o,ensure_ascii=False,default=str))`, path.join(SV, f)]).toString());
    const names = Object.keys(J);
    ok('sheets: summary, all projects, and one per district', names.includes('الملخص') && names.includes('الرمادي') && names.includes('الفلوجة'), names.join(','));
    const all = J['جميع المشاريع'], h = all.findIndex(r => r && r.includes('الاضبارة')), H = all[h], ci = H.findIndex(x => /المصروف المتبقي/.test(x || '')), cp = H.indexOf('السلف المصروفة');
    ok('column follows «السلف المصروفة» in the sheet', ci === cp + 1, JSON.stringify(H));
    const v = fn => { const r = all.find(r => r && r[0] === fn); return r ? r[ci] : 'x'; };
    ok('901: 500 − 300 = 200 مليون', v('901') === 200000000, v('901'));
    ok('902: لا مصروفة → المتبقي = المرفوعة 200 مليون', v('902') === 200000000, v('902'));
    ok('903: المصروف أكبر → سالب −50 مليون', v('903') === -50000000, v('903'));
    ok('904: لا مرفوعة → فارغ', v('904') === null || v('904') === '', String(v('904')));
    const sub = n => { const r = all.find(r => r && r[0] === n); return r ? r[ci] : 'x'; };
    ok('مجموع كل قضاء والإجمالي العام', sub('مجموع الرمادي') === 400000000 && sub('مجموع الفلوجة') === -50000000 && sub('الإجمالي العام') === 350000000, [sub('مجموع الرمادي'), sub('مجموع الفلوجة'), sub('الإجمالي العام')].join(' | '));
    const rm = J['الرمادي'], rh = rm.findIndex(r => r && r.includes('الاضبارة')), rc = rm[rh].findIndex(x => /المصروف المتبقي/.test(x || ''));
    ok('ورقة قضاء الرمادي فيها العمود ومجموعه', rc > 0 && rm.find(r => r && r[0] === '901')[rc] === 200000000 && rm.find(r => r && r[0] === 'الإجمالي العام')[rc] === 400000000);
    const S = J['الملخص'], sh = S.findIndex(r => r && r[0] === 'القضاء'), SH = S[sh];
    const ir = SH.indexOf('السلف المرفوعة (د.ع)'), ip = SH.indexOf('السلف المصروفة (د.ع)'), im = SH.indexOf('المصروف المتبقي (د.ع)');
    const row = n => S.slice(sh).find(r => r && r[0] === n) || [];
    ok('الملخص حسب القضاء: المرفوعة والمصروفة والمتبقي متجاورة', ir > 0 && ip === ir + 1 && im === ip + 1, JSON.stringify(SH));
    ok('الملخص: الرمادي 700/300/400 مليون', row('الرمادي')[ir] === 700000000 && row('الرمادي')[ip] === 300000000 && row('الرمادي')[im] === 400000000, JSON.stringify(row('الرمادي')));
    ok('الملخص: الإجمالي بصيغة SUM', /SUM/.test(String(row('الإجمالي')[im])), String(row('الإجمالي')[im]));
  }
  ok('no page errors', !errs.length, errs.join(' | '));
  await app.close();
  R.forEach(r => console.log(r[0], r[1], r[0] === 'FAIL' ? '\n     ' + r[2] : '')); const n = R.filter(r => r[0] === 'FAIL').length; console.log(`\n${R.length - n}/${R.length} passed`); process.exit(n ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
