// مزامنة ملف التخطيط (pl) بين حاسبة القسم وحاسبة لجنة بملف تخطيط حقيقي كبير: لا يظهر «غير متصل: pl: …»
// الاستعمال: UNI_TEST_PLAN_FILE=<ملف الخطة> xvfb-run -a node test-syncpl.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const PLAN = process.env.UNI_TEST_PLAN_FILE; if (!PLAN) { console.log('SKIP: UNI_TEST_PLAN_FILE not set'); process.exit(0); }
const PORT = 48791;
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'sypl-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const launch = (U, D, env = {}) => { fs.writeFileSync(path.join(D, 'auth.json'), JSON.stringify({ mr: null })); return electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: U, UNI_DATA_DIR: D, ANBAR_REG_DIR: mk('r' + Math.random()), UNI_AC_PORT: String(48800 + Math.floor(Math.random() * 40)), UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_TEST_PLAN_FILE: '', ...env } }); };
  const DS = mk('ds'), S = await launch(mk('us'), DS, { UNI_SYNC_PORT: String(PORT), UNI_TEST_PLAN_FILE: PLAN }), spg = await S.firstWindow(); await sleep(1500);
  await spg.evaluate(() => window.desktop.syncSet({ mode: 'server', key: 'k-pl', name: 'حاسبة القسم' })); await sleep(800);
  const imp = await spg.evaluate(() => window.desktop.plan.import()); ok('department PC imports the real planning file', imp && !imp.error, JSON.stringify(imp).slice(0, 200));
  const DC = mk('dc'), C = await launch(mk('uc'), DC, { UNI_SYNC_PORT: String(PORT), UNI_SYNC_FIXED: '127.0.0.1:' + PORT }), cpg = await C.firstWindow(); await sleep(1500);
  const states = []; await cpg.exposeFunction('__st', s => states.push(s)).catch(() => {});
  await cpg.evaluate(() => { window.desktop.onSync(s => window.__st && window.__st(JSON.stringify(s))); });
  await cpg.evaluate(() => window.desktop.syncSet({ mode: 'client', key: 'k-pl', server: '127.0.0.1:' + 48791, name: 'لجنة' }));
  let got = null; for (let i = 0; i < 60; i++) { await sleep(1000); try { const g = await cpg.evaluate(() => window.desktop.plan.get()); if (g && g.model && g.model.comps && g.model.comps.length) { got = g; break; } } catch (_) {} }
  ok('committee PC receives the planning file by sync', !!got, got ? got.model.comps.length + ' comps' : 'none');
  for (let i = 0; i < 3; i++) { try { await cpg.evaluate(() => window.desktop.syncNow()); } catch (_) {} await sleep(2500); }
  const errs = states.map(s => JSON.parse(s)).filter(s => s.ok === false).map(s => s.error);
  ok('no «غير متصل» during or after the planning sync', errs.length === 0, [...new Set(errs)].join(' | ').slice(0, 400));
  const last = states.length ? JSON.parse(states[states.length - 1]) : null; ok('last state: connected', last && last.ok !== false && !!last.last, last && JSON.stringify({ ok: last.ok, err: last.error }));
  /* عطل في مجموعة واحدة (ملف التخطيط تالف على حاسبة القسم): يبقى «متصل» مع تنبيه «تعذّرت مزامنة ملف التخطيط» لا «غير متصل» */
  await S.close(); const S2 = await launch(mk('us2'), DS, { UNI_SYNC_PORT: String(PORT), UNI_TEST_SYNC_FAIL: 'pl' }); await S2.firstWindow(); await sleep(2500); states.length = 0;
  for (let i = 0; i < 3; i++) { try { await cpg.evaluate(() => window.desktop.syncNow()); } catch (_) {} await sleep(2500); }
  const st2 = states.map(s => JSON.parse(s)), l2 = st2[st2.length - 1];
  ok('one dataset failing (planning): status stays «متصل» with a warning naming «ملف التخطيط»', st2.length && st2.every(s => s.ok !== false) && l2 && /ملف التخطيط/.test(l2.warn || ''), JSON.stringify(l2 && { ok: l2.ok, warn: l2.warn, err: l2.error }).slice(0, 300));
  const lbl = await cpg.evaluate(() => document.getElementById('bSync') && document.getElementById('bSync').title); ok('the sync button shows «متصل — تعذّرت مزامنة ملف التخطيط…»', /^متصل.*تعذّرت مزامنة ملف التخطيط/.test(lbl || ''), lbl);
  await S2.close(); const S3 = await launch(mk('us3'), DS, { UNI_SYNC_PORT: String(PORT) }); await S3.firstWindow(); await sleep(2500); states.length = 0;
  for (let i = 0; i < 2; i++) { try { await cpg.evaluate(() => window.desktop.syncNow()); } catch (_) {} await sleep(2500); }
  const l3 = states.length ? JSON.parse(states[states.length - 1]) : null; ok('after the fault is fixed the warning clears', l3 && l3.ok !== false && !l3.warn, JSON.stringify(l3 && { ok: l3.ok, warn: l3.warn }));
  /* انقطاع حقيقي (حاسبة القسم مغلقة) يبقى «غير متصل» */
  await S3.close(); states.length = 0;
  for (let i = 0; i < 3; i++) { try { await cpg.evaluate(() => window.desktop.syncNow()); } catch (_) {} await sleep(3000); }
  const l4 = states.length ? JSON.parse(states[states.length - 1]) : null; ok('real disconnection (department PC closed) still shows «غير متصل»', l4 && l4.ok === false, JSON.stringify(l4 && { ok: l4.ok, err: l4.error }).slice(0, 200));
  const logs = []; for (const D of [DS, DC]) { try { for (const f of fs.readdirSync(D)) if (/log/i.test(f)) logs.push(f + ': ' + fs.readFileSync(path.join(D, f), 'utf8').split('\n').filter(l => /pl|مزامنة/.test(l)).slice(-5).join(' / ')); } catch (_) {} }
  console.log('LOGS', logs.join('\n').slice(0, 1500));
  await C.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 400) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
