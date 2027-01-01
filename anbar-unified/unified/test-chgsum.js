// 2.42.0 — «ما تغيّر منذ آخر دخول» في الموقف العام: للمدير فقط، يقارن بآخر جلسة على هذه الحاسبة، «✓ اطّلعت» يصفّر، لا يُطبع — بيانات تجريبية
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'chg-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
const U = mk('u'), RG = mk('r');
const reg = (st, paid, act) => fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: st.map((s, i) => ({ fileNo: String(700 + i), name: 'مشروع مثال ' + i, contractor: 'شركة مثال', status: s, actualPct: String(act && act[i] != null ? act[i] : 20 + i * 10), planPct: '50', advPaid: String(paid[i] || 0), district: 'الرمادي' })), links: {}, source: 'test', updated: new Date().toISOString() }));
const run = async (prefs) => { const DD = mk('d' + Math.random()); fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify(prefs)); const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: U, UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48595', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.waitForLoadState('domcontentloaded'); await sleep(2200); await pg.evaluate(() => window.desktop.go('sit')); await sleep(2000); return { app, pg, errs }; };
const card = pg => pg.evaluate(() => { const h = document.getElementById('sitChg'); if (!h || h.hidden) return null; return { txt: h.textContent.replace(/\s+/g, ' '), rows: [...h.querySelectorAll('.chgr')].map(r => ({ l: r.querySelector('.chgm').firstChild.textContent.trim(), v: r.querySelector('.chgv').textContent, d: r.querySelector('.chgd').textContent, c: r.querySelector('.chgd').className.split(' ')[1], s: r.querySelector('small').textContent })) }; });
(async () => {
  reg(['مستمر', 'مستمر', 'متوقف', 'مستمر', 'منجز'], [100e6, 0, 0, 0, 0]);
  let { app, pg, errs } = await run({ finAlways: true });
  const c1 = await card(pg);
  ok('manager, first session ever: nothing to compare yet → no card', c1 === null, JSON.stringify(c1));
  await app.close();
  // بين الجلستين: مشروع أُنجز، ومشروع استؤنف (خرج من المتوقف)، ومشروع توقف، وصُرفت سلفة
  reg(['منجز', 'مستمر', 'مستمر', 'متوقف', 'منجز'], [100e6, 250e6, 0, 0, 0], [null, 45]);
  ({ app, pg, errs } = await run({ finAlways: true }));
  const c2 = await card(pg), row = l => c2 && c2.rows.find(r => r.l === l);
  ok('manager, next session: «منذ آخر دخول» card shows 6 rows', c2 && c2.rows.length === 6 && /منذ آخر دخول/.test(c2.txt), JSON.stringify(c2 && c2.rows.map(r => r.l)));
  ok('done: 2 (+1, green) and names the project that entered', row('مشاريع منجزة') && row('مشاريع منجزة').v === '2' && row('مشاريع منجزة').d === '+1' && row('مشاريع منجزة').c === 'good' && /دخل: مشروع مثال 0/.test(row('مشاريع منجزة').s), JSON.stringify(row('مشاريع منجزة')));
  ok('stopped: count unchanged (1) but shows who entered and who left, neutral colour', row('مشاريع متوقفة') && row('مشاريع متوقفة').d === '0' && row('مشاريع متوقفة').c === 'neu' && /دخل: مشروع مثال 3/.test(row('مشاريع متوقفة').s) && /خرج: مشروع مثال 2/.test(row('مشاريع متوقفة').s), JSON.stringify(row('مشاريع متوقفة')));
  ok('2.43.2: no overall «متوسط الإنجاز» — per-project progress changes instead, naming the project with its own change', !row('متوسط الإنجاز') && row('تغيّر نسب الإنجاز') && row('تغيّر نسب الإنجاز').v === '1' && /مشروع مثال 1 \+15%/.test(row('تغيّر نسب الإنجاز').s), JSON.stringify(row('تغيّر نسب الإنجاز')));
  { const kp = await pg.evaluate(() => { const k = document.querySelector('[data-kfx=lag]'); const t = document.getElementById('kpis').textContent; if (k) k.click(); return { has: !!k, n: k && k.querySelector('b').textContent, avg: /متوسط الانجاز الفعلي/.test(t) }; }); await sleep(500);
    const fx = await pg.evaluate(() => document.getElementById('fx').value);
    ok('2.43.2: KPI «الفعلي أقل من المخطط» replaces the average; clicking it filters the table per project', kp.has && kp.n === '3' && !kp.avg && fx === 'lag', JSON.stringify(kp) + ' fx=' + fx);
    await pg.evaluate(() => { const f = document.getElementById('fx'); f.value = ''; f.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(300); }
  ok('paid advances: +250 million (neutral)', row('السلف المصروفة') && /\+250 ?مليون/.test(row('السلف المصروفة').d) && row('السلف المصروفة').c === 'neu', JSON.stringify(row('السلف المصروفة')));
  if (process.env.SHOT) { await pg.evaluate(() => document.getElementById('sitChg').scrollIntoView({ block: 'center' })); await sleep(500); const b = await pg.evaluate(() => { const r = document.getElementById('sitChg').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }); fs.writeFileSync(process.env.SHOT, await pg.screenshot({ clip: b })); }
  // إعادة الرسم (مزامنة) لا تغيّر الأساس ولا تعيد بناء البطاقة
  const same = await pg.evaluate(async () => { const h = document.getElementById('sitChg'), n = h.firstElementChild; window.desktop.go('sit'); await new Promise(r => setTimeout(r, 600)); return h.firstElementChild === n; });
  const c3 = await card(pg);
  ok('re-render (e.g. sync) keeps the same baseline and does not rebuild the card (no flicker)', same && c3 && c3.txt === c2.txt);
  const lnk = await pg.evaluate(async () => { document.querySelector('#sitChg [data-chgfn="700"]').click(); await new Promise(r => setTimeout(r, 900)); const d = document.getElementById('drawer'); return !!d && !d.hidden && /مشروع مثال 0/.test(d.textContent); });
  ok('clicking a project name opens its card', lnk);
  await pg.evaluate(() => { const d = document.querySelector('#drawer .x, #drawer [data-close]'); d && d.click(); document.querySelector('#sitChg [data-chgok]').click(); }); await sleep(400);
  const c4 = await card(pg);
  ok('«✓ اطّلعت» → current becomes the baseline: all zero, «لا تغيير»', c4 && c4.rows.every(r => /^[0−+]?0?$|^0%$|^\+?0$/.test(r.d) || r.d === '0') && /لا تغيير/.test(c4.txt), JSON.stringify(c4 && c4.rows.map(r => r.d)));
  const pr = await pg.evaluate(() => [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.media && /print/.test(r.media.mediaText) && /#sitChg/.test(r.cssText)); } catch (_) { return false; } }));
  ok('not printed', pr);
  ok('no JS errors (manager)', !errs.length, errs.join(' | '));
  await app.close();
  ({ app, pg, errs } = await run({}));
  const c5 = await card(pg);
  ok('employee (no manager password): no card at all', c5 === null && !(await pg.evaluate(() => !!document.getElementById('sitChg'))), JSON.stringify(c5));
  await app.close();
  for (const [s, n, x] of R) console.log(s, n, x ? '— ' + x : '');
  const f = R.filter(x => x[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
