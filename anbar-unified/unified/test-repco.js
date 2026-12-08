// 2.20.7: تقرير Excel (المخصص والكامل): عمودا «المدير المفوض» و«هاتف الشركة» من «الشركات» في الموقف العام (وإلا من عمود الموقف)، بعد «الشركة المنفذة»
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'repco-')), mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const RG = mk('r'), SV = mk('s');
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: [
    { fileNo: '911', name: 'مدرسة أ', contractor: 'شركة الوادي للمقاولات (مثال)', district: 'الرمادي', status: 'مستمر', orig: 1e9 },
    { fileNo: '912', name: 'طريق ب', contractor: 'شركة النخيل (مثال)', coManager: 'مدير من عمود الموقف', coPhone: '07700000002', district: 'هيت', status: 'مستمر', orig: 5e8 },
    { fileNo: '913', name: 'جسر ج', contractor: 'شركة لا معلومات لها', district: 'هيت', status: 'مستمر', orig: 3e8 }], source: 'test', updated: '2026-12-01' }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: RG, UNI_AC_PORT: '48467', UNI_NO_INTRO: '1', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_TEST_SAVE_DIR: SV } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.evaluate(() => window.desktop.go('sit')); await sleep(1500);
  await pg.evaluate(() => AnbarReg.setCompanies({ [AnbarReg.coKey('شركة الوادي للمقاولات (مثال)')]: { name: 'شركة الوادي للمقاولات (مثال)', manager: 'مدير مفوض (مثال)', phone: '07800000001' } })); await sleep(300);
  await pg.evaluate(() => window.SitReport.reportDlg()); await sleep(500);
  const lbl = await pg.evaluate(() => [...document.querySelectorAll('label.rc input[data-col]')].map(x => x.parentElement.textContent.trim()));
  const ic = lbl.findIndex(t => /الشركة المنفذة/.test(t));
  ok('خياران بعد «الشركة المنفذة»: المدير المفوض ثم هاتف الشركة', /المدير المفوض/.test(lbl[ic + 1]) && /هاتف الشركة/.test(lbl[ic + 2]) && lbl.length === 37, JSON.stringify(lbl.slice(ic, ic + 3)) + ' n=' + lbl.length);
  await pg.evaluate(() => document.querySelector('[data-cols="all"]').click()); await sleep(200);
  await pg.evaluate(() => document.querySelector('[data-r="go"]').click()); await sleep(2500);
  const f = fs.readdirSync(SV).find(x => x.endsWith('.xlsx'));
  ok('the report is saved', !!f, fs.readdirSync(SV).join(','));
  if (f) {
    const J = JSON.parse(execFileSync('python3', ['-I', '-c', `
import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1]);o={}
for ws in wb.worksheets: o[ws.title]=[[c for c in r] for r in ws.iter_rows(values_only=True)]
print(json.dumps(o,ensure_ascii=False,default=str))`, path.join(SV, f)]).toString());
    const all = J['جميع المشاريع'] || Object.values(J).find(s => s.some(r => r && r.includes('الاضبارة'))), h = all.findIndex(r => r && r.includes('الاضبارة')), H = all[h];
    const cC = H.indexOf('الشركة المنفذة'), cM = H.indexOf('المدير المفوض'), cP = H.indexOf('هاتف الشركة');
    ok('في الملف: العمودان بعد «الشركة المنفذة»', cC >= 0 && cM === cC + 1 && cP === cC + 2, JSON.stringify(H));
    const v = (fn, c) => { const r = all.find(r => r && r[0] === fn); return r ? r[c] : 'x'; };
    ok('911: من قائمة الشركات (المدير والهاتف بصفره الأول)', v('911', cM) === 'مدير مفوض (مثال)' && v('911', cP) === '07800000001', v('911', cM) + ' | ' + v('911', cP));
    ok('912: لا شيء في القائمة ← من عمود الموقف', v('912', cM) === 'مدير من عمود الموقف' && v('912', cP) === '07700000002', v('912', cM) + ' | ' + v('912', cP));
    ok('913: لا معلومات ← فارغ', !v('913', cM) && !v('913', cP), v('913', cM) + ' | ' + v('913', cP));
  }
  ok('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[0] === 'FAIL' ? '— ' + String(x[2]).slice(0, 400) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
