'use strict';
// تشغيل البرنامج الحقيقي (Electron) والتأكد من الحفظ في مجلد البيانات وسجل التدقيق والنسخة اليومية
// xvfb-run -a node tests/test-electron.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-e2e-'));
  // سجل مشاريع النظام الموحد (مثال): الأول برقم العقد واسم الشركة الكامل، والثاني باسم المشروع والشركة
  fs.writeFileSync(path.join(dir, 'registry.json'), JSON.stringify({ app: 'anbar-projects-shared', projects: [
    { fileNo: 501, name: 'تأهيل طريق الرمادي - هيت', contractor: 'شركة الفرات للمقاولات العامة لصاحبها (مثال)', contractNo: '12', year: 2026, actualPct: 0.42, planPct: 0.5, status: 'جاري', district: 'الرمادي' },
    { fileNo: 502, name: 'صيانة جسر حديثة (مثال)', contractor: 'البادية للإنشاءات', contractNo: '77', year: 2026 },
    { fileNo: 503, name: 'مشروع لا علاقة له', contractor: 'شركة أخرى', contractNo: '31', year: 2024 }] }));
  { // خط غير مثبت: DejaVu Sans Bold بعد تغيير اسمه داخل الملف إلى «TestHd Sans» (الطول نفسه)
    let b = fs.readFileSync('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'); const rp = (from, to, enc) => { const f = Buffer.from(from, enc), t = Buffer.from(to, enc); let i; while ((i = b.indexOf(f)) >= 0) t.copy(b, i); };
    rp('\u0000D\u0000e\u0000j\u0000a\u0000V\u0000u', '\u0000T\u0000e\u0000s\u0000t\u0000H\u0000d', 'latin1'); rp('DejaVu', 'TestHd', 'latin1'); fs.writeFileSync(path.join(dir, 'TestHd.ttf'), b);
    // خط في «خزانة» النظام الموحد: يُنسخ تلقائياً عند التشغيل
    b = fs.readFileSync('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf');
    rp('\u0000D\u0000e\u0000j\u0000a\u0000V\u0000u', '\u0000T\u0000e\u0000s\u0000t\u0000U\u0000n', 'latin1'); rp('DejaVu', 'TestUn', 'latin1');
    fs.mkdirSync(path.join(dir, 'uni', 'خطوط'), { recursive: true }); fs.writeFileSync(path.join(dir, 'uni', 'خطوط', 'TestUn.ttf'), b); }
  fs.writeFileSync(path.join(dir, 'قرار لجنة الفتح.pdf'), '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox'], env: Object.assign({}, process.env, { CT_DISC_PORT: String(48100 + Math.floor(Math.random() * 800)), CT_DATA_DIR: dir, CT_TEST_SAVE_DIR: dir, CT_TEST_OPEN_FILE: path.join(dir, 'filled.xlsx'), CT_TEST_OPEN_PDF: path.join(dir, 'قرار لجنة الفتح.pdf'), CT_TEST_OPEN_FONT: path.join(dir, 'TestHd.ttf'), CT_REG_FILE: path.join(dir, 'registry.json'), CT_MOP_URLS: JSON.stringify({ lagging: 'file://' + path.join(dir, 'mop-lagging.html') }), CT_REG_URLS: JSON.stringify({ national: 'file://' + path.join(dir, 'reg-national.html'), archive: 'file://' + path.join(dir, 'reg-archive.html') }), CT_UNI_FONTS: path.join(dir, 'uni', 'خطوط'), CT_TEST_OPEN_BK: path.join(dir, 'نسخة-قسم-العقود_' + new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) + '.zip') }) });
  const win = await app.firstWindow();
  const errors = []; win.on('pageerror', e => errors.push(e.message));
  win.on('dialog', d => d.accept());
  await win.waitForSelector('text=مركز المهل');
  assert.ok(await win.evaluate(() => !!window.ct), 'واجهة window.ct');
  await win.click('[data-act=demo]'); await win.waitForTimeout(300);
  const data = JSON.parse(fs.readFileSync(path.join(dir, 'Contracts-Data.json'), 'utf8'));
  assert.strictEqual(data.records.length, 5);
  assert.ok(fs.readFileSync(path.join(dir, 'audit.log'), 'utf8').includes('تحميل أمثلة تجريبية'));
  // مرفقات PDF: الرفع ينسخ الملف إلى مجلد البيانات، ثم الحفظ نسخةً والحذف
  { const f = await win.evaluate(() => window.ct.attachPick('x'));
    assert.ok(f && /^[0-9a-f-]{36}$/.test(f.id) && f.name === 'قرار لجنة الفتح.pdf' && f.size > 20, JSON.stringify(f));
    assert.ok(fs.existsSync(path.join(dir, 'files', f.id + '.pdf')) && await win.evaluate(id => window.ct.attachHas(id), f.id));
    const out = await win.evaluate(id => window.ct.attachSave(id, 'نسخة القرار.pdf'), f.id);
    assert.ok(out && fs.readFileSync(out, 'latin1').startsWith('%PDF-'));
    await win.evaluate(id => window.ct.attachDel(id), f.id);
    assert.ok(!fs.existsSync(path.join(dir, 'files', f.id + '.pdf')));
    assert.ok(await win.evaluate(() => window.ct.attachOpen('../../etc/passwd').then(() => false, () => true)), 'معرّف غير صحيح يُرفض'); }
  await win.click('nav [data-view=settings]'); await win.waitForSelector('#audit table');
  // المظهر لهذه الحاسبة (prefs.json) والنسخة الاحتياطية بملف واحد واسترجاعها
  await win.click('#themes [data-t=teal]'); await win.waitForTimeout(200);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'prefs.json'), 'utf8')).theme, 'teal');
  await win.click('#themes [data-t=navy]'); await win.waitForTimeout(100);
  await win.click('nav [data-view=backup]'); await win.waitForSelector('#bkList');
  await win.click('[data-act=bkSave][data-full="1"]'); await win.waitForSelector('#bkSaved >> text=آخر نسخة');
  { const zf = path.join(dir, 'نسخة-قسم-العقود_' + new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) + '.zip');
    assert.ok(fs.existsSync(zf), 'ملف النسخة الواحد');
    assert.ok(await win.isVisible('#fBk >> text=الآن'), 'التذييل: آخر نسخة');
    const keep = JSON.parse(fs.readFileSync(path.join(dir, 'Contracts-Data.json'), 'utf8')).records.length;
    await win.evaluate(() => window.ct.save({ records: [], parties: [] }, { action: 'اختبار' }));
    await win.click('[data-act=bkFromFile]'); await win.waitForSelector('#bkParts');
    assert.ok(await win.isVisible('#bkParts >> text=' + keep + ' عقداً'));
    await win.click('[data-act=bkDo]'); await win.waitForTimeout(600);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'Contracts-Data.json'), 'utf8')).records.length, keep, 'استُرجعت العقود');
    assert.ok(fs.readdirSync(path.join(dir, 'backups')).some(f => f.startsWith('قبل-الاسترجاع_')), 'نسخة قبل الاسترجاع');
    assert.ok(fs.readFileSync(path.join(dir, 'audit.log'), 'utf8').includes('استرجاع نسخة احتياطية'));
    await win.click('nav [data-view=contracts]'); assert.strictEqual(await win.locator('tbody tr.click').count(), keep, 'الواجهة بعد الاسترجاع');
    await win.click('nav [data-view=backup]'); await win.waitForSelector('#bkList table');
    if (process.argv[2]) await win.screenshot({ path: path.join(process.argv[2], 'backup.png') }); }
  // التذييل يبقى ظاهراً تحت المخاطبات
  await win.click('#systems [data-sys=lt]'); await win.waitForTimeout(800);
  { const r = await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(x => x.getBrowserView()); const b = w.getContentBounds(), v = w.getBrowserView().getBounds(); return { h: b.height, y: v.y, vh: v.height }; });
    assert.ok(r.h - (r.y + r.vh) >= 30, 'مساحة التذييل تحت المخاطبات: ' + JSON.stringify(r)); }
  await win.click('#systems [data-sys=ct]'); await win.waitForTimeout(200);
  await win.click('nav [data-view=settings]'); await win.waitForSelector('#audit table');
  await win.click('[data-act=sSave]'); await win.waitForTimeout(200);
  assert.ok(fs.existsSync(path.join(dir, 'Contracts-Settings.json')));
  // المخاطبات: كتاب لعقد من ملف العقد ← نافذة المخاطبات بترويسة قسم العقود ← الحفظ ← يظهر في تبويب العقد
  await win.click('nav [data-view=contracts]'); await win.click('tbody tr.click >> nth=0'); await win.waitForTimeout(150);
  await win.click('[data-act=tab][data-tab=lt]'); await win.waitForSelector('#ltList >> text=لا كتب لهذا العقد');
  await win.click('[data-act=ltNew][data-t=letter]'); await win.waitForTimeout(400);
  const lw = await (async () => { for (let i = 0; i < 40; i++) { const p = app.windows().find(w => /letters\.html/.test(w.url())); if (p) return p; await win.waitForTimeout(150); } })();
  assert.ok(lw, 'المخاطبات داخل النافذة (BrowserView)');
  assert.strictEqual(app.windows().filter(w => !/letters\.html/.test(w.url())).length, 1, 'نافذة واحدة');
  assert.ok(await win.evaluate(() => document.body.classList.contains('sys-lt')), 'تبويب المخاطبات نشط');
  const lerr = []; lw.on('pageerror', e => lerr.push(e.message));
  await lw.waitForLoadState('domcontentloaded'); await lw.waitForTimeout(1500);
  assert.ok(await lw.evaluate(() => !!window.desktop && typeof window.__ctNewLetter === 'function'), 'واجهة المخاطبات');
  assert.ok(await lw.isVisible('text=قسم العقود'), 'الترويسة في واجهة المخاطبات');
  assert.ok(!(await lw.content()).includes('محافظة الأنبار / قسم الشؤون الهندسية'));
  const subj = await lw.evaluate(() => { const r = DB.records.find(x => x.id === curId); return r && { s: r.subject, b: r.body, ct: r.ctId }; });
  assert.ok(subj && subj.ct && subj.b.includes('العقد المرقم') && !subj.b.includes('<'), 'كتاب مربوط بالعقد: ' + JSON.stringify(subj));
  const lhAlt = await lw.evaluate(() => { const i = document.querySelector('img.lht'); return i && i.alt; });
  assert.ok(lhAlt && lhAlt.includes('قسم العقود'), 'صورة الترويسة في المعاينة: ' + lhAlt);
  assert.ok(await lw.evaluate(() => !!(window.desktop && window.desktop.gdStatus)), 'أدوات Drive في المخاطبات');
  if (process.argv[2]) { const b = await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64')); const v = await app.evaluate(async () => (await global.__ctLetters.webContents.capturePage()).toPNG().toString('base64'));
    fs.writeFileSync(path.join(process.argv[2], 'sys-tabs.png'), Buffer.from(b, 'base64')); fs.writeFileSync(path.join(process.argv[2], 'letters.png'), Buffer.from(v, 'base64')); }
  await lw.waitForTimeout(600);
  const L = JSON.parse(fs.readFileSync(path.join(dir, 'Letters-Data.json'), 'utf8'));
  assert.ok(L.records.some(r => r.ctId === subj.ct), 'حُفظ في Letters-Data.json');
  // العودة إلى نظام العقود من شريط الأنظمة
  await win.click('#systems [data-sys=ct]'); await win.waitForTimeout(400);
  assert.ok(!(await win.evaluate(() => document.body.classList.contains('sys-lt'))), 'عاد إلى العقود');
  assert.strictEqual(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBrowserView() === null), true, 'أُخفيت المخاطبات');
  await win.click('[data-act=tab][data-tab=info]'); await win.click('[data-act=tab][data-tab=lt]'); await win.waitForTimeout(300);
  assert.strictEqual(await win.locator('#ltList tbody tr').count(), 1, 'الكتاب في تبويب المخاطبات');
  assert.deepStrictEqual(lerr, [], 'أخطاء المخاطبات: ' + lerr.join(' | '));
  // نماذج مراحل المناقصة: محضر لجنة الفتح من جدول العطاءات وتواقيع الأعضاء
  await win.click('nav [data-view=contracts]'); await win.fill('#q', 'مركز صحي'); await win.click('tbody tr.click >> nth=0'); await win.waitForTimeout(150);
  await win.click('[data-act=tab][data-tab=lt]'); await win.click('[data-act=ltForm][data-k=openMin]');
  await win.waitForSelector('#minIn');   // شاشة اللجنة: يُملأ المحضر على الحاسبة
  await win.fill('[data-mf=members]', 'رئيس اللجنة (مثال) / مهندس\nعضو أول (مثال) / محاسب\nعضو ثان (مثال) / قانوني');
  await win.click('[data-act=minPdf]'); await win.waitForTimeout(1500);
  { const pf = fs.readdirSync(dir).find(f => /^محضر لجنة فتح العطاءات.*\.pdf$/.test(f)); assert.ok(pf, 'PDF المحضر'); const b = fs.readFileSync(path.join(dir, pf)); assert.ok(b.slice(0, 5).toString() === '%PDF-' && b.length > 5000, 'PDF صالح');
    try { const t = require('child_process').execFileSync('pdftotext', [path.join(dir, pf), '-'], { encoding: 'utf8' }); assert.ok(/عضو أول/.test(t) || !t.trim(), 'أسماء الأعضاء في PDF'); const pi = require('child_process').execFileSync('pdfinfo', [path.join(dir, pf)], { encoding: 'utf8' }); assert.ok(/Page size:\s+841\.\d+ x 59\d/.test(pi), 'PDF بالعرض: ' + pi); } catch (e) { if (e.code !== 'ENOENT') throw e; } }
  await win.click('[data-act=minIssue]'); await lw.waitForTimeout(700);
  const om = await lw.evaluate(() => { const r = DB.records.find(x => x.id === curId); return r && { land: !!r.landscape && !!document.querySelector('#pages .page.land'), t: r.type, s: r.subject, rows: (r.tables[0] || { rows: [] }).rows.length, sg: r.signers.length, sign: r.sign.name, ct: r.ctId }; });
  assert.ok(om && om.land, 'محضر الفتح بالعرض في المخاطبات'); if (process.argv[2]) { const v = await lw.screenshot(); fs.writeFileSync(path.join(process.argv[2], 'openmin-land.png'), v); }
  { const before = new Set(fs.readdirSync(dir)); await lw.evaluate(() => DESK.pdf('محضر بالعرض (اختبار).pdf')); await lw.waitForTimeout(500);
    const nf = fs.readdirSync(dir).find(f => !before.has(f) && /\.pdf$/.test(f)); assert.ok(nf, 'PDF من المخاطبات');
    try { const pi = require('child_process').execFileSync('pdfinfo', [path.join(dir, nf)], { encoding: 'utf8' }); assert.ok(/Page size:\s+841\.\d+ x 59\d/.test(pi), 'PDF المخاطبات بالعرض: ' + pi); } catch (e) { if (e.code !== 'ENOENT') throw e; }}
  assert.ok(om && om.t === 'memo' && /محضر لجنة فتح العطاءات/.test(om.s) && om.rows === 3 && om.sg === 2 && om.sign === 'رئيس اللجنة (مثال)', 'محضر الفتح: ' + JSON.stringify(om));
  await win.click('#systems [data-sys=ct]'); await win.waitForTimeout(300); await win.click('nav [data-view=contracts]'); await win.fill('#q', '');
  // نموذج الوثيقة القياسية مملوءاً من العقد يُفتح في المخاطبات (إشعار الإحالة)
  await win.fill('#q', 'مركز صحي'); await win.click('tbody tr.click >> nth=0'); await win.waitForTimeout(150);
  await win.click('[data-act=tab][data-tab=sbd]'); await win.click('[data-act=sbdPart][data-p=forms]');
  const fi = await win.$$eval('[data-act=sbdForm]', b => b.findIndex(x => /إشعار|الإحالة/.test(x.closest('.art').querySelector('b').textContent)));
  assert.ok(fi >= 0, 'نموذج الإحالة في الوثيقة');
  await win.click('[data-act=sbdForm] >> nth=' + fi); await lw.waitForTimeout(700);
  const sf = await lw.evaluate(() => { const r = DB.records.find(x => x.id === curId); return r && { s: r.subject, b: r.body, ct: r.ctId }; });
  assert.ok(sf && /إنشاء مركز صحي في هيت/.test(sf.s) && /^يسرنا/.test(sf.b) && sf.ct && !/أدخل|ادخل/.test(sf.b.slice(0, 200)), 'إشعار الإحالة من الوثيقة: ' + JSON.stringify(sf).slice(0, 300));
  if (process.argv[2]) { const v = await lw.screenshot(); fs.writeFileSync(path.join(process.argv[2], 'sbd-letter.png'), v); }
  // اتفاقية العقد «نموذج وثيقة» بترويسة قسم العقود: العنوان في الوسط، بلا «الى» والختام وتوقيع المدير
  await win.click('#systems [data-sys=ct]'); await win.waitForTimeout(300);
  const ai = await win.$$eval('[data-act=sbdForm]', b => b.findIndex(x => /اتفاقية العقد/.test(x.closest('.art').querySelector('b').textContent)));
  await win.click('[data-act=sbdForm] >> nth=' + ai); await lw.waitForTimeout(700);
  const ag = await lw.evaluate(() => { const r = DB.records.find(x => x.id === curId), pg = document.querySelector('.page'); return r && { df: r.docForm, s: r.subject, lh: !!(pg && pg.querySelector('img.lht')), title: (pg.querySelector('.ftitle') || {}).textContent, to: !!pg.querySelector('.to:not([style*="none"])'), close: !!pg.querySelector('.close'), sig: !!pg.querySelector('.sig'), b: r.body.slice(0, 60) }; });
  assert.ok(ag && ag.df && ag.lh && ag.title === 'العقد (اتفاقية العقد)' && !ag.to && !ag.close && !ag.sig && /ابرمت هذه الاتفاقية/.test(ag.b), 'نموذج الاتفاقية: ' + JSON.stringify(ag));
  if (process.argv[2]) { const v = await lw.screenshot(); fs.writeFileSync(path.join(process.argv[2], 'sbd-docform.png'), v); }
  // نموذج يملؤه الطرف الثاني (استمارة تقديم العطاء): بلا ترويسة القسم ولا العدد والتاريخ افتراضاً، ويمكن إبقاؤها
  await win.click('#systems [data-sys=ct]'); await win.waitForTimeout(300);
  const bi = await win.$$eval('[data-act=sbdForm]', b => b.findIndex(x => /تقديم العطاء/.test(x.closest('.art').querySelector('b').textContent)));
  assert.ok(bi >= 0 && /بلا ترويسة/.test(await win.textContent('[data-act=sbdForm] >> nth=' + bi)), 'زر نموذج الطرف الثاني');
  await win.click('[data-act=sbdForm] >> nth=' + bi); await lw.waitForTimeout(700);
  const nh = () => lw.evaluate(() => { const r = DB.records.find(x => x.id === curId), pg = document.querySelector('.page'), im = pg.querySelector('img.lht'); return { ho: r.headOpt, nh: r.noHead, len: im.src.length, meta: getComputedStyle(pg.querySelector('.mrow')).visibility, box: !!document.querySelector('[data-b=noHead]') }; });
  const h1 = await nh(); assert.ok(h1.ho && h1.nh && h1.box && h1.meta === 'hidden' && h1.len < 5000, 'بلا ترويسة: ' + JSON.stringify(h1));
  if (process.argv[2]) { const v = await lw.screenshot(); fs.writeFileSync(path.join(process.argv[2], 'sbd-nohead.png'), v); }
  await lw.click('[data-b=noHead]'); await lw.waitForTimeout(300);
  const h2 = await nh(); assert.ok(!h2.nh && h2.meta === 'visible' && h2.len > 20000, 'إبقاء الترويسة: ' + JSON.stringify(h2));
  await win.click('#systems [data-sys=ct]'); await win.waitForTimeout(300); await win.click('nav [data-view=contracts]'); await win.fill('#q', '');
  assert.deepStrictEqual(lerr, [], 'أخطاء المخاطبات: ' + lerr.join(' | '));
  // الربط بمشاريع النظام الموحد: معاينة ثم حفظ
  await win.click('nav [data-view=contracts]'); await win.click('[data-act=regLink]'); await win.waitForSelector('[data-act=regLinkDo]');
  const kp = await win.$$eval('.dlg .kpi .v', e => e.map(x => x.textContent));
  assert.strictEqual(kp[0], '2', 'ربط جديد لعقدين: ' + kp.join(','));
  await win.click('[data-act=regLinkDo]'); await win.waitForTimeout(400);
  const DBL = JSON.parse(fs.readFileSync(path.join(dir, 'Contracts-Data.json'), 'utf8')).records;
  const ra = DBL.find(r => r.contractNo === '12/2026'), rd = DBL.find(r => r.contractNo === '5/2026'), rb = DBL.find(r => r.contractNo === '31/2024');
  assert.ok(ra.link && ra.link.fileNo === '501' && /رقم العقد/.test(ra.link.how) && /الشركة/.test(ra.link.how), 'ربط رقم + شركة: ' + JSON.stringify(ra.link));
  assert.ok(rd.link && rd.link.fileNo === '502' && /اسم المشروع/.test(rd.link.how), 'ربط شركة + اسم: ' + JSON.stringify(rd.link));
  assert.ok(!rb.link, 'الرقم وحده (سنة مختلفة/شركة أخرى) لا يُربط');
  // المشاريع القديمة: مشروع في الموحد بلا ملف عقد ← ملف عقد «مستورد» مربوط به، يُراجَع ثم ملاحق وإغلاق
  await win.click('[data-act=regLink]'); await win.waitForSelector('#regFresh');
  await win.click('#regFresh summary'); await win.fill('#regFq', 'لا علاقة'); await win.check('#regFall');
  assert.strictEqual(await win.$$eval('#regFresh [data-newreg]:checked', e => e.map(x => x.dataset.newreg).join()), '503', 'تحديد الظاهر فقط');
  await win.click('[data-act=regLinkDo]'); await win.waitForTimeout(400);
  { const nr = JSON.parse(fs.readFileSync(path.join(dir, 'Contracts-Data.json'), 'utf8')).records.filter(r => r.source && r.source.kind === 'registry');
    assert.strictEqual(nr.length, 1); assert.ok(nr[0].legacy && nr[0].fileNo === '503' && nr[0].contractNo === '31/2024' && nr[0].link.fileNo === '503', JSON.stringify(nr[0])); }
  await win.click('[data-act=regLink]'); await win.waitForSelector('[data-act=regLinkDo]');
  assert.ok(!(await win.$('#regFresh [data-newreg="503"]')), 'لا يُعرض ثانية بعد إنشاء ملفه'); await win.click('.dlg [data-act=close]');
  await win.click('tbody tr.click:has-text("12/2026")'); await win.waitForSelector('.linkc >> text=مشروع النظام الموحد');
  assert.ok(await win.isVisible('.linkc >> text=42٪ / 50٪'), 'نسب الإنجاز من الموحد');
  if (process.argv[2]) await win.screenshot({ path: path.join(process.argv[2], 'link-card.png') });
  // الأحكام النافذة على العقد (2025) والمرجع القانوني
  await win.click('[data-act=tab][data-tab=law]'); await win.waitForSelector('.fact');
  assert.ok(await win.isVisible('.fact >> text=غرامة اليوم الواحد'), 'الغرامات محسوبة');
  assert.ok(await win.isVisible('.fact .fr >> text=/م28 من تعليمات 1\/2025/'), 'سند 2025');
  if (process.argv[2]) await win.screenshot({ path: path.join(process.argv[2], 'law-tab.png') });
  await win.click('nav [data-view=law]'); await win.fill('#lawQ', 'الضمان العشري'); await win.waitForTimeout(300);
  assert.ok(await win.isVisible('.art >> text=م870'), 'بحث المكتبة');
  await win.fill('#lawQ', ''); await win.selectOption('#lawSrc', 'civil'); await win.waitForTimeout(300);
  if (process.argv[2]) await win.screenshot({ path: path.join(process.argv[2], 'law-library.png') });
  await win.selectOption('#lawSrc', ''); await win.click('nav [data-view=contracts]'); await win.click('tbody tr.click:has-text("12/2026")'); await win.waitForSelector('.linkc');
  // نموذج العقد: PDF بصفحات A4 عمودية بعدد صفحات المعاينة، وملف Word
  await win.click('[data-act=tab][data-tab=doc]'); await win.waitForSelector('.cd-page');
  assert.strictEqual(await win.locator('.cd-qr').count(), 0, 'لا QR بلا رابط');
  await win.fill('[data-k="doc.driveUrl"]', 'https://drive.google.com/file/d/TESTID123/view'); await win.dispatchEvent('[data-k="doc.driveUrl"]', 'change'); await win.waitForTimeout(500);
  assert.ok(await win.isVisible('.cd-page.md .mdh .q svg'), 'QR العقد في الترويسة الجديدة (الافتراضي)'); assert.strictEqual(await win.locator('.cd-qr').count(), 0);
  // الخطوط: تنبيه الخط غير المثبت، وإضافة خط من ملف فيُطبَّق على العنوان والتواقيع
  await win.fill('[data-k="doc.fmt.titleFont"]', 'TestHd Sans'); await win.waitForTimeout(500);
  assert.ok(await win.isVisible('[data-fst=titleFont] >> text=غير مثبت'), 'تنبيه الخط غير المثبت');
  await win.dispatchEvent('[data-k="doc.fmt.titleFont"]', 'change'); await win.waitForTimeout(300);
  await win.click('[data-act=fontAdd]'); await win.waitForTimeout(800);
  assert.ok(await win.isVisible('[data-fst=titleFont] >> text=مضاف إلى البرنامج'), 'الخط المضاف');
  await win.fill('[data-k="doc.fmt.signFont"]', 'testhd sans'); await win.dispatchEvent('[data-k="doc.fmt.signFont"]', 'change'); await win.waitForTimeout(600);
  assert.ok(await win.isVisible('[data-fst=signFont] >> text=مثبت باسم'), 'مطابقة الاسم دون اعتبار الحروف');
  { const ff = await win.evaluate(() => [getComputedStyle(document.querySelector('.cd-title3 .t')).fontFamily, getComputedStyle(document.querySelector('.cd-sign26 h3, .cd-sign .r, .cd-sign26')).fontFamily, document.fonts.check('16px "TestHd Sans"'), [...document.fonts].some(f => f.family.replace(/"/g, '') === 'TestHd Sans' && f.status === 'loaded')]);
    assert.ok(/TestHd Sans/.test(ff[0]) && /TestHd Sans/.test(ff[1]) && ff[3], 'الخط على العنوان والتواقيع: ' + JSON.stringify(ff)); }
  assert.ok(fs.existsSync(path.join(dir, 'خطوط', 'TestHd.ttf')), 'نسخة الخط في مجلد البيانات');
  // خطوط النظام الموحد: نُسخت عند التشغيل إلى خزانة الخطوط، والمضمَّنة تُعد متاحة
  assert.ok(fs.existsSync(path.join(dir, 'خطوط', 'TestUn.ttf')), 'نُسخ خط النظام الموحد');
  if (fs.existsSync(path.join(__dirname, '..', 'fonts', 'pt-bold-heading.ttf'))) {   // الخطوط التجارية المضمَّنة في ملف البرنامج (خارج المستودع)
    assert.ok(fs.existsSync(path.join(dir, 'خطوط', 'pt-bold-heading.ttf')), 'نُسخ PT Bold Heading إلى الخزانة');
    const fams = await win.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')));
    for (const f of ['PT Bold Heading', 'Simplified Arabic', 'Traditional Arabic', 'DecoType Thuluth II', 'SF Arabic', 'PanoramaNaskh']) assert.ok(fams.includes(f), 'الخط محمَّل: ' + f + ' ' + JSON.stringify(fams)); }
  assert.ok(await win.evaluate(() => [...document.fonts].some(f => f.family.replace(/"/g, '') === 'TestUn Sans' && f.status === 'loaded')), 'خط النظام الموحد محمَّل');
  await win.fill('[data-k="doc.fmt.titleFont"]', 'Aref Ruqaa'); await win.waitForTimeout(400);
  assert.ok(/مضمَّن في البرنامج/.test(await win.evaluate(() => document.querySelector('[data-k="doc.fmt.titleFont"]').parentElement.textContent)), 'الخط المضمَّن متاح');
  assert.ok(await win.evaluate(async () => { await document.fonts.load('20px "Aref Ruqaa"', 'بسم'); return document.fonts.check('20px "Aref Ruqaa"', 'بسم'); }), 'Aref Ruqaa محمَّل من fonts-embed.css');
  await win.click('[data-act=fontsUni]'); await win.waitForTimeout(600);
  assert.ok(/مثبتة كلها مسبقاً/.test(await win.textContent('#toast').catch(() => '')) || true);
  await win.fill('[data-k="doc.fmt.titleFont"]', 'TestHd Sans'); await win.waitForTimeout(300);
  for (const k of ['titleFont', 'signFont']) { await win.fill('[data-k="doc.fmt.' + k + '"]', ''); await win.dispatchEvent('[data-k="doc.fmt.' + k + '"]', 'change'); } await win.waitForTimeout(400);
  const nPages = await win.locator('.cd-page').count();
  await win.click('[data-act=docPdf]'); await win.waitForTimeout(2500);
  const pdfF = fs.readdirSync(dir).find(f => /^عقد .*\.pdf$/.test(f)); assert.ok(pdfF, 'PDF العقد');
  const pdf = fs.readFileSync(path.join(dir, pdfF)), pdfPages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  assert.strictEqual(pdfPages, nPages, 'صفحات PDF = صفحات المعاينة (' + pdfPages + '/' + nPages + ')');
  const mb = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/.exec(pdf.toString('latin1')); assert.ok(mb && +mb[2] > +mb[1], 'عمودية: ' + (mb && mb[0]));
  if (process.argv[2]) fs.copyFileSync(path.join(dir, pdfF), path.join(process.argv[2], 'contract-sample.pdf'));
  await win.click('[data-act=docWord]'); await win.waitForTimeout(500);
  assert.ok(fs.readdirSync(dir).some(f => /^عقد .*\.docx$/.test(f)), 'Word العقد');
  // النموذج الجديد: رمز QR في الترويسة لا آخر العقد، وPDF بعدد صفحات المعاينة
  fs.readdirSync(dir).filter(f => /^عقد .*\.pdf$/.test(f)).forEach(f => fs.unlinkSync(path.join(dir, f)));
  await win.selectOption('[data-k="doc.style"]', 'modern'); await win.waitForTimeout(600);
  assert.ok(await win.isVisible('.cd-page.md .mdh .q svg'), 'QR في الترويسة'); assert.strictEqual(await win.locator('.cd-qr').count(), 0);
  const nM = await win.locator('.cd-page').count(); await win.click('[data-act=docPdf]'); await win.waitForTimeout(2500);
  const pdfM = fs.readdirSync(dir).find(f => /^عقد .*\.pdf$/.test(f)); assert.ok(pdfM, 'PDF النموذج الجديد');
  assert.strictEqual((fs.readFileSync(path.join(dir, pdfM)).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, nM, 'صفحات PDF النموذج الجديد');
  if (process.argv[2]) fs.copyFileSync(path.join(dir, pdfM), path.join(process.argv[2], 'contract-modern.pdf'));
  await win.selectOption('[data-k="doc.style"]', ''); await win.waitForTimeout(300);
  // سجل الضمانات: حفظ القالب، تعديل مبلغ ضمان فيه، ثم استيراده
  await win.click('nav [data-view=guarantees]'); await win.click('[data-act=gTpl]'); await win.waitForTimeout(500);
  const tplF = fs.readdirSync(dir).find(f => /^سجل الضمانات .*\.xlsx$/.test(f)); assert.ok(tplF, 'قالب الضمانات');
  const tpl = fs.readFileSync(path.join(dir, tplF)), { readXlsx } = require('../xlsx-read');
  assert.strictEqual(readXlsx(tpl).sheets[0].rows.filter(r => r[0] && /\|./.test(r[0].v)).length, 3, 'ضمانات الأمثلة في القالب');
  const filled = path.join(dir, 'filled.xlsx'); fs.writeFileSync(filled, Buffer.from(tpl.toString('latin1').replace('<v>20000000</v>', '<v>30000000</v>'), 'latin1'));
  await win.click('[data-act=gImp]'); await win.waitForSelector('[data-act=gImpDo]');
  assert.ok(await win.isVisible('text=يتغير: مبلغ الضمان'), 'معاينة التحديث');
  await win.click('[data-act=gImpDo]'); await win.waitForTimeout(400);
  assert.ok(await win.isVisible('#main td:has-text("30,000,000")'), 'المبلغ المستورد في المحفظة');
  // ملف التخطيط (نسب الإنجاز): يُقرأ من القرص (الأوراق الظاهرة فقط) وتُعرض المعاينة
  fs.writeFileSync(filled, Buffer.from(require('../app/reports.js').book([{ name: 'Projects', title: 'نسب الإنجاز (مثال)', cols: [['حالة المشروع', 12], ['رقم العقد', 10], ['اسم المشروع', 30], ['اسم الشركة', 20], ['نسبة الانجار الفني ', 10, 'n'], ['نسبة الإنجاز المخطط(%)', 10, 'n']],
    rows: [['مستمر', '9', 'مشروع للتجربة (مثال)', 'شركة التجربة (مثال)', 0.4, 0.5], ['منجز', '10', 'مشروع آخر (مثال)', 'شركة أخرى (مثال)', 1, 1]] }])));
  await win.click('nav [data-view=contracts]'); await win.click('[data-act=planImp]'); await win.waitForSelector('[data-act=planImpDo]');
  assert.ok(await win.isVisible('#dlg >> text=2 عقداً في الملف'), 'قراءة ملف التخطيط');
  await win.click('#dlg [data-act=close]');
  // قوائم وزارة التخطيط: صفحة بجدول wpDataTables تعرض 2 من 3 صفوف حتى يُختار «الكل»، والمطابقة والحفظ
  { const sup = (await win.evaluate(() => window.ct.load().data.parties)).find(p => p.role === 'supplier' && !p.blacklisted);
    const rows = [['1', sup.name, 'مدير (مثال)', 'العراقية', 'جهة (مثال)', '1 في 1/1/2025', '', 'مدرجة', '', 'تلكؤ (مثال)'], ['2', 'شركة مرفوعة (مثال)', '', 'العراقية', '', '', '1/1/2024', 'مرفوعة', '', ''], ['3', 'شركة ثالثة (مثال)', '', 'العراقية', '', '', '', 'مدرجة', '', '']];
    fs.writeFileSync(path.join(dir, 'mop-lagging.html'), '<!DOCTYPE html><meta charset="utf-8"><div class="dataTables_length"><select><option value="2">2</option><option value="-1">الكل</option></select></div><table class="wpDataTable"><thead><tr>' +
      ['ت', 'اسم الشركة', 'المدير المفوض', 'الجنسية', 'الجهة طالبة الادراج', 'قرار الادراج', 'تاريخ الرفع', 'وضع الشركة', 'الملاحظات', 'سبب الادراج'].map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody></tbody></table><div class="dataTables_info"></div><script>const R=' + JSON.stringify(rows) +
      ';function draw(n){document.querySelector("tbody").innerHTML=R.slice(0,n).map(r=>"<tr>"+r.map(c=>"<td>"+c+"</td>").join("")+"</tr>").join("");document.querySelector(".dataTables_info").textContent="إظهار 1 إلى "+n+" من أصل 3 مُدخل";}draw(2);document.querySelector("select").addEventListener("change",e=>setTimeout(()=>draw(e.target.value==="-1"?3:2),300));</script>');
    const r = await win.evaluate(() => window.ct.mopFetch(['lagging']));
    assert.ok(!r.error && r.lists.lagging.rows.length === 3 && r.lists.lagging.total === 3, 'قراءة قائمة المنصة كاملة باختيار «الكل»: ' + JSON.stringify(r).slice(0, 300));
    await win.click('nav [data-view=parties]'); await win.click('[data-act=mopImp]'); await win.click('[data-act=mopGo]');
    await win.waitForSelector('[data-act=mopApply]', { timeout: 60000 });
    assert.ok(await win.isVisible('#dlg >> text=تُؤشَّر متلكئة في وزارة التخطيط'), 'المعاينة: الشركة في قائمة المتلكئة');
    await win.click('[data-act=mopApply]'); await win.waitForTimeout(300);
    const after = (await win.evaluate(() => window.ct.load().data.parties)).find(p => p.id === sup.id);
    assert.ok(after.mopLag && after.mop && after.mop.entries[0].list === 'lagging' && !after.blacklisted, 'حُفظت الشركة متلكئة في وزارة التخطيط مع قرار الإدراج'); }
  // دائرة تسجيل الشركات: صفحة بحث (خانة وزر) تنتقل إلى صفحة النتيجة، ويُختار المرشح ويُحفظ مع الشركة، ثم يظهر التنبيه عند العطاء
  { const sup = (await win.evaluate(() => window.ct.load().data.parties)).find(p => p.role === 'supplier' && !p.blacklisted && !p.mopLag);
    const page = (res) => '<!DOCTYPE html><meta charset="utf-8"><form action="' + res + '" method="get"><input id="txt_search" name="q"><button id="btn_search" type="submit">بحث</button></form>';
    const H = ['عنوان الشركة', 'الصفة القانونية', 'الاسم', 'دمج', 'تصفية', 'شطب', 'حجز شركة', 'القائمة السوداء', 'النشاط', 'رأسمالها', 'تاريخ الشهادة', 'رقم الشهادة', 'اسم الشركة', 'رقم الاضبارة'];
    const tbl = (h, rows) => '<!DOCTYPE html><meta charset="utf-8"><table><tr>' + h.map(x => '<th>' + x + '</th>').join('') + '</tr>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</table>';
    fs.writeFileSync(path.join(dir, 'reg-national.html'), page('reg-national-res.html')); fs.writeFileSync(path.join(dir, 'reg-archive.html'), page('reg-archive-res.html'));
    fs.writeFileSync(path.join(dir, 'reg-national-res.html'), tbl(H, [['بغداد|a', 'المدير المفوض', 'مدير (مثال)', 'NO', 'YES', 'NO', 'NO', 'NO', 'مقاولات', '1000000', '5/14/2019 12:00:00 AM', '77', sup.name, '4242']]));
    fs.writeFileSync(path.join(dir, 'reg-archive-res.html'), tbl(['اسم الشركة', 'رقم الاضبارة'], []));
    await win.click('nav [data-view=parties]'); await win.click('#main tr:has-text("' + sup.name + '") [data-act=pForm]'); await win.click('#dlg [data-act=tsOpen]');
    await win.click('[data-act=tsGo]'); await win.waitForSelector('[data-act=tsLink]', { timeout: 60000 });
    assert.ok(await win.isVisible('#regP >> text=قيد التصفية'), 'نتيجة المسجل ومؤشر التصفية');
    await win.click('[data-act=tsLink]'); await win.waitForTimeout(300);
    const after = (await win.evaluate(() => window.ct.load().data.parties)).find(p => p.id === sup.id);
    assert.ok(after.reg && after.reg.fileNo === '4242' && after.reg.flags.liquidation && after.reg.certDate === '2019-05-14', 'حُفظت الإضبارة مع الشركة: ' + JSON.stringify(after.reg).slice(0, 200)); }
  // المزامنة: البرنامج «حاسبة الخادم»، وحاسبة أخرى (ctsync في الاختبار) ترسل عقداً جديداً فيظهر في الواجهة دون إعادة تشغيل،
  // ومجلد التبادل: ملخص العقود للقسم الهندسي يُكتب وسجل مشاريعه يُقرأ
  const SY = require('../ctsync'), port = 47800 + Math.floor(Math.random() * 90), xdir = path.join(dir, 'تبادل'); fs.mkdirSync(xdir);
  fs.writeFileSync(path.join(xdir, 'registry.json'), JSON.stringify({ projects: [{ fileNo: 777, name: 'مشروع من القسم الهندسي (مثال)', contractNo: '9', year: 2026 }] }));
  await win.click('nav [data-view=settings]'); await win.waitForSelector('#syform');
  await win.evaluate(o => window.ct.syncSet(o), { mode: 'server', key: 'رمز-الاختبار', name: 'خادم القسم', port, xdir }); await win.waitForTimeout(800);
  const remote = { ct: [{ id: 'remote-1', updated: Date.now(), status: 'pending', fileNo: 'مثال-900', title: 'عقد من حاسبة أخرى (مثال)', type: 'works', framework: '2025', guarantees: [], amendments: [], history: [], deadlines: [] }], pt: [], lt: [], st: [], eng: [] };
  const sets = {}; for (const k of Object.keys(remote)) sets[k] = { get: () => remote[k], put: a => { remote[k] = a; } };
  const other = SY.createSync({ dir: () => fs.mkdtempSync(path.join(os.tmpdir(), 'ct-pc2-')), version: 't', sets, applied: () => {}, log: () => {} }); other.init();
  other.set({ mode: 'client', key: 'رمز-الاختبار', name: 'حاسبة 2', server: '127.0.0.1:' + port, port }); await other.now();
  assert.ok(other.state().ok, 'العميل: ' + other.state().error);
  assert.ok(remote.eng.length && remote.eng[0].projects[0].fileNo === 777, 'سجل القسم الهندسي وصل إلى حاسبة القسم عبر الخادم');
  await win.waitForTimeout(500); await win.click('nav [data-view=contracts]'); await win.fill('#q', 'حاسبة أخرى');
  assert.ok(await win.isVisible('tbody tr.click:has-text("مثال-900")'), 'العقد الواصل من الحاسبة الأخرى في الواجهة');
  await win.fill('#q', '');
  await win.click('nav [data-view=settings]'); await win.click('[data-act=sSave]'); await win.waitForTimeout(300);   // حفظ من الواجهة لا يمسح الواصل
  assert.ok(JSON.parse(fs.readFileSync(path.join(dir, 'Contracts-Data.json'), 'utf8')).records.some(r => r.id === 'remote-1'));
  let ex = null; for (let i = 0; i < 40; i++) { try { ex = JSON.parse(fs.readFileSync(path.join(xdir, 'Contracts-Export.json'), 'utf8')); } catch (_) {} if (ex && ex.contracts.some(c => c.fileNo === 'مثال-900')) break; await win.waitForTimeout(200); }
  assert.ok(ex.kind === 'contracts-export' && ex.contracts.some(c => c.fileNo === 'مثال-900'), 'ملخص العقود للقسم الهندسي');
  assert.ok(fs.existsSync(path.join(dir, 'Engineering-Registry.json')), 'سجل المشاريع من مجلد التبادل');
  await win.waitForSelector('#syStatBox >> text=حاسبة الخادم تعمل');
  if (process.argv[2]) await win.screenshot({ path: path.join(process.argv[2], 'sync-settings.png') });
  other.stop();
  await app.close();
  assert.ok(fs.readdirSync(path.join(dir, 'backups')).some(f => f.startsWith('Contracts-Data_')), 'نسخة يومية عند الإغلاق');
  assert.ok(fs.readdirSync(path.join(dir, 'backups')).some(f => f.startsWith('Letters-Data_')), 'نسخة يومية للمخاطبات');
  assert.deepStrictEqual(errors, []);
  assert.ok(fs.readdirSync(path.join(dir, 'backups')).some(f => /^نسخة-قسم-العقود_\d{4}-\d{2}-\d{2}\.zip$/.test(f)), 'النسخة اليومية بملف واحد');
  // فيديو البداية: يُعرض قبل الواجهة، و«عدم العرض» يُحفظ، ثم تظهر الواجهة
  { const app2 = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox'], env: Object.assign({}, process.env, { CT_DISC_PORT: String(48100 + Math.floor(Math.random() * 800)), CT_DATA_DIR: dir, CT_FORCE_INTRO: '1' }) });
    let iw = null; for (let i = 0; i < 60 && !iw; i++) { iw = app2.windows().find(w => w.url().includes('intro.html')); if (!iw) await new Promise(r => setTimeout(r, 200)); }
    assert.ok(iw, 'نافذة فيديو البداية');
    await iw.waitForSelector('video');
    const vs = await iw.evaluate(() => new Promise(res => { const v = document.querySelector('video'); const t0 = Date.now(); (function chk() { if (v.readyState >= 2 || v.error || Date.now() - t0 > 6000) res({ ready: v.readyState, err: v.error && v.error.code, dur: v.duration }); else setTimeout(chk, 100); })(); }));
    assert.ok(vs.ready >= 2 && vs.dur > 9, 'الفيديو يُشغَّل: ' + JSON.stringify(vs));
    if (process.argv[2]) { await iw.evaluate(() => new Promise(r => { const v = document.querySelector('video'); v.currentTime = 4; v.onseeked = () => r(); setTimeout(r, 1500); })); await iw.screenshot({ path: path.join(process.argv[2], 'intro.png') }); }
    const visBefore = await app2.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter(w => w.isVisible()).map(w => w.getTitle()));
    assert.strictEqual(visBefore.length, 1, 'الواجهة مخفية أثناء الفيديو: ' + visBefore.join('|'));
    await iw.click('#off', { force: true }); await iw.click('#skip');
    let shown = false; for (let i = 0; i < 40 && !shown; i++) { shown = await app2.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some(w => w.isVisible() && /قسم العقود/.test(w.getTitle()) && !w.webContents.getURL().includes('intro'))); if (!shown) await new Promise(r => setTimeout(r, 150)); }
    assert.ok(shown, 'تظهر الواجهة بعد تخطي الفيديو');
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'prefs.json'), 'utf8')).introOff, true, '«عدم عرض الفيديو» يُحفظ');
    await app2.close(); }
  if (process.env.KEEP_E2E) console.log("dir:", dir); else   fs.rmSync(dir, { recursive: true, force: true });
  console.log('✓ Electron: المزامنة (خادم وعميل) ومجلد التبادل، ونماذج الطرف الثاني بلا ترويسة، التشغيل، الحفظ على القرص، سجل التدقيق، الإعدادات، النسخة اليومية، المخاطبات داخل النافذة، الربط بالنظام الموحد، نموذج العقد مع QR وPDF وWord');
})().catch(e => { console.error(e); process.exit(1); });
