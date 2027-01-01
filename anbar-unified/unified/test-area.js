// 2.41.0 — الرسم المساحي (منحنى الإنجاز الشهري) في الموقف العام وبطاقة المشروع وصفحة التقارير الشهرية — بيانات تجريبية
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'area-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'), RG = mk('r');
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ app: 'anbar-projects-shared', version: 1, projects: [{ fileNo: '900', name: 'انشاء مدرسة نموذجية (مثال)', contractor: 'شركة مثال أ', contractNo: '91', year: '2024', district: 'الرمادي', actualPct: 30, planPct: 40 }, { fileNo: '901', name: 'تأهيل شارع (مثال)', contractor: 'شركة مثال ب', contractNo: '15', year: '2025', district: 'هيت', actualPct: 20, planPct: 25 }], links: {}, meta: {} }));
  const A = (id, m, a, p, u = 1, x = {}) => Object.assign({ id, projectKey: 'c:91/2024', project: 'انشاء مدرسة نموذجية', company: 'شركة مثال أ', contractNo: '91 لسنة 2024', resident: 'مقيم مثال', month: m, actualPct: String(a), plannedPct: String(p), updated: u, srcUpdated: u }, x);
  const B = (id, m, a, p) => ({ id, projectKey: 'c:15/2025', project: 'تأهيل شارع', contractNo: '15/2025', resident: 'مقيم ب', month: m, actualPct: String(a), plannedPct: String(p), updated: 1, srcUpdated: 1 });
  fs.writeFileSync(path.join(DD, 'MonthlyReports-Data.json'), JSON.stringify({ app: 'anbar-monthly-reports', version: 1, records: [
    A('a1', '2026-06', 10, 12), A('a2', '2026-07', 18, 22), A('a3', '2026-08', 25, 33), A('a3b', '2026-08', 99, 99, 0), A('a4', '2026-09', 31, 44), A('a5', '2026-10', '٣٨', '٥٥'), A('a6', '2026-11', 70, 70, 9, { deleted: 5 }),
    B('b1', '2026-08', 5, 8), B('b2', '2026-09', 12, 18), B('b3', '2026-10', 20, 30)] }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48591', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await sleep(1500); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const h = await pg.evaluate(() => window.desktop.mrHist());
  ok('mrHist: one report per month (latest), Arabic digits read, deleted skipped, ascending', h['900'] && h['900'].length === 5 && h['900'][2].a === 25 && h['900'][4].a === 38 && h['900'][4].p === 55 && !h['900'].some(x => x.m === '2026-11') && h['901'].length === 3, JSON.stringify(h));
  const lib0 = await pg.evaluate(() => !!window.echarts);
  ok('ECharts is not loaded at startup (only on first chart)', !lib0);
  await pg.evaluate(() => window.desktop.go('sit')); await sleep(3500);
  const s = await pg.evaluate(() => { const c = document.getElementById('sitAreaC'); return { vis: !!c && !c.hidden, svg: !!(c && c.querySelector('#sitArea svg path')), lg: c ? c.querySelectorAll('.aalg button').length : 0, n: (document.getElementById('sitAreaN') || {}).textContent || '', lib: !!window.echarts }; });
  ok('situation: «منحنى الإنجاز الشهري» card shows a drawn chart with a 2-item legend', s.vis && s.svg && s.lg === 2 && s.lib, JSON.stringify(s));
  ok('situation: note counts projects and gives the last month average (Oct: actual (38+20)/2=29%)', /2 مشروع/.test(s.n) && /فعلي 29%/.test(s.n) && /مخطط 42\.5%/.test(s.n), s.n);
  const opt = await pg.evaluate(() => { const c = echarts.getInstanceByDom(document.getElementById('sitArea')).getOption(); return { x: c.xAxis[0].data, a: c.series[1].data, p: c.series[0].data, anim: c.animation }; });
  ok('situation: months Jun→Oct, averages per month (Aug actual (25+5)/2=15)', opt.x.length === 5 && opt.a[2] === 15 && opt.p[4] === 42.5, JSON.stringify(opt));
  // إعادة الرسم بالبيانات نفسها (مزامنة) لا تعيد التحريك
  await pg.evaluate(() => window.desktop.go('sit')); await pg.evaluate(() => { try { window.dispatchEvent(new Event('anbar-reg-changed')); } catch (_) {} }); await sleep(300);
  const again = await pg.evaluate(async () => { await AnbarArea.render(document.getElementById('sitArea'), { key: 'sit', labels: echarts.getInstanceByDom(document.getElementById('sitArea')).getOption().xAxis[0].data, max: 100, series: echarts.getInstanceByDom(document.getElementById('sitArea')).getOption().series.map(x => ({ name: x.name, data: x.data, color: '#1d4e89' })) }); return echarts.getInstanceByDom(document.getElementById('sitArea')).getOption().animation; });
  ok('same data re-rendered (e.g. after sync) → no re-animation (no flicker)', again === false, String(again));
  // بطاقة المشروع
  await pg.evaluate(() => window.SitOpen('900')); await sleep(2500);
  const d = await pg.evaluate(() => { const e = document.getElementById('prjArea'); return { svg: !!(e && e.querySelector('svg path')), h: e ? e.textContent.slice(0, 60) : '', x: e && e.querySelector('.aarea') ? echarts.getInstanceByDom(e.querySelector('.aarea')).getOption().xAxis[0].data.length : 0 }; });
  ok('project card: its own curve from its monthly reports (5 months)', d.svg && d.x === 5 && /منحنى الإنجاز/.test(d.h), JSON.stringify(d));
  // تقليل الحركة/إطفاء التحسينات: بلا تحريك
  const calm = await pg.evaluate(async () => { document.documentElement.setAttribute('data-polish', 'off'); const el = document.getElementById('sitArea'); await AnbarArea.render(el, { key: 'sit', labels: ['أ', 'ب'], max: 100, series: [{ name: 'x', data: [1, 2], color: '#1f8a5b' }] }); const a = echarts.getInstanceByDom(el).getOption().animation; document.documentElement.removeAttribute('data-polish'); return a; });
  ok('polish off → chart drawn without animation', calm === false, String(calm));
  // صفحة التقارير الشهرية
  await pg.evaluate(() => window.desktop.go('mr')); await sleep(3000);
  const V = c => app.evaluate(async (_, c) => global.__uni.views.mr.webContents.executeJavaScript(c), c);
  const m = JSON.parse(await V(`(async()=>{await new Promise(r=>setTimeout(r,1500));const c=document.getElementById('mrAreaC');return JSON.stringify({vis:!!c&&!c.hidden,svg:!!(c&&c.querySelector('svg path')),n:document.getElementById('mrAreaN').textContent})})()`));
  ok('monthly reports page: curve above the project grid (2 projects)', m.vis && m.svg && /2 مشروع/.test(m.n), JSON.stringify(m));
  const m1 = JSON.parse(await V(`(async()=>{const q=document.getElementById('q');q.value='تأهيل شارع';q.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,1200));const el=document.getElementById('mrArea');return JSON.stringify({n:document.getElementById('mrAreaN').textContent,x:echarts.getInstanceByDom(el).getOption().xAxis[0].data.length,s:echarts.getInstanceByDom(el).getOption().series.map(s=>s.name)})})()`));
  ok('search narrows to one project → its own curve (3 months, «الفعلي/المخطط»)', /تأهيل شارع/.test(m1.n) && m1.x === 3 && m1.s.includes('الفعلي'), JSON.stringify(m1));
  const m2 = JSON.parse(await V(`(async()=>{document.getElementById('vL').click();await new Promise(r=>setTimeout(r,600));const h=document.getElementById('mrAreaC').hidden;document.getElementById('vP').click();return JSON.stringify({h})})()`));
  ok('list view (by report) hides the curve', m2.h === true, JSON.stringify(m2));
  if (process.env.SHOT) { await V(`(()=>{const q=document.getElementById('q');q.value='';q.dispatchEvent(new Event('input'));return 1})()`); await sleep(2500);
    fs.writeFileSync(path.join(process.env.SHOT, 'mr.png'), Buffer.from(await app.evaluate(async () => (await global.__uni.views.mr.webContents.capturePage()).toPNG().toString('base64')), 'base64'));
    await pg.evaluate(() => window.desktop.go('sit')); await sleep(2500); await pg.evaluate(() => document.getElementById('sitAreaC').scrollIntoView({ block: 'center' })); await sleep(1800);
    fs.writeFileSync(path.join(process.env.SHOT, 'sit.png'), await pg.screenshot()); }
  ok('no JS errors in the shell', !errs.length, errs.join(' | '));
  await app.close();
  for (const [s1, n, d1] of R) console.log(s1, n, d1 ? '— ' + d1 : '');
  const f = R.filter(r => r[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
