// اختبار البروشور: غلاف بصورة + QR + يومان + الغلاف الخلفي
const { chromium } = require('playwright'); const QR = require('qrcode');
const path = require('path'), fs = require('fs'); const R = require('./render'), Tm = require('./templates');
const OUT = process.argv[2], SIZE = process.argv[3] || 'A4', LANG = process.argv[4] || 'ar';
const faces = fs.readdirSync(path.join(__dirname, 'fonts')).map(f => { const m = f.match(/^(.*?)_(\d+)/); return { family: { NotoNaskhArabic: 'Noto Naskh Arabic', Cairo: 'Cairo', Tajawal: 'Tajawal', Amiri: 'Amiri' }[m[1]], weight: +m[2], url: 'file://' + path.join(__dirname, 'fonts', f) }; });
(async () => {
  const d1 = Tm.TEMPLATES[0].make(), d2 = Tm.TEMPLATES[1].make(); d1.lang = LANG;
  d1.qr = { url: 'https://drive.google.com/file/d/1AbCdEfGh/view', direct: true, caption: { ar: 'امسح الرمز لتحميل البرنامج والعروض التقديمية', en: 'Scan to download the programme & presentations' } };
  d1.brochure = { size: SIZE, shade: 55, tagline: { ar: 'من بغداد إلى دافوس', en: 'From Baghdad to Davos' }, welcome: { ar: 'يسرّنا أن نرحب بكم في قمة الأعمال العراقية الثالثة…\nسطر ثانٍ من الكلمة الترحيبية.', en: 'We are delighted to welcome you…' }, contact: { ar: 'للتواصل: info@example.com\n+964 000 000 0000', en: 'Contact: info@example.com' } };
  const svg = (await QR.toString(R.qrLink(d1), { type: 'svg', margin: 1, color: { dark: '#0E2744', light: '#ffffff' } })).replace(/<\?xml[^>]*>/, '');
  const html = R.renderBrochure(d1, [d1, d2], { print: true, fontFaces: faces, qrSvg: svg, coverUrl: 'file://' + path.join(OUT, 'cover.jpg') });
  const f = path.join(OUT, `bro-${SIZE}-${LANG}.html`); fs.writeFileSync(f, html);
  const b = await chromium.launch(); const p = await b.newPage(); await p.goto('file://' + f); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: f.replace('.html', '.pdf'), preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<div></div>', footerTemplate: R.footerTemplate(d1) });
  await b.close();
})();
