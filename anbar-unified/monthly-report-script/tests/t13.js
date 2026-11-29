// صورة الختم: يبقى الختم وحده بلونه (بلا خلفية ولا حدود ولا كتابة سوداء ولا خط جدول)، مقصوصاً، ≤ 200 كيلوبايت
const { chromium, devices } = require('playwright'); const fs = require('fs');
const B = __dirname, L = process.env.LIBS; const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.route(/cdnjs\.cloudflare\.com.*(html2canvas|jspdf)/, r => r.fulfill({ body: '', contentType: 'application/javascript' })); await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.goto('file://' + B + '/index.html'); await p.waitForTimeout(600);
  await p.setInputFiles('#stIn', B + '/stampphoto.jpg'); await p.waitForTimeout(3000);
  const a = await p.evaluate(async () => { const u = document.getElementById('stImg').src, im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
    let ink = 0, dark = 0, blue = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 24) continue; ink++; const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (mx - mn < 30) dark++; if (d[i + 2] > d[i] + 40) blue++; }
    return { png: /^data:image\/png/.test(u), w: c.width, h: c.height, ink, dark, blue, kb: Math.round((u.length - u.indexOf(',') - 1) * 3 / 4 / 1024), msg: document.getElementById('msg').textContent }; });
  fs.writeFileSync(B + '/t13-stamp.png', Buffer.from((await p.evaluate(() => document.getElementById('stImg').src)).split(',')[1], 'base64'));
  ok('stamp only: transparent PNG, blue ink kept, black handwriting / table line / dark photo edge removed, roughly square crop', a.png && a.ink > 3000 && a.blue > a.ink * 0.9 && a.dark < a.ink * 0.03 && Math.abs(a.w - a.h) < a.w * 0.25, JSON.stringify(a));
  ok('≤ 200 KB and the message says it is the stamp alone', a.kb <= 200 && /الختم وحده/.test(a.msg), JSON.stringify({ kb: a.kb, msg: a.msg }));
  ok('no page errors', errs.length === 0, errs.join('|'));
  await b.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
