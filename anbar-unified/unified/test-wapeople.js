// 2.39.0 إشعار الأشخاص على أرقامهم (واتساب): أمر إداري فيه اسم مهندس له هاتف، وصدور استلام / أمر تغيير / مدة / إطلاق تأمينات ← المقيم. بيانات تجريبية: node test-wapeople.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'wap-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const RG = mk('r'), DD = mk('d'), REG = path.join(RG, 'registry.json');
  const G = { projects: [{ fileNo: '901', name: 'مشروع تجريبي أ', status: 'مستمر', resident: 'المهندس سالم تجريبي احمد' }, { fileNo: '902', name: 'مشروع تجريبي ب', status: 'مستمر', resident: 'نور تجريبي علي' }],
    engineers: [{ name: 'سالم تجريبي احمد', role: 'مهندس مقيم', phone: '07700000001' }, { name: 'نور تجريبي علي', role: 'مهندس مقيم', phone: '7800000002' }, { name: 'كريم تجريبي حسن', role: 'مشرف', phone: '07900000003' }, { name: 'بلا هاتف تجريبي', phone: '' }],
    links: { 901: { co: { orders: 1, at: 'x' }, du: { ext: 30, at: 'x' }, ad: { count: 2, last: '2026/11/1' } }, 902: { ac: { records: [] } } }, meta: {}, source: 'test', updated: new Date().toISOString() };
  fs.writeFileSync(REG, JSON.stringify(G));
  fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify({ finAlways: true })); const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
  const AD = path.join(DD, 'Advances-Data.json'); fs.writeFileSync(AD, JSON.stringify({ projects: [{ id: 'a0', committee: { orderNo: '100', orderDate: '2026/1/1', members: [{ name: 'كريم تجريبي حسن' }] } }] }));
  const LT = path.join(DD, 'Letters-Data.json'), ltRec = (id, no, nm, st) => ({ id, type: 'order', status: st, no, date: '2026/12/25', subject: 'تشكيل لجنة الاستلام النهائي لمشروع تجريبي', updated: Date.now(), tables: [{ cols: ['الاسم', 'مكان العمل', 'الصفة'], rows: [['المهندس ' + nm, 'جهة تجريبية', 'رئيس اللجنة']] }] });
  fs.writeFileSync(LT, JSON.stringify({ records: [ltRec('L0', '55', 'كريم تجريبي حسن', 'sent')], settings: {} }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48645', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_TG_API: 'http://127.0.0.1:9', UNI_TG_FIRST: '1500', UNI_TG_MS: '2000' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(2500);
  const cfg = () => JSON.parse(fs.readFileSync(path.join(DD, 'telegram-config.json'), 'utf8'));
  try {
    await app.evaluate(({ shell }) => { global.__wa = []; shell.openExternal = u => { global.__wa.push(u); return Promise.resolve(); }; });
    await pg.evaluate(() => window.desktop.go('lk')); await sleep(800); await pg.evaluate(() => document.querySelector('[data-tgopen]').click()); await sleep(600);
    await pg.evaluate(() => { const c = document.getElementById('pplOn'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(800);
    let s = await pg.evaluate(() => window.desktop.tg.state()); ok('التفعيل: لا إشعار عن الأوامر والإصدارات السابقة', s.ppl && s.queue.length === 0, JSON.stringify(s.queue));
    // أمر إداري جديد فيه اسم مهندس له هاتف + أمر تغيير جديد + مدة + استلام + أمر لمشروع جديد لا يُعرف مقيمه
    fs.writeFileSync(AD, JSON.stringify({ projects: [{ id: 'a0', committee: { orderNo: '100', orderDate: '2026/1/1', members: [{ name: 'كريم تجريبي حسن' }] } }, { id: 'a1', committee: { orderNo: '18243', orderDate: '2026/7/22', members: [{ name: 'المهندسة نور تجريبي علي' }, { name: 'بلا هاتف تجريبي' }] } }] }));
    const G2 = JSON.parse(fs.readFileSync(REG, 'utf8')); G2.links['901'].co.orders = 2; G2.links['901'].du = { ext: 60, curEnd: '2027/3/1' }; G2.links['902'].ac = { records: [{ typeLabel: 'شهادة الاستلام الأولي', serial: '7', statusLabel: 'صادرة' }] }; G2.links['902'].co = { orders: 1 }; G2.links['901'].ad = { count: 3, last: '2026/12/20' };
    fs.writeFileSync(REG, JSON.stringify(G2)); await sleep(4500);
    s = await pg.evaluate(() => window.desktop.tg.state()); if (process.env.DBG) { console.log('Q', JSON.stringify(s.queue).slice(0, 600)); const c0 = cfg(); console.log('CFG', JSON.stringify({ ppl: c0.ppl, init: c0.pplInit, lk: c0.lkSnap, seen: c0.ordSeen })); console.log('REG', fs.readFileSync(REG, 'utf8').slice(0, 900)); }
    const by = k => s.queue.filter(q => q.text.includes(k));
    ok('أمر إداري فيه اسم مهندس له هاتف ← إشعار له وحده (لا للاسم بلا هاتف، ولا للأمر القديم)', by('الأمر الإداري ذي العدد 18243').length === 1 && by('18243')[0].name === 'نور تجريبي علي' && by('18243')[0].phone === '07800000002' && !by('العدد 100').length, JSON.stringify(s.queue.map(q => q.name + ':' + q.text.split('\n')[1])));
    ok('أمر تغيير جديد ← إشعار مقيم المشروع', by('صدر أمر تغيير جديد للمشروع 901').length === 1 && by('للمشروع 901')[0].name === 'سالم تجريبي احمد');
    ok('مدة إضافية ← إشعار المقيم مع تاريخ انتهاء العقد', by('صدرت مدة إضافية').length === 1 && /60 يوم/.test(by('صدرت مدة')[0].text) && /2027\/3\/1/.test(by('صدرت مدة')[0].text));
    ok('صدور الاستلام ← إشعار مقيم المشروع، وأول أمر تغيير لمشروع آخر يُرصد', by('شهادة الاستلام الأولي 7').length === 1 && by('شهادة الاستلام')[0].name === 'نور تجريبي علي' && by('صدر أمر تغيير جديد للمشروع 902').length === 1);
    ok('سلفة جديدة ← إشعار المقيم برقمها وتاريخها', by('صدرت سلفة جديدة للمشروع 901').length === 1 && /السلفة رقم 3 في 2026\/12\/20/.test(by('صدرت سلفة')[0].text));
    const G3 = JSON.parse(fs.readFileSync(REG, 'utf8')); G3.links['902'].co = { orders: 2, items: [{ no: 1, decNo: '5' }, { no: 2, decNo: '' }] }; fs.writeFileSync(REG, JSON.stringify(G3)); await sleep(4500);
    s = await pg.evaluate(() => window.desktop.tg.state()); ok('أمر تغيير مسودة (بلا عدد قرار) لا يُرسل', by('صدر أمر تغيير جديد للمشروع 902').length === 1 && s.queue.filter(q => q.text.includes('للمشروع 902') && q.text.includes('أمر تغيير')).length === 1);
    ok('النص يبدأ بالسلام باسم الشخص وينتهي بتوقيع القسم', s.queue.every(q => /^السلام عليكم /.test(q.text) && /قسم الشؤون الهندسية/.test(q.text)), s.queue[0] && s.queue[0].text);
    await pg.evaluate(() => window.TgUI.open()); await sleep(600); const dl = await pg.evaluate(() => document.getElementById('tgDlg').innerText);
    ok('القائمة تظهر في النافذة بأزرار «📲 إرسال»', (dl.match(/📲 إرسال/g) || []).length >= 4, dl.slice(0, 300));
    const toast = await pg.evaluate(() => { const t = document.getElementById('waToast'); return t && !t.hidden ? t.innerText : ''; }); ok('تنبيه داخل البرنامج بعدد الإشعارات الجديدة', /إشعار للأشخاص بانتظار الإرسال/.test(toast), toast);
    const id = by('18243')[0].id; await pg.evaluate(i => document.querySelector(`#tgDlg [data-t="qs"][data-id="${i}"]`).click(), id); await sleep(800);
    const w = await app.evaluate(async ({ clipboard }) => ({ u: global.__wa.slice(), c: String(await clipboard.readText()) }));
    ok('«📲 إرسال» يفتح محادثة الشخص نفسه في واتساب والنص مكتوب', w.u.length === 1 && w.u[0].startsWith('whatsapp://send?phone=9647800000002&text=') && decodeURIComponent(w.u[0].split('text=')[1]).includes('18243') && w.c.includes('18243'), 'CLIP=' + w.c.slice(0, 80) + ' DEC=' + decodeURIComponent(w.u[0].split('text=')[1] || '').slice(0, 120));
    s = await pg.evaluate(() => window.desktop.tg.state()); ok('بعد الإرسال يخرج من قائمة الانتظار، ولا يتكرر في الفحص التالي', !s.queue.some(q => q.id === id) && s.queue.length === 5, JSON.stringify(s.queue.map(q => q.name)));
    await sleep(4500); s = await pg.evaluate(() => window.desktop.tg.state()); ok('لا تكرار للأحداث نفسها', s.queue.length === 5 && !s.queue.some(q => q.text.includes('18243')));
    const id2 = s.queue[0].id; await pg.evaluate(i => window.desktop.tg.qdrop(i), id2); s = await pg.evaluate(() => window.desktop.tg.state()); ok('«حذف» يزيل الإشعار دون إرسال', s.queue.length === 4);
    ok('الأرقام لا تُكتب إلا في ملف إعداد الحاسبة (لا في السجل المشترك)', !fs.readFileSync(REG, 'utf8').includes('waQ') && !!cfg().waQ);
    const n0 = (await pg.evaluate(() => window.desktop.tg.state())).queue.length;
    fs.writeFileSync(LT, JSON.stringify({ records: [ltRec('L0', '55', 'كريم تجريبي حسن', 'sent'), ltRec('L1', '', 'سالم تجريبي احمد', 'draft'), ltRec('L2', '61', 'سالم تجريبي احمد', 'draft')], settings: {} })); await sleep(4500);
    s = await pg.evaluate(() => window.desktop.tg.state()); const lq = s.queue.filter(q => /تشكيل لجنة الاستلام النهائي/.test(q.text));
    /* 2.43.1 بطلب المدير: الأمر الإداري يُشعَر به بمجرد وجوده، حتى المسودة بلا عدد («قيد الإصدار») */
    ok('أمر إداري من «المخاطبات» (جدول الأسماء) ← إشعار للمذكور، بعدده أو «قيد الإصدار» للمسودة، والأمر القديم لا يتكرر', lq.length === 2 && lq.every(q => q.name === 'سالم تجريبي احمد') && lq.some(q => /ذي العدد 61/.test(q.text)) && lq.some(q => /أمر إداري قيد الإصدار/.test(q.text)) && s.queue.length === n0 + 2, JSON.stringify(lq.map(q => q.text.split('\n')[1])));
    await pg.evaluate(() => window.TgUI.open()); await sleep(400); await pg.evaluate(() => document.querySelector('#tgDlg [data-t="rc"]').click()); await sleep(800);
    s = await pg.evaluate(() => window.desktop.tg.state()); const old55 = s.queue.filter(q => /ذي العدد 55/.test(q.text));
    ok('زر «أوامر آخر 7 أيام» يُشعر بأمر سبق التفعيل، دون تكرار ما في القائمة', old55.length === 1 && old55[0].name === 'كريم تجريبي حسن' && s.queue.filter(q => /ذي العدد 61/.test(q.text)).length === 1, JSON.stringify(s.queue.map(q => q.name)));
    const b1 = await pg.evaluate(() => window.desktop.tg.mgrPhone('123')); ok('رقم مدير خاطئ يُرفض', b1 && /رقم غير صحيح/.test(b1.error || ''));
    await pg.evaluate(() => window.TgUI.open()); await sleep(500); await pg.evaluate(() => { document.getElementById('waMph').value = '07711111111'; document.querySelector('#tgDlg [data-t="mph"]').click(); }); await sleep(600);
    await app.evaluate(() => { global.__wa = []; }); await pg.evaluate(() => document.querySelector('#tgDlg [data-t="wa"][data-m="1"]').click()); await sleep(800);
    const wm = await app.evaluate(() => global.__wa.slice()); ok('بعد حفظ رقم المدير: «موقف المدير» يُفتح على محادثته مباشرة، والرقم لا يُحفظ نصاً', /^whatsapp:\/\/send\?phone=9647711111111/.test(wm[0] || '') && !fs.readFileSync(path.join(DD, 'telegram-config.json'), 'utf8').includes('7711111111'), JSON.stringify(wm).slice(0, 120));
    await pg.evaluate(() => { const c = document.getElementById('pplOn'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(400);
    ok('الإيقاف يُحفظ', cfg().ppl === false);
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 400) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
