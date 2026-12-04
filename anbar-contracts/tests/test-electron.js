'use strict';
// تشغيل البرنامج الحقيقي (Electron) والتأكد من الحفظ في مجلد البيانات وسجل التدقيق والنسخة اليومية
// xvfb-run -a node tests/test-electron.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-e2e-'));
  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox'], env: Object.assign({}, process.env, { CT_DATA_DIR: dir, CT_TEST_SAVE_DIR: dir, CT_TEST_OPEN_FILE: path.join(dir, 'filled.xlsx') }) });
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
  // المخاطبات: كتاب لعقد من ملف العقد ← نافذة المخاطبات بترويسة قسم العقود ← الحفظ ← يظهر في تبويب العقد
  await win.click('nav [data-view=contracts]'); await win.click('tbody tr.click >> nth=0'); await win.waitForTimeout(150);
  await win.click('[data-act=tab][data-tab=lt]'); await win.waitForSelector('#ltList >> text=لا كتب لهذا العقد');
  const [lw] = await Promise.all([app.waitForEvent('window'), win.click('[data-act=ltNew][data-t=letter]')]);
  const lerr = []; lw.on('pageerror', e => lerr.push(e.message));
  await lw.waitForLoadState('domcontentloaded'); await lw.waitForTimeout(1500);
  assert.ok(await lw.evaluate(() => !!window.desktop && typeof window.__ctNewLetter === 'function'), 'واجهة المخاطبات');
  assert.ok(await lw.isVisible('text=قسم العقود'), 'الترويسة في واجهة المخاطبات');
  assert.ok(!(await lw.content()).includes('محافظة الأنبار / قسم الشؤون الهندسية'));
  const subj = await lw.evaluate(() => { const r = DB.records.find(x => x.id === curId); return r && { s: r.subject, b: r.body, ct: r.ctId }; });
  assert.ok(subj && subj.ct && subj.b.includes('العقد المرقم') && !subj.b.includes('<'), 'كتاب مربوط بالعقد: ' + JSON.stringify(subj));
  const lhAlt = await lw.evaluate(() => { const i = document.querySelector('img.lht'); return i && i.alt; });
  assert.ok(lhAlt && lhAlt.includes('قسم العقود'), 'صورة الترويسة في المعاينة: ' + lhAlt);
  if (process.argv[2]) await lw.screenshot({ path: path.join(process.argv[2], 'letters.png') });
  await lw.waitForTimeout(600);
  const L = JSON.parse(fs.readFileSync(path.join(dir, 'Letters-Data.json'), 'utf8'));
  assert.ok(L.records.some(r => r.ctId === subj.ct), 'حُفظ في Letters-Data.json');
  await lw.close(); await win.waitForTimeout(300);
  assert.strictEqual(await win.locator('#ltList tbody tr').count(), 1, 'الكتاب في تبويب المخاطبات');
  assert.deepStrictEqual(lerr, [], 'أخطاء المخاطبات: ' + lerr.join(' | '));
  // نموذج العقد: PDF بصفحات A4 عمودية بعدد صفحات المعاينة، وملف Word
  await win.click('[data-act=tab][data-tab=doc]'); await win.waitForSelector('.cd-page');
  const nPages = await win.locator('.cd-page').count();
  await win.click('[data-act=docPdf]'); await win.waitForTimeout(2500);
  const pdfF = fs.readdirSync(dir).find(f => /^عقد .*\.pdf$/.test(f)); assert.ok(pdfF, 'PDF العقد');
  const pdf = fs.readFileSync(path.join(dir, pdfF)), pdfPages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  assert.strictEqual(pdfPages, nPages, 'صفحات PDF = صفحات المعاينة (' + pdfPages + '/' + nPages + ')');
  const mb = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/.exec(pdf.toString('latin1')); assert.ok(mb && +mb[2] > +mb[1], 'عمودية: ' + (mb && mb[0]));
  if (process.argv[2]) fs.copyFileSync(path.join(dir, pdfF), path.join(process.argv[2], 'contract-sample.pdf'));
  await win.click('[data-act=docWord]'); await win.waitForTimeout(500);
  assert.ok(fs.readdirSync(dir).some(f => /^عقد .*\.docx$/.test(f)), 'Word العقد');
  // سجل الضمانات: حفظ القالب، تعديل مبلغ ضمان فيه، ثم استيراده
  await win.click('nav [data-view=guarantees]'); await win.click('[data-act=gTpl]'); await win.waitForTimeout(500);
  const tplF = fs.readdirSync(dir).find(f => /^سجل الضمانات .*\.xlsx$/.test(f)); assert.ok(tplF, 'قالب الضمانات');
  const tpl = fs.readFileSync(path.join(dir, tplF)), { readXlsx } = require('../xlsx-read');
  assert.strictEqual(readXlsx(tpl).sheets[0].rows.filter(r => r[0] && /\|./.test(r[0].v)).length, 3, 'ضمانات الأمثلة في القالب');
  const filled = path.join(dir, 'filled.xlsx'); fs.writeFileSync(filled, Buffer.from(tpl.toString('latin1').replace('<v>20000000</v>', '<v>30000000</v>'), 'latin1'));
  await win.click('[data-act=gImp]'); await win.waitForSelector('[data-act=gImpDo]');
  assert.ok(await win.isVisible('text=يتغير: مبلغ الضمان'), 'معاينة التحديث');
  await win.click('[data-act=gImpDo]'); await win.waitForTimeout(400);
  assert.ok(await win.isVisible('#main td:has-text("30,000,000")'), 'المبلغ المستورد في المحفظة');
  await app.close();
  assert.ok(fs.readdirSync(path.join(dir, 'backups')).some(f => f.startsWith('Contracts-Data_')), 'نسخة يومية عند الإغلاق');
  assert.ok(fs.readdirSync(path.join(dir, 'backups')).some(f => f.startsWith('Letters-Data_')), 'نسخة يومية للمخاطبات');
  assert.deepStrictEqual(errors, []);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('✓ Electron: التشغيل، الحفظ على القرص، سجل التدقيق، الإعدادات، النسخة اليومية، المخاطبات، نموذج العقد PDF وWord');
})().catch(e => { console.error(e); process.exit(1); });
