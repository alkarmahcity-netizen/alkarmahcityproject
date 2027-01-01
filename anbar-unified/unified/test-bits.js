// 2.42.0 — حركات React Bits (shell/bits.js): تُحمَّل في الواجهة والأنظمة، تعمل في أماكنها فقط، تتوقف مع إطفاء التحسين، ولا تغيّر النصوص ولا الطباعة — بيانات تجريبية
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'uni-bits-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48593', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const errs = []; const pg = await app.firstWindow(); pg.on('pageerror', e => errs.push(e.message)); await pg.waitForLoadState('domcontentloaded'); await sleep(1800);
  ok('shell: bits.js loaded once with its styles', await pg.evaluate(() => window.__anbarBits === 1 && document.querySelectorAll('#anbarBitsCss').length === 1));
  const r = await pg.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const box = document.createElement('div'); box.id = 'tbx'; box.style.cssText = 'position:fixed;top:80px;left:20px;z-index:99999;background:#fff;padding:10px;width:520px';
    box.innerHTML = '<div class="kpi bad" id="k1" style="width:200px;height:80px;border-radius:12px"><span>متوقفة</span><b>9</b></div>' +
      '<button id="b1" style="border:1px solid #1f8a5b;background:#1f8a5b;color:#fff">إصدار الأمر الإداري</button> <button id="b2" style="border:1px solid #1f8a5b">إصدار نسخة</button> <button id="b3" style="border:1px solid #999">بحث</button>' +
      '<div><span id="s1">جارٍ المزامنة مع حاسبة القسم…</span> <span id="s2" style="background:#eee">جارٍ الجلب…</span></div>' +
      '<div class="tlkbox" id="t1">⏸ <b>المشروع متوقف حالياً</b> منذ 1/8/2026</div><div class="tlkbox" id="t2">ملاحظة عادية</div>' +
      '<div class="list" id="l1" style="max-height:60px;overflow:auto"></div>';
    document.body.appendChild(box); await w(120);
    const l = document.getElementById('l1'); l.innerHTML = [1, 2, 3, 4, 5].map(i => `<div class="doc" data-id="d${i}" style="height:24px">كتاب ${i}</div>`).join(''); await w(80);
    const an1 = l.querySelectorAll('.doc')[0].getAnimations().length; await w(500); l.innerHTML = [1, 2, 3, 4, 5].map(i => `<div class="doc" data-id="d${i}" style="height:24px">كتاب ${i}</div>`).join(''); await w(80);
    const an2 = [...l.querySelectorAll('.doc')].reduce((a, x) => a + x.getAnimations().length, 0); l.innerHTML = '<div class="doc" data-id="d9">كتاب جديد</div>' + l.innerHTML; await w(80);
    const an3 = l.querySelector('[data-id=d9]').getAnimations().length, an3o = l.querySelector('[data-id=d2]').getAnimations().length;
    const fadeTop = l.classList.contains('anbar-fade'); l.scrollTop = 9999; l.dispatchEvent(new Event('scroll')); await w(60); const fadeBot = l.classList.contains('anbar-fade');
    const k = document.getElementById('k1').getBoundingClientRect(); document.getElementById('k1').dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: k.left + 40, clientY: k.top + 20 })); await w(50);
    const sp = document.querySelector('.anbar-spot'), spo = sp && { op: sp.style.opacity, l: Math.round(parseFloat(sp.style.left)), x: sp.style.getPropertyValue('--x'), c: sp.style.getPropertyValue('--c') };
    l.focus(); l.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); l.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); const selIdx = [...l.children].findIndex(x => x.classList.contains('anbar-lsel'));
    let clicked = ''; l.onclick = e => { clicked = e.target.closest('.doc').dataset.id; }; l.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const $ = id => document.getElementById(id);
    const res = { star1: $('b1').classList.contains('anbar-star'), star2: $('b2').classList.contains('anbar-star'), star3: $('b3').classList.contains('anbar-star'), s1: $('s1').classList.contains('anbar-shiny'), s2: $('s2').classList.contains('anbar-shiny'),
      t1: $('t1').classList.contains('anbar-pulse'), t2: $('t2').classList.contains('anbar-pulse'), an1, an2, an3, an3o, fadeTop, fadeBot, spo, selIdx, clicked, tab: l.getAttribute('tabindex'), s1txt: $('s1').textContent };
    $('s1').textContent = 'تمت المزامنة'; await w(80); res.s1after = $('s1').classList.contains('anbar-shiny');
    $('s1').textContent = 'جارٍ المزامنة…'; await w(80); res.s1again = $('s1').classList.contains('anbar-shiny');
    document.documentElement.setAttribute('data-polish', 'off'); await w(120);
    res.off = ['anbar-star', 'anbar-shiny', 'anbar-pulse', 'anbar-fade'].map(c => document.querySelectorAll('.' + c).length).join(','); $('b2').click(); await w(50); res.offSpark = !!document.querySelector('canvas.anbar-spark');
    document.documentElement.removeAttribute('data-polish'); await w(150); res.back = $('s1').classList.contains('anbar-shiny') && $('t1').classList.contains('anbar-pulse') && (document.querySelectorAll('.anbar-star').length === 1);
    return res; });
  ok('1 spotlight: a glow layer follows the mouse over the KPI card (red for a «bad» card)', r.spo && r.spo.op === '1' && r.spo.x === '40px' && /194,65,58/.test(r.spo.c), JSON.stringify(r.spo));
  ok('2 star border: only ONE primary button («إصدار…») gets it; «بحث» never', r.star1 && !r.star2 && !r.star3, JSON.stringify([r.star1, r.star2, r.star3]));
  ok('3 shiny text: «جارٍ…» shimmers; not on an element with its own background; removed when the text changes and back when «جارٍ» returns', r.s1 && !r.s2 && !r.s1after && r.s1again && r.s1txt === 'جارٍ المزامنة مع حاسبة القسم…', JSON.stringify([r.s1, r.s2, r.s1after, r.s1again]));
  ok('7 pulse: only the «المشروع متوقف حالياً» box pulses', r.t1 && !r.t2);
  ok('6 animated list: first render staggers; same items re-rendered (click) do not re-animate; only the new item animates', r.an1 > 0 && r.an2 === 0 && r.an3 > 0 && r.an3o === 0, JSON.stringify([r.an1, r.an2, r.an3, r.an3o]));
  ok('6 keyboard: list focusable, ArrowDown ×2 selects the 2nd item, Enter clicks it', r.tab === '0' && r.selIdx === 1 && r.clicked === 'd1', JSON.stringify([r.tab, r.selIdx, r.clicked]));
  ok('8 gradual fade at the bottom while more is below; gone at the end', r.fadeTop && !r.fadeBot, JSON.stringify([r.fadeTop, r.fadeBot]));
  ok('polish off → all classes removed, no spark; back on → restored', r.off === '0,0,0,0' && !r.offSpark && r.back, JSON.stringify([r.off, r.offSpark, r.back]));
  await pg.evaluate(() => { const b = document.createElement('button'); b.id = 'b9'; b.textContent = 'حفظ'; b.style.cssText = 'position:fixed;top:400px;left:40px;z-index:99999;padding:8px 20px'; document.body.appendChild(b); });
  await pg.click('#b9'); await sleep(60); const sp1 = await pg.evaluate(() => !!document.querySelector('canvas.anbar-spark')); await sleep(700);
  const sp2 = await pg.evaluate(() => { const g = !document.querySelector('canvas.anbar-spark'); document.getElementById('b9').remove(); return g; });
  ok('5 click spark: a real click on «حفظ» shows the sparks canvas, removed after', sp1 && sp2, JSON.stringify([sp1, sp2]));
  // الطباعة: لا طبقات ولا ألوان متحركة
  const pdf = await pg.evaluate(async () => { const s = [...document.styleSheets].find(x => x.ownerNode && x.ownerNode.id === 'anbarBitsCss'); return [...s.cssRules].some(r => r.media && /print/.test(r.media.mediaText) && /anbar-spot/.test(r.cssText) && /anbar-shiny/.test(r.cssText)); });
  ok('print rules hide the layers and stop effects', pdf);
  // ٤ العنوان: كلمة كلمة ثم يعود النص نفسه
  const bt = await pg.evaluate(async () => { const h = document.createElement('h1'); h.textContent = 'الموقف العام للمشاريع'; h.style.cssText = 'position:fixed;top:300px;left:20px;z-index:99999'; document.body.prepend(h);
    window.AnbarBits.blurTitle(); const spans = h.querySelectorAll('span').length; await new Promise(r => setTimeout(r, 1300)); const after = { t: h.textContent, n: h.childElementCount }; h.remove(); return { spans, after }; });
  ok('4 title reveal: word by word (3 spans), then the original text node is restored exactly', bt.spans === 3 && bt.after.t === 'الموقف العام للمشاريع' && bt.after.n === 0, JSON.stringify(bt));
  await pg.evaluate(() => document.getElementById('tbx') && document.getElementById('tbx').remove());
  // داخل نظام (الأرشيف): محقون مرة واحدة، والقائمة قابلة للتحديد
  await pg.evaluate(() => window.desktop.go('ar')); await sleep(3000);
  const V = c => app.evaluate(async (_, c) => global.__uni.views.ar && global.__uni.views.ar.webContents.executeJavaScript(c), c);
  const a = await V(`(()=>({b:window.__anbarBits,css:document.querySelectorAll('#anbarBitsCss').length,l:document.getElementById('list')?document.getElementById('list').getAttribute('tabindex'):'none'}))()`);
  ok('inside a system (archive): injected once; its list is keyboard-focusable', a && a.b === 1 && a.css === 1, JSON.stringify(a));
  await pg.evaluate(() => window.desktop.go('mr')); await sleep(2500);
  const d = await app.evaluate(async () => global.__uni.views.mr && global.__uni.views.mr.webContents.executeJavaScript(`(()=>({b:window.__anbarBits,css:document.querySelectorAll('#anbarBitsCss').length}))()`));
  ok('inside a system (monthly reports): injected once', d && d.b === 1 && d.css === 1, JSON.stringify(d));
  ok('no JS errors in the shell', !errs.length, errs.join(' | '));
  await app.close();
  for (const [s, n, x] of R) console.log(s, n, x ? '— ' + x : '');
  const f = R.filter(x => x[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
