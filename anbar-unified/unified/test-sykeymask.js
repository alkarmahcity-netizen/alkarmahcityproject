// المزامنة: رمز القسم يظهر نجوماً (حقل كلمة سر) ولا يُنسخ، ويُحفظ ويُقرأ كما هو: node test-sykeymask.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'skm-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'), K = 'TEST-KEY-' + Date.now();
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48610', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_SYNC_PORT: '48611', UNI_DISC_PORT: '48612' } });
  try { const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
    await pg.evaluate(k => window.desktop.syncSet({ mode: 'off', name: 'ح1', key: k, server: '', secret: '', port: '' }), K); await sleep(500);
    await pg.evaluate(() => document.getElementById('bSync').click()); await sleep(600);
    const f = await pg.evaluate(() => { const e = document.getElementById('syKey'); return { type: e.type, val: e.value, ac: e.autocomplete, copy: e.getAttribute('oncopy') }; });
    ok('حقل رمز القسم من نوع كلمة السر (يظهر نجوماً)', f.type === 'password', JSON.stringify({ type: f.type }));
    ok('الرمز المحفوظ يُقرأ في الحقل كما هو (مخفياً)', f.val === K);
    ok('النسخ والقص ممنوعان ولا يقترح المتصفح حفظه', f.copy === 'return false' && f.ac === 'new-password');
    const shown = await pg.evaluate(() => document.getElementById('syOv').innerText); ok('الرمز لا يظهر نصاً في نافذة المزامنة', !shown.includes(K));
    await pg.evaluate(() => { document.getElementById('syKey').value = 'NEW-KEY-1'; document.getElementById('syMode').value = 'off'; document.getElementById('syOk').click(); }); await sleep(800);
    ok('حفظ رمز جديد من الحقل المخفي يعمل', (await pg.evaluate(() => (window.desktop.syncGet() || {}).key)) === 'NEW-KEY-1');
    const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  } finally { await Promise.race([app.close(), sleep(15000)]); }
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
