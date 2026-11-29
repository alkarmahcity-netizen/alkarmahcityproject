// ورقة «سجل التوقفات» في ملف الموقف: تُقرأ عند الاستيراد وتظهر فترات التوقف في بطاقة المشروع (والمتوقف حالياً في القائمة)
// الاستعمال: UNI_TEST_STOPS_FILE=<ملف موقف فيه ورقة سجل التوقفات> xvfb-run -a node test-stops.js   (ملف حقيقي — لا يُرفع)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const F = process.env.UNI_TEST_STOPS_FILE; if (!F || !fs.existsSync(F)) { console.log('SKIP: UNI_TEST_STOPS_FILE not set'); process.exit(0); }
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'stops-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48609', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('sit')); await sleep(1200);
  const b64 = fs.readFileSync(F).toString('base64');
  const imp = await pg.evaluate(async b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); const f = new File([u], 'موقف قضاء الكرمة.xlsm'); try { await window.AnbarReg.importFile(f, { replaceAll: true }); } catch (e) { return 'ERR ' + e.message; } const S = window.AnbarReg.state(); return { n: S.projects.length, s1: (S.projects.find(p => p.fileNo == '1411') || {}).stops, s2: (S.projects.find(p => p.fileNo == '1606') || {}).stops, noStopRowsAsProjects: !S.projects.some(p => /تأخر صرف السلفة/.test(JSON.stringify(p.more || {})) && !p.contractor) }; }, b64);
  ok('import reads «سجل التوقفات»: 2 periods for file 1411 (by file number), 1 ongoing for 1606 (by project name)', imp.s1 && imp.s1.length === 2 && imp.s1[0].from === '2024-09-01' && imp.s1[0].to === '2024-10-15' && imp.s2 && imp.s2.length === 1 && !imp.s2[0].to && /أمر تغيير/.test(imp.s2[0].reason), JSON.stringify(imp).slice(0, 400));
  ok('the stoppage sheet is not mistaken for a projects sheet', imp.noStopRowsAsProjects && imp.n > 10, String(imp.n));
  await pg.evaluate(() => { try { window.SitRender && window.SitRender(); } catch (_) {} }); await sleep(800);
  await pg.evaluate(() => window.SitOpen('1411')); await sleep(800);
  const c1 = await pg.evaluate(() => document.getElementById('drawer').textContent.replace(/\s+/g, ' '));
  ok('card 1411: «⏸ فترات التوقف» with both periods, reasons, letters, total 74 days', /فترات التوقف/.test(c1) && /1\/9\/2024/.test(c1) && /15\/10\/2024/.test(c1) && /الأحوال الجوية/.test(c1) && /125 في 1\/9\/2024/.test(c1) && /المجموع ٧٤|المجموع 74/.test(c1), (c1.match(/⏸ فترات التوقف.{0,300}/) || [''])[0]);
  await pg.evaluate(() => window.SitOpen('1606')); await sleep(800);
  const c2 = await pg.evaluate(() => document.getElementById('drawer').textContent.replace(/\s+/g, ' '));
  ok('card 1606: «المشروع متوقف حالياً» since 1/10/2026 with the reason; resume column «مستمر»', /المشروع متوقف حالياً/.test(c2) && /1\/10\/2026/.test(c2) && /مستمر/.test(c2), (c2.match(/المشروع متوقف حالياً.{0,120}/) || [''])[0]);
  const chip = await pg.evaluate(() => { const tr = document.querySelector('#tbl tr[data-fn="1606"]'); return tr ? /متوقف حالياً/.test(tr.textContent) : null; });
  ok('projects list: «⏸ متوقف حالياً» tag on 1606', chip === true, String(chip));
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 400) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
