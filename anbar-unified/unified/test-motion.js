// اختبار الحركة الناعمة 2.40.0 (shell/motion.js + NumberFlow + الزجاج السائل shell/liquid.js): تُحمَّل في الواجهة والأنظمة، لا أخطاء، الأرقام تنتهي بقيمها الصحيحة،
// الموجة والمؤشر يُزالان بعد انتهائهما، النوافذ تفتح وتعمل، «تقليل الحركة» و«إطفاء التحسين» يوقفانها، ولا أثر في الطباعة.
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const T = path.join(os.tmpdir(), 'uni-motion'); fs.rmSync(T, { recursive: true, force: true });
const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48457', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1' } });
  const errs = []; const pg = await app.firstWindow(); pg.on('pageerror', e => errs.push(e.message));
  await pg.waitForLoadState('domcontentloaded'); await sleep(1800);
  ok('الواجهة: motion.js محمّل مرة واحدة مع أنماطه', await pg.evaluate(() => window.__anbarMotion === 1 && document.querySelectorAll('#anbarMotionCss').length === 1));
  // عدّ الأرقام: بطاقة تجريبية تُضاف خلال نافذة «الصفحة الجديدة» → تعدّ ثم تنتهي بالقيمة نفسها وبالتنسيق نفسه
  const cu = await pg.evaluate(async () => { window.__anbarMotionFresh(); const g = document.createElement('div'); g.className = 'kpis'; g.id = 'tmK';
    g.innerHTML = '<div class="kpi"><b>1,248</b><span>مشروع</span></div><div class="kpi"><b>٣٧</b><span>منجز</span></div><div class="kpi"><b><span title="x">12</span></b></div>';
    document.body.appendChild(g); await new Promise(r => setTimeout(r, 120)); const mid = g.querySelector('b').textContent, roll = !!g.querySelector('.kpi:nth-child(1) number-flow'), ar = g.querySelectorAll('b')[1].textContent;
    await new Promise(r => setTimeout(r, 1100)); const fin = [...g.querySelectorAll('b')].map(b => b.textContent); g.remove(); return { mid, roll, ar, fin }; });
  ok('فتح الصفحة: الأرقام الغربية تدور بـ NumberFlow من الصفر (والنص الأصلي ثابت)، والعربية تعدّ تصاعدياً، والمحتوى المركّب لا يُمس، وكلها تنتهي بقيمها', cu.roll && cu.mid === '1,248' && cu.ar !== '٣٧' && cu.fin[0] === '1,248' && cu.fin[1] === '٣٧' && cu.fin[2] === '12', JSON.stringify(cu));
  // خارج نافذة الصفحة الجديدة (تحديث المزامنة) لا عدّ — فلا ترمش البطاقات
  const nc = await pg.evaluate(async () => { await new Promise(r => setTimeout(r, 1600)); const g = document.createElement('div'); g.className = 'kpis';
    g.innerHTML = '<div class="kpi"><b>500</b></div>'; document.body.appendChild(g); await new Promise(r => setTimeout(r, 60)); const v = g.querySelector('b').textContent; g.remove(); return v; });
  ok('إعادة رسم البطاقات بعد فتح الصفحة (المزامنة) لا تعيد العدّ', nc === '500', nc);
  // الموجة: تظهر عند الضغط ثم تُزال، والزر نفسه لا يتغير
  const rp = await pg.evaluate(async () => { const b = [...document.querySelectorAll('button')].find(x => x.offsetWidth > 30 && x.offsetHeight > 18); const st0 = b.getAttribute('style') || '';
    const r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: r.left + 5, clientY: r.top + 5 }));
    const during = document.querySelectorAll('.anbar-rip-host').length; await new Promise(r => setTimeout(r, 800));
    return { during, after: document.querySelectorAll('.anbar-rip-host').length, same: (b.getAttribute('style') || '') === st0 }; });
  ok('موجة الضغط: تظهر ثم تُزال ولا تغيّر الزر', rp.during === 1 && rp.after === 0 && rp.same, JSON.stringify(rp));
  // مؤشر التبويب ينزلق ثم يُزال، والتبويب ينتقل فعلاً
  const tb = await pg.evaluate(async () => { const tabs = [...document.querySelectorAll('#tabs .tab')].filter(t => t.offsetWidth); const cur = tabs.find(t => t.classList.contains('on')); const nx = tabs.find(t => !t.classList.contains('on'));
    if (!cur || !nx) return { skip: 1 }; nx.click(); await new Promise(r => setTimeout(r, 30)); const d = document.querySelectorAll('.anbar-tabind').length;
    await new Promise(r => setTimeout(r, 700)); const a = document.querySelectorAll('.anbar-tabind').length; cur.click(); await new Promise(r => setTimeout(r, 600)); return { d, a }; });
  ok('مؤشر التبويب: ينزلق ثم يُزال', tb.skip || (tb.d <= 1 && tb.a === 0), JSON.stringify(tb));
  // النافذة: تنبض وتبقى ظاهرة وقابلة للاستعمال (opacity 1 بعد الحركة)
  const dl = await pg.evaluate(async () => { const ov = document.createElement('div'); ov.className = 'ov'; ov.hidden = true; ov.innerHTML = '<div class="dlg"><button id="tmOk">موافق</button></div>'; document.body.appendChild(ov);
    await new Promise(r => setTimeout(r, 50)); ov.hidden = false; await new Promise(r => setTimeout(r, 40)); const n = ov.firstChild.getAnimations().length;
    await new Promise(r => setTimeout(r, 600)); const op = getComputedStyle(ov.firstChild).opacity, left = ov.firstChild.getAnimations().length; ov.remove(); return { n, op, left }; });
  ok('دخول النافذة: حركة نابضة ثم تبقى ظاهرة بلا أثر متبقٍ', dl.n >= 1 && dl.op === '1' && dl.left === 0, JSON.stringify(dl));
  // الطباعة: لا موجة ولا مؤشر
  ok('الطباعة: قاعدة إخفاء طبقات الحركة موجودة', await pg.evaluate(() => /@media print\{\.anbar-rip-host,\.anbar-tabind\{display:none!important\}/.test(document.getElementById('anbarMotionCss').textContent)));
  // NumberFlow: تحديث المزامنة بقيمة جديدة → عدّاد يدور، والنص الأصلي يبقى (textContent كما هو)؛ القيمة نفسها → نص عادي بلا حركة
  const nf = await pg.evaluate(async () => { const g = document.createElement('div'); g.className = 'kpis'; g.id = 'tmNF'; document.body.appendChild(g);
    const put = v => { g.innerHTML = `<div class="kpi"><b>${v}</b><span>متوقف</span></div>`; };
    await new Promise(r => setTimeout(r, 1700)); put('9'); await new Promise(r => setTimeout(r, 80));
    const first = !!g.querySelector('number-flow'); put('10'); await new Promise(r => setTimeout(r, 120));
    const b = g.querySelector('b'), has = !!b.querySelector('number-flow'), txt = b.textContent; put('10'); await new Promise(r => setTimeout(r, 80));
    const same = !g.querySelector('number-flow') && g.querySelector('b').textContent === '10'; put('1,250'); await new Promise(r => setTimeout(r, 900));
    const big = g.querySelector('b').textContent, nfOk = !!customElements.get('number-flow'); g.remove(); return { nfOk, first, has, txt, same, big }; });
  ok('NumberFlow محمّل في الواجهة بلا إنترنت', nf.nfOk);
  ok('NumberFlow: تغيّر القيمة بالمزامنة (9 ← 10) يُدير الخانات، والنص الأصلي باقٍ كما هو للنسخ والتصدير', !nf.first && nf.has && nf.txt === '10', JSON.stringify(nf));
  ok('NumberFlow: القيمة نفسها لا تتحرك، وتنسيق الآلاف محفوظ (1,250)', nf.same && nf.big === '1,250', JSON.stringify(nf));
  // الزجاج السائل: نهاري فقط، على أزرار الشريط، ويُطفأ بالمفتاح وبإطفاء التحسين، ولا يظهر في الطباعة
  const lq = await pg.evaluate(() => { const H = document.documentElement, ui0 = H.getAttribute('data-ui'); H.setAttribute('data-ui', 'day');
    const b = document.querySelector('.bar .btn'); const f = () => getComputedStyle(b).backdropFilter;
    const on = f(); H.setAttribute('data-liquid', 'off'); const off = f(); H.removeAttribute('data-liquid'); H.setAttribute('data-polish', 'off'); const pol = f(); H.removeAttribute('data-polish');
    H.setAttribute('data-ui', 'soft'); const other = f(); H.setAttribute('data-ui', ui0 || 'day'); return { on, off, pol, other, svg: !!document.getElementById('anbarLq') }; });
  ok('الزجاج السائل: يعمل على أزرار الشريط في «نهاري» (انكسار + تشبّع 130%)', lq.svg && /url\(.*anbarLq.*\)/.test(lq.on) && /saturate\(1\.3\)|saturate\(130%\)/.test(lq.on), JSON.stringify(lq));
  ok('الزجاج السائل: يُطفأ بمفتاحه، وبإطفاء التحسين، ولا يعمل في المظاهر الأخرى', lq.off === 'none' && lq.pol === 'none' && lq.other === 'none', JSON.stringify(lq));
  await pg.emulateMedia({ media: 'print' });
  const pr = await pg.evaluate(() => { document.documentElement.setAttribute('data-ui', 'day'); return getComputedStyle(document.querySelector('.bar .btn')).backdropFilter; });
  await pg.emulateMedia({ media: 'screen' });
  ok('الطباعة: لا زجاج سائل', pr === 'none', pr);
  // داخل نظام: المخاطبات
  await pg.evaluate(() => window.desktop.go('lt')); await sleep(2500);
  const lt = c => app.evaluate(async (_, c) => global.__uni.views.lt.webContents.executeJavaScript(c), c);
  ok('داخل الأنظمة (المخاطبات): motion.js محقون مرة واحدة', await lt(`window.__anbarMotion===1&&document.querySelectorAll('#anbarMotionCss').length===1`));
  const ltRun = JSON.parse(await lt(`(async()=>{const b=document.querySelector('[data-act=new][data-t=letter]');b.click();await new Promise(r=>setTimeout(r,500));return JSON.stringify({form:!!document.querySelector('[data-b]')})})()`));
  ok('المخاطبات تعمل كالمعتاد مع الحركة (إنشاء كتاب يفتح النموذج)', ltRun.form, JSON.stringify(ltRun));
  // 2.43.3 الحلقة الدوّارة حول شعار الرئيسية باسم القسم
  { await pg.evaluate(() => window.desktop.go('home')); await new Promise(r => setTimeout(r, 900));
    const rg = await pg.evaluate(() => { const g = document.querySelector('.hero .lgring'); if (!g) return null; const t = g.querySelector('text'), b = t.getBBox();
      document.documentElement.setAttribute('data-polish', 'off'); const off = getComputedStyle(g).animationName; document.documentElement.removeAttribute('data-polish');
      return { anim: getComputedStyle(g).animationName, txt: t.textContent, w: Math.round(b.width), off }; });
    ok('الرئيسية: حلقة دوّارة حول الشعار تحمل «قسم الشؤون الهندسية» مرسومة على الدائرة، وتتوقف بإطفاء التحسين', rg && rg.anim === 'lgSpin' && /قسم الشؤون الهندسية/.test(rg.txt) && rg.w > 200 && rg.off === 'none', JSON.stringify(rg)); }
  // «تقليل الحركة»: لا موجة
  const rm = await pg.evaluate(async () => { document.documentElement.setAttribute('data-polish', 'off'); const b = [...document.querySelectorAll('button')].find(x => x.offsetWidth > 30);
    const r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: r.left + 5, clientY: r.top + 5 }));
    const n = document.querySelectorAll('.anbar-rip-host').length; document.documentElement.removeAttribute('data-polish'); return n; });
  ok('إطفاء «تحسين الواجهة» يوقف الحركة', rm === 0, String(rm));
  await pg.emulateMedia({ reducedMotion: 'reduce' });
  const rm2 = await pg.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetWidth > 30); const r = b.getBoundingClientRect();
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: r.left + 5, clientY: r.top + 5 })); return document.querySelectorAll('.anbar-rip-host').length; });
  ok('«تقليل الحركة» في ويندوز يوقف الحركة', rm2 === 0, String(rm2));
  ok('«تقليل الحركة» يوقف دوران حلقة الشعار', (await pg.evaluate(() => { const g = document.querySelector('.hero .lgring'); return g ? getComputedStyle(g).animationName : 'none'; })) === 'none');
  ok('لا أخطاء JavaScript', errs.length === 0, errs.join(' | '));
  await app.close();
  for (const [s, n, d] of R) console.log(s, n, d ? '— ' + d : '');
  const f = R.filter(r => r[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
