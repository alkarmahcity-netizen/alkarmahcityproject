// المدد: قرار الإعفاء من الغرامات التأخيرية بأكثر من فترة توقف في نص القرار — مربعا «الفترة من» و«ولغاية» يذكران كل الفترات كما في النص: node test-dufineper.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const A = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); const has = (v, d, m, y) => v.includes(A(d) + '/' + A(m) + '/' + A(y)) || v.includes(A(y) + '/' + A(m) + '/' + A(d));
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'dufp-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ du: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48604', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  try { const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
    await pg.evaluate(() => window.desktop.go('du')); await sleep(2500);
    const V = c => app.evaluate(async (_, c) => global.__uni.views.du.webContents.executeJavaScript(c), c);
    await V(`window.confirm=()=>true;document.getElementById('bDemo').click();1`); await sleep(2500);
    const boxes = () => V(`(()=>{const pg=[...document.querySelectorAll('#out .page')].find(p=>/الغرامات/.test(p.textContent)&&p.querySelector('.bx'));if(!pg)return null;const B=[...pg.querySelectorAll('.bx')].map(b=>({h:b.querySelector('.h').textContent.trim(),v:b.querySelector('.v').innerText.trim()}));return JSON.stringify(B)})()`).then(x => JSON.parse(x || 'null'));
    // كما في القرار: 34 يوماً على ثلاث فترات مذكورة في نص القرار، وحقلا الطلب «من/لغاية» يمتدان من أول فترة إلى آخرها
    await V(`(()=>{S.p.dur='365';S.p.prior='0';S.p.regime='2025';const e=newExt(1);e.kind='fine';e.granted='34';e.from='2025-01-14';e.to='2026-08-02';e.date='2026-12-20';
      e.fineCause='عدم صرف المستحقات المالية للفترة من 14\\\\1\\\\2025 ولغاية 3\\\\2\\\\2025 والفترة من 7\\\\8\\\\2025 ولغاية 12\\\\8\\\\2025 والفترة من 24\\\\7\\\\2026 ولغاية 2\\\\8\\\\2026';S.exts=[e];selExt(0);upd&&upd();return 1})()`); await sleep(1800);
    let B = await boxes(); const g = h => (B || []).find(b => b.h === h || b.h.startsWith(h));
    const f = g('الفترات من'), u = g('ولغاية');
    ok('أكثر من فترة: المربع «الفترات من» يذكر بداية كل فترة كما في نص القرار', f && has(f.v,14,1,2025) && has(f.v,7,8,2025) && has(f.v,24,7,2026) && f.v.split('\n').length === 3, JSON.stringify(f));
    ok('والمربع «ولغاية» يذكر نهاية كل فترة بالترتيب نفسه', u && has(u.v,3,2,2025) && has(u.v,12,8,2025) && has(u.v,2,8,2026) && u.v.split('\n').length === 3, JSON.stringify(u));
    ok('مدة الإعفاء كما هي، ومربع تاريخ الإنجاز تاريخ فقط بلا «لا يتغير» (2.33.9)', /٣٤/.test((g('مدة الإعفاء من الغرامات') || {}).v || '') && !/لا يتغير/.test((g('تاريخ الإنجاز') || {}).v || '') && /[٠-٩]{4}/.test((g('تاريخ الإنجاز') || {}).v || ''), JSON.stringify(B));
    await V(`(()=>{const e=S.exts[0];e.fineCause='عدم صرف المستحقات المالية';e.from='2025-01-14';e.to='2025-02-03';upd&&upd();return 1})()`); await sleep(1500);
    B = await boxes();
    ok('فترة واحدة (أو لا فترات في النص): المربعان كما كانا من حقلي الطلب', g('الفترة من') && has(g('الفترة من').v,14,1,2025) && has(g('ولغاية').v,3,2,2025) && !g('الفترات من'), JSON.stringify(B));
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
