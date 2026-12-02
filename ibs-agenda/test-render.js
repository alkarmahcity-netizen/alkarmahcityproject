const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const R = require('./render'), Tm = require('./templates');
const OUT = process.argv[2];
const faces = fs.readdirSync(path.join(__dirname, 'fonts')).map(f => { const m = f.match(/^(.*?)_(\d+)/); const fam = { NotoNaskhArabic: 'Noto Naskh Arabic', Cairo: 'Cairo', Tajawal: 'Tajawal', Amiri: 'Amiri' }[m[1]]; return { family: fam, weight: +m[2], url: 'file://' + path.join(__dirname, 'fonts', f) }; });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  for (const [id, lang] of [['day1', 'ar'], ['day1', 'en'], ['day2', 'ar'], ['day2', 'en']]) {
    const d = Tm.TEMPLATES.find(t => t.id === id).make(); d.lang = lang;
    const f = path.join(OUT, `${id}-${lang}.html`); fs.writeFileSync(f, R.renderHTML(d, { print: true, fontFaces: faces }));
    await p.goto('file://' + f); await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(OUT, `${id}-${lang}.pdf`), format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<div></div>', footerTemplate: R.footerTemplate(d), margin: { top: '16mm', bottom: '18mm', left: '17mm', right: '17mm' } });
  }
  await b.close();
})();
