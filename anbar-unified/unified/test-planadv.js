// 2.20.5: ملف الحسابات (المالية) يغذّي السلف المرفوعة والمصروفة في ملف التخطيط (الخطة + المنافذ وإعادة الاستقرار) عند التصدير:
//  يُكتب الأكبر من (الموقف العام، ملف الحسابات)، ولا يُكتب إن كان الرقم في ملف التخطيط أكبر أو مساوياً.
// الاستعمال: UNI_TEST_OPPLAN_FILE=<ملف خطة المحافظة> xvfb-run -a node test-planadv.js   (ملف حقيقي — لا يُرفع للمستودع)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const F = process.env.UNI_TEST_OPPLAN_FILE; if (!F || !fs.existsSync(F)) { console.log('SKIP: UNI_TEST_OPPLAN_FILE not set'); process.exit(0); }
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'pla-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const P = require('./planning'); const m = P.parse(fs.readFileSync(F), path.basename(F)); const s2 = Object.keys(m.sheets).find(n => m.sheets[n].kind === 's2');
  const okC = c => c.company && c.contractNo && c.name.length > 15 && !(c.fx || []).some(k => /adv/.test(k));
  const A = m.comps.find(c => c.sheet === s2 && okC(c) && +c.advRaised > 0);                        // منافذ: في الملف مرفوعة — ملف الحسابات أكبر
  const B = m.comps.find(c => c.kind === 'main' && okC(c) && +c.advPaid > 0 && c !== A);             // الخطة: في الملف مصروفة أكبر من الموقف
  const C = m.comps.find(c => c.kind === 'main' && okC(c) && !(+c.advRaised > 0) && c !== B);       // الخطة: فارغة — الموقف أكبر من ملف الحسابات
  if (!A || !B || !C) { console.log('SKIP: suitable rows not found', !!A, !!B, !!C); process.exit(0); }
  const SD = mk('save'), DD = mk('d'), RG = mk('r'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ pl: null }));
  const proj = [
    { fileNo: '7101', name: A.name, contractor: A.company, contractNo: A.contractNo, status: 'مستمر', fund: 'منافذ حدودية', advRaised: Math.round(A.advRaised / 2) },
    { fileNo: '7102', name: B.name, contractor: B.company, contractNo: B.contractNo, status: 'مستمر', fund: B.fund, advPaid: Math.round(B.advPaid / 2) },
    { fileNo: '7103', name: C.name, contractor: C.company, contractNo: C.contractNo, status: 'مستمر', fund: C.fund, advRaised: 500000000 }];
  const meta = { '7101': { finRaised: Math.round(A.advRaised) + 25000000, finSrc: 'حسابات.xlsx', finV: 2 }, '7103': { finRaised: 300000000, finSrc: 'حسابات.xlsx', finV: 2 } };
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ app: 'anbar-projects-shared', version: 1, projects: proj, links: {}, meta }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48597', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_TEST_PLAN_FILE: F, UNI_TEST_SAVE_DIR: SD } });
  const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('pl')); await sleep(800);
  const imp = await pg.evaluate(() => window.desktop.plan.import()); ok('plan file imported', imp && !imp.error);
  await pg.evaluate(() => window.PlanLink.load()); await sleep(800);
  const d = await pg.evaluate(async () => { const x = window.PlanLink.opData(await window.desktop.acRecs()); const g = fn => { const u = x.updates.find(u => u.fn === fn); return u ? { set: u.set, src: u.src } : null; }; return { a: g('7101'), b: g('7102'), c: g('7103') }; });
  ok('منافذ: ملف الحسابات أكبر من الملف والموقف ← تُكتب المرفوعة من ملف الحسابات', d.a && d.a.set.advRaised === Math.round(A.advRaised) + 25000000 && /ملف الحسابات/.test(d.a.src.advRaised), JSON.stringify(d.a));
  ok('الخطة: الرقم في ملف التخطيط أكبر ← لا يُكتب (يبقى رقم الملف)', d.b && !('advPaid' in d.b.set), JSON.stringify(d.b && d.b.set));
  ok('الخطة: خانة فارغة والموقف أكبر من ملف الحسابات ← تُكتب من الموقف', d.c && d.c.set.advRaised === 500000000 && d.c.src.advRaised === 'الموقف العام', JSON.stringify(d.c));
  const r = await pg.evaluate(async () => { const x = window.PlanLink.opData(await window.desktop.acRecs()); return window.desktop.plan.export(x.updates, { op: 'op', appends: x.appends, dash: false }); });
  ok('file saved', r && r.ok && fs.existsSync(r.file), JSON.stringify(r).slice(0, 200));
  if (r && r.ok) { const m2 = P.parse(fs.readFileSync(r.file), path.basename(r.file)); const at = c => m2.comps.find(x => x.sheet === c.sheet && x.row === c.row) || {};
    ok('في الملف المُصدَّر: مرفوعة المنافذ = رقم ملف الحسابات', Math.round(+at(A).advRaised) === Math.round(A.advRaised) + 25000000, at(A).advRaised);
    ok('في الملف المُصدَّر: مصروفة الخطة بقيت كما في ملف التخطيط', Math.round(+at(B).advPaid) === Math.round(B.advPaid), at(B).advPaid + ' vs ' + B.advPaid);
    ok('في الملف المُصدَّر: مرفوعة الخطة الفارغة = رقم الموقف', Math.round(+at(C).advRaised) === 500000000, at(C).advRaised); }
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[0] === 'FAIL' ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
