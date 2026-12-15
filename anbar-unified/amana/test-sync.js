// مزامنة البرنامج المستقل مع حاسبة القسم (البرنامج الموحد): xvfb-run -a node test-sync.js
// خادم بمحرك البرنامج الموحد نفسه + البرنامج يأخذ إعدادات البرنامج الموحد تلقائياً عند أول تشغيل
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const createSync = require('./sync');
const T = path.join(os.tmpdir(), 'amana-sync-test'); fs.rmSync(T, { recursive: true, force: true });
const D = path.join(T, 'amana'), U = path.join(T, 'unified'); fs.mkdirSync(D, { recursive: true }); fs.mkdirSync(U, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const PORT = 48495, KEY = 'k-amana-test';
(async () => {
  /* «حاسبة القسم»: محرك مزامنة البرنامج الموحد بكل المجموعات */
  const uf = id => path.join(U, { am: 'AmanaProjects-Data', aml: 'AmanaLetters-Data' }[id] || id) + '.json';
  const srv = createSync({ dataDir: () => U, version: '2.21.2', readData: id => { try { return fs.readFileSync(uf(id), 'utf8'); } catch (_) { return null; } },
    writeData: (id, t) => fs.writeFileSync(uf(id), t), stamp: id => { try { const s = fs.statSync(uf(id)); return s.mtimeMs + ':' + s.size; } catch (_) { return ''; } },
    regFile: () => path.join(U, 'reg.json'), writeReg: t => fs.writeFileSync(path.join(U, 'reg.json'), t), acAvailable: () => false, acEval: async () => '{}', applied: () => {}, onState: () => {} });
  srv.init(); srv.setConfig({ mode: 'server', port: PORT, key: KEY, name: 'حاسبة القسم' });
  fs.writeFileSync(uf('am'), JSON.stringify({ records: [{ id: 'srv1', type: 'p', kind: 'p', year: 2026, orderNo: '9001', name: 'مشروع من حاسبة القسم', exec: [], recv: [], advances: [], updated: Date.now() - 1000 }] }));
  const ucfg = path.join(U, 'sync-config.json'); fs.writeFileSync(ucfg, JSON.stringify({ mode: 'server', key: KEY, port: PORT, name: 'القسم' }));
  await sleep(400);

  const env = { ...process.env, AMANA_DATA_DIR: D, AMANA_UNIFIED_CFG: ucfg };
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env });
  let pg = null; for (let i = 0; i < 40 && !pg; i++) { pg = app.windows().find(w => /shell\.html/.test(w.url())); if (!pg) await sleep(250); }
  await sleep(3500);
  const cfg = JSON.parse(fs.readFileSync(path.join(D, 'sync-config.json'), 'utf8'));
  ok('first run takes the unified program’s settings (department code, local address of the unified server)', cfg.mode === 'client' && cfg.key === KEY && cfg.server === '127.0.0.1:' + PORT, JSON.stringify({ ...cfg, key: '…' }));
  const am = c => app.evaluate(async (_, c) => global.__amana.views.am.webContents.executeJavaScript(c), c);
  for (let i = 0; i < 20 && !(await am(`P().some(p=>p.id==='srv1')`)); i++) await sleep(500);
  ok('a project on the department computer appears in the program (page reloads by itself)', await am(`P().some(p=>p.id==='srv1')`));
  await am(`(()=>{DB.records.push({id:'loc1',type:'p',kind:'p',year:2026,orderNo:'9002',name:'مشروع من حاسبة الأمانة',exec:[],recv:[],advances:[],updated:Date.now()});persist(true);return 1})()`);
  let got = false; for (let i = 0; i < 20 && !got; i++) { await sleep(500); try { got = JSON.parse(fs.readFileSync(uf('am'), 'utf8')).records.some(r => r.id === 'loc1'); } catch (_) {} }
  ok('a project saved in the program reaches the department computer right after saving', got);
  ok('top-bar sync indicator shows connected (green)', await pg.evaluate(() => getComputedStyle(document.getElementById('sdot')).backgroundColor === 'rgb(62, 196, 109)'));
  await pg.click('#sync'); let sw = null; for (let i = 0; i < 20 && !sw; i++) { sw = app.windows().find(w => /sync\.html/.test(w.url())); if (!sw) await sleep(250); }
  await sleep(800);
  ok('the sync window opens with the settings filled', !!sw && await sw.evaluate(() => document.querySelector('input[name=mode][value=client]').checked && document.getElementById('server').value.startsWith('127.0.0.1:')));
  ok('the sync window shows the last sync time', !!sw && await sw.evaluate(() => /آخر مزامنة/.test(document.getElementById('st').textContent)));
  if (sw) await sw.screenshot({ path: path.join(T, 'sync-window.png') });
  /* حذف في البرنامج ينتقل لحاسبة القسم */
  await am(`(()=>{DB.records=DB.records.filter(x=>x.id!=='loc1');DESK.tomb('loc1');persist(true);return 1})()`);
  let gone = false; for (let i = 0; i < 20 && !gone; i++) { await sleep(500); try { gone = !JSON.parse(fs.readFileSync(uf('am'), 'utf8')).records.some(r => r.id === 'loc1'); } catch (_) {} }
  ok('a deletion in the program reaches the department computer', gone);
  await app.close(); srv.stop && srv.stop();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
