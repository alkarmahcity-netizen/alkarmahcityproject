// اختبار «مظهر الواجهة: نهاري» (shell/day-vars.css + shell/day.css + shell/day-sys.css + softui.js): node test-day.js  (يحتاج شاشة: DISPLAY)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, bad = 0;
const t = (c, m) => { if (c) { ok++; console.log('  ✓', m); } else { bad++; console.log('  ✗', m); } };
(async () => {
  const strip = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const css = strip('shell/day.css'), vars = strip('shell/day-vars.css');
  t(/--d-blur:none;/.test(vars) && /--d-glass-top:rgba\(255,255,255,\.84\)/.test(vars), 'زجاج ثابت بلا تمويه حي (2.33.3: كان يرمش مع التمرير وحركة الخريطة)');
  { const ix = fs.readFileSync(path.join(__dirname, 'shell/index.html'), 'utf8'); t(!/\.hk\{[^}]*blur\(/.test(ix) && !/\.hb2\{[^}]*blur\(/.test(ix), 'أزرار الخريطة التفاعلية وإحصاءاتها بلا تمويه حي (لا رمش مع حركة الخريطة)'); t(!/backdrop-filter:blur/.test(ix), 'مركز المتابعة وكل الواجهة بلا تمويه حي'); }
  t(!/animation|@keyframes|background-attachment|perspective|rotate3d/.test(css), 'بلا حركة ولا ميلان ثلاثي (حسب الاختيار)');
  const sel = (css + vars).replace(/@media screen\s*\{/, '').match(/(^|\})\s*[^{}@]+\{/g).map(x => x.replace(/^\}?\s*/, '').slice(0, -1));
  t(sel.every(x => x.split(/,(?![^()]*\))/).every(p => /^\s*html(:root)?\[data-ui="day"\]/.test(p))), 'كل قواعد الواجهة مقيدة بمظهر «نهاري» فقط');
  const img = path.join(__dirname, 'shell/theme/sky.jpg'); const sz = fs.existsSync(img) ? fs.statSync(img).size : 0;
  t(sz > 50000 && sz < 400000, `صورة السماء موجودة وحجمها معقول (${Math.round(sz / 1024)} ك.ب)`);
  const mj = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
  t(/setUiTheme\('day'\)/.test(mj) && /t === 'day'/.test(mj), 'قائمة عرض ← مظهر الواجهة فيها «نهاري»');
  const ih = fs.readFileSync(path.join(__dirname, 'shell/index.html'), 'utf8');
  t(/href="day-vars\.css"/.test(ih) && /href="day\.css"/.test(ih) && /href="orbit\.css"/.test(ih), 'الواجهة تحمّل ملفي «نهاري» مع بقاء «مداري»');
  const sys = strip('shell/day-sys.css');
  t(/@media screen/.test(sys) && /__SKY__/.test(sys) && /:not\(:is\(\.page,\.pg,\.doc,\.sheet,\.prev-col\) \*\)/.test(sys), 'مظهر الأنظمة للشاشة فقط ويستثني أوراق المحاضر والمعاينة');

  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'day-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify({ uiTheme: 'day' }));
  const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
  const app = await electron.launch({ executablePath: path.join(__dirname, 'node_modules/electron/dist/electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48599', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_SYNC_FIXED: '' } });
  try {
    const pg = await app.firstWindow(); const errs = []; pg.on('pageerror', e => errs.push(String(e))); await pg.waitForLoadState('domcontentloaded'); await sleep(2500);
    const st = () => pg.evaluate(() => ({ ui: document.documentElement.getAttribute('data-ui'), bg: getComputedStyle(document.documentElement).backgroundImage,
      i3: document.querySelectorAll('#tiles .tile .ic .i3').length, line: document.querySelectorAll('#tiles .tile .ic .ui-i').length, tiles: document.querySelectorAll('#tiles .tile').length,
      tabI: document.querySelectorAll('#tabs .tab .ui-i').length, emoji: [...document.querySelectorAll('#tiles .tile .ic')].filter(x => !x.querySelector('svg') && x.textContent.trim()).length,
      tileBg: getComputedStyle(document.querySelector('#tiles .tile')).backdropFilter, cc: getComputedStyle(document.getElementById('pg-cc')).backgroundColor }));
    let s = await st();
    t(s.ui === 'day', 'يبدأ بمظهر «نهاري» من الإعدادات');
    t(/sky\.jpg/.test(s.bg) && /repeating-linear-gradient/.test(s.bg), 'السماء النهارية وشبكة القياس ظاهرة');
    t(s.tiles > 0 && s.line === s.tiles && s.i3 === 0, `بطاقات الرئيسية بأيقونات هندسية نظيفة (${s.line}/${s.tiles})`);
    t(s.tabI > 0, 'أيقونات الشريط العلوي موحّدة');
    t(!s.tileBg || s.tileBg === 'none', 'البطاقات زجاج ثابت بلا تمويه حي: ' + s.tileBg);
    t(s.cc === 'rgb(3, 10, 20)', '«مركز المتابعة» بمظهره الخاص دون تغيير');
    await pg.emulateMedia({ media: 'print' }); const pbg = await pg.evaluate(() => getComputedStyle(document.documentElement).backgroundImage); await pg.emulateMedia({ media: 'screen' });
    t(!/sky\.jpg/.test(pbg), 'الطباعة لا تتأثر (بلا خلفية السماء)');
    await pg.evaluate(() => SoftUi.set('soft')); await sleep(300); s = await st();
    t(s.ui === 'soft' && s.i3 === 0 && s.line === s.tiles && !/sky\.jpg/.test(s.bg), 'التحويل إلى «ناعم» يعيد مظهره كما كان');
    await pg.evaluate(() => SoftUi.set('orbit')); await sleep(300); s = await st();
    t(s.ui === 'orbit' && s.i3 === s.tiles && /earth\.jpg/.test(s.bg), '«مداري» ما زال يعمل كما هو');
    await pg.evaluate(() => SoftUi.set('classic')); await sleep(300); s = await st();
    t(!s.ui && s.i3 === 0 && s.line === 0 && s.emoji === s.tiles && s.tabI === 0, 'التحويل إلى «السابق» يعيد الرموز الأصلية');
    await pg.evaluate(() => SoftUi.set('day')); await sleep(300); s = await st();
    t(s.ui === 'day' && s.line === s.tiles && s.tabI > 0, 'العودة إلى «نهاري» تعمل');
    for (const id of ['sit', 'log', 'wf', 'pl', 'guide', 'home']) { await pg.evaluate(id => window.desktop.go(id), id); await sleep(700); }
    const dark = await pg.evaluate(() => { const n = []; ['sit', 'log', 'wf', 'pl'].forEach(id => document.querySelectorAll('#pg-' + id + ' :is(.kpi,.card,.tw,.rbox,.empty,.fb-k div,.fb-c)').forEach(e => { const c = (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []).map(Number); if (c.length && (c[3] ?? 1) > .5 && (c[0] + c[1] + c[2]) / 3 < 120) n.push(e.className); })); return n; });
    t(dark.length === 0, 'لا ألواح داكنة شاذة في المظهر النهاري' + (dark.length ? ': ' + dark.join(',') : ''));
    // داخل الأنظمة
    await app.evaluate(() => global.__uni.go('co')); await sleep(3500);
    const sysSt = () => app.evaluate(async () => { const v = global.__uni.views.co; if (!v) return null; return v.webContents.executeJavaScript(`({ sys: document.documentElement.getAttribute('data-sys'), bg: getComputedStyle(document.documentElement).backgroundImage, bar: (document.querySelector('header,.topbar')&&getComputedStyle(document.querySelector('header,.topbar')).backdropFilter)||'' })`); });
    let v = await sysSt();
    t(v && v.sys === 'co' && /data:image\/jpeg/.test(v.bg), 'السماء داخل نظام السلف (co)');
    t(v && (!v.bar || v.bar === 'none'), 'شريط النظام زجاج ثابت بلا تمويه حي: ' + (v && v.bar));
    const pgBg = await app.evaluate(() => global.__uni.views.co.webContents.executeJavaScript(`(()=>{const d=document.createElement('div');d.className='page';document.body.appendChild(d);const c=document.createElement('div');c.className='card';d.appendChild(c);const r=[getComputedStyle(d).backdropFilter,getComputedStyle(c).backdropFilter];d.remove();return r;})()`));
    t(pgBg.every(x => !/blur/.test(x)), 'ورقة المحضر (.page) وما بداخلها بلا تأثير');
    await app.evaluate(() => global.__uni.setUiTheme('soft')); await sleep(1500); v = await sysSt();
    t(v && !v.sys && !/data:image\/jpeg/.test(v.bg), 'التحويل عن «نهاري» يزيله من داخل الأنظمة');
    await app.evaluate(() => global.__uni.setUiTheme('day')); await sleep(1500); v = await sysSt();
    t(v && v.sys === 'co' && /data:image\/jpeg/.test(v.bg), 'العودة إلى «نهاري» تعيده داخل الأنظمة');
    t(errs.length === 0, 'بلا أخطاء في الصفحة' + (errs.length ? ': ' + errs[0] : ''));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  console.log(`\n${ok} نجح، ${bad} فشل`); process.exit(bad ? 1 : 0);
})();
