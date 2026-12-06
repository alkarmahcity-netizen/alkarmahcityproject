// أعداد المشاريع في صفحة كبار الشخصيات: الموقف + ملف التخطيط + المنافذ وإعادة الاستقرار (غير المرتبطة بالموقف)، بلا تكرار.
// (مأخوذ من test-vipco.js) (1) صفحة كبار الشخصيات — تبويب «🏢 الشركات»: البحث عن الشركة يُظهر مشاريعها، والمدير المفوض ورقم الهاتف إن حُمّلا، وإلا «لم يُحمَّل بعد».
// (2) البرنامج — الموقف العام ← «🏢 الشركات»: تجميع الأسماء، كتابة المدير والهاتف، الاستيراد من Excel، الحفظ في ملف الموقف (companies) مع بقاء المشاريع كما هي.
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), crypto = require('crypto');
const V = require('./viewer');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  /* ---------- (1) iPhone ---------- */
  const key = crypto.randomBytes(16), b64u = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const reg = { projectsAt: 1000, projects: [
    { fileNo: '601', name: 'طريق أول', contractor: 'شركة الفرات للمقاولات العامة', status: 'مستمر', orig: 2e9, actualPct: 40, district: 'الرمادي' },
    { fileNo: '602', name: 'مدرسة ثانية', contractor: 'الفرات للمقاولات', status: 'منجز', orig: 1e9, actualPct: 100, district: 'هيت' },
    { fileNo: '603', name: 'جسر ثالث', contractor: 'شركة النخيل', status: 'مستمر', orig: 5e8, actualPct: 10, district: 'حديثة' },
    { fileNo: '604', name: 'اعادة انشاء قاعة المؤتمرات سعة 1000 شخص في الرمادي', contractor: 'مكتب الهدى', status: 'منجز', orig: 5e8, actualPct: 100, district: 'الرمادي' }],
    meta: {}, engineers: [], companies: { 'فرات': { name: 'شركة الفرات للمقاولات العامة', manager: 'مدير تجريبي', phone: '07701234567', at: 5 } } };
  const PL = { app: 'anbar-planning', version: 1, records: [{ id: 'plan', model: { file: 'خطة.xlsx', projects: [{ key: 'P1', name: 'مشروع تخطيطي', comps: ['M1', 'M2', 'M3'] }, { key: 'V1', name: 'منافذ', virtual: true, comps: ['S1', 'S2'] }],
    comps: [{ key: 'M1', kind: 'main', name: 'طريق أول', company: 'شركة الفرات للمقاولات العامة', status: 'مستمر', district: 'الرمادي' },
      { key: 'M2', kind: 'main', name: 'مستشفى خارج الموقف', company: 'شركة س', status: 'مستمر', district: 'الرمادي' },
      { key: 'M3', kind: 'main', name: 'جزء مدمج', company: 'شركة س', status: 'مكون مدمج', district: 'هيت' },
      { key: 'H1', kind: 'main', name: 'إعادة انشاء قاعة مؤتمرات سعة 1000 شخص في الرمادي', company: 'ارض البهار', contractNo: '999', status: 'مستمر', actPct: 84, district: 'الرمادي' },
      { key: 'H2', kind: 'main', name: 'إعادة انشاء قاعة المؤتمرات سعة 2000 شخص في الرمادي', company: 'ارض البهار', status: 'مستمر', district: 'الرمادي' },
      { key: 'S1', kind: 's2', name: 'منفذ القائم', company: 'شركة ص', status: 'منجز', district: 'القائم' },
      { key: 'S2', kind: 's2', name: 'مجمع سكني لإعادة الاستقرار', company: 'شركة ص', status: 'متوقف', district: 'هيت' }] } }] };
  const FILES = { MAINF0000002: V.seal(key, Buffer.from(JSON.stringify({ app: 'anbar-viewer', v: 1, at: Date.now(), reg: JSON.stringify(reg), pl: JSON.stringify(PL), ad: null, ph: {} }))) };
  const code = 'AV1.MAINF0000002.' + b64u(key);
  require('child_process').execSync('node ' + JSON.stringify(path.join(__dirname, 'tools', 'iphone-pack.js')));
  const html = fs.readFileSync(path.join(__dirname, 'iphone', 'build', 'index.html'), 'utf8');
  const srv = http.createServer((q, s) => { const u = new URL(q.url, 'http://x'); let m;
    if (u.pathname === '/') { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return s.end(html); }
    if ((m = u.pathname.match(/^\/dl\/(\w+)$/)) && FILES[m[1]]) { s.writeHead(200); return s.end(FILES[m[1]]); }
    s.writeHead(404); s.end(); });
  await new Promise(r => srv.listen(48674, '127.0.0.1', r));
  const br = await chromium.launch(); const ctx = await br.newContext({ ...devices['iPhone 13'], deviceScaleFactor: process.env.UNI_TEST_SHOT ? 2 : 1 });
  await ctx.addInitScript(() => { window.VW_DEV_DL = '/dl/'; window.VW_DEV_INTRO = '/intro.html'; try { localStorage.setItem('vw_intro_off', '1'); } catch (_) {} });
  await ctx.route(/cdnjs\.cloudflare\.com|openstreetmap|google\.com/, r => r.fulfill({ status: 404, body: '' }));
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('http://127.0.0.1:48674/#' + code); await sleep(1500);
  const kp = await pg.evaluate(() => document.querySelector('.kp .k.wide').innerText.replace(/\s+/g, ' '));
  ok('العدد الكلي = الموقف 4 + التخطيط خارج الموقف 2 + المنافذ 2 = 8 (المرتبط بالموقف لا يُكرر — وقاعة 1000 المكررة باسم مختلف قليلاً وشركة أخرى لا تُكرر — وقاعة 2000 تبقى، والمدمج لا يُعد)', /إجمالي المشاريع 8/.test(kp) && /الموقف 4 · ملف التخطيط \(خارج الموقف\) 2 · المنافذ وإعادة الاستقرار \(خارج الموقف\) 2/.test(kp), kp);
  ok('الحالات تشمل مشاريع الملف (منجز 3، مستمر 4، متوقف 1) و«الخطة الحالية = 8 − 3 = 5»', /منجز 3/.test(kp) && /مستمر 4/.test(kp) && /متوقف 1/.test(kp) && /الكلي 8 − المنجز 3 = 5/.test(kp), kp);
  if (process.env.UNI_TEST_SHOT) await (await pg.$('.kp .k.wide')).screenshot({ path: require('path').join(process.env.UNI_TEST_SHOT, 'vip-count.png') });
  ok('قائمة الموقف كما هي (4 مشاريع في الموقف)', await pg.evaluate(() => document.querySelectorAll('.it[data-fn]').length === 4 && /4 مشروع في الموقف/.test(document.querySelector('.cnt').textContent)));
  await pg.selectOption('#fd', 'هيت'); await sleep(500);
  const kh = await pg.evaluate(() => document.querySelector('.kp .k.wide').innerText.replace(/\s+/g, ' '));
  ok('تصفية القضاء (هيت): الموقف 1 + المنافذ 1 = 2', /إجمالي المشاريع 2/.test(kh), kh);
  await pg.selectOption('#fd', ''); await sleep(400);
  await pg.click('nav button[data-v="cc"]'); await sleep(600);
  ok('مركز المتابعة: العدد 8 (الموقف 4 + التخطيط والمنافذ 4)', await pg.evaluate(() => /8 ?مشروع \(الموقف 4 \+ التخطيط والمنافذ 4\)/.test(document.getElementById('main').innerText.replace(/\s+/g, ' '))), await pg.evaluate(() => document.getElementById('main').innerText.replace(/\s+/g, ' ').slice(0, 200)));
  await pg.click('nav button[data-v="cmp"]'); await sleep(600);
  const co = await pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('details.co')].map(d => [d.querySelector('.t span').textContent.replace('🏢 ', ''), { n: d.querySelector('.t em').textContent, s: d.querySelector('summary').innerText.replace(/\s+/g, ' '), px: [...d.querySelectorAll('.ep')].map(e => e.textContent.replace(/\s+/g, ' ')) }])));
  const fr = co['شركة الفرات للمقاولات العامة'], ss = co['شركة س'], sp = co['شركة ص'];
  ok('الشركات: «الفرات» مشروعان من الموقف فقط (المكوّن M1 المرتبط بالاضبارة 601 لا يُكرر)', fr && fr.n === '2 مشروع' && !/ملف التخطيط/.test(fr.s), JSON.stringify(fr));
  ok('الشركات: «شركة س» من ملف التخطيط مشروع واحد (المدمج لا يُعد)', ss && ss.n === '1 مشروع' && /الموقف 0 · ملف التخطيط 1/.test(ss.s) && /مستشفى خارج الموقف/.test(ss.px.join()) && /📐 ملف التخطيط/.test(ss.px.join()), JSON.stringify(ss));
  ok('الشركات: «شركة ص» مشروعان من المنافذ وإعادة الاستقرار', sp && sp.n === '2 مشروع' && /المنافذ وإعادة الاستقرار 2/.test(sp.s) && /منفذ القائم/.test(sp.px.join()) && /مجمع سكني/.test(sp.px.join()), JSON.stringify(sp));
  const src = await pg.evaluate(() => document.querySelector('.cosrc').innerText.replace(/\s+/g, ' '));
  ok('سطر المصادر: 7 مكوّنات، 2 مرتبط (منها قاعة 1000 بالاسم)، 4 أُضيفت، 1 مدمج، وإصدار الصفحة', /ملف التخطيط 7 مكوّن/.test(src) && /2 مرتبط بالموقف/.test(src) && /4 خارج الموقف أُضيف لشركاته/.test(src) && /1 مقسّم\/مدمج/.test(src) && /إصدار الصفحة 2\.19\.52/.test(src), src);
  const ab = co2 => co2;
  const bh = await pg.evaluate(() => { const d = [...document.querySelectorAll('details.co')].find(x => /ارض البهار/.test(x.querySelector('.t span').textContent)); return d ? [...d.querySelectorAll('.ep')].map(e => e.textContent.replace(/\s+/g, ' ')) : null; });
  ok('شركة «ارض البهار»: قاعة 2000 فقط من الملف — قاعة 1000 (84%) لا تظهر مكررة لأنها مشروع الموقف 604 (100%)', bh && bh.length === 1 && /2000/.test(bh[0]) && !bh.some(x => /84%/.test(x)), JSON.stringify(bh));
  await pg.fill('#coq', 'مستشفى خارج'); await sleep(700);
  ok('البحث باسم المشروع يُظهر شركته (من ملف التخطيط)', await pg.evaluate(() => { const d = [...document.querySelectorAll('details.co')]; return d.length === 1 && /شركة س/.test(d[0].querySelector('.t span').textContent); }));
  await pg.fill('#coq', 'شركة ص'); await sleep(700);
  ok('البحث عن شركة لها مشاريع في الملف فقط', await pg.evaluate(() => document.querySelectorAll('details.co').length === 1 && document.querySelectorAll('details.co[open] .ep').length === 2));
  if (process.env.UNI_TEST_SHOT) await pg.screenshot({ path: require('path').join(process.env.UNI_TEST_SHOT, 'vip-co-plan.png') });
  ok('بلا أخطاء في الصفحة', errs.length === 0, errs.join(' | '));
  await br.close(); srv.close();
  for (const [s, n, d] of R) console.log(s, n, d ? '— ' + d : '');
  const f = R.filter(x => x[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
