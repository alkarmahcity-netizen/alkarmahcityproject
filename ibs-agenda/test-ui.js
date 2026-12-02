// اختبار الواجهة: يشغّل البرنامج فعلياً (Electron) ويمرّ على اللوحة والمحرر والتصدير
const { _electron } = require('playwright');
const path = require('path'), fs = require('fs');
const OUT = process.argv[2]; const DATA = path.join(OUT, 'data');
(async () => {
  const app = await _electron.launch({ executablePath: process.env.PKG_BIN || require('electron'), args: process.env.PKG_BIN ? ['--no-sandbox'] : [__dirname, '--no-sandbox'], env: { ...process.env, IBS_DATA_DIR: DATA } });
  const errs = []; 
  const w = await app.firstWindow(); w.on('pageerror', e => errs.push(e.message)); w.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await w.setViewportSize({ width: 1400, height: 860 });
  await w.waitForSelector('.pcard'); await w.waitForTimeout(500);
  await w.screenshot({ path: path.join(OUT, 'ui-board.png') });
  console.log('cards', await w.$$eval('.pcard', x => x.length));
  await w.click('.pcard:has-text("اليوم الأول")'); await w.waitForSelector('#tab-content .box'); await w.waitForTimeout(1200);
  await w.screenshot({ path: path.join(OUT, 'ui-editor.png') });
  // افتح جلسة وعدّل اسماً
  await w.click('.sec-box >> nth=1 >> .bh'); await w.waitForTimeout(200);
  await w.click('.sec-box >> nth=1 >> .blk >> nth=0 >> .bh'); await w.waitForTimeout(300);
  const t = w.locator('.sec-box >> nth=1 >> .blk >> nth=0 >> .ent >> nth=0 >> textarea.ar >> nth=0');
  await t.fill('معالي المهندس اسم تجريبي'); await w.waitForTimeout(1200);
  await w.screenshot({ path: path.join(OUT, 'ui-editor2.png') });
  const pvHas = await w.frameLocator('#pv').locator('text=اسم تجريبي').count(); console.log('preview updated', pvHas);
  // تبويب الخطوط
  await w.click('.tabs button[data-tab=style]'); await w.waitForTimeout(300);
  await w.selectOption('#tab-style select >> nth=0', 'Cairo'); 
  await w.click('#tab-style .scale-row button >> nth=1'); await w.click('#tab-style .scale-row button >> nth=1'); await w.waitForTimeout(900);
  await w.screenshot({ path: path.join(OUT, 'ui-style.png') });
  // اللغة الإنكليزية
  await w.click('#langSeg button[data-lang=en]'); await w.waitForTimeout(800);
  await w.screenshot({ path: path.join(OUT, 'ui-en.png') });
  // التصدير: نستبدل نافذة الحفظ بمسار ثابت
  await app.evaluate(({ dialog }, out) => { dialog.showSaveDialog = async (_w, o) => ({ canceled: false, filePath: out + '/exp-' + o.defaultPath }); }, OUT);
  await w.click('#btnPdf'); await w.waitForTimeout(8000); console.log('toast', await w.textContent('#toast'));
  await w.click('#btnDocx'); await w.waitForTimeout(3000);
  await w.click('#langSeg button[data-lang=ar]'); await w.waitForTimeout(500); await w.click('#btnPdf'); await w.waitForTimeout(6000);
  await w.waitForTimeout(1200);
  console.log('files', fs.readdirSync(OUT).filter(f => f.startsWith('exp-')));
  console.log('saved json has edit', fs.readdirSync(path.join(DATA, 'projects')).some(f => fs.readFileSync(path.join(DATA, 'projects', f), 'utf8').includes('اسم تجريبي')));
  console.log('errors', errs);
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
