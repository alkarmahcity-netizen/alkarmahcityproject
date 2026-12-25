// اختبار «مظهر الواجهة: مداري» (shell/orbit.css + softui.js) — 2.36.0: الافتراضي صار «نهاري»، و«مداري» باختياره من القائمة: node test-orbit.js  (يحتاج شاشة: DISPLAY)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, bad = 0;
const splitSel = x => { const o = []; let d = 0, c = ''; for (const ch of x) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const t = (c, m) => { if (c) { ok++; console.log('  ✓', m); } else { bad++; console.log('  ✗', m); } };
(async () => {
  const css = fs.readFileSync(path.join(__dirname, 'shell/orbit.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  t(!/backdrop-filter|animation|@keyframes|background-attachment/.test(css), 'بلا تمويه حي ولا حركة (أخف على الحاسبات الضعيفة)');
  const sel = css.replace(/@media screen\s*\{/, '').match(/(^|\})\s*[^{}@]+\{/g).map(x => x.replace(/^\}?\s*/, '').slice(0, -1));
  t(/@media screen/.test(css) && sel.every(x => splitSel(x).every(p => /^\s*html(:root)?\[data-ui="orbit"\]/.test(p))), 'كل القواعد للشاشة فقط ومقيدة بمظهر «مداري»');
  const img = path.join(__dirname, 'shell/theme/earth.jpg'); const sz = fs.existsSync(img) ? fs.statSync(img).size : 0;
  t(sz > 50000 && sz < 400000, `صورة الأرض موجودة وحجمها معقول (${Math.round(sz / 1024)} ك.ب)`);
  const mj = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
  t(/setUiTheme\('orbit'\)/.test(mj) && /: 'day'; \};/.test(mj), 'قائمة عرض ← مظهر الواجهة فيها «مداري»، والافتراضي «نهاري»');

  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'orb-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'prefs.json'), JSON.stringify({ uiTheme: 'orbit' }));   // حاسبة اختير فيها «مداري»
  const au = {}; for (const i of ['co', 'du', 'ad', 'in', 'ac', 'lt', 'fu', 'ar', 'fv', 'mr', 'at']) au[i] = null; fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify(au));
  const app = await electron.launch({ executablePath: path.join(__dirname, 'node_modules/electron/dist/electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48597', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_SYNC_FIXED: '' } });
  try {
    const pg = await app.firstWindow(); const errs = []; pg.on('pageerror', e => errs.push(String(e))); await pg.waitForLoadState('domcontentloaded'); await sleep(2500);
    const st = () => pg.evaluate(() => ({ ui: document.documentElement.getAttribute('data-ui'), bg: getComputedStyle(document.documentElement).backgroundImage,
      i3: document.querySelectorAll('#tiles .tile .ic .i3').length, line: document.querySelectorAll('#tiles .tile .ic .ui-i').length, tiles: document.querySelectorAll('#tiles .tile').length,
      tabI: document.querySelectorAll('#tabs .tab .ui-i, #tabs .tab .i3').length, emoji: [...document.querySelectorAll('#tiles .tile .ic')].filter(x => !x.querySelector('svg') && x.textContent.trim()).length,
      tileBf: getComputedStyle(document.querySelector('#tiles .tile')).backdropFilter, cc: getComputedStyle(document.getElementById('pg-cc')).backgroundColor }));
    let s = await st();
    t(s.ui === 'orbit', 'حاسبة اختير فيها «مداري» تبدأ به');
    t(/earth\.jpg/.test(s.bg), 'خلفية الأرض من الفضاء ظاهرة');
    t(s.tiles > 0 && s.i3 === s.tiles, `بطاقات الرئيسية بأيقونات زجاجية لامعة (${s.i3}/${s.tiles})`);
    t(s.tabI > 0, 'أيقونات الشريط العلوي موحّدة');
    t(!s.tileBf || s.tileBf === 'none', 'البطاقات بلا تمويه حي');
    t(s.cc === 'rgb(3, 10, 20)', '«مركز المتابعة» بمظهره الخاص دون تغيير');
    await pg.emulateMedia({ media: 'print' }); const pbg = await pg.evaluate(() => getComputedStyle(document.documentElement).backgroundImage); await pg.emulateMedia({ media: 'screen' });
    t(!/earth\.jpg/.test(pbg), 'الطباعة لا تتأثر (بلا خلفية الأرض)');
    for (const id of ['sit', 'log', 'wf', 'pl', 'guide', 'home']) { await pg.evaluate(id => window.desktop.go(id), id); await sleep(700); }
    const light = await pg.evaluate(() => { const n = []; ['sit', 'log', 'wf', 'pl'].forEach(id => document.querySelectorAll('#pg-' + id + ' :is(.kpi,.card,.tw,.rbox,.empty,.fb-k div,.fb-c,.fb-tk,.sitpick)').forEach(e => { const c = (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []).map(Number); if (c.length && (c[3] ?? 1) > .6 && (c[0] + c[1] + c[2]) / 3 > 200) n.push(e.className); })); return n; });
    t(light.length === 0, 'لا ألواح بيضاء شاذة في المظهر المداري' + (light.length ? ': ' + light.join(',') : ''));
    await pg.evaluate(() => SoftUi.set('soft')); await sleep(300); s = await st();
    t(s.ui === 'soft' && s.i3 === 0 && s.line === s.tiles && !/earth\.jpg/.test(s.bg), 'التحويل إلى «ناعم» يعيد مظهره كما كان');
    await pg.evaluate(() => SoftUi.set('classic')); await sleep(300); s = await st();
    t(!s.ui && s.i3 === 0 && s.line === 0 && s.emoji === s.tiles, 'التحويل إلى «السابق» يعيد الرموز الأصلية');
    await pg.evaluate(() => SoftUi.set('orbit')); await sleep(300); s = await st();
    t(s.ui === 'orbit' && s.i3 === s.tiles && s.tabI > 0, 'العودة إلى «مداري» تعمل');
    await app.evaluate(() => global.__uni.setUiTheme('day')); await sleep(800);
    const saved = JSON.parse(fs.readFileSync(path.join(DD, 'prefs.json'), 'utf8')).uiTheme;
    t(saved === 'day', 'من اختار مظهراً من القائمة يبقى على اختياره (يُحفظ في الإعدادات)');
    t(errs.length === 0, 'بلا أخطاء في الصفحة' + (errs.length ? ': ' + errs[0] : ''));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  console.log(`\n${ok} نجح، ${bad} فشل`); process.exit(bad ? 1 : 0);
})();
