// الشركات: (1) صفحة كبار الشخصيات — تبويب «🏢 الشركات»: البحث عن الشركة يُظهر مشاريعها، والمدير المفوض ورقم الهاتف إن حُمّلا، وإلا «لم يُحمَّل بعد».
// (2) البرنامج — الموقف العام ← «🏢 الشركات»: تجميع الأسماء، كتابة المدير والهاتف، الاستيراد من Excel، الحفظ في ملف الموقف (companies) مع بقاء المشاريع كما هي.
const { chromium, devices, _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), crypto = require('crypto');
const V = require('./viewer');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  /* ---------- (1) iPhone ---------- */
  const key = crypto.randomBytes(16), b64u = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const reg = { projectsAt: 1000, projects: [
    { fileNo: '601', name: 'طريق أول', contractor: 'شركة الفرات للمقاولات العامة', status: 'مستمر', orig: 2e9, actualPct: 40, district: 'الرمادي' },
    { fileNo: '602', name: 'مدرسة ثانية', contractor: 'الفرات للمقاولات', status: 'منجز', orig: 1e9, actualPct: 100, district: 'هيت' },
    { fileNo: '603', name: 'جسر ثالث', contractor: 'شركة النخيل', status: 'مستمر', orig: 5e8, actualPct: 10, district: 'حديثة' }],
    meta: {}, engineers: [], companies: { 'فرات': { name: 'شركة الفرات للمقاولات العامة', manager: 'مدير تجريبي', phone: '07701234567', at: 5 } } };
  const FILES = { MAINF0000001: V.seal(key, Buffer.from(JSON.stringify({ app: 'anbar-viewer', v: 1, at: Date.now(), reg: JSON.stringify(reg), pl: null, ad: null, ph: {} }))) };
  const code = 'AV1.MAINF0000001.' + b64u(key);
  require('child_process').execSync('node ' + JSON.stringify(path.join(__dirname, 'tools', 'iphone-pack.js')));
  const html = fs.readFileSync(path.join(__dirname, 'iphone', 'build', 'index.html'), 'utf8');
  const srv = http.createServer((q, s) => { const u = new URL(q.url, 'http://x'); let m;
    if (u.pathname === '/') { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return s.end(html); }
    if ((m = u.pathname.match(/^\/dl\/(\w+)$/)) && FILES[m[1]]) { s.writeHead(200); return s.end(FILES[m[1]]); }
    s.writeHead(404); s.end(); });
  await new Promise(r => srv.listen(48673, '127.0.0.1', r));
  const br = await chromium.launch(); const ctx = await br.newContext({ ...devices['iPhone 13'], deviceScaleFactor: process.env.UNI_TEST_SHOT ? 2 : 1 });
  await ctx.addInitScript(() => { window.VW_DEV_DL = '/dl/'; window.VW_DEV_INTRO = '/intro.html'; try { localStorage.setItem('vw_intro_off', '1'); } catch (_) {} });
  await ctx.route(/cdnjs\.cloudflare\.com|openstreetmap|google\.com/, r => r.fulfill({ status: 404, body: '' }));
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('http://127.0.0.1:48673/#' + code); await sleep(1500);
  ok('زر «🏢 الشركات» في شريط الصفحة', await pg.evaluate(() => !!document.querySelector('nav button[data-v="cmp"]')));
  await pg.click('nav button[data-v="cmp"]'); await sleep(500);
  ok('الصفحة: دمج الأسماء المتشابهة 90% (والائتلاف منفصل)', await pg.evaluate(() => { const N = ['غيمة الربيع', 'شركة غيمة الربيع للتجارة والمقاولات العامة المحدودة / سالم تجريبي عادل عدوان', 'البر + غيمة الربيع', 'الفهد المباركة', 'الفهد المبارك'], m = window.__coMerge(N), r = i => m[Object.keys(m)[i]];
    return r(0) === r(1) && r(2) !== r(0) && r(3) === r(4) && r(3) !== r(0); }));
  const cards = await pg.evaluate(() => [...document.querySelectorAll('details.co')].map(d => d.querySelector('summary').innerText.replace(/\s+/g, ' ')));
  ok('شركتان: «الفرات» بصيغتيها شركة واحدة بمشروعين، و«النخيل» بمشروع', cards.length === 2 && /الفرات/.test(cards[0]) && /2 مشروع/.test(cards[0]) && /النخيل/.test(cards[1]) && /1 مشروع/.test(cards[1]), JSON.stringify(cards));
  ok('المدير المفوض والهاتف (رابط اتصال) للشركة المحمّلة', /المدير المفوض: مدير تجريبي/.test(cards[0]) && await pg.evaluate(() => !!document.querySelector('details.co a[href="tel:07701234567"]')), cards[0]);
  ok('«لم يُحمَّل بعد» للشركة غير المحمّلة', /المدير المفوض: لم يُحمَّل بعد/.test(cards[1]) && /رقم الهاتف لم يُحمَّل بعد/.test(cards[1]), cards[1]);
  await pg.fill('#coq', 'النخيل'); await sleep(700);
  const one = await pg.evaluate(() => { const d = [...document.querySelectorAll('details.co')]; return { n: d.length, open: d[0] && d[0].open, prj: d[0] ? [...d[0].querySelectorAll('.ep')].map(e => e.dataset.fn).join(',') : '' }; });
  ok('البحث عن الشركة: نتيجة واحدة مفتوحة تُظهر مشاريعها', one.n === 1 && one.open && one.prj === '603', JSON.stringify(one));
  await pg.fill('#coq', 'شركة الفرات'); await sleep(700);
  ok('البحث بصيغة أخرى للاسم', await pg.evaluate(() => { const d = [...document.querySelectorAll('details.co')]; return d.length === 1 && [...d[0].querySelectorAll('.ep')].map(e => e.dataset.fn).join(',') === '601,602'; }));
  if (process.env.UNI_TEST_SHOT) await pg.screenshot({ path: path.join(process.env.UNI_TEST_SHOT, 'vip-companies.png') });
  await pg.click('details.co .ep[data-fn="601"]'); await sleep(600);
  ok('النقر على المشروع يفتح بطاقته', await pg.evaluate(() => !document.getElementById('sheet').hidden && /طريق أول/.test(document.getElementById('sh').innerText)));
  if (process.env.UNI_TEST_SHOT) await pg.screenshot({ path: path.join(process.env.UNI_TEST_SHOT, 'vip-card-company.png') });
  await pg.evaluate(() => { document.getElementById('sheet').hidden = true; });
  const c601 = await pg.evaluate(() => document.getElementById('sh').innerText.replace(/\s+/g, ' '));
  ok('بطاقة المشروع: الشركة والمدير المفوض وهاتف الشركة', /الشركة المنفذة\s*شركة الفرات للمقاولات العامة/.test(c601) && /المدير المفوض\s*مدير تجريبي/.test(c601) && /هاتف الشركة\s*📞 07701234567/.test(c601), c601.slice(0, 300));
  await pg.click('nav button[data-v="sit"]'); await sleep(500);
  const st = await pg.evaluate(() => { const e = document.querySelector('.it[data-fn="601"] .co'); const cs = e && getComputedStyle(e), s = document.querySelector('.it[data-fn="601"] .s'); return e ? { t: e.textContent, w: +cs.fontWeight, fs: parseFloat(cs.fontSize), sfs: parseFloat(getComputedStyle(s).fontSize), s: s.textContent } : null; });
  ok('القائمة: اسم الشركة سطر مستقل أكبر وغامق', st && /شركة الفرات/.test(st.t) && st.w >= 700 && st.fs > st.sfs && !/الفرات/.test(st.s), JSON.stringify(st));
  if (process.env.UNI_TEST_SHOT) await (await pg.$('#lst')).screenshot({ path: path.join(process.env.UNI_TEST_SHOT, 'vip-list-company.png') });
  await pg.fill('#fq', 'مدير تجريبي'); await sleep(700);
  ok('البحث في الموقف باسم المدير المفوض يُظهر مشاريع شركته', await pg.evaluate(() => [...document.querySelectorAll('.it[data-fn]')].map(b => b.dataset.fn).join(',')) === '601,602');
  await pg.fill('#fq', 'الفرات للمقاولات'); await sleep(700);
  ok('البحث باسم الشركة بأي صيغة', await pg.evaluate(() => [...document.querySelectorAll('.it[data-fn]')].map(b => b.dataset.fn).sort().join(',')) === '601,602');
  await pg.fill('#fq', ''); await sleep(400);
  ok('بلا أخطاء في الصفحة', errs.length === 0, errs.join(' | '));
  await br.close(); srv.close();

  /* ---------- (2) البرنامج ---------- */
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'vipco-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const RD = mk('r'); const reg2 = Object.assign({ app: 'anbar-projects-shared', version: 1, updated: '', source: 'موقف.xlsx' }, reg); delete reg2.companies;
  fs.writeFileSync(path.join(RD, 'registry.json'), JSON.stringify(reg2));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: RD, UNI_AC_PORT: '48529', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const w = await app.firstWindow(); await w.waitForLoadState('domcontentloaded'); await sleep(1500);
  const regFile = fs.readdirSync(RD).find(f => /\.json$/.test(f)); const before = await w.evaluate(() => AnbarReg.state().projects.length);
  if (!before) { await w.evaluate(r => { const s = AnbarReg.state(); s.projects = r.projects; s.projectsAt = 1000; return 1; }, reg2); }
  await w.evaluate(() => window.desktop.go ? window.desktop.go('sit') : (window.go && window.go('sit'))); await sleep(800);
  await w.evaluate(() => { const b = document.querySelector('.st[data-st="co"]'); b.click(); }); await sleep(600);
  const rows = await w.evaluate(() => [...document.querySelectorAll('#st-co tr[data-cok]')].map(r => r.innerText.replace(/\s+/g, ' ')));
  ok('البرنامج: تبويب «🏢 الشركات» يجمع الشركات', rows.length === 2 && /الفرات/.test(rows[0]) && /النخيل/.test(rows[1]), JSON.stringify(rows) + ' projects=' + before);
  await w.evaluate(() => { const i = document.querySelector('#st-co tr[data-cok="نخيل"] .coin[data-cf="manager"]'); i.value = 'مدير النخيل'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(400);
  ok('البرنامج: كتابة المدير المفوض تُحفظ في الموقف المشترك', await w.evaluate(() => (AnbarReg.state().companies['نخيل'] || {}).manager === 'مدير النخيل' && AnbarReg.state().companiesAt > 0));
  // الاستيراد من Excel (ملف مصنوع بـ XLW)
  const imp = await w.evaluate(async () => { const X = XLW.S; const buf = XLW.book([{ name: 'ش', cols: [30, 30, 20], rows: [[{ v: 'الشركة', s: X.head }, { v: 'المدير المفوض', s: X.head }, { v: 'رقم الهاتف', s: X.head }], [{ v: 'شركه الفرات للمقاولات العامة المحدودة', s: X.txt }, { v: 'مدير الفرات', s: X.txt }, { v: '7801112222', s: X.txt }], [{ v: 'شركة غير موجودة', s: X.txt }, { v: 'س', s: X.txt }, { v: '', s: X.txt }]] }]);
    const n = await AnbarCo.load(new File([buf], 'مدراء.xlsx')); const C = AnbarReg.state().companies; return { n, f: C['فرات'], g: C['غيرموجوده'] || C['غير موجوده'], keys: Object.keys(C) }; });
  ok('البرنامج: الاستيراد من Excel يربط الاسم بصيغته الأخرى ويُكمل صفر الهاتف', imp.n === 1 && !imp.g && imp.f && imp.f.manager === 'مدير الفرات' && imp.f.phone === '07801112222', JSON.stringify(imp));
  await sleep(500);
  const disk = JSON.parse(fs.readFileSync(path.join(RD, regFile || 'registry.json'), 'utf8'));
  ok('البرنامج: الملف على القرص فيه companies والمشاريع كما هي', disk.companies && disk.companies['فرات'] && disk.companies['فرات'].manager === 'مدير الفرات' && disk.companies['نخيل'].manager === 'مدير النخيل' && disk.projects.length === 3 && JSON.stringify(disk.projects.map(p => p.contractor)) === JSON.stringify(reg.projects.map(p => p.contractor)), Object.keys(disk).join(','));
  /* إكمال من سجلات العقود السنوية (عدة ملفات): مطابقة 90%، يُملأ الفارغ فقط، لا اسم جديد، الهاتف الصحيح فقط، الأحدث يغلب */
  const fx = await w.evaluate(async () => { const X = XLW.S, mkb = rows => XLW.book([{ name: 'ورقة1', cols: [10, 30, 30, 20, 30], rows: [['رقم العقد', 'أسم المشروع', 'أسم الشركة', 'رقم الهاتف', 'اسم المدير المفوض'].map(v => ({ v, s: X.head }))].concat(rows.map(r => r.map(v => ({ v, s: X.txt })))) }]);
    const s = AnbarReg.state(); s.projects.push({ fileNo: '9001', name: 'مشروع الاختبار', contractor: 'نخيل الوادي', status: 'مستمر' }, { fileNo: '9002', name: 'مشروع ثان', contractor: 'برج الريف', status: 'مستمر' });
    AnbarReg.setCompanies({ [AnbarReg.coKey('برج الريف')]: { name: 'برج الريف', manager: 'مدير قديم مُدخل يدوياً', phone: '' } });
    const f21 = mkb([['1', 'أ', 'نخيل الواديي ', '7700000001', 'خالد الأول'], ['2', 'ب', 'برج الريف ', '7711111111', 'سنان من الملف'], ['3', 'ج', 'شركة لا وجود لها', '7799999999', 'لا أحد']]);
    const f23 = mkb([['5', 'د', 'نخيل الواديي', '16/12/2021', 'خالد الثاني'], ['6', 'ه', 'نخيل الواديي', '782222222', '']]);
    const r0 = await AnbarCo.load([new File([f23], 'سجل_2023.xlsx'), new File([f21], 'سجل_2021.xlsx')]); const C = AnbarReg.state().companies, D = AnbarCo.data();
    return { r: window.__coLast, z: C[AnbarReg.coKey('نخيل الوادي')], sb: C[AnbarReg.coKey('برج الريف')], ghost: !!C[AnbarReg.coKey('شركة لا وجود لها')], rows: D.filter(c => /لا وجود/.test(c.name)).length }; });
  ok('إكمال من عدة ملفات: «نخيل الوادي» ← «نخيل الواديي» (90%+) والأحدث (2023) يغلب للمدير، والهاتف الصحيح من 2021 (تاريخ ورقم ناقص يُهملان)', fx.z && fx.z.manager === 'خالد الثاني' && fx.z.phone === '07700000001', JSON.stringify(fx.z));
  ok('إكمال: المدير المُدخل يدوياً لا يُستبدل، والهاتف الفارغ يُكمَل', fx.sb && fx.sb.manager === 'مدير قديم مُدخل يدوياً' && fx.sb.phone === '07711111111', JSON.stringify(fx.sb));
  ok('إكمال: لا تُضاف شركة غير موجودة في البرنامج (لا تكرار ولا أسماء جديدة)', !fx.ghost && fx.rows === 0, JSON.stringify(fx.r));
  /* دمج الأسماء المتشابهة 90%: «غيمة الربيع» و«شركة غيمة الربيع للتجارة والمقاولات العامة المحدودة / سالم…» شركة واحدة؛ الائتلاف يبقى منفصلاً */
  const mg = await w.evaluate(() => { const s = AnbarReg.state(); s.projects.push({ fileNo: '9101', name: 'م1', contractor: 'غيمة الربيع', status: 'مستمر' }, { fileNo: '9102', name: 'م2', contractor: 'شركة غيمة الربيع للتجارة والمقاولات العامة المحدودة / سالم تجريبي عادل عدوان', status: 'منجز' }, { fileNo: '9103', name: 'م3', contractor: 'البر + غيمة الربيع', status: 'مستمر' }); s.projectsAt = Date.now();
    AnbarReg.setCompanies({ [AnbarReg.coKey('غيمة الربيع')]: { name: 'غيمة الربيع', manager: 'سالم تجريبي', phone: '07800000000' } });
    const D = AnbarCo.data().filter(c => /غيمه الربيع|غيمة الربيع/.test(c.name + ' ' + c.alt.join(' ')));
    return { rows: D.map(c => [c.name, c.projects.length, c.manager].join('|')), card: AnbarReg.coOf({ contractor: 'شركة غيمة الربيع للتجارة والمقاولات العامة المحدودة / سالم تجريبي عادل عدوان' }) }; });
  ok('دمج 90%: «غيمة الربيع» + «شركة غيمة الربيع للتجارة والمقاولات… / سالم…» صف واحد بمشروعين، والائتلاف «البر + غيمة الربيع» منفصل', mg.rows.length === 2 && mg.rows.some(r => r === 'شركة غيمة الربيع للتجارة والمقاولات العامة المحدودة|2|سالم تجريبي') && mg.rows.some(r => /^البر \+ غيمة الربيع\|1\|$/.test(r)), JSON.stringify(mg.rows));
  ok('دمج 90%: بطاقة مشروع الاسم الطويل تأخذ المدير والهاتف المحفوظين للاسم القصير', mg.card.manager === 'سالم تجريبي' && mg.card.phone === '07800000000', JSON.stringify(mg.card));
  await w.evaluate(() => { const s = AnbarReg.state(); s.projects = s.projects.filter(p => !/^91\d\d$/.test(p.fileNo)); s.projectsAt = Date.now(); });
  // عمود «المدير المفوض / الوكيل» في ملف الموقف نفسه
  const sit = await w.evaluate(() => { const P = AnbarReg._rowsToProjects([['رقم الاضبارة', 'اسم المشروع', 'الشركة المنفذة', 'المدير المفوض / الوكيل', 'هاتف الشركة', 'رقم الهاتف'], ['701', 'مشروع', 'شركة السلام', 'وكيل تجريبي', '07800000000', '07900000000']]); return P[0]; });
  ok('استيراد الموقف: عمود المدير المفوض/الوكيل وهاتف الشركة يُقرآن (وهاتف المقيم كما هو)', sit && sit.coManager === 'وكيل تجريبي' && sit.coPhone === '07800000000' && sit.phone === '07900000000', JSON.stringify(sit));
  ok('البرنامج: بطاقة المشروع (coOf) تأخذ من «الشركات» وإلا من عمود الموقف', await w.evaluate(() => AnbarReg.coOf({ contractor: 'الفرات' }).manager === 'مدير الفرات' && AnbarReg.coOf({ contractor: 'شركة مجهولة', coManager: 'و' }).manager === 'و'));
  // مشاريع الشركة من ملف التخطيط والمنافذ (غير المرتبطة بالموقف) في تبويب الشركات بالبرنامج
  const pc = await w.evaluate(() => { window.__plTest.setModel({ projects: [], comps: [{ key: 'M1', kind: 'main', name: 'طريق أول', company: 'شركة الفرات للمقاولات العامة', contractNo: '', status: 'مستمر' }, { key: 'M2', kind: 'main', name: 'مكوّن للنخيل', company: 'النخيل', status: 'منجز' }, { key: 'M3', kind: 'main', name: 'مدمج', company: 'النخيل', status: 'مكون مدمج' }, { key: 'S1', kind: 's2', name: 'منفذ', company: 'شركة جديدة', status: 'مستمر' }, { key: 'D1', kind: 'main', name: 'جسـر ثالث.', company: 'شركة مكررة', contractNo: '77', status: 'مستمر', actPct: 84 }] });
    const D = AnbarCo.data(), g = n => D.find(c => c.k === AnbarReg.coKey(n)) || {}; return { f: [g('الفرات').projects.length, g('الفرات').nPl], n: [g('النخيل').projects.length, g('النخيل').nPl], j: [g('شركة جديدة').projects.length, g('شركة جديدة').nS2], d: (g('شركة مكررة').projects || []).length }; });
  ok('البرنامج: الشركات تشمل ملف التخطيط والمنافذ بلا تكرار (المرتبط لا يُكرر، والمكرر باسم قريب وشركة أخرى لا يُكرر، والمدمج لا يُعد)', JSON.stringify(pc) === JSON.stringify({ f: [2, 0], n: [2, 1], j: [1, 1], d: 0 }), JSON.stringify(pc));
  const xl = await w.evaluate(() => { const u = AnbarCo.book(); return u && u.length > 1000; });
  ok('البرنامج: تصدير قائمة الشركات Excel', xl);
  await app.close();
  for (const [s, n, d] of R) console.log(s, n, d ? '— ' + d : '');
  const f = R.filter(x => x[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
