// 2.43.1 واتساب: أمر إداري من «المخاطبات» طُبع دون عدد (العدد يُكتب باليد) أو أسماؤه في المتن ← إشعار؛ وفتح واتساب داخل البرنامج (ربط QR). بيانات تجريبية: node test-wain.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'wain-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  // واتساب ويب وهمي محلي (لا اتصال بالإنترنت في الاختبار)
  const hits = []; const srv = http.createServer((q, s) => { hits.push({ url: q.url, ua: q.headers['user-agent'] || '' }); s.writeHeader(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end('<!doctype html><title>WA</title><h1 id="qr">رمز QR تجريبي</h1><a id="ext" href="https://example.org/x">خارجي</a>'); });
  await new Promise(r => srv.listen(48677, '127.0.0.1', r)); const WEB = 'http://127.0.0.1:48677';
  const RG = mk('r'), DD = mk('d'), REG = path.join(RG, 'registry.json');
  const G = { projects: [{ fileNo: '901', name: 'مشروع تجريبي أ', status: 'مستمر', resident: 'سالم تجريبي احمد' }],
    engineers: [{ name: 'سالم تجريبي احمد', phone: '07700000001' }, { name: 'نور تجريبي علي', phone: '07800000002' }, { name: 'كريم تجريبي حسن', phone: '07900000003' }, { name: 'هدى تجريبية كاظم', phone: '07500000004' }],
    links: {}, meta: {}, source: 'test', updated: new Date().toISOString() };
  fs.writeFileSync(REG, JSON.stringify(G));
  fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify({ finAlways: true })); const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
  const LT = path.join(DD, 'Letters-Data.json'); const base = { type: 'order', date: '2026/12/28', subject: 'تشكيل لجنة تجريبية', updated: Date.now(), tables: [] };
  fs.writeFileSync(LT, JSON.stringify({ records: [], settings: {} }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48646', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_TG_API: 'http://127.0.0.1:9', UNI_TG_FIRST: '1500', UNI_TG_MS: '2000', UNI_WA_WEB: WEB } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(2500);
  try {
    await app.evaluate(({ shell }) => { global.__wa = []; shell.openExternal = u => { global.__wa.push(u); return Promise.resolve(); }; });
    await pg.evaluate(() => window.desktop.go('lk')); await sleep(800); await pg.evaluate(() => document.querySelector('[data-tgopen]').click()); await sleep(600);
    await pg.evaluate(() => { const c = document.getElementById('pplOn'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(800);
    // ١) أمر طُبع وبقي «مسودة» بلا عدد (اسم في جدول) ٢) أسماء في المتن كأسطر مرقمة ٣) صفوف | في المتن ٤) مسودة لم تُطبع ← لا شيء
    const now = Date.now();
    fs.writeFileSync(LT, JSON.stringify({ settings: {}, records: [
      Object.assign({}, base, { id: 'P1', status: 'draft', no: '', out: { at: now, k: 'print' }, outs: [{ at: now, k: 'print' }], tables: [{ cols: ['الاسم'], rows: [['م. سالم تجريبي احمد']] }] }),
      Object.assign({}, base, { id: 'P2', status: 'draft', no: '', out: { at: now, k: 'pdf' }, body: 'استناداً إلى الصلاحيات المخولة لنا تقرر تشكيل لجنة من السادة المدرجة أسماؤهم أدناه لغرض متابعة الأعمال وتدقيق الكشوفات الخاصة بالمشروع وتقديم تقرير مفصل بذلك:\n1. {*:المهندس نور تجريبي علي} / رئيساً\n2. ر.م. كريم تجريبي حسن / عضواً' }),
      Object.assign({}, base, { id: 'P3', status: 'sent', no: '77', body: 'تقرر ما يأتي:\n| ت | الاسم | الصفة |\n| 1 | هدى تجريبية كاظم | عضواً |' }),
      Object.assign({}, base, { id: 'P4', status: 'draft', no: '', body: '1. سالم تجريبي احمد / رئيساً' }) ] }));
    await sleep(4500);
    let s = await pg.evaluate(() => window.desktop.tg.state()); const names = s.queue.map(q => q.name).sort();
    ok('أمر طُبع دون عدد (العدد يُكتب باليد) ← إشعار لمن في جدوله', names.includes('سالم تجريبي احمد'), JSON.stringify(names));
    ok('أسماء مكتوبة في متن الأمر (أسطر مرقمة، بتنسيق غامق ولقب) ← إشعار لكل منهم', names.includes('نور تجريبي علي') && names.includes('كريم تجريبي حسن'), JSON.stringify(names));
    ok('أسماء في صفوف جدول داخل المتن (|) ← إشعار', names.includes('هدى تجريبية كاظم'), JSON.stringify(names));
    ok('مسودة لم تُطبع ولا عدد لها ← إشعار أيضاً «أمر إداري قيد الإصدار» (بطلب المدير)', names.filter(n => n === 'سالم تجريبي احمد').length === 2 && names.length === 5 && s.queue.some(q => q.name === 'سالم تجريبي احمد' && /أمر إداري قيد الإصدار في 2026\/12\/28/.test(q.text)), JSON.stringify(s.queue.map(q => q.name + ':' + q.text.split('\n')[1])));
    // لجنة تدقيق السلف: order{no,date} + committee[] — المسودة بلا عدد تُشعَر، ثم كتابة العدد لا تكرر، والعدد نفسه في ملف آخر لا يكرر، والمقيم غير عضو اللجنة لا يُشعَر
    const AD = path.join(DD, 'Advances-Data.json'), adRec = (id, no, mem) => ({ id, updated: Date.now(), project: { name: 'مشروع تجريبي أ', resident: 'سالم تجريبي احمد' }, order: { no, date: '2026/12/29' }, committee: mem.map(n => ({ hon: 'المهندس', name: n, title: 'عضواً' })), advances: [] });
    let q0 = (await pg.evaluate(() => window.desktop.tg.state())).queue.length;
    fs.writeFileSync(AD, JSON.stringify({ records: [adRec('A1', '', ['كريم تجريبي حسن'])] })); await sleep(4500);
    s = await pg.evaluate(() => window.desktop.tg.state()); let aq = s.queue.slice(q0);
    ok('السلف: أمر تشكيل لجنة مسودة بلا عدد ← إشعار لعضو اللجنة «قيد الإصدار»، لا للمقيم', aq.length === 1 && aq[0].name === 'كريم تجريبي حسن' && /أمر إداري قيد الإصدار/.test(aq[0].text) && /مشروع تجريبي أ/.test(aq[0].text), JSON.stringify(aq.map(q => q.name + ':' + q.text.split('\n')[1])));
    fs.writeFileSync(AD, JSON.stringify({ records: [adRec('A1', '18243', ['كريم تجريبي حسن']), adRec('A2', '18243', ['كريم تجريبي حسن', 'نور تجريبي علي'])] })); await sleep(4500);
    s = await pg.evaluate(() => window.desktop.tg.state()); aq = s.queue.slice(q0);
    ok('كتابة العدد بعد ذلك لا تكرر الإشعار، والعدد نفسه في ملف آخر لا يكرر، والعضو الجديد يُشعَر', aq.length === 2 && aq.filter(q => q.name === 'كريم تجريبي حسن').length === 1 && aq.some(q => q.name === 'نور تجريبي علي' && /ذي العدد 18243/.test(q.text)), JSON.stringify(aq.map(q => q.name + ':' + q.text.split('\n')[1] + ':' + q.kind)) + ' len=' + aq.length);
    // الوضع الافتراضي: تطبيق واتساب المثبت (كما كان)
    const id1 = s.queue.find(q => q.name === 'هدى تجريبية كاظم').id; const r1 = await pg.evaluate(i => window.desktop.tg.qsend(i), id1);
    const u1 = await app.evaluate(() => global.__wa.slice());
    ok('افتراضياً يبقى فتح تطبيق واتساب المثبّت كما كان', r1.via === 'app' && /^whatsapp:\/\/send\?phone=9647500000004&text=/.test(u1[0] || ''), JSON.stringify([r1.via, u1[0] && u1[0].slice(0, 60)]));
    // تفعيل «واتساب داخل البرنامج»
    await pg.evaluate(() => window.TgUI.open()); await sleep(500);
    const ui = await pg.evaluate(() => ({ cb: !!document.getElementById('waIn'), wl: !!document.querySelector('#tgDlg [data-t="wl"]'), wo: !!document.querySelector('#tgDlg [data-t="wo"]') }));
    ok('النافذة فيها خيار «فتح واتساب داخل البرنامج» وزرّا الربط والفصل', ui.cb && ui.wl && ui.wo, JSON.stringify(ui));
    await pg.evaluate(() => { const c = document.getElementById('waIn'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(500);
    s = await pg.evaluate(() => window.desktop.tg.state()); ok('الخيار يُحفظ', s.waIn === true);
    const wins0 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
    await pg.evaluate(() => document.querySelector('#tgDlg [data-t="wl"]').click()); await sleep(1500);
    const w1 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(w => ({ t: w.getTitle(), u: w.webContents.getURL(), p: w.webContents.session.getStoragePath ? String(w.webContents.session.getStoragePath() || '') : '' })));
    const waw = w1.find(w => w.u.startsWith(WEB));
    ok('«ربط واتساب (QR)» يفتح نافذة واتساب ويب داخل البرنامج', !!waw && w1.length === wins0 + 1, JSON.stringify(w1.map(w => w.u)));
    ok('النافذة بجلسة مستقلة محفوظة (لا تشارك جلسة الأنظمة)', !!waw && /Partitions[\\/]+wa/i.test(waw.p), waw && waw.p);
    ok('تُعرَّف كمتصفح Chrome عادي (واتساب ويب يرفض غيره)', hits.length && /Chrome\//.test(hits[hits.length - 1].ua) && !/Electron|AnbarEngineering/i.test(hits[hits.length - 1].ua), hits.length && hits[hits.length - 1].ua);
    // إرسال إشعار شخص عبر النافذة الداخلية
    const id2 = s.queue.find(q => q.name === 'نور تجريبي علي' && /تشكيل لجنة تجريبية/.test(q.text)).id; const before = (await app.evaluate(() => global.__wa.length));
    const r2 = await pg.evaluate(i => window.desktop.tg.qsend(i), id2); await sleep(1200);
    const last = hits[hits.length - 1].url, after = await app.evaluate(() => global.__wa.length);
    ok('«📲 إرسال» يفتح محادثة الشخص داخل البرنامج والنص مكتوب', r2.via === 'inapp' && /^\/send\?phone=9647800000002&text=/.test(last) && decodeURIComponent(last).includes('ورد اسمكم في أمر إداري قيد الإصدار'), last.slice(0, 80));
    ok('لا يُفتح تطبيق خارجي في هذا الوضع، والنص في الحافظة أيضاً', after === before && (await app.evaluate(({ clipboard }) => clipboard.readText())).includes('نور تجريبي علي'));
    ok('نافذة واحدة فقط تُعاد استعمالها', (await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)) === wins0 + 1);
    // الموقف إلى المجموعة ← الصفحة الرئيسية لواتساب (اختيار المجموعة) والنص في الحافظة
    const r3 = await pg.evaluate(() => window.desktop.tg.wa(false)); await sleep(800);
    ok('«موقف اللجان إلى واتساب» يفتح النافذة الداخلية لاختيار المجموعة', r3.via === 'inapp' && hits[hits.length - 1].url === '/', hits[hits.length - 1].url);
    // أمان: الروابط الخارجية لا تُفتح داخل النافذة
    await app.evaluate(({ BrowserWindow }, WEB) => { const w = BrowserWindow.getAllWindows().find(x => x.webContents.getURL().startsWith(WEB)); return w.webContents.executeJavaScript("document.getElementById('ext').click()"); }, WEB); await sleep(800);
    const w2 = await app.evaluate(({ BrowserWindow }, WEB) => BrowserWindow.getAllWindows().find(x => x.webContents.getURL().startsWith(WEB)) ? 'stay' : 'left', WEB);
    const ext = await app.evaluate(() => global.__wa.slice(-1)[0]);
    ok('رابط خارجي داخل واتساب يُفتح في المتصفح لا داخل النافذة', w2 === 'stay' && ext === 'https://example.org/x', String(ext));
    // إغلاق النافذة يحرر الذاكرة؛ فصل الربط يمسح الجلسة
    await app.evaluate(({ BrowserWindow }, WEB) => BrowserWindow.getAllWindows().find(x => x.webContents.getURL().startsWith(WEB)).close(), WEB); await sleep(600);
    ok('إغلاق نافذة واتساب يحرر ذاكرتها (لا تبقى تعمل في الخلفية)', (await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)) === wins0);
    const lo = await pg.evaluate(() => window.desktop.tg.waLogout()); ok('«فصل الربط» يعمل', lo && lo.ok);
    await pg.evaluate(() => { const c = document.getElementById('waIn'); if (c) { c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); } }); await sleep(400);
    ok('إيقاف الخيار يعيد فتح تطبيق واتساب المثبّت', (await pg.evaluate(() => window.desktop.tg.state())).waIn === false);
    // 2.43.2 نافذة الإشعارات: واتساب فقط (لا Google Chat ولا تليغرام)، ووقت الموقف اليومي باقٍ
    const dl = await pg.evaluate(() => { const d = document.querySelector('.tgb'); return d ? { t: d.textContent, gc: !!d.querySelector('#gcU'), tok: !!d.querySelector('#tgTok'), hr: !!d.querySelector('#tgHr'), wa: !!d.querySelector('[data-t=wa]') } : null; });
    ok('نافذة الإشعارات: واتساب فقط — أُزيلت إعدادات Google Chat وتليغرام وبقي وقت الموقف اليومي', dl && !dl.gc && !dl.tok && dl.hr && dl.wa && !/Google Chat|تليغرام/.test(dl.t), dl && JSON.stringify({ gc: dl.gc, tok: dl.tok, hr: dl.hr }));
    // 2.43.2 الموقف اليومي إلى واتساب يعمل والمبالغ محجوبة (كان يعطي «تعذّر»)؛ موقف المدير يبقى للمدير
    fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify({ finAlways: false })); await pg.evaluate(() => window.desktop.finHide()); await sleep(300);
    const dly = await pg.evaluate(() => window.desktop.tg.wa(false)), dm = await pg.evaluate(() => window.desktop.tg.wa(true));
    const clip = await app.evaluate(({ clipboard }) => clipboard.readText());
    ok('الموقف اليومي (دون مبالغ) يُرسل إلى واتساب حتى والمبالغ محجوبة، والنص في الحافظة', dly && dly.ok && /الموقف اليومي للمشاريع/.test(clip) && !/مليار/.test(clip), JSON.stringify(dly).slice(0, 120));
    ok('موقف المدير (مع المبالغ) لا يُرسل والمبالغ محجوبة', dm && dm.error && !dm.ok, JSON.stringify(dm));
    ok('الموقف اليومي بلا «متوسط الإنجاز» العام', !/متوسط الإنجاز/.test(clip));
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  } catch (e) { ok('exception', false, String(e && e.stack || e).slice(0, 400)); }
  await app.close(); srv.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 260) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
