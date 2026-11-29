// تصدير الموقف بنموذج اللجان بمشاريع أكثر من صفوف النموذج: كل صف بكلفته الكلية الصحيحة، والكادر والمشرفون لكل مشروع، وسجل التوقفات —
// يُعاد الحساب بـ LibreOffice (إن وُجد) ويُقرأ الناتج كما يراه المستخدم. بيانات تجريبية فقط.
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'); const C = require('./comtemplate');
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const TPLS = [path.join(__dirname, 'templates', 'committee-template.xlsm')].concat(process.env.UNI_TEST_COMTPL ? [process.env.UNI_TEST_COMTPL] : []);
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ctb-')), N = 120;
const hasLO = (() => { try { cp.execSync('which soffice', { stdio: 'ignore' }); return true; } catch (_) { return false; } })();
for (const tp of TPLS) { const tpl = fs.readFileSync(tp), I = C.info(tpl), col = re => (I.head.find(h => re.test(h.text)) || {}).c, nm = path.basename(tp);
  const c = { B: col(/^رقم الاضبار/), C: col(/^اسم المشروع/), K: col(/^كلفة المشروع/), L: col(/^كلفة أوامر/), R: col(/^المهندس المقيم/), D: col(/^(دائرة المهندس المقيم|جهة انتساب المقيم)/), N: col(/^تاريخ المباشرة/), O: col(/^مدة العقد/) };
  const rows = [], staff = [], stops = [];
  for (let i = 0; i < N; i++) { const x = {}; x[c.B] = 5000 + i; x[c.C] = 'مشروع تجريبي رقم ' + i; x[c.K] = 1000000 * (i + 1); x[c.L] = 1000 + i; x[c.R] = 'مقيم ' + i; x[c.D] = 'دائرة ' + i; x[c.N] = 45000; x[c.O] = 300; rows.push({ cells: x });
    staff.push({ name: 'مشروع تجريبي رقم ' + i, res: 'مقيم ' + i, resDept: 'دائرة ' + i, sup: [['مشرف أ' + i, 'دائرة أ' + i], ['مشرف ب' + i, 'دائرة ب' + i]] }); }
  stops.push({ name: 'مشروع تجريبي رقم 0', from: '2025-01-01', to: '2025-01-31', reason: 'س1' }, { name: 'مشروع تجريبي رقم 100', from: '2025-03-01', to: '2025-04-10', reason: 'س2' });
  const out = path.join(T, 'o-' + R.length + '.xlsm'); fs.writeFileSync(out, Buffer.from(C.fill(tpl, { title: 'اختبار', rows, staff, engineers: [], links: [], stops })));
  ok(`${nm}: file written`, fs.statSync(out).size > 10000);
  if (!hasLO) { console.log('SKIP recalculation: soffice not installed'); continue; }
  cp.execSync(`soffice --headless --calc --convert-to xlsx --outdir "${T}" "${out}"`, { stdio: 'ignore', timeout: 240000 });
  const py = `import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1],data_only=True);m=wb['مشاريع القضاء'];hdr={str(x.value).strip():x.column for x in m[${I.headRow}] if x.value}
tot=[k for k in hdr if k.startswith('الكلفة الكلية')][0];o={'main':0,'kadr':0,'mush':None,'stopSum':None}
for i in range(${N}):
  r=${I.headRow + 1}+i
  if m.cell(r,3).value!='مشروع تجريبي رقم %d'%i or m.cell(r,hdr[tot]).value!=1000000*(i+1)+1000+i:o['main']+=1
k=wb['الكادر الهندسي']
for i in range(${N}):
  v=[x.value for x in k[2+i]][:6]
  if v[1]!='مشروع تجريبي رقم %d'%i or v[2]!='مقيم %d'%i or v[4]!='مشرف أ%d'%i or v[5]!='دائرة أ%d'%i:o['kadr']+=1
if 'المشرفون' in wb.sheetnames:
  s=wb['المشرفون'];o['mush']=sum(1 for i in range(${N}) if [x.value for x in s[2+i]][1:4]!=['مشروع تجريبي رقم %d'%i,'مقيم %d'%i,'مشرف أ%d'%i])
sk=[k2 for k2 in hdr if k2.startswith('مجموع مدد التوقف')]
if sk:o['stopSum']=[m.cell(${I.headRow + 1},hdr[sk[0]]).value,m.cell(${I.headRow + 101},hdr[sk[0]]).value]
print(json.dumps(o))`;
  const r = JSON.parse(cp.execFileSync('python3', ['-c', py, out.replace(/\.xlsm$/, '.xlsx')], { stdio: ['ignore', 'pipe', 'ignore'] }).toString());
  ok(`${nm}: ${N} projects — every row has its own name and total (original + change orders)`, r.main === 0, JSON.stringify(r));
  ok(`${nm}: «الكادر الهندسي» — resident, supervisors and their departments match each project (rows beyond the template too)`, r.kadr === 0, JSON.stringify(r));
  if (r.mush != null) ok(`${nm}: «المشرفون» filled from the same staff (no stale names)`, r.mush === 0, JSON.stringify(r));
  if (r.stopSum) ok(`${nm}: stop periods counted in the main sheet (project 0 = 30, project 100 = 40)`, r.stopSum[0] === 30 && r.stopSum[1] === 40, JSON.stringify(r.stopSum)); }
R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
