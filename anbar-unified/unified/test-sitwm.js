// العلامة المائية «قسم الشؤون الهندسية» على تقارير الموقف العام فقط (Excel وPDF): مائلة 45°، شفافية 10%، طولها 60% من قطر الورقة.
//  • «إنشاء التقرير» (Excel) وتصدير الموقف بتخطيط اللجان واستمارة الأسماء: صورة في ترويسة كل ورقة (&G) + خلفية للورقة، والملف سليم (يفتحه LibreOffice).
//  • «حفظ PDF» للمشاريع المحددة: الكتابة في كل صفحة، والمحتوى كما هو.
//  • أنظمة أخرى تستعمل نفس كاتب Excel (بدون watermark) لا يتغير ملفها.
// الاستعمال: DISPLAY=:97 node test-sitwm.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), zlib = require('zlib');
const T = path.join(os.tmpdir(), 'uni-sitwm'); fs.rmSync(T, { recursive: true, force: true });
const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
function unzip(buf) { const out = {}; let o = 0; while (buf.readUInt32LE(o) === 0x04034b50) { const m = buf.readUInt16LE(o + 8), cs = buf.readUInt32LE(o + 18), nl = buf.readUInt16LE(o + 26), xl = buf.readUInt16LE(o + 28);
  const nm = buf.slice(o + 30, o + 30 + nl).toString('utf8'), d = buf.slice(o + 30 + nl + xl, o + 30 + nl + xl + cs); out[nm] = m === 8 ? zlib.inflateRawSync(d) : d; o += 30 + nl + xl + cs; } return out; }
function pngInfo(b) { return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), png: b.slice(1, 4).toString() === 'PNG' }; }
(async () => {
  const RG = mk('r'), SV = mk('s'), P = [];
  for (let i = 1; i <= 14; i++) P.push({ fileNo: String(900 + i), name: 'مشروع تجريبي رقم ' + i, contractor: 'شركة ' + i, status: i % 3 ? 'مستمر' : 'منجز', planEnd: '2026-12-01', actualPct: 10 * (i % 10), plannedPct: 50, approvedCost: 100000000 * i, district: i % 2 ? 'الرمادي' : 'الفلوجة' });
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: P, source: 'test', updated: '2026-12-01' }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: RG, UNI_TEST_SAVE_DIR: SV, UNI_AC_PORT: '48451', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  await pg.evaluate(() => window.desktop.go('sit')); await sleep(1500);
  // 1) تقرير المشاريع (Excel) من «إنشاء التقرير»
  await pg.evaluate(() => document.getElementById('bRep').click()); await sleep(600);
  await pg.evaluate(() => document.querySelector('[data-r="go"]').click()); await sleep(2500);
  const xl = fs.readdirSync(SV).filter(f => f.endsWith('.xlsx'));
  ok('«إنشاء التقرير» saved an Excel file', xl.length === 1, xl.join(','));
  const Z = xl.length ? unzip(fs.readFileSync(path.join(SV, xl[0]))) : {};
  const sheets = Object.keys(Z).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k));
  const sx = sheets.map(k => Z[k].toString());
  ok('every sheet has the watermark picture centred in the page header (&C&G), not scaled with fit-to-page', sx.length > 0 && sx.every(x => /<oddHeader>&amp;C&amp;G<\/oddHeader>/.test(x) && /scaleWithDoc="0"/.test(x) && /<legacyDrawingHF r:id="rIdWmH"\/>/.test(x)), sx.length + ' sheets');
  ok('the same picture is the sheet background (visible on screen)', sx.every(x => /<picture r:id="rIdWmB"\/>/.test(x)));
  const rels = sheets.map(k => Z[k.replace('worksheets/', 'worksheets/_rels/') + '.rels']);
  ok('sheet relations point to the VML header drawing and the PNG', rels.every(r => r && /vmlDrawingWm(land|port)\.vml/.test(r.toString()) && /media\/watermark-(land|port)\.png/.test(r.toString())));
  const ct = (Z['[Content_Types].xml'] || '').toString();
  ok('content types declare png and vml', /Extension="png"/.test(ct) && /Extension="vml"/.test(ct));
  const L = Z['xl/media/watermark-land.png'], V = (Z['xl/drawings/vmlDrawingWmland.vml'] || '').toString();
  const li = L ? pngInfo(L) : {};
  ok('landscape picture = A4 landscape inside the margins (96 dpi) and VML size in points matches', li.png && Math.abs(li.w - Math.round(11.09 * 96)) <= 1 && Math.abs(li.h - Math.round(7.77 * 96)) <= 1 && /v:shape id="CH"/.test(V) && /width:798\.5pt;height:559\.4pt/.test(V), JSON.stringify(li));
  // تحليل الصورة: شفافية 10% ومائلة 45° وطولها ≈ 60% من قطر الورقة
  const an = await pg.evaluate(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let maxA = 0, n = 0, minX = 1e9, maxX = 0, minY = 1e9, maxY = 0, sxy = 0, sx = 0, sy = 0, sxx = 0;
    for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) { const a = d[(y * c.width + i) * 4 + 3]; if (a > maxA) maxA = a; if (a > 8) { n++; if (i < minX) minX = i; if (i > maxX) maxX = i; if (y < minY) minY = y; if (y > maxY) maxY = y; sx += i; sy += y; sxy += i * y; sxx += i * i; } }
    const mx = sx / n, my = sy / n, slope = (sxy / n - mx * my) / (sxx / n - mx * mx);
    return { w: c.width, h: c.height, maxA, n, bw: maxX - minX, bh: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, angle: Math.atan(slope) * 180 / Math.PI }; }, L ? L.toString('base64') : '');
  ok('opacity 10% (alpha ≈ 26/255)', an.maxA >= 22 && an.maxA <= 28, 'alpha ' + an.maxA);
  ok('diagonal at 45° (rising)', Math.abs(Math.abs(an.angle) - 45) < 6, an.angle.toFixed(1) + '°');
  const diagPx = Math.hypot(11.69, 8.27) * 96, len = Math.hypot(an.bw, an.bh);
  ok('text length ≈ 60% of the page diagonal, centred', len / diagPx > 0.52 && len / diagPx < 0.68 && Math.abs(an.cx - an.w / 2) < 40 && Math.abs(an.cy - an.h / 2) < 60, (100 * len / diagPx).toFixed(0) + '%');
  fs.writeFileSync(path.join(T, 'wm-land.png'), L || '');
  // 2) LibreOffice يفتح الملف ويحوله إلى PDF (الملف غير تالف)
  let lo = false; try { cp.execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', T, path.join(SV, xl[0])], { timeout: 120000, stdio: 'ignore' }); lo = fs.readdirSync(T).some(f => f.endsWith('.pdf')); } catch (_) {}
  ok('the xlsx opens in LibreOffice (valid package)', lo);
  // 3) الموقف بتخطيط اللجان + استمارة الأسماء: نفس العلامة
  const others = await pg.evaluate(() => { const ck = u => { const s = new TextDecoder().decode(u); return /watermark-(land|port)\.png/.test(s) && /&amp;C&amp;G/.test(s); };
    return { com: ck(window.SitComBook()), tpl: ck(window.__ros.rosterTpl()) }; });
  ok('committee-layout export and names form carry the watermark too', others.com && others.tpl, JSON.stringify(others));
  // 4) أنظمة أخرى (XLW بدون watermark) — لا صورة ولا ترويسة
  const plain = await pg.evaluate(() => { const u = XLW.book([{ name: 'x', rows: [[{ v: 'a' }]] }]); const s = new TextDecoder().decode(u); return !/watermark|oddHeader|legacyDrawingHF|<picture/.test(s); });
  ok('other systems using the same Excel writer are unchanged (watermark is opt-in)', plain);
  // 5) PDF من «حفظ PDF» للمحددة
  const before = fs.readdirSync(SV).length;
  await pg.evaluate(() => document.getElementById('bRep').click()); await sleep(600);
  await pg.evaluate(() => document.getElementById('repPick').click()); await sleep(200);
  await pg.evaluate(() => { const q = document.getElementById('repPickQ'); q.value = '901، 902، 903، 904'; q.dispatchEvent(new Event('input')); document.querySelector('[data-rp="add"]').click(); }); await sleep(400);
  await pg.evaluate(() => document.querySelector('[data-rp="pdf"]').click()); await sleep(4000);
  const pdfs = fs.readdirSync(SV).filter(f => /^report-\d+\.pdf$/.test(f));
  ok('«حفظ PDF» produced a report', pdfs.length === 1 && fs.readdirSync(SV).length > before, pdfs.join(','));
  if (pdfs.length) { const pf = path.join(SV, pdfs[0]); const np = +(/Pages:\s+(\d+)/.exec(cp.execFileSync('pdfinfo', [pf]).toString()) || [])[1];
    const pages = []; for (let i = 1; i <= np; i++) pages.push(cp.execFileSync('pdftotext', ['-f', String(i), '-l', String(i), pf, '-']).toString());
    const has = t => /قسم الشؤون الهندسية|ةيسدنهلا نوؤشلا مسق/.test(t.replace(/\s+/g, ' ')) || t.includes('الهندسية');
    ok('watermark text on every PDF page', np >= 2 && pages.every(has), np + ' pages');
    ok('report content still there (project names)', pages.join('').includes('901') && pages.join('').includes('904'));
    cp.execFileSync('pdftoppm', ['-r', '60', '-png', '-f', '1', '-l', '1', pf, path.join(T, 'pdfp')]); }
  const html = await pg.evaluate(() => window.__sitWm.wmHtml('<html><body>x</body></html>'));
  ok('PDF watermark style: rotate(-45deg), opacity .10, behind content', /rotate\(-45deg\)/.test(html) && /color:rgb\(31,95,54\);opacity:0\.1;/.test(html) && /z-index:-1/.test(html));
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, JSON.stringify(e).slice(0, 300));
  await app.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
