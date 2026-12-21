// المدد: قرار إعفاء من الغرامات التأخيرية لعدة توقفات وعدة استئنافات — الفترات تُكتب يدوياً (فترة لكل سطر) ولا تُحتسب منها مدة الإعفاء: node test-dufinestops.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const A = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); const has = (v, d, m, y) => v.includes(A(d) + '/' + A(m) + '/' + A(y)) || v.includes(A(y) + '/' + A(m) + '/' + A(d));
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'dufs-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ du: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48607', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  try { const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
    await pg.evaluate(() => window.desktop.go('du')); await sleep(2500);
    const V = c => app.evaluate(async (_, c) => global.__uni.views.du.webContents.executeJavaScript(c), c);
    await V(`window.confirm=()=>true;document.getElementById('bDemo').click();1`); await sleep(2500);
    // أوامر توقف واستئناف في المشروع (يجب ألا تُسحب منها الفترات ولا المدة)
    await V(`(()=>{S.p.dur='365';S.p.prior='0';S.p.regime='2025';S.cases=[];const s=newCase('stop');s.eff='2026-04-10';S.cases.push(s);const r=newCase('resume');r.eff='2026-05-25';r.link=s.id;S.cases.push(r);
      const e=newExt(1);e.kind='fine';e.granted='34';e.requested='34';e.from='2025-01-14';e.to='2026-08-02';e.date='2026-12-20';e.fineCause='عدم صرف المستحقات المالية';S.exts=[e];selExt(0);drawExts();upd&&upd();return 1})()`); await sleep(1500);
    ok('لا يوجد زر سحب الفترات من أوامر التوقف والاستئناف، ويوجد «+ إضافة فترة»', await V(`!document.querySelector('.fpbtn')&&!!document.querySelector('.fpadd')`));
    const P = [['2025-01-14', '2025-02-03'], ['2025-08-07', '2025-08-12'], ['2026-07-24', '2026-08-02']];
    for (let i = 0; i < P.length; i++) {
      await V(`document.querySelector('.fpadd').click();1`); await sleep(300);
      await V(`(()=>{const r=[...document.querySelectorAll('.fprow')][${i}],I=r.querySelectorAll('input[type=date]');const set=(x,v)=>{x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}))};set(I[0],'${P[i][0]}');set(I[1],'${P[i][1]}');return 1})()`); await sleep(300);
    }
    await sleep(1500);
    const e = await V(`JSON.stringify(S.exts[0])`).then(JSON.parse);
    ok('الفترات الثلاث محفوظة كما كُتبت', JSON.stringify(e.finePer) === JSON.stringify(P.map(x => ({ from: x[0], to: x[1] }))), JSON.stringify(e.finePer));
    ok('مدة الإعفاء تبقى كما كُتبت يدوياً (34) ولا تُحتسب من الفترات، وحقلا الفترة كما هما', e.granted === '34' && e.from === '2025-01-14' && e.to === '2026-08-02', JSON.stringify({ g: e.granted, f: e.from, t: e.to }));
    const boxes = () => V(`(()=>{const pg=[...document.querySelectorAll('#out .page')].find(p=>/الغرامات/.test(p.textContent)&&p.querySelector('.bx'));if(!pg)return null;return JSON.stringify([...pg.querySelectorAll('.bx')].map(b=>({h:b.querySelector('.h').textContent.trim(),v:b.querySelector('.v').innerText.trim()})))})()`).then(x => JSON.parse(x || 'null'));
    let B = await boxes(); const g = h => (B || []).find(b => b.h.startsWith(h));
    ok('مربعا «الفترات من / ولغاية» بالفترات المكتوبة ومربع المدة ٣٤', g('الفترات من') && g('الفترات من').v.split('\n').length === 3 && has(g('الفترات من').v, 24, 7, 2026) && has(g('ولغاية').v, 3, 2, 2025) && /٣٤/.test(g('مدة الإعفاء').v) && !/٢٠٢٦\/٤\/١٠|١٠\/٤\/٢٠٢٦/.test(JSON.stringify(B)), JSON.stringify(B));
    const all = await V(`document.getElementById('out').innerText`);
    ok('نص القرار يذكر «للفترات من … ولغاية … ومن …»', /للفترات من/.test(all), all.slice(0, 200));
    const items = await V(`JSON.stringify(autoOrdItems(calc()))`).catch(() => '');
    ok('بند الأمر الإداري يذكر الفترات كلها والمدة ٣٤', /للفترات من/.test(items) && /٣٤/.test(items), items.slice(0, 300));
    // 2.33.9: تاريخ الإنجاز تكتبه اللجنة في المربع
    await V(`(()=>{const i=document.querySelector('.fineend input[type=date]');i.value='2026-07-28';i.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); await sleep(1500); B = await boxes();
    ok('تاريخ الإنجاز كما كتبته اللجنة (٢٠٢٦/٧/٢٨) بلا «لا يتغير»', has(g('تاريخ الإنجاز').v, 28, 7, 2026) && !/لا يتغير/.test(g('تاريخ الإنجاز').v) && (await V(`S.exts[0].fineEnd`)) === '2026-07-28', JSON.stringify(g('تاريخ الإنجاز')));
    // حذف فترتين: فترة واحدة يدوية تظهر في المربعين بدل حقلي الفترة
    await V(`document.querySelector('.fprow .del').click();1`); await sleep(500); await V(`document.querySelector('.fprow .del').click();1`); await sleep(1500);
    B = await boxes();
    ok('فترة يدوية واحدة: «الفترة من / ولغاية» منها', g('الفترة من') && has(g('الفترة من').v, 24, 7, 2026) && has(g('ولغاية').v, 2, 8, 2026) && !g('الفترات من'), JSON.stringify(B));
    await V(`document.querySelector('.fprow .del').click();1`); await sleep(1500); B = await boxes();
    ok('بلا فترات يدوية: السلوك السابق من حقلي الفترة', !(await V(`!!S.exts[0].finePer`)) && g('الفترة من') && has(g('الفترة من').v, 14, 1, 2025), JSON.stringify(B));
    const er = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', er.length === 0, er.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
