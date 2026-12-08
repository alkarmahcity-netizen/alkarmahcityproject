// صفحة الاطلاع (كبار الشخصيات): فلتر «كل القطاعات» كما في الموقف العام (من عمود الجهة المستفيدة، بنفس تصنيف البرنامج)
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const V = require('./viewer');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const key = crypto.randomBytes(16), b64u = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const pj = (fileNo, sector, district) => ({ fileNo, name: 'مشروع ' + fileNo, contractor: 'شركة ' + fileNo, status: 'مستمر', orig: 1e9, actualPct: 30, planPct: 30, district, sector });
  const reg = { projectsAt: 1000, projects: [pj('601', 'مديرية تربية الانبار', 'الرمادي'), pj('602', 'مديرية التربية', 'هيت'), pj('603', 'دائرة صحة الانبار', 'الرمادي'),
    pj('604', 'مديرية ماء الانبار', 'الفلوجة'), pj('605', 'مديرية اتصالات الانبار', 'الفلوجة'), pj('606', '', 'الرمادي')], meta: {}, engineers: [] };
  const pl = { app: 'anbar-planning', version: 1, records: [{ id: 'plan', model: { file: 'خطة.xlsx', projects: [{ key: 'P1', name: 'مشروع تخطيطي', comps: ['M1'] }],
    comps: [{ key: 'M1', kind: 'main', name: 'مكوّن خارج الموقف', company: 'شركة س', contractNo: '9', status: 'مستمر', district: 'هيت', fund: 'تنمية الأقاليم' }] } }] };
  const FILES = { MAINFILE00001: V.seal(key, Buffer.from(JSON.stringify({ app: 'anbar-viewer', v: 1, at: Date.parse('2026-12-01T12:00:00Z'), reg: JSON.stringify(reg), pl: JSON.stringify(pl), ad: null, ph: {} }))) };
  const code = 'AV1.MAINFILE00001.' + b64u(key);
  require('child_process').execSync('node ' + JSON.stringify(path.join(__dirname, 'tools', 'iphone-pack.js')));
  const html = fs.readFileSync(path.join(__dirname, 'iphone', 'build', 'index.html'), 'utf8');
  const srv = http.createServer((q, s) => { const u = new URL(q.url, 'http://x'); let m;
    if (u.pathname === '/') { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return s.end(html); }
    if ((m = u.pathname.match(/^\/dl\/(\w+)$/)) && FILES[m[1]]) { s.writeHead(200); return s.end(FILES[m[1]]); }
    s.writeHead(404); s.end(); });
  await new Promise(r => srv.listen(48663, '127.0.0.1', r));
  const br = await chromium.launch(); const ctx = await br.newContext({ ...devices['iPhone 13'], deviceScaleFactor: process.env.UNI_TEST_SHOT ? 2 : 1 });
  await ctx.addInitScript(() => { window.VW_DEV_DL = '/dl/'; try { localStorage.setItem('vw_intro_off', '1'); } catch (_) {} });
  await ctx.route(/cdnjs\.cloudflare\.com|openstreetmap|google\.com\/vt/, r => r.fulfill({ status: 404, body: '' }));
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('http://127.0.0.1:48663/#' + code); await sleep(1500);
  const opts = await pg.evaluate(() => { const s = document.getElementById('fz'); return s ? [...s.options].map(o => o.textContent) : null; });
  ok('قائمة «كل القطاعات» موجودة بقطاعات الموقف العام (بلا «غير محدد»)', opts && opts[0] === 'كل القطاعات' && opts.includes('التربية (2)') && opts.includes('الصحة (1)') && opts.includes('الماء (1)') && opts.includes('مديرية اتصالات الانبار (1)') && !opts.some(o => /غير محدد/.test(o)), JSON.stringify(opts));
  const ids = () => pg.evaluate(() => [...document.querySelectorAll('.it[data-fn]')].map(b => b.dataset.fn).sort().join(','));
  await pg.selectOption('#fz', 'التربية'); await sleep(400);
  ok('اختيار «التربية» يعرض مشروعي التربية فقط (تربية الانبار + التربية)', await ids() === '601,602', await ids());
  const cnt = await pg.evaluate(() => document.querySelector('.cnt').textContent);
  ok('العداد والبطاقات تتبع القطاع (خارج الموقف لا يُحسب)', /^2 مشروع/.test(cnt) && await pg.evaluate(() => /إجمالي المشاريع\s*2|مشروع في الموقف\s*2/.test(document.querySelector('.kp').innerText)), cnt + ' | ' + (await pg.evaluate(() => document.querySelector('.kp').innerText.slice(0, 80))));
  await pg.selectOption('#fd', 'الرمادي'); await sleep(400);
  ok('القطاع مع القضاء معاً', await ids() === '601', await ids());
  ok('بقي القطاع مختاراً بعد تغيير القضاء', await pg.evaluate(() => document.getElementById('fz').value) === 'التربية');
  if (process.env.UNI_TEST_SHOT) await pg.screenshot({ path: path.join(process.env.UNI_TEST_SHOT, 'vip-sector.png') });
  await pg.selectOption('#fd', ''); await pg.selectOption('#fz', 'مديرية اتصالات الانبار'); await sleep(400);
  ok('جهة غير مصنّفة تظهر باسمها كما في البرنامج', await ids() === '605', await ids());
  await pg.selectOption('#fz', ''); await sleep(400);
  ok('«كل القطاعات» يعيد كل المشاريع', await ids() === '601,602,603,604,605,606', await ids());
  ok('no page errors', errs.length === 0, errs.join(' | '));
  await br.close(); srv.close();
  R.forEach(x => console.log(x[0], x[1], x[0] === 'FAIL' ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
