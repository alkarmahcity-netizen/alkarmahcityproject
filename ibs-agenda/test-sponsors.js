// اختبار الرعاة في البروشور: تحميل عدة شعارات دفعة واحدة، الأسماء والفئات، المعاينة والتصدير
// node test-sponsors.js <out> <cover.jpg> <logo1.png> <logo2.png> ...
const { _electron } = require('playwright'); const path = require('path'), fs = require('fs');
const OUT = process.argv[2], COVER = process.argv[3], LOGOS = process.argv.slice(4); const DATA = path.join(OUT, 'data');
(async () => {
  const app = await _electron.launch({ executablePath: process.env.PKG_BIN || require('electron'), args: process.env.PKG_BIN ? ['--no-sandbox'] : [__dirname, '--no-sandbox'], env: { ...process.env, IBS_DATA_DIR: DATA } });
  const errs = []; const w = await app.firstWindow(); w.on('pageerror', e => errs.push(e.message)); w.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await w.setViewportSize({ width: 1400, height: 860 });
  const setPick = files => app.evaluate(({ dialog }, a) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: a.files });
    dialog.showSaveDialog = async (_w, o) => ({ canceled: false, filePath: a.out + '/exp-' + o.defaultPath });
  }, { files, out: OUT });
  await w.waitForSelector('.pcard'); await w.click('.pcard:has-text("اليوم الأول")'); await w.waitForSelector('#tab-content .box');
  await w.click('.tabs button[data-tab=bro]'); await w.waitForSelector('#qrPrev');
  await setPick([COVER]); await w.click('#tab-bro button:has-text("اختيار صورة") >> nth=0'); await w.waitForTimeout(400);
  await w.fill('#tab-bro input.en >> nth=0', 'https://drive.google.com/drive/folders/1AbCdEf');
  await setPick(LOGOS); await w.click('#tab-bro button:has-text("دفعة واحدة")'); await w.waitForTimeout(600);
  console.log('sponsor editors', await w.$$eval('.sp-ed', x => x.length));
  const tiers = ['الراعي الماسي', 'الراعي الذهبي', 'الراعي الذهبي', 'الراعي الفضي', 'الراعي الفضي'];
  const ens = ['Diamond Sponsor', 'Gold Sponsor', 'Gold Sponsor', 'Silver Sponsor', 'Silver Sponsor'];
  for (let i = 0; i < LOGOS.length; i++) {
    await w.fill(`.sp-ed >> nth=${i} >> textarea.ar >> nth=1`, tiers[i % 5]);
    await w.fill(`.sp-ed >> nth=${i} >> textarea.en >> nth=1`, ens[i % 5]);
  }
  await w.click('#pvSeg button[data-pv=brochure]'); await w.waitForTimeout(1500);
  await w.locator('.sp-ed >> nth=0').scrollIntoViewIfNeeded();
  await w.screenshot({ path: path.join(OUT, 'ui-sponsors.png') });
  console.log('names prefilled:', await w.$$eval('.sp-ed textarea.en', t => t.filter((_, i) => i % 2 === 0).map(x => x.value).join(' | ')));
  console.log('preview sponsor logos', await w.frameLocator('#pv').locator('.cover .sp img').count());
  await w.click('#btnBro'); await w.waitForFunction(() => /تم الحفظ/.test(document.querySelector('#toast').textContent), null, { timeout: 60000 });
  await w.click('#langSeg button[data-lang=en]'); await w.waitForTimeout(500);
  await w.click('#btnBro'); await w.waitForTimeout(500); await w.waitForFunction(() => /EN/.test(document.querySelector('#toast').textContent), null, { timeout: 60000 });
  await w.click('#btnJson'); await w.waitForTimeout(800);
  const js = fs.readdirSync(OUT).filter(f => f.endsWith('.json'));
  const j = JSON.parse(fs.readFileSync(path.join(OUT, js[0]), 'utf8'));
  console.log('json embeds', Object.keys(j._images).length, 'images; sponsors', j.brochure.sponsors.length);
  console.log('files', fs.readdirSync(OUT).filter(f => f.startsWith('exp-')));
  console.log('errors', errs.length ? errs : 'none'); await app.close();
})().catch(e => { console.error(e); process.exit(1); });
