// المدد: أمر الإعفاء من الغرامات — عند قرار اللجنة المركزية يُعتمد «نموذج (١)»، ومقدمة الأمر تُعدّل داخل المعاينة: node test-dufinemodel1.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'dum1-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ du: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48616', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  try { const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
    await pg.evaluate(() => window.desktop.go('du')); await sleep(2500);
    const V = c => app.evaluate(async (_, c) => global.__uni.views.du.webContents.executeJavaScript(c), c);
    await V(`window.confirm=()=>true;document.getElementById('bDemo').click();1`); await sleep(2500);
    const pd = () => V(`(()=>{const p=[...document.querySelectorAll('#out .page.pd')].find(x=>/الغرامات/.test(x.textContent));return p?p.innerText.replace(/[ \\t]+/g,' '):''})()`);
    await V(`(()=>{S.p.dur='365';S.p.prior='106';S.p.regime='2025';const e=newExt(1);e.kind='fine';e.granted='34';e.fineCause='تأخر صرف المستحقات المالية للسلفة رقم ( 1,2 )';e.reNo='289';e.reDate='2026-11-12';S.exts=[e];selExt(0);return 1})()`); await sleep(2000);
    let t = await pd(); const need = await V(`calc().needCentral`);
    ok('the case goes to the central committee', need === true);
    ok('model 1: «واستناداً إلى ما جاء بقرار لجنة المصادقة … ومطالعة لجنة المدد الإضافية والمشكلة بموجب الأمر الإداري ذي العدد … واستناداً إلى قراري مجلس الوزراء المرقم … الخاصة بإعفاء الشركات»', /واستناداً إلى ما جاء بقرار لجنة المصادقة المشكلة بموجب الأمر الإداري المرقم/.test(t) && /ومطالعة لجنة المدد الإضافية والمشكلة بموجب الأمر الإداري ذي العدد/.test(t) && /قراري مجلس الوزراء المرقم \( ٧ \) لسنة ٢٠١٦ و \( ١٠٩ \) لسنة ٢٠١٧ الخاصة بإعفاء الشركات من الغرامات التأخيرية بسبب تأخر صرف المستحقات المالية/.test(t), t.slice(0, 700));
    ok('model 1: «تقرر ما يلي : -» on its own line', /\n\s*تقرر ما يلي : -\s*\n/.test(t), t.slice(t.indexOf('الخاصة'), t.indexOf('الخاصة') + 200));
    ok('model 1: items numbered «١.» and the last item says «لمدة التوقف أعلاه»', /١\.\s*\n?\s*(إعفاء|عدم إعفاء)/.test(t) && (/لمدة التوقف أعلاه/.test(t) || /عدم إعفاء/.test(t)), t.slice(t.indexOf('تقرر'), t.indexOf('تقرر') + 500));
    ok('model 1: attachments numbered «١. …»', /المرفقات:\s*\n\s*١\. \S/.test(t), t.slice(t.indexOf('المرفقات'), t.indexOf('المرفقات') + 40));
    // التعديل داخل الأمر: الفقرة الثانية
    await V(`(()=>{const x=document.querySelectorAll('#out .dpe')[1];x.focus();x.innerHTML='واستناداً إلى نص كتبته اللجنة';x.dispatchEvent(new Event('input'));x.dispatchEvent(new Event('blur'));return 1})()`); await sleep(1800);
    t = await pd(); const ps = await V(`JSON.stringify(S.exts[0].ordParas||null)`);
    ok('editing a paragraph inside the order is kept after redraw', /واستناداً إلى نص كتبته اللجنة/.test(t) && /نص كتبته اللجنة/.test(ps) && !/قرار لجنة المصادقة المشكلة/.test(t), ps);
    ok('first paragraph unchanged', /بناءً على ما جاء بكتاب دائرة المهندس المقيم ذي العدد \( ٢٨٩ \)/.test(t), t.slice(0, 200));
    ok('editable paragraphs are not outlined/shaded in print', await V(`[...document.styleSheets].some(ss=>{try{return [...ss.cssRules].some(r=>r.media&&/print/.test(r.media.mediaText)&&/\\.dpe/.test(r.cssText))}catch(_){return false}})`));
    await V(`document.getElementById('ordParReset').click();1`); await sleep(1800); t = await pd();
    ok('«استرجاع المقدمة التلقائية» restores model 1 text', /قرار لجنة المصادقة المشكلة/.test(t) && (await V(`S.exts[0].ordParas===undefined`)), t.slice(0, 300));
    await V(`(()=>{const b=[...document.querySelectorAll('#ordSec button')].find(b=>b.textContent==='+ بند في الأول');b.click();return 1})()`); await sleep(1500);
    const it = JSON.parse(await V(`JSON.stringify(S.exts[0].ordItems||[])`));
    ok('«+ بند في الأول» adds an item at the top (e.g. cancelling an earlier order)', it.length >= 2 && it[0] === 'اكتب البند هنا', JSON.stringify(it).slice(0, 200));
    // بدون اللجنة المركزية: النموذج (٢) كما هو
    await V(`(()=>{const e=S.exts[0];delete e.ordItems;e.zRef='no';drawExts();upd();return 1})()`); await sleep(1800); t = await pd();
    ok('without the central committee: model 2 unchanged («واستناداً الى مطالعة لجنة المدد الاضافية …، تقرر ما يلي : -», days in words, «لمدة الإعفاء»)', /واستناداً الى مطالعة لجنة المدد الاضافية/.test(t) && /، تقرر ما يلي : -/.test(t) && !/لجنة المصادقة/.test(t) && /لمدة الإعفاء أعلاه/.test(t) && /١ -/.test(t), t.slice(0, 600));
  } catch (e) { ok('no exception', false, String(e)); } finally { await app.close(); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(R.filter(x => x[0] === 'PASS').length + '/' + R.length); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})();
