// 2.37.0 «⟐ خريطة الترابط» و«شريط الترابط» للمدير فقط، ومركز المتابعة بخريطة المشاريع نفسها مع جولة وبطاقة صور: node test-linkmap.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const css = fs.readFileSync(path.join(__dirname, 'shell/linkmap.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
ok('linkmap.css: التنسيق كله للشاشة، والطباعة تخفي الشريط والخريطة فقط', /^\s*@media screen\{/.test(css) && !/@media print\{(?![^}]*display:none)/.test(css));
const run = async (prefs) => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'lkm-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const RG = mk('r'); const ST = ['مستمر', 'منجز', 'متوقف', 'مستمر']; const P = [];
  for (let i = 0; i < 4; i++) P.push({ fileNo: String(800 + i), name: 'مشروع مثال ' + i, contractor: 'شركة مثال', status: ST[i], orig: '1000000000', total: '1000000000', changeCost: i === 0 ? '1000' : '', actualPct: String(20 + i * 20), planPct: String(30 + i * 15), district: 'الرمادي', lat: String(33.40 + i * 0.01), lng: String(43.28 + i * 0.01) });
  const at = new Date(Date.now() - 3600e3).toISOString();
  const links = { 800: { co: { changeCost: 5000000, orders: 1, at } }, 801: { co: { changeCost: 0, orders: 0, at }, du: { ext: 0, at } } };
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: P, links, source: 'test', updated: new Date().toISOString() }));
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify(prefs)); const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48642', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(2500); return { app, pg }; };
(async () => {
  let { app, pg } = await run({});
  try {
    const a = await pg.evaluate(async () => { const t = document.querySelector('.tab[data-go="lk"]'); const r = await window.desktop.go('lk'); await new Promise(r => setTimeout(r, 300));
      return { tabHidden: !!t && t.hidden && getComputedStyle(t).display === 'none', went: r, pgHidden: document.getElementById('pg-lk').hidden }; });
    ok('موظف (بلا كلمة سر المدير): تبويب «خريطة الترابط» مخفي ولا تُفتح الصفحة حتى بطلب مباشر', a.tabHidden && a.went === false && a.pgHidden, JSON.stringify(a));
    await pg.evaluate(() => window.desktop.go('sit')); await sleep(1500);
    const b = await pg.evaluate(() => document.querySelectorAll('.lkbar').length); ok('وشريط الترابط لا يظهر للموظف', b === 0, String(b));
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors (موظف)', e.length === 0, e.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  ({ app, pg } = await run({ finAlways: true }));
  try {
    await pg.evaluate(() => window.desktop.go('sit')); await sleep(1800);
    const b = await pg.evaluate(() => { const x = document.querySelector('#pg-sit .lkbar'); return x ? x.innerText.replace(/\s+/g, ' ') : ''; });
    ok('حاسبة المدير: شريط الترابط أعلى الموقف العام بمصادره ووجهاته', /يتغذى من/.test(b) && /أوامر التغيير/.test(b) && /اختلاف/.test(b) && /يغذي: مشاريع IDMS · مركز المتابعة/.test(b), b);
    const t = await pg.evaluate(() => { const t = document.querySelector('.tab[data-go="lk"]'); return t && !t.hidden; }); ok('وتبويب «⟐ خريطة الترابط» ظاهر للمدير', t);
    await pg.evaluate(() => window.desktop.go('lk')); await sleep(1200);
    const m = await pg.evaluate(() => ({ shown: !document.getElementById('pg-lk').hidden, nodes: document.querySelectorAll('#pg-lk .lkn').length, edges: document.querySelectorAll('#pg-lk .lke').length,
      co: (document.querySelector('#pg-lk .lke[data-e="co"]') || {}).getAttribute && document.querySelector('#pg-lk .lke[data-e="co"]').getAttribute('style'),
      pan: document.getElementById('lkPan').innerText.replace(/\s+/g, ' ') }));
    ok('الصفحة تُفتح: 11 نظاماً (مع تقارير المقيم الشهرية) وخطوط الترابط بينها', m.shown && m.nodes === 11 && m.edges >= 10, JSON.stringify({ n: m.nodes, e: m.edges }));
    ok('خط أوامر التغيير ⇄ الموقف العام برتقالي (فيه اختلاف) ويعرض المشروع المختلف وسببه', /lk-warn/.test(m.co || '') && /أوامر التغيير ⇄ الموقف العام/.test(m.pan) && /800/.test(m.pan) && /كلفة أوامر التغيير/.test(m.pan), m.pan.slice(0, 300));
    ok('«آخر الحركات» من أوقات ملخصات الأنظمة الحقيقية', /آخر الحركات/.test(m.pan) && /المدد ← الموقف العام|أوامر التغيير ← الموقف العام/.test(m.pan), m.pan.slice(-300));
    await pg.evaluate(() => document.querySelector('#pg-lk .lke[data-e="cc"] .hit').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(300);
    const c2 = await pg.evaluate(() => document.getElementById('lkPan').innerText.replace(/\s+/g, ' ')); ok('الضغط على خط يفتح تفاصيله (الموقف العام ← مركز المتابعة)', /الموقف العام ← مركز المتابعة/.test(c2) && /4/.test(c2), c2.slice(0, 200));
    await pg.evaluate(() => window.desktop.go('cc')); await sleep(1500);
    const g0 = await pg.evaluate(() => ({ btn: !!document.getElementById('ccGm'), bar: !!document.querySelector('#pg-cc .lkbar'), svg: !!document.getElementById('ccMap') }));
    ok('مركز المتابعة: زر «🗺 خريطة Google» وشريط الترابط، ولوحة الأقضية باقية', g0.btn && g0.bar && g0.svg, JSON.stringify(g0));
    await pg.evaluate(() => document.getElementById('ccGm').click()); await sleep(2500);
    const g1 = await pg.evaluate(() => ({ vis: !document.getElementById('ccgmO').hidden, leaf: !!document.querySelector('#ccGmap.leaflet-container'), mk: document.querySelectorAll('#ccGmap .mkw').length, st: window.CCGmap.state() }));
    ok('تعمل خريطة المشاريع نفسها داخل مركز المتابعة بنقاط المشاريع (بلا مفتاح هنا: المحرك المدمج)', g1.vis && g1.leaf && g1.mk === 4 && g1.st.mounted, JSON.stringify(g1));
    const gb = await pg.evaluate(() => ({ lines: document.querySelectorAll('#ccGmap .leaflet-ccgB-pane canvas, #ccGmap .leaflet-ccgB-pane path').length, labels: [...document.querySelectorAll('#ccGmap .ccgdl span')].map(x => x.textContent).sort().join('،') }));
    ok('حدود المحافظة والأقضية السبعة والنواحي مرسومة فوق الخريطة مع أسماء الأقضية', gb.lines >= 1 && gb.labels.split('،').length === 7 && /الرمادي/.test(gb.labels), JSON.stringify(gb));
    // صورتان للمشروع 800 لاختبار البطاقة و«قبل / بعد»
    await pg.evaluate(async () => { const mkImg = c => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 40; const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 64, 40); return cv.toDataURL('image/jpeg', .8); };
      const n = []; for (const c of ['#c96', '#369']) { const r = await window.desktop.pph.save('800', mkImg(c)); if (r && r.name) n.push(r.name); await new Promise(r => setTimeout(r, 30)); }
      AnbarReg.setMeta('800', { photos: n.join(';') }); });
    await pg.evaluate(() => window.CCGmap.card('800')); await sleep(1500);
    const g2 = await pg.evaluate(() => { const c = document.getElementById('ccgmC'); return { vis: !c.hidden, txt: c.innerText.replace(/\s+/g, ' '), img: !!(c.querySelector('.gp>img') && c.querySelector('.gp>img').src.startsWith('data:image')), th: c.querySelectorAll('.gth img').length, ba: !!c.querySelector('[data-g="ba"]') }; });
    ok('بطاقة المشروع: الاسم والفعلي/المخطط والحالة والمصادر وصوره', g2.vis && /مشروع مثال 0/.test(g2.txt) && /20% \/ 30%/.test(g2.txt) && /المصادر/.test(g2.txt) && g2.img && g2.th === 2, JSON.stringify(g2).slice(0, 300));
    await sleep(1500); const z = await pg.evaluate(() => { const m = document.getElementById('ccGmap'); return m && m._leaflet_id ? null : 0; });
    const zz = await pg.evaluate(() => { const st = window.CCGmap.state(); return st; });
    const zoom = await pg.evaluate(() => { const s = document.querySelector('#ccGmap .leaflet-control-scale-line'); return s ? s.textContent : ''; });
    ok('الانتقال إلى المشروع يقرّب حتى مقياس 50 م تقريباً (درجة 18)', /^(20|30|50|100) m$/.test(zoom.trim()), zoom);
    await pg.evaluate(() => document.querySelector('#ccgmC [data-g="ba"]').click()); await sleep(200);
    const g3 = await pg.evaluate(() => { const b = document.querySelector('#ccgmC .gb'); return b && getComputedStyle(b).display === 'block' && b.querySelectorAll('img').length === 2; });
    ok('«⇆ قبل / بعد» يقارن أقدم صورة بأحدثها', g3);
    await pg.evaluate(() => window.CCGmap.card('801')); await sleep(600);
    const g4 = await pg.evaluate(() => document.querySelector('#ccgmC .gph') && document.querySelector('#ccgmC .gph').innerText); ok('مشروع بلا صور: رسمة هندسية وتنبيه بكيفية إضافة الصور', /لا صور لهذا المشروع/.test(g4 || ''), g4);
    await pg.evaluate(() => document.getElementById('ccGm').click()); await sleep(300);
    const g5 = await pg.evaluate(() => document.getElementById('ccgmO').hidden); ok('ضغطة ثانية تعيد لوحة الأقضية كما كانت', g5);
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors (مدير)', e.length === 0, e.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
