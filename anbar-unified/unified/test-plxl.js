// 2.20.9: قسم «المنافذ وإعادة الاستقرار» في مشاريع التخطيط: فلاتر (التمويل، الحالة، القضاء، المصدر، مكوّنات لجاننا) وتصدير Excel للخطة والمنافذ بالتصفية الظاهرة.
// الاستعمال: UNI_TEST_OPPLAN_FILE=<ملف خطة المحافظة> xvfb-run -a node test-plxl.js   (ملف حقيقي — لا يُرفع للمستودع)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'); const { execFileSync } = require('child_process');
const F = process.env.UNI_TEST_OPPLAN_FILE; if (!F || !fs.existsSync(F)) { console.log('SKIP: UNI_TEST_OPPLAN_FILE not set'); process.exit(0); }
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'plxl-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const P = require('./planning'); const m = P.parse(fs.readFileSync(F), path.basename(F)); const s2 = Object.keys(m.sheets).find(n => m.sheets[n].kind === 's2');
  const A = m.comps.find(c => c.sheet === s2 && c.company && c.contractNo && c.name.length > 15);
  const SD = mk('save'), DD = mk('d'), RG = mk('r'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ pl: null }));
  const proj = [{ fileNo: '7001', name: A.name, contractor: A.company, contractNo: A.contractNo, status: 'متوقف', planPct: 70, actualPct: 52, fund: 'منافذ حدودية', district: 'الرمادي' },
    { fileNo: '7004', name: 'مشروع اعادة استقرار من الموقف فقط (اختبار)', contractor: 'شركة اختبار', contractNo: '8801', status: 'مستمر', planPct: 30, actualPct: 25, fund: 'اعادة استقرار', district: 'القائم', orig: 750000000 }];
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ app: 'anbar-projects-shared', version: 1, projects: proj, links: {}, meta: {} }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48596', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_TEST_PLAN_FILE: F, UNI_TEST_SAVE_DIR: SD } });
  const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('pl')); await sleep(800);
  await pg.evaluate(() => window.desktop.plan.import()); await pg.evaluate(() => window.PlanLink.load().then(() => window.PlanLink.render())); await sleep(800);
  await pg.click('[data-plsec="s2"]'); await sleep(500);
  const cnt = () => pg.evaluate(() => [...document.querySelectorAll('#plTree tbody tr')].length);
  const st0 = await pg.evaluate(() => ({ src: !document.getElementById('plSrc').hidden, min: document.getElementById('plMin').hidden, plan: [...document.querySelectorAll('#plPlan option')].map(o => o.value), dist: document.querySelectorAll('#plDist option').length, n: window.PlanLink.s2Rows().length }));
  ok('s2 section shows the source filter, hides the ministry filter, and lists s2 funding types and districts', st0.src && st0.min && st0.plan.some(x => /منافذ/.test(x)) && st0.plan.some(x => /استقرار/.test(x)) && st0.dist > 3, JSON.stringify(st0).slice(0, 300));
  const sel = async (id, v) => { await pg.selectOption('#' + id, v); await sleep(300); return pg.evaluate(() => window.PlanLink.s2Rows()); };
  const fund = st0.plan.find(x => /استقرار/.test(x)); let L = await sel('plPlan', fund);
  ok('funding filter keeps only that type', L.length > 0 && L.length < st0.n && L.every(r => /استقرار/.test((r.c && r.c.fund) || r.p.fund)), L.length + ' / ' + st0.n);
  L = await sel('plSrc', 'sit'); ok('source filter «الموقف فقط» + funding → the situation-only stabilization project', L.length === 1 && L[0].fn === '7004', JSON.stringify(L.map(r => r.fn)));
  await sel('plSrc', ''); await sel('plPlan', ''); L = await sel('plSt', 'ok'); ok('status filter «منجز»', L.length > 0 && L.every(r => /منجز/.test((r.p && r.p.status) || (r.c && r.c.status))), String(L.length));
  await sel('plSt', ''); const d0 = await pg.evaluate(() => [...document.querySelectorAll('#plDist option')].map(o => o.value).filter(Boolean)); L = await sel('plDist', d0[0]);
  ok('district filter', L.length > 0 && L.length < st0.n, d0[0] + ' ' + L.length);
  await sel('plDist', ''); await pg.check('#plOurs'); await sleep(300); L = await pg.evaluate(() => window.PlanLink.s2Rows());
  ok('«مكوّنات لجاننا فقط» keeps rows with a file number', L.length >= 2 && L.every(r => r.fn), JSON.stringify(L.map(r => r.fn)));
  await pg.uncheck('#plOurs'); await sel('plPlan', fund); const shown = await cnt();
  const b = await pg.evaluate(() => { const x = window.PlanLink.xlBook(); return { buf: Array.from(x.buf), n: x.n }; }); const out = path.join(SD, 'x.xlsx'); fs.writeFileSync(out, Buffer.from(b.buf));
  const X = JSON.parse(execFileSync('python3', ['-I', '-c', `
import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1]);o={'sheets':wb.sheetnames}
for n in wb.sheetnames:
  ws=wb[n];o[n]={'rows':ws.max_row,'head':[c.value for c in ws[4]],'sub':ws['A3'].value,'r5':[c.value for c in ws[5]],'af':ws.auto_filter.ref}
print(json.dumps(o,ensure_ascii=False,default=str))`, out]).toString());
  ok('workbook has the two sheets, the current section (s2) first', JSON.stringify(X.sheets) === '["المنافذ وإعادة الاستقرار","الخطة"]', JSON.stringify(X.sheets));
  const S2 = X['المنافذ وإعادة الاستقرار'], MN = X['الخطة'];
  ok('s2 sheet = the filtered rows on screen, with the filter written in the subtitle', S2.rows - 4 === b.n[1] && b.n[1] === shown && /التمويل/.test(S2.sub), `${S2.rows - 4} / ${shown} — ${S2.sub}`);
  ok('s2 sheet columns (source, file no., funding, status, planned/actual, amounts, stop days)', ['المصدر', 'الاضبارة', 'التمويل', 'الحالة', 'المخطط %', 'الإنجاز الفني %', 'مبلغ العقد', 'مدة التوقف (يوم)'].every(h => S2.head.includes(h)) && S2.af === 'A4:' + String.fromCharCode(64 + S2.head.length) + '4', JSON.stringify(S2.head) + ' ' + S2.af);
  ok('plan sheet (the other section) is exported in full, components under their planning project', MN.rows - 4 === b.n[0] && b.n[0] > 1000 && /كامل/.test(MN.sub) && MN.head[1] === 'المشروع التخطيطي' && MN.r5[1], `${b.n[0]} ${MN.sub}`);
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
