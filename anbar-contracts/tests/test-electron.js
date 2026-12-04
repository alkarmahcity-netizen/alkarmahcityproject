'use strict';
// تشغيل البرنامج الحقيقي (Electron) والتأكد من الحفظ في مجلد البيانات وسجل التدقيق والنسخة اليومية
// xvfb-run -a node tests/test-electron.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-e2e-'));
  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox'], env: Object.assign({}, process.env, { CT_DATA_DIR: dir }) });
  const win = await app.firstWindow();
  const errors = []; win.on('pageerror', e => errors.push(e.message));
  win.on('dialog', d => d.accept());
  await win.waitForSelector('text=مركز المهل');
  assert.ok(await win.evaluate(() => !!window.ct), 'واجهة window.ct');
  await win.click('[data-act=demo]'); await win.waitForTimeout(300);
  const data = JSON.parse(fs.readFileSync(path.join(dir, 'Contracts-Data.json'), 'utf8'));
  assert.strictEqual(data.records.length, 4);
  assert.ok(fs.readFileSync(path.join(dir, 'audit.log'), 'utf8').includes('تحميل أمثلة تجريبية'));
  await win.click('nav [data-view=settings]'); await win.waitForSelector('#audit table');
  await win.click('[data-act=sSave]'); await win.waitForTimeout(200);
  assert.ok(fs.existsSync(path.join(dir, 'Contracts-Settings.json')));
  await app.close();
  assert.ok(fs.readdirSync(path.join(dir, 'backups')).some(f => f.startsWith('Contracts-Data_')), 'نسخة يومية عند الإغلاق');
  assert.deepStrictEqual(errors, []);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('✓ Electron: التشغيل، الحفظ على القرص، سجل التدقيق، الإعدادات، النسخة اليومية');
})().catch(e => { console.error(e); process.exit(1); });
