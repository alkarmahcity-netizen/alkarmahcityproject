// 2.43.4: خريطة الترابط — «تقارير المقيم الشهرية ⇄ الموقف العام» (بيانات اصطناعية): node test-lkmr.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'lkmr-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const RG = mk('r'), DD = mk('d'); const P = [];
  for (let i = 0; i < 4; i++) P.push({ fileNo: String(700 + i), name: 'مشروع مثال ' + i, contractor: 'شركة مثال', status: 'مستمر', orig: '1000', total: '1000', actualPct: String(40 + i * 10), planPct: '70', district: 'الرمادي' });
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: P, links: {}, source: 'test', updated: new Date().toISOString() }));
  const d = new Date(), m0 = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), pd = new Date(d.getFullYear(), d.getMonth() - 1, 5), m1 = pd.getFullYear() + '-' + String(pd.getMonth() + 1).padStart(2, '0');
  fs.writeFileSync(path.join(DD, 'MonthlyReports-Data.json'), JSON.stringify({ app: 'anbar-monthly-reports', version: 1, records: [
    { id: 'a1', fileNo: '700', month: m1, actualPct: '30', plannedPct: '60', updated: 1 }, { id: 'a2', fileNo: '700', month: m0, actualPct: '40', plannedPct: '65', updated: 2 },   // مطابق للموقف (40)
    { id: 'b1', fileNo: '701', month: m0, actualPct: '58', plannedPct: '70', updated: 3 },   // الموقف 50 → اختلاف
    { id: 'c1', project: 'غير موجود', month: m0, actualPct: '10', updated: 4 }] }));
  fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify({ finAlways: true })); const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48644', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await sleep(2500);
  await pg.evaluate(() => window.desktop.go('sit')); await sleep(1800);
  let b = await pg.evaluate(() => { const x = document.querySelector('#pg-sit .lkbar'); return x ? x.innerText.replace(/\s+/g, ' ') : ''; });
  ok('situation link bar lists «تقارير المقيم الشهرية» as a source', /تقارير المقيم الشهرية/.test(b), b);
  await pg.evaluate(() => window.desktop.go('lk')); await sleep(1500);
  const m = await pg.evaluate(() => { const g = document.querySelector('#pg-lk .lke[data-e="mr"]'); const n = document.querySelector('#pg-lk .lkn[data-n="mr"]'); return { g: g ? g.textContent : null, n: n ? n.textContent : null, c: g ? g.getAttribute('style') : '' }; });
  ok('map has the node «تقارير المقيم الشهرية» and its link to the general situation', m.n && /تقارير المقيم الشهرية/.test(m.n) && m.g != null, JSON.stringify(m));
  ok('link label: 2 projects with reports, last report month, 1 difference', /2 مشروعاً/.test(m.g) && /آخر تقرير/.test(m.g) && /1 اختلاف/.test(m.g), m.g);
  const p = await pg.evaluate(async () => { document.querySelector('#pg-lk .lke[data-e="mr"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise(r => setTimeout(r, 300)); return document.getElementById('lkPan').innerText.replace(/\s+/g, ' '); });
  ok('panel lists the project whose report % differs from the situation (58% vs 50%)', /701/.test(p) && /58%/.test(p) && /50%/.test(p) && !/\b700\b.*الفعلي في تقرير/.test(p), p.slice(0, 400));
  ok('panel has «فتح التقارير الشهرية»', await pg.evaluate(() => !!document.querySelector('#lkPan [data-lkgo="mr"]')));
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await Promise.race([app.close(), sleep(15000)]); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
