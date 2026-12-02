// اختبار مزايا المؤتمرات العالمية: المسارات والألوان، البرنامج في لمحة، صفحة الرعاة، QR لكل جلسة، التصاميم
// node test-conference.js <out> <cover.jpg> <logo1.png> ...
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
  // المسارات عبر الواجهة
  await w.click('#tab-content .box:has-text("المسارات وألوان الجلسات") >> .bh');
  for (let i = 0; i < 3; i++) await w.click('#tab-content button:has-text("＋ مسار")');
  const names = [['الطاقة والبنى التحتية', 'Energy & Infrastructure'], ['المال والاستثمار', 'Finance & Investment'], ['الاقتصاد الرقمي', 'Digital Economy']];
  for (let i = 0; i < 3; i++) {
    await w.fill(`.trk-ed >> nth=${i} >> textarea.ar`, names[i][0]); await w.fill(`.trk-ed >> nth=${i} >> textarea.en`, names[i][1]);
  }
  // ربط الجلسات بالمسارات وروابط QR (عبر بيانات الأجندة)
  await w.evaluate(() => {
    let k = 0;
    for (const s of doc.sections.slice(1, 4)) for (const b of s.blocks) if (b.type !== 'sector' && !b.hl) { b.track = doc.tracks[k % 3].id; k++; }
    const it = doc.sections[1].blocks.find(b => b.type !== 'sector');
    it.qr = { url: 'https://drive.google.com/file/d/1AbCdEfGh/view', direct: true, label: { ar: 'العرض التقديمي', en: 'Presentation' } };
    buildContent(); changed(true);
  });
  // فتح جلسة للتأكد من حقول المسار و QR
  await w.click('.sec-box >> nth=1 >> .bh'); await w.click('.sec-box >> nth=1 >> .blk >> nth=0 >> .bh'); await w.waitForTimeout(400);
  console.log('item track select value', await w.$eval('.sec-box >> nth=1 >> .blk >> nth=0 >> select', s => s.selectedOptions[0].textContent).catch(() => '?'));
  await w.waitForTimeout(1200);
  await w.screenshot({ path: path.join(OUT, 'ui-tracks.png') });
  // التصميم ولمحة البرنامج
  await w.click('.tabs button[data-tab=style]');
  await w.click('#tab-style .check:has-text("البرنامج في لمحة") input');
  for (const d of ['modern', 'minimal', 'elegant', 'classic']) {
    await w.click(`.design-card.d-${d}`); await w.waitForTimeout(900);
    await w.screenshot({ path: path.join(OUT, `ui-design-${d}.png`) });
  }
  await w.click('.design-card.d-modern'); await w.waitForTimeout(300);
  // الرعاة + صفحة الرعاة + لمحة البروشور
  await w.click('.tabs button[data-tab=bro]'); await w.waitForSelector('#qrPrev');
  await setPick([COVER]); await w.click('#tab-bro button:has-text("اختيار صورة") >> nth=0'); await w.waitForTimeout(300);
  await setPick(LOGOS); await w.click('#tab-bro button:has-text("دفعة واحدة")'); await w.waitForTimeout(500);
  const tiers = [['الراعي الماسي', 'Diamond Sponsor'], ['الراعي الذهبي', 'Gold Sponsor'], ['الراعي الذهبي', 'Gold Sponsor'], ['الشريك', 'Partner'], ['الشريك', 'Partner']];
  for (let i = 0; i < LOGOS.length; i++) { await w.fill(`.sp-ed >> nth=${i} >> textarea.ar >> nth=1`, tiers[i % 5][0]); await w.fill(`.sp-ed >> nth=${i} >> textarea.en >> nth=1`, tiers[i % 5][1]); }
  await w.click('#tab-bro .check:has-text("صفحة كاملة للرعاة") input');
  await w.click('#tab-bro .check:has-text("نهاية الأجندة العادية") input');
  await w.click('#tab-bro .check:has-text("لكل أيام البروشور") input');
  await w.click('#tab-bro .inc-list label:has-text("اليوم الثاني") input'); await w.waitForTimeout(1500);
  // التصدير
  await setPick([COVER]);
  for (const [btn, lang] of [['#btnPdf', 'ar'], ['#btnDocx', 'ar'], ['#btnBro', 'ar']]) {
    await w.click(btn); await w.waitForFunction(() => /تم الحفظ/.test(document.querySelector('#toast').textContent), null, { timeout: 90000 });
    await w.evaluate(() => { document.querySelector('#toast').hidden = true; document.querySelector('#toast').textContent = ''; });
  }
  await w.click('#langSeg button[data-lang=en]'); await w.waitForTimeout(400);
  for (const btn of ['#btnPdf', '#btnBro']) {
    await w.click(btn); await w.waitForFunction(() => /تم الحفظ/.test(document.querySelector('#toast').textContent), null, { timeout: 90000 });
    await w.evaluate(() => { document.querySelector('#toast').hidden = true; document.querySelector('#toast').textContent = ''; });
  }
  console.log('files', fs.readdirSync(OUT).filter(f => f.startsWith('exp-')));
  console.log('errors', errs.length ? errs : 'none'); await app.close();
})().catch(e => { console.error(e); process.exit(1); });
