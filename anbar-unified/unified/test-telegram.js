// 2.38.0 إشعارات تليغرام: إعداد للمدير فقط، الرمز مشفّر لا يُكتب نصاً، الربط برمز لمرة واحدة، رسالة المدير بمبالغ ورسالة المجموعة دونها، توقف مشروع وتقرير شهري جديد: node test-telegram.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const TOK = '123456789:AAH' + 'x'.repeat(32), SENT = [], Q = [], GCS = []; let calls = 0, GCFAIL = 0;
const srv = http.createServer((q, s) => { let b = ''; q.on('data', c => b += c); q.on('end', () => { calls++; const m = /^\/bot([^/]+)\/(\w+)$/.exec(q.url) || [], j = b ? JSON.parse(b) : {}; const out = o => { s.setHeader('Content-Type', 'application/json'); s.end(JSON.stringify(o)); };
  if (/^\/v1\/spaces\//.test(q.url)) { if (GCFAIL) { s.statusCode = GCFAIL; return out({ error: { message: 'denied' } }); } GCS.push({ url: q.url, body: j }); return out({ name: 'spaces/x/messages/y' }); }
  if (m[1] !== TOK) { s.statusCode = 401; return out({ ok: false, description: 'Unauthorized' }); }
  if (m[2] === 'getMe') return out({ ok: true, result: { id: 1, username: 'Engdep_bot' } });
  if (m[2] === 'sendMessage') { SENT.push(j); return out({ ok: true, result: {} }); }
  if (m[2] === 'getUpdates') { const u = Q.filter(x => x.update_id >= (j.offset > 0 ? j.offset : 0)); if (!u.length && j.timeout) return setTimeout(() => out({ ok: true, result: Q.filter(x => x.update_id >= (j.offset || 0)) }), 600); return out({ ok: true, result: u }); }
  out({ ok: false, description: 'x' }); }); }).listen(0);
const run = async (prefs, T) => { const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const RG = mk('r'); if (!fs.existsSync(path.join(RG, 'registry.json'))) { const ST = ['مستمر', 'منجز', 'متوقف', 'مستمر']; const P = []; for (let i = 0; i < 4; i++) P.push({ fileNo: String(800 + i), name: 'مشروع مثال ' + i, contractor: 'شركة مثال', status: ST[i], orig: '2000000000', total: '2000000000', actualPct: String(20 + i * 20), planPct: String(30 + i * 15), district: 'الرمادي' });
    fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: P, source: 'test', updated: new Date().toISOString() })); }
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify(prefs)); const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
  const pm = (() => { const d = new Date(), x = new Date(d.getFullYear(), d.getMonth() - 1, 1); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); })();
  if (!fs.existsSync(path.join(DD, 'MonthlyReports-Data.json'))) fs.writeFileSync(path.join(DD, 'MonthlyReports-Data.json'), JSON.stringify({ records: [{ id: 'r1', fileNo: '800', project: 'مشروع مثال 0', month: pm, resident: 'مقيم مثال', actualPct: 20, plannedPct: 30 }] }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48644', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_TG_API: 'http://127.0.0.1:' + srv.address().port, UNI_TG_FIRST: '2500', UNI_TG_MS: '2500', UNI_GC_TEST: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(2500); return { app, pg, DD, RG }; };
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-'));
  let { app, pg } = await run({}, T);
  try {
    const a = await pg.evaluate(async t => ({ st: await window.desktop.tg.state(), tk: await window.desktop.tg.token(t), btn: !!document.querySelector('[data-tgopen]') }), TOK);
    ok('موظف (دون كلمة سر المدير): لا يرى الإعداد ولا يستطيع إدخال الرمز', a.st === null && a.tk && a.tk.error && !a.btn, JSON.stringify(a));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  let DD, RG; ({ app, pg, DD, RG } = await run({ finAlways: true }, T));
  try {
    await pg.evaluate(() => window.desktop.go('lk')); await sleep(800);
    await pg.evaluate(() => document.querySelector('[data-tgopen]').click()); await sleep(600); await pg.evaluate(() => { document.querySelector('#tgDlg details').open = true; });
    const d0 = await pg.evaluate(() => document.getElementById('tgDlg').innerText); ok('حاسبة المدير: زر «🔔 الإشعارات» في خريطة الترابط يفتح الإعداد (Google Chat أولاً، وتليغرام في قسم مطوي)', /Google Chat/.test(d0) && /رمز البوت/.test(d0) && /غير مُدخل/.test(d0), d0.slice(0, 120));
    const bad = await pg.evaluate(() => window.desktop.tg.token('123:abc')); ok('رمز بشكل خاطئ يُرفض', bad && /غير صحيح/.test(bad.error || ''), JSON.stringify(bad));
    const wr = await pg.evaluate(() => window.desktop.tg.token('123456789:AAH' + 'y'.repeat(32))); ok('رمز لا يقبله تليغرام يُرفض («رمز البوت غير صحيح»)', wr && /رمز البوت غير صحيح/.test(wr.error || ''), JSON.stringify(wr));
    await pg.evaluate(t => { const i = document.getElementById('tgTok'); i.value = t; document.querySelector('#tgDlg [data-t="save"]').click(); }, TOK); await sleep(1200);
    await pg.evaluate(() => { document.querySelector('#tgDlg details').open = true; }); const d1 = await pg.evaluate(() => ({ t: document.getElementById('tgDlg').innerText, v: document.getElementById('tgTok').value }));
    const cfg = fs.readFileSync(path.join(DD, 'telegram-config.json'), 'utf8');
    ok('حفظ الرمز من النافذة: يُتحقق منه ويظهر اسم البوت، ويُمسح من الحقل', /@Engdep_bot/.test(d1.t) && d1.v === '', d1.t.slice(0, 200));
    ok('الرمز لا يُكتب نصاً في ملف الإعداد، ولا يعود إلى الواجهة', !cfg.includes(TOK) && !cfg.includes('AAH') && !JSON.stringify(await pg.evaluate(() => window.desktop.tg.state())).includes('AAH'), cfg.slice(0, 80));
    const l1 = await pg.evaluate(() => window.desktop.tg.link('mgr'));
    ok('ربط المدير: رابط البوت ورمز لمرة واحدة', l1.ok && /^https:\/\/t\.me\/Engdep_bot\?start=A[0-9a-f]{10}$/.test(l1.url), JSON.stringify(l1));
    Q.push({ update_id: 10, message: { chat: { id: 999, type: 'private', first_name: 'غريب' }, text: '/start' } });
    Q.push({ update_id: 11, message: { chat: { id: 111, type: 'private', first_name: 'مدير', last_name: 'القسم' }, text: '/start ' + l1.code } }); await sleep(2500);
    const l2 = await pg.evaluate(() => window.desktop.tg.link('grp'));
    Q.push({ update_id: 12, message: { chat: { id: -222, type: 'group', title: 'مجموعة القسم' }, text: '/start@Engdep_bot ' + l2.code } }); await sleep(2500);
    const st = await pg.evaluate(() => window.desktop.tg.state());
    ok('يُربط المدير والمجموعة فقط، ولا تُقبل محادثة بلا رمز', st.recips.length === 2 && st.recips.some(r => r.id === '111' && r.role === 'mgr') && st.recips.some(r => r.id === '-222' && r.role === 'grp') && !st.recips.some(r => r.id === '999'), JSON.stringify(st.recips));
    ok('رسالة تأكيد في كل محادثة رُبطت', SENT.filter(m => /تم ربط/.test(m.text)).map(m => m.chat_id).sort().join() === '-222,111');
    SENT.length = 0; await pg.evaluate(() => document.querySelector('#tgDlg [data-t="test"]').click()); await sleep(1500);
    const mg = SENT.find(m => m.chat_id === 111), gr = SENT.find(m => m.chat_id === -222);
    ok('«إرسال الموقف الآن»: رسالة المدير فيها الأعداد والمتوقف والكلفة', mg && /إجمالي المشاريع: <b>4<\/b>/.test(mg.text) && /متوقف: <b>1<\/b>/.test(mg.text) && /802 · مشروع مثال 2/.test(mg.text) && /الكلفة الكلية: 8\.0 مليار/.test(mg.text), mg && mg.text.slice(0, 400));
    ok('رسالة المجموعة / اللجان دون مبالغ', gr && /802 · مشروع مثال 2/.test(gr.text) && !/مليار|د\.ع/.test(gr.text), gr && gr.text.slice(0, 200));
    ok('تقارير المقيمين للشهر السابق: وصل 1 من 2 مع اسم المشروع الذي لم يصل تقريره', mg && /وصل 1 من 2/.test(mg.text) && /لم يصل تقرير:\n• 803/.test(mg.text), mg && mg.text.slice(-250));
    // المراقبة: أول فحص يحفظ الحالة؛ ثم توقف مشروع جديد وتقرير جديد يُرسلان فوراً
    await sleep(3500); SENT.length = 0;
    const reg = JSON.parse(fs.readFileSync(path.join(RG, 'registry.json'), 'utf8')); reg.projects[3].status = 'متوقف'; fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify(reg));
    const mr = JSON.parse(fs.readFileSync(path.join(DD, 'MonthlyReports-Data.json'), 'utf8')); mr.records.push({ id: 'r2', fileNo: '803', project: 'مشروع مثال 3', month: '2026-12', resident: 'مقيم ثانٍ', actualPct: 70, plannedPct: 75 }); fs.writeFileSync(path.join(DD, 'MonthlyReports-Data.json'), JSON.stringify(mr));
    await sleep(6000);
    const s1 = SENT.filter(m => /توقف مشروع/.test(m.text)), s2 = SENT.filter(m => /تقرير شهري/.test(m.text));
    ok('توقف مشروع: إشعار فوري للمدير والمجموعة مرة واحدة', s1.length === 2 && /803 · مشروع مثال 3/.test(s1[0].text), JSON.stringify(SENT.map(m => m.text.slice(0, 60))));
    ok('وصول تقرير مقيم جديد: إشعار للمدير والمجموعة مرة واحدة', s2.length === 2 && /مقيم ثانٍ/.test(s2[0].text) && /الفعلي 70% \/ المخطط 75%/.test(s2[0].text), JSON.stringify(s2.map(m => m.text)));
    ok('لا تكرار للموقف اليومي في اليوم نفسه', SENT.filter(m => /الموقف اليومي/.test(m.text)).length === 0);
    // Google Chat (مساحات حساب القسم)
    const GC = 'http://127.0.0.1:' + srv.address().port + '/v1/spaces/AAAQ1/messages?key=K1&token=T1';
    const g0 = await pg.evaluate(() => window.desktop.tg.gchat('x', 'https://example.com/hook', 'grp')); ok('Google Chat: رابط ليس Webhook لـ Google Chat يُرفض', g0 && /ليس رابط Webhook/.test(g0.error || ''), JSON.stringify(g0));
    SENT.length = 0; GCS.length = 0;
    await pg.evaluate(u => { document.getElementById('gcN').value = 'لجنة السلف'; document.getElementById('gcR').value = 'grp'; document.getElementById('gcU').value = u; document.querySelector('#tgDlg [data-t="gc"]').click(); }, GC); await sleep(1200);
    const g1 = await pg.evaluate(() => ({ t: document.getElementById('tgDlg').innerText, st: null })); const stg = await pg.evaluate(() => window.desktop.tg.state());
    ok('Google Chat: ربط مساحة من النافذة يرسل رسالة تأكيد ويضيفها للمستلمين', /رُبطت المساحة/.test(g1.t) && GCS.length === 1 && /تم ربط هذه المساحة/.test(GCS[0].body.text) && stg.recips.some(r => r.kind === 'gchat' && r.title === 'لجنة السلف'), JSON.stringify(stg.recips));
    ok('رابط المساحة لا يُكتب نصاً في ملف الإعداد ولا يعود للواجهة', !fs.readFileSync(path.join(DD, 'telegram-config.json'), 'utf8').includes('token=T1') && !JSON.stringify(stg).includes('T1'));
    GCS.length = 0; await pg.evaluate(() => window.desktop.tg.test()); await sleep(800);
    ok('الموقف اليومي يصل إلى مساحة Google Chat بتنسيقها (*غامق*) ودون مبالغ للجنة', GCS.length >= 1 && /\*الموقف اليومي للمشاريع\*/.test(GCS[0].body.text) && !/<b>|مليار/.test(GCS[0].body.text) && /AAAQ1/.test(GCS[0].url), GCS[0] && GCS[0].body.text.slice(0, 120));
    GCFAIL = 403; const g2 = await pg.evaluate(u => window.desktop.tg.gchat('مساحة', u.replace('AAAQ1', 'BBB'), 'mgr'), GC); GCFAIL = 0;
    ok('Google Chat: رفض Google للرابط يظهر برسالة واضحة', g2 && /رفض Google الرابط/.test(g2.error || ''), JSON.stringify(g2));
    // واتساب: نسخ النص وفتح واتساب (لا إرسال تلقائي) + تذكير
    await app.evaluate(({ shell }) => { global.__wa = []; shell.openExternal = u => { global.__wa.push(u); return Promise.resolve(); }; });
    await pg.evaluate(() => { document.querySelector('#tgDlg [data-t="wa"][data-m="0"]').click(); }); await sleep(700);
    const w1 = await app.evaluate(async ({ clipboard }) => ({ c: String(await clipboard.readText()), u: global.__wa.slice() })); const wd = await pg.evaluate(() => document.getElementById('tgDlg').innerText);
    ok('واتساب: «موقف اللجان» ينسخ الموقف دون مبالغ ويفتح تطبيق واتساب', /\*الموقف اليومي للمشاريع\*/.test(w1.c) && !/مليار|د\.ع|<b>/.test(w1.c) && /^whatsapp:\/\/send/.test(w1.u[0] || '') && /فُتح واتساب/.test(wd), JSON.stringify(w1.u) + wd.slice(-120));
    await pg.evaluate(() => { document.querySelector('#tgDlg [data-t="wa"][data-m="1"]').click(); }); await sleep(700);
    const w2 = await app.evaluate(({ clipboard }) => clipboard.readText()); ok('واتساب: «موقف المدير» فيه الكلفة', /الكلفة|مليار|د\.ع/.test(w2) && w2 !== w1.c);
    await pg.evaluate(() => { const c = document.getElementById('waOn'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(400);
    const cf = JSON.parse(fs.readFileSync(path.join(DD, 'telegram-config.json'), 'utf8')); ok('تفعيل التذكير يُحفظ، وإرسال اللجان يسجّل تاريخ آخر إرسال', cf.wa === true && !!cf.lastWa);
    delete cf.lastWa; delete cf.waAsked; fs.writeFileSync(path.join(DD, 'telegram-config.json'), JSON.stringify(cf)); await sleep(4000);
    const ts = await pg.evaluate(() => { const t = document.getElementById('waToast'); return t && !t.hidden ? t.innerText : ''; });
    ok('تذكير الموقف اليومي يظهر داخل البرنامج مرة واحدة في اليوم', /الموقف اليومي جاهز للإرسال إلى واتساب/.test(ts), ts);
    await app.evaluate(() => { global.__wa = []; }); await pg.evaluate(() => document.querySelector('#waToast [data-w="go"]').click()); await sleep(700);
    const w3 = await app.evaluate(() => global.__wa.slice()); await sleep(3000); const cf2 = JSON.parse(fs.readFileSync(path.join(DD, 'telegram-config.json'), 'utf8'));
    ok('زر «📲 إرسال» في التذكير يفتح واتساب، ولا يتكرر التذكير بعدها', w3.length === 1 && /^whatsapp:/.test(w3[0]) && !!cf2.lastWa && cf2.waAsked, JSON.stringify(w3));
    await pg.evaluate(() => window.desktop.tg.unlink('-222')); const st2 = await pg.evaluate(() => window.desktop.tg.state()); ok('«إيقاف» يزيل المجموعة من المستلمين', st2.recips.length === 2 && !st2.recips.some(r => r.id === '-222'));
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); srv.close(); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
