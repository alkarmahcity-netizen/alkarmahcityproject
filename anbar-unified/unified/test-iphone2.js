// صفحة الاطلاع (كبار الشخصيات): كما في الموقف العام — فترات التوقف، المتلكئة، والنسب والحالة المعتمدة من التقرير الشهري ونظام المدد (عرض فقط)
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm'), crypto = require('crypto');
const V = require('./viewer');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const key = crypto.randomBytes(16), b64u = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const jpg = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=', 'base64');
  const reg = { projectsAt: 1000, projects: [
    { fileNo: '501', name: 'مشروع متوقف حالياً', contractor: 'شركة أ', contractNo: '77', status: 'مستمر', orig: 2e9, actualPct: 40, planPct: 45, district: 'الرمادي', start: '2025-03-01', advRaised: 5e8, advPaid: 5e8,
      stops: [{ from: '2025-01-01', to: '2025-04-01', days: '', reason: 'قبل المباشرة' }, { from: '2026-11-10', to: '', reason: 'عدم توفر التخصيص', stopL: 'كتاب 12' }] },
    { fileNo: '502', name: 'مشروع متلكئ', contractor: 'شركة ب', status: 'مستمر', orig: 1e9, actualPct: 10, planPct: 60, district: 'هيت', advRaised: 3e8, advPaid: 3e8 },
    { fileNo: '503', name: 'مشروع متأخر بسبب الموقع', contractor: 'شركة ج', status: 'مستمر', orig: 1e9, actualPct: 10, planPct: 60, district: 'هيت', notes: 'عدم تسليم الموقع', advRaised: 0, advPaid: 0 },
    { fileNo: '504', name: 'مشروع نسبه من التقرير الشهري', contractor: 'شركة د', fund: 'منافذ حدودية', status: 'مستمر', orig: 1e9, actualPct: 20, planPct: 30, district: 'الرمادي' }],
    meta: { '504': { mrPctAt: 2000, mrAct: 55, mrPlan: 50, mrPctMonth: '11/2026' }, '503': {}, '501': { duAt: 500, duSt: 'متوقف' } }, engineers: [] };
  const pl = { app: 'anbar-planning', version: 1, records: [{ id: 'plan', model: { file: 'خطة.xlsx', projects: [
    { key: 'P1', name: 'مشروع تخطيطي للطرق', code: '2-5-1', ministry: 'وزارة الإعمار', plan: 'تنمية الأقاليم', cost: 3e9, approved: 2.5e9, spent: 1e9, actPct: 0.3, comps: ['M1', 'M2'] },
    { key: 'V1', name: 'منافذ حدودية', virtual: true, plan: 'منافذ حدودية', comps: ['S1'] }],
    comps: [{ key: 'M1', kind: 'main', name: 'مشروع متوقف حالياً', company: 'شركة أ', contractNo: '77', status: 'مستمر', actPct: 0.25, district: 'الرمادي', fund: 'تنمية الأقاليم', spent: 4e8 },
      { key: 'M2', kind: 'main', name: 'مكوّن غير مرتبط', company: 'شركة س', contractNo: '9', status: 'منجز', actPct: 1, district: 'هيت', fund: 'تنمية الأقاليم' },
      { key: 'S1', kind: 's2', name: 'منفذ القائم الحدودي', company: 'شركة ص', contractNo: '15', status: 'مستمر', district: 'القائم', fund: 'منافذ حدودية' }] } }] };
  const FILES = { MAINFILE00001: V.seal(key, Buffer.from(JSON.stringify({ app: 'anbar-viewer', v: 1, at: Date.parse('2026-11-23T12:00:00Z'), reg: JSON.stringify(reg), pl: JSON.stringify(pl), ad: null, ph: { 'x/pabc12345.jpg': { id: 'PHOTO0000001', h: 'a', fn: '501' } } }))), PHOTO0000001: V.seal(key, jpg) };
  const code = 'AV1.MAINFILE00001.' + b64u(key);
  require('child_process').execSync('node ' + JSON.stringify(path.join(__dirname, 'tools', 'iphone-pack.js')));   // الملف المحزوم هو الذي يُلصق في Apps Script
  const html = fs.readFileSync(path.join(__dirname, 'iphone', 'build', 'index.html'), 'utf8');
  let hits = 0;
  const srv = http.createServer((q, s) => { const u = new URL(q.url, 'http://x'); let m;
    if (u.pathname === '/intro.html') { s.writeHead(200, { 'Content-Type': 'text/plain' }); return s.end(fs.readFileSync(path.join(__dirname, 'iphone', 'build', 'intro.html'))); }
    if (u.pathname === '/') { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return s.end(html); }
    if ((m = u.pathname.match(/^\/dl\/(\w+)$/))) { hits++; if (!FILES[m[1]]) { s.writeHead(404); return s.end(); } s.writeHead(200); return s.end(FILES[m[1]]); }
    s.writeHead(404); s.end(); });
  await new Promise(r => srv.listen(48662, '127.0.0.1', r)); const B = 'http://127.0.0.1:48662/';
  const br = await chromium.launch(); const ctx = await br.newContext({ ...devices['iPhone 13'], deviceScaleFactor: process.env.UNI_TEST_SHOT ? 2 : 1 });
  await ctx.addInitScript(() => { window.VW_DEV_DL = '/dl/'; window.VW_DEV_INTRO = '/intro.html'; try { if (!sessionStorage.getItem('introTest')) localStorage.setItem('vw_intro_off', '1'); } catch (_) {} });
  await ctx.route(/cdnjs\.cloudflare\.com\/.*leaflet\.min\.(js|css)$/, r => { const js = /\.js$/.test(r.request().url()); const f = path.join(__dirname, 'shell', 'vendor', js ? 'leaflet.js' : 'leaflet.css');
    return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: js ? 'application/javascript' : 'text/css', body: fs.readFileSync(f) }) : r.fulfill({ status: 200, contentType: 'text/css', body: '' }); });
  const TILES = []; await ctx.route(/tile\.openstreetmap\.org|mt\d\.google\.com\/vt/, r => { TILES.push(r.request().url()); return r.fulfill({ status: 404, body: '' }); });
  const LIBS = process.env.UNI_TEST_LIBS || '';   // نسخ html2canvas و jsPDF (للاختبار فقط — في الهاتف تُحمَّل من cdnjs)
  await ctx.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/(html2canvas|jspdf)\//, r => { const u = r.request().url(), f = /html2canvas/.test(u) ? path.join(LIBS, 'html2canvas-1.4.1/package/dist/html2canvas.min.js') : path.join(LIBS, 'jspdf-2.5.1/package/dist/jspdf.umd.min.js');
    return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(B + '#' + code); await sleep(1500);
  const T = () => pg.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const row = fn => pg.evaluate(f => { const b = document.querySelector(`.it[data-fn="${f}"]`); return b ? b.innerText.replace(/\s+/g, ' ') : ''; }, fn);
  ok('list: «⏸ متوقف حالياً» on the project with an open stop period', /متوقف حالياً/.test(await row('501')) && !/متوقف حالياً/.test(await row('502')), await row('501'));
  ok('list: «⚠ متلكئ» by the situation rules (lag > 20%, paid = raised)', /متلكئ/.test(await row('502')) && !/متلكئ/.test(await row('503')) && !/متلكئ/.test(await row('501')), (await row('502')) + ' | ' + (await row('503')));
  const kp = await pg.evaluate(() => document.querySelector('.kp').innerText.replace(/\s+/g, ' '));
  ok('summary cards: stalled 1 and currently stopped 1', /المشاريع المتلكئة 1/.test(kp) && /متوقف حالياً \(سجل التوقفات\) 1/.test(kp), kp.slice(0, 400));
  ok('monthly-report percentages adopted by the department are shown (55%); a durations decision older than the situation file is not applied', /55%/.test(await row('504')) && /^.*مستمر/.test(await row('501')) && !/ متوقف ⏸/.test(await row('501')), (await row('504')) + ' | ' + (await row('501')));
  if (process.env.UNI_TEST_SHOT) await pg.screenshot({ path: path.join(process.env.UNI_TEST_SHOT, 'vip-list.png'), fullPage: true });
  await pg.selectOption('#fk', 'stop'); await sleep(400);
  ok('filter «⏸ متوقف حالياً»', await pg.evaluate(() => [...document.querySelectorAll('.it[data-fn]')].map(b => b.dataset.fn).join(',')) === '501');
  await pg.selectOption('#fk', 'tlk'); await sleep(400);
  ok('filter «⚠ المتلكئة»', await pg.evaluate(() => [...document.querySelectorAll('.it[data-fn]')].map(b => b.dataset.fn).join(',')) === '502');
  await pg.selectOption('#fk', ''); await sleep(400);
  await pg.click('.it[data-fn="501"]'); await sleep(700);
  const c1 = await pg.evaluate(() => document.getElementById('sh').innerText.replace(/\s+/g, ' '));
  if (process.env.UNI_TEST_SHOT) await pg.screenshot({ path: path.join(process.env.UNI_TEST_SHOT, 'vip-card-stops.png') });
  ok('card: «⏸ فترات التوقف» with each period, the ongoing box (20 days) and the reason/letter', /فترات التوقف/.test(c1) && /المشروع متوقف حالياً/.test(c1) && new RegExp(Math.round((new Date(new Date().toDateString()) - new Date(2026, 10, 10)) / 864e5) + ' يوماً حتى اليوم').test(c1) && /عدم توفر التخصيص/.test(c1) && /كتاب 12/.test(c1), c1.slice(0, 500));
  ok('card: a period that began before the commencement date (1/3/2025) counts from commencement — 31 days, as in the program and the Excel', /1\. 1\/1\/2025 ← 1\/4\/2025 31 يوماً/.test(c1), (c1.match(/1\. .{0,60}/) || [''])[0]);
  await pg.evaluate(() => { document.getElementById('sheet').hidden = true; }); await pg.click('.it[data-fn="502"]'); await sleep(700);
  const c2 = await pg.evaluate(() => document.getElementById('sh').innerText.replace(/\s+/g, ' '));
  if (process.env.UNI_TEST_SHOT) await pg.screenshot({ path: path.join(process.env.UNI_TEST_SHOT, 'vip-card-tlk.png') });
  ok('card: «⚠ مشروع متلكئ» box with the reason', /مشروع متلكئ/.test(c2) && /الانحراف 50%/.test(c2), c2.slice(0, 300));
  await pg.evaluate(() => { document.getElementById('sheet').hidden = true; }); await pg.click('.it[data-fn="503"]'); await sleep(700);
  const c3 = await pg.evaluate(() => document.getElementById('sh').innerText.replace(/\s+/g, ' '));
  ok('card: lag with an exclusion (site not handed over) — «لا يُعدّ متلكئاً»', /لا يُعدّ متلكئاً/.test(c3) && /عدم تسليم الموقع/.test(c3), c3.slice(0, 300));
  await pg.evaluate(() => { document.getElementById('sheet').hidden = true; }); await pg.click('.it[data-fn="504"]'); await sleep(700);
  const c4 = await pg.evaluate(() => document.getElementById('sh').innerText.replace(/\s+/g, ' '));
  ok('card: adopted percentages noted as from the resident monthly report', /معتمدة من التقرير الشهري/.test(c4) && /55%/.test(c4) && /11\/2026/.test(c4), c4.slice(0, 300));

  /* مشاريع التخطيط */
  await pg.evaluate(() => { document.getElementById('sheet').hidden = true; document.querySelector('nav button[data-v="pl"]').click(); }); await sleep(700);
  const pt = await T();
  ok('planning: summary cards (planning projects, components, «مكوّنات لجاننا» 1 of 4 situation projects, estimated / approved cost, spent)', /المشاريع التخطيطية 1/.test(pt) && /المكوّنات \(العقود\) 3/.test(pt) && /مكوّنات لجاننا 1/.test(pt) && /1 من 4 مشروعاً في الموقف/.test(pt) && /الكلفة المصادقة/.test(pt), pt.slice(0, 500));
  ok('planning: project row with code, ministry, approved cost and «1 من لجاننا»', /الترميز 2-5-1/.test(pt) && /وزارة الإعمار/.test(pt) && /1 من لجاننا/.test(pt), (pt.match(/مشروع تخطيطي للطرق.{0,200}/) || [''])[0]);
  const m1 = await pg.evaluate(() => { const b = document.querySelector('[data-plfn="501"]'); return b ? b.closest('.comp').textContent.replace(/\s+/g, ' ') : ''; });
  ok('planning: the linked component shows its file number and live situation values (status, 40%) with the stop days and company', /اضبارة 501/.test(m1) && /40%/.test(m1) && /متوقف — \d+ يوماً/.test(m1) && /شركة أ/.test(m1), m1);
  const ptx = await pg.evaluate(() => document.getElementById('main').textContent.replace(/\s+/g, ' '));
  ok('planning: unlinked component keeps the planning-file values and its company (was missing)', /مكوّن غير مرتبط/.test(ptx) && /شركة س/.test(ptx) && /100%/.test(ptx));
  await pg.check('#pours'); await sleep(500);
  ok('planning: «مكوّنات لجاننا فقط» filter', await pg.evaluate(() => document.querySelectorAll('.comp').length === 1 && !!document.querySelector('[data-plfn="501"]')));
  await pg.click('[data-plfn="501"]'); await sleep(600);
  ok('planning: tapping the file number opens the situation project card', await pg.evaluate(() => !document.getElementById('sheet').hidden && /اضبارة 501/.test(document.getElementById('sh').innerText)));
  await pg.evaluate(() => { document.getElementById('sheet').hidden = true; }); await pg.click('[data-plsec="s2"]'); await sleep(500);
  const s2 = await T();
  ok('planning: «المنافذ وإعادة الاستقرار» — file row + situation-only project, each once', /منفذ القائم الحدودي/.test(s2) && /الملف فقط/.test(s2) && /مشروع نسبه من التقرير الشهري/.test(s2) && /الموقف فقط/.test(s2) && /المنافذ وإعادة الاستقرار: 2/.test(s2), (s2.match(/المنافذ وإعادة الاستقرار: .{0,120}/) || [''])[0]);
  if (process.env.UNI_TEST_SHOT) { await pg.click('[data-plsec="main"]'); await pg.uncheck('#pours'); await sleep(400); await pg.evaluate(() => document.querySelectorAll('details.it').forEach(d => d.open = true)); await pg.screenshot({ path: path.join(process.env.UNI_TEST_SHOT, 'vip-plan.png'), fullPage: true }); }
  const wa = await pg.evaluate(() => decodeURIComponent((document.getElementById('shWa') || {}).href || ''));
  ok('no JavaScript errors', errs.length === 0, errs.join(' | ').slice(0, 300));
  await br.close(); srv.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
