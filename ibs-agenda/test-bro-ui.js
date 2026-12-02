// اختبار واجهة البروشور و QR داخل البرنامج
const { _electron } = require('playwright'); const path = require('path'), fs = require('fs');
const OUT = process.argv[2], IMG = process.argv[3]; const DATA = path.join(OUT, 'data');
(async () => {
  const app = await _electron.launch({ executablePath: process.env.PKG_BIN || require('electron'), args: process.env.PKG_BIN ? ['--no-sandbox'] : [__dirname, '--no-sandbox'], env: { ...process.env, IBS_DATA_DIR: DATA } });
  const errs = []; const w = await app.firstWindow(); w.on('pageerror', e => errs.push(e.message)); w.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await w.setViewportSize({ width: 1400, height: 860 });
  await app.evaluate(({ dialog }, a) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [a.img] });
    dialog.showSaveDialog = async (_w, o) => ({ canceled: false, filePath: a.out + '/exp-' + o.defaultPath });
  }, { img: IMG, out: OUT });
  await w.waitForSelector('.pcard'); await w.click('.pcard:has-text("اليوم الأول")'); await w.waitForSelector('#tab-content .box');
  await w.click('.tabs button[data-tab=bro]'); await w.waitForSelector('#qrPrev');
  await w.fill('#tab-bro input.en >> nth=0', 'https://drive.google.com/file/d/1AbCdEfGhIjK/view?usp=sharing');
  await w.click('#tab-bro .check:has-text("تحميل مباشر") input');
  await w.click('#tab-bro .check:has-text("ترويسة الأجندة") input');
  await w.click('#tab-bro button:has-text("اختيار صورة") >> nth=0'); await w.waitForTimeout(500);
  await w.fill('#tab-bro .st-sec:has-text("صفحات إضافية") textarea.ar >> nth=1', 'أهلاً وسهلاً بكم في قمة الأعمال العراقية الثالثة.');
  await w.click('#tab-bro .inc-list label:has-text("اليوم الثاني") input'); await w.waitForTimeout(1500);
  if (process.env.A5) { await w.selectOption('#tab-bro select', 'A5'); await w.waitForTimeout(500); }
  console.log('qr svg', (await w.innerHTML('#qrPrev')).startsWith('<svg'), 'link', await w.textContent('#tab-bro .link-out'));
  await w.screenshot({ path: path.join(OUT, 'ui-bro.png') });
  await w.click('#btnBro'); await w.waitForTimeout(9000); console.log('toast', await w.textContent('#toast'));
  await w.click('#pvSeg button[data-pv=agenda]'); await w.waitForTimeout(800); await w.screenshot({ path: path.join(OUT, 'ui-agenda-qr.png') });
  await w.click('#btnPdf'); await w.waitForTimeout(6000);
  await w.click('#btnDocx'); await w.waitForTimeout(3000);
  console.log('files', fs.readdirSync(OUT).filter(f => f.startsWith('exp-')), 'images', fs.readdirSync(path.join(DATA, 'images')));
  console.log('errors', errs); await app.close();
})().catch(e => { console.error(e); process.exit(1); });
