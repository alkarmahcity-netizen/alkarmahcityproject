// التأمينات: استمارة إطلاق التأمينات للأعمال المنجزة (محضر لجنة ذرعة واقع حال عند فسخ العقد) نموذجاً جديداً بجانب الاستمارة الأصلية: node test-inwork.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'inw-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ in: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48605', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  try { const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
    await pg.evaluate(() => window.desktop.go('in')); await sleep(2500);
    const V = c => app.evaluate(async (_, c) => global.__uni.views.in.webContents.executeJavaScript(c), c);
    ok('الرئيسية: زر الاستمارة الأصلية باقٍ وزر «الأعمال المنجزة» مضاف', await V(`!!document.querySelector('[data-act="new"]')&&!!document.querySelector('[data-act="newwork"]')`));
    await V(`document.querySelector('[data-act="newwork"]').click();1`); await sleep(800);
    await V(`(()=>{const r=R();Object.assign(r.order,{no:'7505',date:'2024-04-01'});Object.assign(r.project,{name:'مشروع تجريبي',contractor:'شركة تجريبية',fund:'تنمية الأقاليم',planYear:'2012',cost:269290000,costAfter:404250000,duration:'240',extraDays:'2510',startContract:'2012-11-11',startActual:'2012-11-09'});r.committee.forEach((m,i)=>m.name='عضو '+(i+1));renderForm();doRender();return 1})()`); await sleep(800);
    const t = await V(`document.querySelector('#pages .pg').innerText`);
    ok('نص الاستمارة: محضر لجنة ذرعة الأعمال المنجزة (واقع حال) وفسخ العقد رضائياً', /ذرعة الأعمال المنجزة \(واقع حال\)/.test(t) && /ونظراً لفسخ العقد رضائياً بين الطرفين لمشروع/.test(t), t.slice(0, 400));
    ok('الجدول ثمانية بنود كالنموذج والمدة التأخيرية البند 8، بلا فترة صيانة', /8-\s*المدة التأخيرية|٨-\s*المدة التأخيرية/.test(t) && !/فترة الصيانة/.test(t) && !/تاريخ الاستلام الأولي/.test(t) && !/(11|١١)-/.test(t), t);
    ok('التوصية: إطلاق المستحقات وحسب شهادة لجنة الذرعة بالأمر الإداري', /توصي اللجنة بإطلاق مستحقات الشركة من التأمينات وحسب شهادة لجنة ذرعة الأعمال المنجزة \(واقع حال\) المشكّلة بموجب الأمر الإداري المرقم \( ٧٥٠٥ \) في \( ٢٠٢٤\/٤\/١ \) \./.test(t), t);
    const ck = await V(`JSON.stringify(checks(R()))`);
    ok('التدقيق لا يطلب الصيانة والاستلام الأولي', !/الصيانة/.test(ck), ck);
    ok('المحرر: «نوع الاستمارة» وحقل السبب، ولا زر لشهادة الاستلام النهائي', await V(`document.querySelector('[data-b="kind"]').value==='work'&&!!document.querySelector('[data-b="order.cause"]')&&!document.querySelector('[data-act="fromac"]')`));
    await V(`(()=>{const s=document.querySelector('[data-b="order.cause"]');s.value='لسحب العمل من الشركة';s.dispatchEvent(new Event('input',{bubbles:true}));doRender();return 1})()`); await sleep(500);
    ok('السبب قابل للتعديل', /ونظراً لسحب العمل من الشركة لمشروع/.test(await V(`document.querySelector('#pages .pg').innerText`)));
    // الاستمارة الأصلية كما هي
    await V(`document.querySelector('[data-act="home"]').click();1`); await sleep(500);
    ok('القائمة تميّز استمارة الأعمال المنجزة', /أعمال منجزة/.test(await V(`document.querySelector('.list').innerText`)));
    await V(`document.querySelector('[data-act="new"]').click();1`); await sleep(800);
    const t2 = await V(`(doRender(),document.querySelector('#pages .pg').innerText)`);
    ok('الاستمارة الأصلية لم تتغير: لجنة الاستلام النهائي وانتهاء الصيانة و11 بنداً', /لجنة الاستلام النهائي/.test(t2) && /لانتهاء فترة الصيانة/.test(t2) && /فترة الصيانة بدأت/.test(t2) && !/ذرعة/.test(t2) && (await V(`R().kind`)) === 'final', t2.slice(0, 300));
    await sleep(800); const saved = JSON.parse(fs.readFileSync(path.join(DD, 'Insurance-Data.json'), 'utf8'));
    ok('الحفظ: سجلان بنوعيهما', saved.records.length === 2 && saved.records.some(r => r.kind === 'work' && r.order.cause === 'لسحب العمل من الشركة') && saved.records.some(r => r.kind === 'final'), JSON.stringify(saved.records.map(r => r.kind)));
    // 2.35.5: سنة التواقيع الفارغة لا ترتبط بتاريخ الأمر الإداري
    const sg = await V(`(()=>{const r=R();r.order.date='2019-04-01';r.committee.forEach(m=>m.date='');r.approvals.forEach(m=>m.date='');doRender();return [...document.querySelectorAll('#pages .sig .dt')].map(x=>x.textContent.replace(/\\s+/g,'')).join('|')})()`);
    const Y = String(new Date().getFullYear()), W = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); ok('سنة التواقيع = سنة تنظيم الاستمارة لا سنة تاريخ الأمر الإداري', sg && !/2019/.test(W(sg)) && W(sg).split('|').every(x => x.startsWith(Y)), sg);
    // سجل قديم بلا kind يُقرأ استمارة أصلية
    ok('السجلات القديمة (بلا نوع) تبقى استمارة أصلية', await V(`migrate({project:{name:'x'}}).kind==='final'`));
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
