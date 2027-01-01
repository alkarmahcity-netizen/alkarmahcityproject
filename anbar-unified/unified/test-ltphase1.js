// المخاطبات — المرحلة ١: التراجع بعد التنسيق، وCtrl+B/U، والتوقيع لا يبقى وحده، وترقيم الصفحات، والهوامش، وعدد الصفحات والكلمات
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ltp1-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48541', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  await pg.evaluate(() => window.desktop.go('lt')); await sleep(2500);
  const lt = c => app.evaluate(async (_, c) => global.__uni.views.lt.webContents.executeJavaScript(c), c);
  const key = (k, mod) => app.evaluate(async (_, [k, mod]) => { const wc = global.__uni.views.lt.webContents; wc.focus(); for (const type of ['keyDown', 'char', 'keyUp']) { if (type === 'char' && mod) continue; wc.sendInputEvent({ type, keyCode: k, modifiers: mod ? [mod] : [] }); } }, [k, mod]);
  const P = 'تقوم الشركة المنفذة بتأهيل الطريق الرابط بين المنطقتين وفق المواصفات الفنية المعتمدة، مع مراعاة جداول الكميات والمخططات المصادق عليها، ورفع تقرير أسبوعي بنسب الإنجاز إلى هذا القسم.';
  const mkL = (n, extra = '') => lt(`(()=>{window.confirm=()=>true;renderHome();document.querySelector('[data-act=new][data-t=letter]').click();const r=R();r.subject='كتاب تجريبي';r.to='شركة تجريبية';r.body=${JSON.stringify(Array.from({ length: 30 }, (_, i) => (i + 1) + '. ' + P).join('\n'))}.split('\\n').slice(0,${n}).join('\\n')${extra};touch();renderForm();renderPreview(true);return 1})()`);
  const st = () => lt(`(()=>{const p=document.querySelector('#pages .page');return JSON.stringify({n:LASTN,fit:window.__fit,pgno:[...p.querySelectorAll('.pgno')].map(x=>x.textContent),brk:p.querySelectorAll('.pbreak').length,info:(document.getElementById('pgInfo')||{}).textContent,kwn:!!p.querySelector('.body .kwn'),last:bodyOnLast(p,printPages(p).n),msg:FITMSG})})()`).then(JSON.parse);

  // ١) التراجع بعد التنسيق
  await mkL(1); await sleep(900);
  await lt(`(()=>{const ta=document.querySelector('textarea[data-b=body]');ta.scrollIntoView();ta.focus();ta.value='';ta.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); await sleep(300);
  for (const c of 'abc def') { await key(c); await sleep(25); } await sleep(300);
  await lt(`(()=>{const ta=document.querySelector('textarea[data-b=body]');ta.focus();ta.setSelectionRange(0,3);document.querySelector('[data-fx=b]').click();return 1})()`); await sleep(300);
  const v1 = await lt(`document.querySelector('textarea[data-b=body]').value`);
  await lt(`document.querySelector('textarea[data-b=body]').focus()`); await key('z', 'control'); await sleep(300);
  const v2 = await lt(`document.querySelector('textarea[data-b=body]').value`);
  await key('z', 'control'); await sleep(300); const v3 = await lt(`document.querySelector('textarea[data-b=body]').value`);
  ok('formatting button applies bold', v1 === '{*:abc} def', v1);
  ok('Ctrl+Z undoes the formatting', v2 === 'abc def', v2);
  ok('Ctrl+Z keeps undoing the typing before it (history not wiped)', v3.length < 7 && 'abc def'.startsWith(v3), JSON.stringify(v3));
  const rv = await lt(`R().body`); ok('the letter record follows the undo', rv === v3, JSON.stringify(rv));
  // ٢) Ctrl+B وCtrl+U داخل مربع المتن
  await lt(`(()=>{const ta=document.querySelector('textarea[data-b=body]');ta.focus();ta.value='كلمة ثانية';ta.dispatchEvent(new Event('input',{bubbles:true}));ta.setSelectionRange(0,4);return 1})()`); await sleep(200);
  await key('b', 'control'); await sleep(300); const vb = await lt(`document.querySelector('textarea[data-b=body]').value`);
  ok('Ctrl+B in the text box makes the selection bold', vb === '{*:كلمة} ثانية', vb);
  await lt(`(()=>{const ta=document.querySelector('textarea[data-b=body]');ta.setSelectionRange(ta.value.length-5,ta.value.length);return 1})()`);
  await key('u', 'control'); await sleep(300); const vu = await lt(`document.querySelector('textarea[data-b=body]').value`);
  ok('Ctrl+U underlines the selection', vu === '{*:كلمة} {_:ثانية}', vu);

  // ٣) كتاب قصير: صفحة واحدة بلا ترقيم
  await mkL(2); await sleep(1200); let s = await st();
  ok('short letter: one page, no page numbers, status shows one page and words', s.n === 1 && s.pgno.length === 0 && /صفحة واحدة · .+ كلمة/.test(s.info), JSON.stringify(s));

  // ٤) البحث عن طول يبقى فيه التوقيع وحده (قبل الإصلاح)، والتحقق أن آخر فقرة تنتقل معه
  let found = null;
  for (let n = 14; n <= 30; n++) {
    await lt(`(()=>{DB.settings.po=Object.assign({},DB.settings.po||{},{kwn:0});return 1})()`); await mkL(n); await sleep(700); const a = await st();
    if (/التواقيع وحدها/.test(a.msg)) { await lt(`(()=>{DB.settings.po=Object.assign({},DB.settings.po||{},{kwn:1});renderPreview(true);return 1})()`); await sleep(900); found = { n, before: a, after: await st() }; break; }
  }
  await lt(`(()=>{DB.settings.po=Object.assign({},DB.settings.po||{},{kwn:1});return 1})()`);
  ok('a length where the signature was alone on the last page exists (test is meaningful)', !!found, found ? 'paragraphs=' + found.n : '');
  if (found) {
    ok('with the fix: the last paragraph moves to the last page with the signature (no warning)', found.after.kwn && found.after.fit.last && !found.after.msg, JSON.stringify(found.after));
    ok('the page count stays the same', found.after.n === found.before.n, `${found.before.n} -> ${found.after.n}`);
    ok('page numbers: one per page, «صفحة ١ من N» … «صفحة N من N»', found.after.pgno.length === found.after.n && found.after.pgno[0] === `صفحة ١ من ${'٠١٢٣٤٥٦٧٨٩'[found.after.n]}`, JSON.stringify(found.after.pgno));
    ok('break markers at the real printed page starts (one per page after the first)', found.after.brk === found.after.n - 1, String(found.after.brk));
    // PDF حقيقي: عدد الصفحات يطابق، ولا توجد صفحة فيها التوقيع وحده
    const pdf = await app.evaluate(async () => (await global.__uni.views.lt.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, pageSize: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 } })).toString('base64'));
    const pf = path.join(T, 'kwn.pdf'); fs.writeFileSync(pf, Buffer.from(pdf, 'base64')); if (process.env.PDF_OUT) fs.copyFileSync(pf, process.env.PDF_OUT);
    const np = +String(require('child_process').execSync(`pdfinfo "${pf}"`)).match(/Pages:\s+(\d+)/)[1];
    ok('printed PDF has the same number of pages as the preview', np === found.after.n, `pdf=${np} preview=${found.after.n}`);
  }
  // ٥) ترقيم الصفحات يُطفأ من الإعدادات
  await lt(`(()=>{DB.settings.po=Object.assign({},DB.settings.po||{},{pgNum:0});renderPreview(true);return 1})()`); await sleep(900); s = await st();
  ok('page numbers can be turned off', s.pgno.length === 0 && s.n > 1, JSON.stringify(s.pgno));
  await lt(`(()=>{DB.settings.po=Object.assign({},DB.settings.po||{},{pgNum:1});return 1})()`);
  // ٦) الهوامش
  const pad = () => lt(`(()=>{const td=document.querySelector('#pages .page table.flow td'),cs=getComputedStyle(td),mm=v=>Math.round(parseFloat(v)/MM*10)/10;return JSON.stringify([mm(cs.paddingRight),mm(cs.paddingLeft)])})()`).then(JSON.parse);
  ok('default margins unchanged: 14 / 13 mm', JSON.stringify(await pad()) === '[14,13]', JSON.stringify(await pad()));
  for (const [m, e] of [['w', '[20,20]'], ['s', '[10,10]']]) { await lt(`(()=>{DB.settings.po=Object.assign({},DB.settings.po||{},{mg:'${m}'});renderPreview(true);return 1})()`); await sleep(800); ok(`margins «${m}» = ${e} mm`, JSON.stringify(await pad()) === e, JSON.stringify(await pad())); }
  ok('Word export uses the chosen margins', await lt(`String(buildDocx).includes('w:right="\${Math.round(MG()[0]*56.7)}"')&&Math.round(MG()[0]*56.7)===567`));
  await lt(`(()=>{DB.settings.po=Object.assign({},DB.settings.po||{},{mg:'n'});return 1})()`);
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
