// 2.20.11: «💰 تغذية مالية (Excel)» في مشاريع التخطيط: ملف الموقف المالي يُطابَق مع مكوّنات ملف التخطيط مباشرة (بما فيها المشاريع خارج الموقف العام)
// ويُعتمد الرقم الأكبر في العرض والتصدير. الاستعمال (ملفات حقيقية — لا تُرفع للمستودع):
// UNI_TEST_OPPLAN_FILE=<ملف خطة المحافظة> UNI_TEST_FIN_FILE=<ملف الموقف المالي xlsm/xlsx> xvfb-run -a node test-plfin.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'); const { execFileSync } = require('child_process');
const F = process.env.UNI_TEST_OPPLAN_FILE, FF = process.env.UNI_TEST_FIN_FILE; if (!F || !FF || !fs.existsSync(F) || !fs.existsSync(FF)) { console.log('SKIP: UNI_TEST_OPPLAN_FILE / UNI_TEST_FIN_FILE not set'); process.exit(0); }
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'plfin-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const P = require('./planning'); const m = P.parse(fs.readFileSync(F), path.basename(F)); const s2 = Object.keys(m.sheets).find(n => m.sheets[n].kind === 's2');
  const A = m.comps.find(c => c.sheet === s2 && c.company && c.contractNo && c.name.length > 15);
  const SD = mk('save'), DD = mk('d'), RG = mk('r'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ pl: null }));
  const proj = [{ fileNo: '7001', name: A.name, contractor: A.company, contractNo: A.contractNo, status: 'مستمر', planPct: 70, actualPct: 52, fund: 'منافذ حدودية', district: 'الرمادي' }];
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ app: 'anbar-projects-shared', version: 1, projects: proj, links: {}, meta: {} }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48597', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_TEST_PLAN_FILE: F, UNI_TEST_SAVE_DIR: SD } });
  const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('pl')); await sleep(800);
  await pg.evaluate(() => window.desktop.plan.import()); await pg.evaluate(() => window.PlanLink.load().then(() => window.PlanLink.render())); await sleep(800);
  ok('the «💰 تغذية مالية (Excel)» button is on the planning page', await pg.evaluate(() => !!document.getElementById('plFin')));
  const bytes = Array.from(fs.readFileSync(FF));
  const t0 = Date.now();
  await pg.evaluate(b => { const f = new File([new Uint8Array(b)], 'الموقف المالي.xlsm'); window.__pf = window.PlanFin.importFile(f); }, bytes);
  await pg.waitForSelector('#plFinOv', { timeout: 60000 }); const ms = Date.now() - t0;
  const txt = await pg.evaluate(() => document.getElementById('plFinOv').innerText);
  const nums = (txt.match(/طابق (\d+) مكوّناً في ملف التخطيط، منها (\d+) خارج الموقف العام\. تتحدّث أرقام (\d+) مكوّناً \((\d+)/) || []).slice(1).map(Number);
  ok('preview: matched components, how many are outside the situation, how many get larger amounts', nums.length === 4 && nums[0] > 100 && nums[1] > 100 && nums[2] > 0 && nums[3] > 0, JSON.stringify(nums));
  ok('reading and matching took under 15 seconds (no slowdown)', ms < 15000, ms + ' ms');
  await pg.click('[data-pf="ok"]'); await pg.evaluate(() => window.__pf); await sleep(600);
  const st = await pg.evaluate(k => { const d = window.PlanLink.data(); const by = (d.fin && d.fin.by) || {}; const V = new Map(window.PlanLink.view().comps.map(c => [c.key, c])); const M = window.PlanLink.model(); const mm = window.PlanLink.matchAll();
    const num = v => +(String(v == null ? '' : v).replace(/[^\d.]/g, '')) || 0; let up = null, low = null;
    for (const c of M.comps) { const f = by[c.key]; if (!f || mm.byComp[c.key]) continue; const v = V.get(c.key);
      if (!up && f.v.contractAfter && f.v.contractAfter > num(c.contractAfter) + 1) up = { key: c.key, row: c.row, sheet: c.sheet, name: c.name, old: c.contractAfter, fin: f.v.contractAfter, view: v.contractAfter };
      if (!low && f.v.contractAfter && num(c.contractAfter) > f.v.contractAfter + 1) low = { key: c.key, row: c.row, sheet: c.sheet, old: c.contractAfter, fin: f.v.contractAfter, view: v.contractAfter }; }
    return { n: Object.keys(by).length, src: d.fin && d.fin.src, up, low }; });
  ok('saved with the planning record (synced with it)', st.n === nums[0] && st.src === 'الموقف المالي.xlsm', JSON.stringify([st.n, st.src]));
  ok('a component outside the situation shows the larger finance amount', st.up && Math.abs(st.up.view - st.up.fin) < 1, JSON.stringify(st.up));
  ok('a smaller finance amount does not lower the planning amount', st.low && Math.abs(st.low.view - +st.low.old) < 1, JSON.stringify(st.low));
  const r = await pg.evaluate(async () => { const d = window.PlanLink.opData([]); return window.desktop.plan.export(d.updates, { op: 'op', appends: d.appends, dash: false }); });
  ok('«موقف الخطة التشغيلية» export works', r && r.ok && r.changed > 0, JSON.stringify(r).slice(0, 200));
  const X = JSON.parse(execFileSync('python3', ['-I', '-c', `
import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1]);ws=wb[sys.argv[2]];o={}
for k,r in (('up',int(sys.argv[3])),('low',int(sys.argv[4]))):
  vals=[c.value for c in ws[r]];o[k]=vals
dif=[n for n in wb.sheetnames if 'فروقات' in n];o['difs']=[[c.value for c in row] for row in wb[dif[0]].iter_rows()] if dif else []
ch=[n for n in wb.sheetnames if 'التغييرات' in n];o['chg']=[[c.value for c in row] for row in wb[ch[-1]].iter_rows()] if ch else []
print(json.dumps(o,ensure_ascii=False,default=str))`, r.file, st.up.sheet, String(st.up.row), String(st.low.row)]).toString());
  ok('exported file: the outside-situation component has the larger finance amount (written over the old one, not left as a difference)', X.up.some(v => typeof v === 'number' && Math.abs(v - st.up.fin) < 1), JSON.stringify(X.up.filter(v => typeof v === 'number')).slice(0, 200));
  ok('exported file: the change sheet names the finance file as the source', X.chg.some(r => r.join(' ').includes('الموقف المالي')), String(X.chg.length));
  ok('exported file: the component with the larger planning amount keeps it', X.low.some(v => typeof v === 'number' && Math.abs(v - +st.low.old) < 1) && !X.chg.some(r => r.join(' ').includes(String(Math.round(st.low.fin).toLocaleString('en-US'))) && r.join(' ').includes('الموقف المالي')), JSON.stringify([st.low.old, st.low.fin]));
  await pg.evaluate(() => window.desktop.plan.import()); await pg.evaluate(() => window.PlanLink.load()); const kept = await pg.evaluate(() => { const d = window.PlanLink.data(); return d.fin ? Object.keys(d.fin.by).length : 0; });
  ok('re-importing the planning file keeps the finance feed', kept === st.n, String(kept));
  await pg.evaluate(() => window.desktop.plan.finSet(null)); await pg.evaluate(() => window.PlanLink.load()); const gone = await pg.evaluate(k => { const d = window.PlanLink.data(); const v = window.PlanLink.view().comps.find(c => c.key === k); return [!!d.fin, v.contractAfter]; }, st.up.key);
  ok('removing the feed brings back the planning amounts', !gone[0] && String(gone[1]) === String(st.up.old), JSON.stringify(gone));
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
