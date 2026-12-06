// التبادل مع قسم العقود: مجلد مشترك يُكتب فيه سجل المشاريع (registry.json) ويُقرأ منه ملخص العقود (Contracts-Export.json)، ويُعرض في «المزامنة» ← «عقود قسم العقود»
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-')), mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'), RG = mk('r'), X = mk('تبادل'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ ad: null, co: null, du: null, in: null, fv: null }));
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: [{ fileNo: 125, name: 'تأهيل طريق (مثال)', contractNo: '12', year: 2026, actualPct: 0.4 }] }));
  fs.writeFileSync(path.join(X, 'Contracts-Export.json'), JSON.stringify({ app: 'anbar-contracts', kind: 'contracts-export', from: 'خادم قسم العقود', at: Date.now(), contracts: [
    { fileNo: '125', projectFileNo: '125', title: 'تأهيل طريق (مثال)', contractor: 'شركة الفرات (مثال)', contractNo: '12/2026', signDate: '2026-03-15', currentAmount: 2500000000, currentDuration: 365, completion: '2027-03-19', statusLabel: 'نافذ', perfExpiry: '2028-04-18' },
    { fileNo: '130', title: 'مدرسة (مثال)', contractor: 'البادية (مثال)', contractNo: '31/2026', statusLabel: 'بانتظار التوقيع' }] }));
  const app = await electron.launch({ executablePath: require(process.env.ELECTRON_MOD || 'electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48523', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_TEST_PICK_DIR: X, UNI_CTX_MS: '500' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(2500);
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.click('#bSync'); await sleep(300);
  await pg.evaluate(() => { document.getElementById('ctxBox').open = true; }); await pg.click('#ctxPick'); await sleep(200);
  ok('pick fills the folder', (await pg.inputValue('#ctxDir')) === X);
  await pg.click('#ctxSave'); await sleep(1200);
  const reg = path.join(X, 'registry.json');
  ok('the projects registry is written to the exchange folder', fs.existsSync(reg) && JSON.parse(fs.readFileSync(reg, 'utf8')).projects[0].fileNo === 125);
  ok('status shows the contracts summary', /2 عقداً/.test(await pg.textContent('#ctxStat')) && /خادم قسم العقود/.test(await pg.textContent('#ctxStat')), await pg.textContent('#ctxStat'));
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: [{ fileNo: 125, name: 'تأهيل طريق (مثال)', actualPct: 0.55 }] })); await sleep(1500);
  ok('a changed registry is copied again', JSON.parse(fs.readFileSync(reg, 'utf8')).projects[0].actualPct === 0.55);
  await pg.click('#ctxView'); await sleep(400);
  ok('contracts list opens', !(await pg.$eval('#ctxOv', e => e.hidden)) && (await pg.$$('#ctxBody tr')).length === 2);
  await pg.fill('#ctxQ', 'الفرات'); await sleep(100);
  const row = await pg.textContent('#ctxBody tr');
  ok('search and row content', (await pg.$$('#ctxBody tr')).length === 1 && /12\/2026/.test(row) && /2,500,000,000/.test(row) && /18\/4\/2028/.test(row) && /15\/3\/2026/.test(row), row);
  await pg.click('#ctxNo'); await pg.click('#syNo').catch(() => {}); await pg.evaluate(() => window.desktop.go('sit')); await sleep(1500);
  await pg.evaluate(() => window.SitOpen('125')); await sleep(800);
  const sec = await pg.evaluate(() => (document.getElementById('ctxSec') || {}).textContent || '');
  ok('project card shows the contract from the contracts department (d/m/y)', /العقد في قسم العقود/.test(sec) && /12\/2026/.test(sec) && /2,500,000,000/.test(sec) && /18\/4\/2028/.test(sec) && /نافذ/.test(sec), sec);
  if (process.argv[2]) await pg.screenshot({ path: path.join(process.argv[2], 'unified-ctx.png') });
  ok('no page errors', !errs.length, errs.join(' | '));
  await app.close();
  R.forEach(r => console.log(r[0], r[1], r[2] ? '— ' + r[2] : '')); const f = R.filter(r => r[0] === 'FAIL').length; console.log(f ? f + ' FAILED' : 'ALL PASS (' + R.length + ')'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
