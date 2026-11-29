// التوقيع: تحميل صورة (ورق بإطار وسطر، أو توقيع إلكتروني) — يبقى الحبر وحده شفافاً بلا خلفية ولا حدود، مقصوصاً؛ يُحفظ في الهاتف؛ «مسح التوقيع» يزيله
const { chromium, devices } = require('playwright'); const fs = require('fs');
const B = __dirname, L = process.env.LIBS; const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.route(/cdnjs\.cloudflare\.com.*html2canvas/, r => r.fulfill({ body: fs.readFileSync(L + '/html2canvas-1.4.1/package/dist/html2canvas.min.js'), contentType: 'application/javascript' }));
  await p.route(/cdnjs\.cloudflare\.com.*jspdf/, r => r.fulfill({ body: fs.readFileSync(L + '/jspdf-2.5.1/package/dist/jspdf.umd.min.js'), contentType: 'application/javascript' }));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.goto('file://' + B + '/index.html'); await p.waitForTimeout(600);
  const an = () => p.evaluate(async () => { const u = window.__MR_FORM && document.getElementById('sigImg').src; const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
    let ink = 0, edge = 0; for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) { const a = d[(y * c.width + i) * 4 + 3]; if (a > 24) { ink++; if (y < 2 || i < 2 || y > c.height - 3 || i > c.width - 3) edge++; } }
    /* صف أو عمود كامل مغطى = بقايا إطار أو سطر */
    let fullRow = 0; for (let y = 0; y < c.height; y++) { let n = 0; for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 24) n++; if (n > c.width * 0.85) fullRow++; }
    return { w: c.width, h: c.height, ink, edge, fullRow, png: /^data:image\/png/.test(u), boxShown: !document.getElementById('sigBox').hidden }; });
  await p.setInputFiles('#sigIn', B + '/sigphoto.jpg'); await p.waitForTimeout(2500);
  let a = await an(); fs.writeFileSync(B + '/t12-photo.png', Buffer.from((await p.evaluate(() => document.getElementById('sigImg').src)).split(',')[1], 'base64'));
  ok('photo of a signature on grey paper with a frame and a ruled line → transparent PNG of the ink only, cropped (frame/line removed)', a.png && a.boxShown && a.ink > 2000 && a.fullRow === 0 && a.w < 1000 && a.edge < a.ink * 0.02, JSON.stringify(a));
  ok('signature counts as present (no «التوقيع» in the missing list)', await p.evaluate(() => !window.__MR_FORM.check().includes('التوقيع')));
  await p.reload(); await p.waitForTimeout(700);
  ok('the uploaded signature is kept on the phone for the next report', await p.evaluate(() => !document.getElementById('sigBox').hidden && /^data:image\/png/.test(document.getElementById('sigImg').src)));
  await p.click('#sigClr'); await p.waitForTimeout(300);
  ok('«مسح التوقيع» removes it (back to drawing)', await p.evaluate(() => document.getElementById('sigBox').hidden && window.__MR_FORM.check().includes('التوقيع')));
  await p.setInputFiles('#sigIn', B + '/sigelec.png'); await p.waitForTimeout(1500); a = await an(); fs.writeFileSync(B + '/t12-elec.png', Buffer.from((await p.evaluate(() => document.getElementById('sigImg').src)).split(',')[1], 'base64'));
  ok('electronic signature (black on white) → ink only, cropped', a.png && a.ink > 1500 && a.w < 800 && a.fullRow === 0, JSON.stringify(a));
  /* التوقيع في PDF */
  await p.fill('[name="project"]', 'مشروع التوقيع'); const pdf = await p.evaluate(async () => (await window.__MR_FORM.makePdf()).doc.output('datauristring')); fs.writeFileSync(B + '/t12.pdf', Buffer.from(pdf.split(',')[1], 'base64'));
  ok('no page errors', errs.length === 0, errs.join('|'));
  await b.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
