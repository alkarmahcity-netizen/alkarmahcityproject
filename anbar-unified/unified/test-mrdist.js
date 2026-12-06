// تقارير دوائر المهندس المقيم الشهرية: «المشاريع حسب القضاء» وقائمة الأقضية بالطريقة نفسها — العدد في المؤشر = التقارير المعروضة عند اختيار القضاء
// (كان المؤشر يأخذ قضاء التقرير والقائمة قضاء الموقف: «الحبانية ٤» ولا يُعثر عليها)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'mrd-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'), RG = mk('r');
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ app: 'anbar-projects-shared', version: 1, projects: [{ fileNo: '700', name: 'تأهيل مدرسة في الحبانية (مثال)', contractor: 'شركة مثال أ', contractNo: '71', year: '2025', district: 'الحبانية' }, { fileNo: '701', name: 'تبليط طرق الخالدية (مثال)', contractor: 'شركة مثال ب', contractNo: '72', year: '2025', district: 'قضاء الخالدية' }] }));
  const rec = (id, pj, co, cno, dist, m) => ({ id, projectKey: 'c:' + cno, project: pj, company: co, district: dist, contractNo: cno, resident: 'مقيم (مثال)', month: m, actualPct: 40, plannedPct: 45, safeStatus: 'ملتزمة', pdfId: 'PDF' + id, updated: 1, srcUpdated: 1 });
  const recs = [rec('a1', 'تأهيل مدرسة في الحبانية', 'شركة مثال أ', '71/2025', '', '2026-11'), rec('a2', 'تأهيل مدرسة في الحبانية', 'شركة مثال أ', '71/2025', 'الرمادي', '2026-11'),
    rec('b1', 'تبليط طرق الخالدية', 'شركة مثال ب', '72/2025', 'الحبانية', '2026-11'), rec('c1', 'مشروع غير موجود في الموقف', 'شركة مثال ج', 'x1', 'ناحية الحبانية ', '2026-11'), rec('c2', 'مشروع آخر غير موجود', 'شركة مثال د', 'x2', 'الحبانية', '2026-11')];
  fs.writeFileSync(path.join(DD, 'MonthlyReports-Data.json'), JSON.stringify({ app: 'anbar-monthly-reports', version: 1, records: recs }));
  fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ mr: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48583', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('mr')); await sleep(2500);
  const V = c => app.evaluate(async (_, c) => global.__uni.views.mr.webContents.executeJavaScript(c), c);
  const st = () => V(`JSON.stringify({bars:[...document.querySelectorAll('#dist .hb')].map(h=>[h.dataset.dist,h.querySelector('em').textContent]),opts:[...document.getElementById('fd').options].map(o=>o.value).filter(Boolean),fd:document.getElementById('fd').value,
    list:[...document.querySelectorAll('#rows tr')].filter(t=>!t.querySelector('.empty')).length,grid:[...document.querySelectorAll('#grid tbody tr')].length,mode:!document.getElementById('grid').hidden})`).then(JSON.parse);
  const a = await st();
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const bar = k => (a.bars.find(b => b[0] === k) || [])[1];
  ok('linked reports are counted under the district of the project in the situation (not what the resident typed); «قضاء/ناحية» removed', bar('الحبانية') === AR(4) && bar('الخالدية') === AR(1), JSON.stringify(a.bars));
  ok('every district in the chart is in the district list', a.bars.every(b => b[0] === 'غير محدد' || a.opts.includes(b[0])), JSON.stringify({ bars: a.bars.map(b => b[0]), opts: a.opts }));
  await V(`document.querySelector('#dist .hb[data-dist="الحبانية"]').click();1`); await sleep(500);
  const b = await st();
  const shown = b.mode ? b.grid : b.list;
  ok('clicking «الحبانية» in the chart selects it and shows its reports (count in the chart = reports shown)', b.fd === 'الحبانية' && (b.mode ? shown === 3 : shown === 4), JSON.stringify({ fd: b.fd, mode: b.mode, grid: b.grid, list: b.list }));
  await V(`(()=>{const s=document.getElementById('fd');s.value='الخالدية';s.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); await sleep(400);
  const c = await st();
  ok('choosing «الخالدية» from the list shows its report', (c.mode ? c.grid : c.list) === 1, JSON.stringify({ fd: c.fd, grid: c.grid, list: c.list }));
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
