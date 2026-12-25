// 2.36.0 «تحسين الخطوط والبطاقات والرسوم» (shell/polish.css): مفعّل افتراضياً، للشاشة فقط، نسبة كل حالة في الرسوم، والإلغاء من الإعداد: node test-polish.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const css = fs.readFileSync(path.join(__dirname, 'shell/polish.css'), 'utf8');
{ const rest = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media (screen|print) ?\{(?:[^{}]|\{[^{}]*\})*\}/g, '').split('}').map(s => s.trim()).filter(Boolean);
  ok('polish.css: كل التنسيق داخل @media screen، وخارجه فقط قواعد الإخفاء عند الإلغاء (لا يمس الطباعة)', rest.length >= 1 && rest.every(r => /^html\[data-polish="off"\]/.test(r)), rest.join(' | ')); }
{ const ps = fs.readFileSync(path.join(__dirname, 'shell/polish-sys.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').trim();
  ok('polish-sys.css (داخل الأنظمة) كله داخل @media screen ويستثني الورق والمعاينات', /^@media screen \{[\s\S]*\}$/.test(ps) && /\.page,\.pg,\.doc,\.sheet,\.prev-col,\.pd/.test(ps)); }
ok('الواجهة تحمّل polish.css بعد ملفات المظاهر', /href="day\.css">\s*<link rel="stylesheet" href="polish\.css">/.test(fs.readFileSync(path.join(__dirname, 'shell/index.html'), 'utf8')));
const run = async (prefs) => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'pol-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const RG = mk('r'); const ST = ['مستمر', 'منجز', 'متوقف', 'مستمر']; const P = []; for (let i = 0; i < 4; i++) P.push({ fileNo: String(800 + i), name: 'مشروع مثال ' + i, contractor: 'شركة مثال', status: ST[i], orig: 1e9 });
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: P, source: 'test', updated: new Date().toISOString() }));
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify(prefs)); const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48641', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(2000); await pg.evaluate(() => window.desktop.go('sit')); await sleep(2500); return { app, pg }; };
(async () => {
  let { app, pg } = await run({});
  try {
    const a = await pg.evaluate(() => { const h = document.querySelector('#charts .hb'); const tr = h && h.querySelector('.tr'); return { ui: document.documentElement.getAttribute('data-ui'), attr: document.documentElement.getAttribute('data-polish'), font: getComputedStyle(document.body).fontFamily, trH: tr && getComputedStyle(tr).height, rows: [...document.querySelectorAll('#charts .card')].find(c => /حالة المشاريع/.test(c.textContent))?.innerText.replace(/\s+/g, ' ') }; });
    ok('حاسبة لم يُختر فيها مظهر تبدأ بـ«نهاري»، والتحسين مفعّل افتراضياً: خط Segoe UI وأشرطة الرسوم 14px', a.ui === 'day' && a.attr == null && /Segoe UI/.test(a.font) && a.trH === '14px', JSON.stringify(a));
    const c = await pg.evaluate(() => { const d = document.querySelector('#charts .pdonut'); return { segs: d ? d.querySelectorAll('circle.pcs').length : -1, tot: d && d.querySelector('.pdn').textContent, leg: d && d.innerText.replace(/\s+/g, ' '), emj: document.querySelectorAll('.emj svg').length, emjTxt: [...document.querySelectorAll('.emj')].every(x => x.textContent === x.dataset.e && getComputedStyle(x.querySelector('.emt')).fontSize === '0px') }; });
    ok('رسم دائري جديد لحالات المشاريع: جزء لكل حالة والعدد الكلي في وسطه', c.segs === 3 && c.tot === '4' && /مستمر 2 50%/.test(c.leg), JSON.stringify(c));
    ok('أيقونات مرسومة بدل الرموز التعبيرية، والرمز الأصلي باقٍ في النص (لا يتغير البحث والنسخ)', c.emj > 0 && c.emjTxt, JSON.stringify(c));
    await pg.evaluate(() => document.querySelector('#charts .pdonut button.pli').click()); await sleep(400);
    const f = await pg.evaluate(() => ({ fs: document.getElementById('fs').value, rows: document.querySelectorAll('#tbl tbody tr').length }));
    ok('الضغط على حالة في الرسم الدائري يفلتر جدول المشاريع', f.fs === 'مستمر' && f.rows === 2, JSON.stringify(f));
    await pg.evaluate(() => window.desktop.go('du')); await sleep(3500);
    const s = await app.evaluate(async () => global.__uni.views.du.webContents.executeJavaScript(`({emj:document.querySelectorAll('.emj svg').length,rad:getComputedStyle(document.querySelector('button')).borderRadius,inPage:document.querySelectorAll(':is(.page,.pg,.doc,.sheet,.pd) .emj').length})`));
    ok('داخل الأنظمة (المدد): أزرار بزوايا موحّدة وأيقونات مرسومة، ولا شيء داخل الورقة', s.emj > 0 && s.rad === '9px' && s.inPage === 0, JSON.stringify(s));
    ok('رسم «حالة المشاريع» يعرض نسبة كل حالة من المجموع', /مستمر 2 ?\(50%\)/.test(a.rows) && /منجز 1 ?\(25%\)/.test(a.rows), a.rows);
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  ({ app, pg } = await run({ polishOff: true }));
  try {
    const b = await pg.evaluate(() => { const tr = document.querySelector('#charts .hb .tr'), sm = document.querySelector('#charts .hb .n small'); return { attr: document.documentElement.getAttribute('data-polish'), font: getComputedStyle(document.body).fontFamily, trH: tr && getComputedStyle(tr).height, sm: sm && getComputedStyle(sm).display }; });
    ok('عند الإلغاء من «عرض»: يعود المظهر السابق كما هو (Tahoma، أشرطة 12px، بلا النسب)', b.attr === 'off' && /^Tahoma/.test(b.font) && b.trH === '12px' && b.sm === 'none', JSON.stringify(b));
    const b2 = await pg.evaluate(() => ({ donut: getComputedStyle(document.querySelector('#charts .pdonut')).display, svgShown: [...document.querySelectorAll('.emj svg')].filter(x => getComputedStyle(x).display !== 'none').length, emt: [...document.querySelectorAll('.emj .emt')].every(x => getComputedStyle(x).fontSize !== '0px') }));
    ok('وعند الإلغاء: تختفي الرسوم الجديدة وتعود الرموز التعبيرية الأصلية', b2.donut === 'none' && b2.svgShown === 0 && b2.emt, JSON.stringify(b2));
    await pg.evaluate(() => window.desktop.go('du')); await sleep(3500);
    const s2 = await app.evaluate(async () => global.__uni.views.du.webContents.executeJavaScript(`({attr:document.documentElement.getAttribute('data-polish'),rad:getComputedStyle(document.querySelector('button')).borderRadius})`));
    ok('وداخل الأنظمة يعود الشكل السابق', s2.attr === 'off' && s2.rad !== '9px', JSON.stringify(s2));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
