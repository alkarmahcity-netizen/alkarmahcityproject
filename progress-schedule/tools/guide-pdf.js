// ينشئ دليل المستخدم PDF من app/guide/index.html: xvfb-run -a npx electron --no-sandbox tools/guide-pdf.js app/guide/index.html docs/دليل-المستخدم.pdf
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const [src, out] = process.argv.slice(-2).map(p => path.resolve(p));
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 1100, height: 1400 });
  await w.loadFile(src);
  const en = (await w.webContents.executeJavaScript('document.documentElement.lang')) === 'en';
  await new Promise(r => setTimeout(r, 1500));
  const pdf = await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;font-size:9px;color:#888;text-align:center;font-family:Tahoma">' + (en ? 'Page <span class="pageNumber"></span> of <span class="totalPages"></span>' : 'صفحة <span class="pageNumber"></span> من <span class="totalPages"></span>') + '</div>' });
  fs.writeFileSync(out, pdf); console.log('ok', pdf.length); app.exit(0);
});
