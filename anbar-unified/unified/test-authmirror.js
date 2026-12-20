// كلمات سر الأنظمة تبقى عند تشغيل نسخة جديدة من مجلد آخر (مجلد بيانات جديد) — مثل الإعدادات والمزامنة: node test-authmirror.js (يحتاج DISPLAY)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, bad = 0;
const t = (c, m) => { if (c) { ok++; console.log('  ✓', m); } else { bad++; console.log('  ✗', m); } };
const PW = 'x' + Math.random().toString(36).slice(2, 10);   // كلمة سر مؤقتة للاختبار فقط
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'am-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const U = mk('userdata'), A = mk('folderA'), B = mk('folderB'), C = mk('folderC');
  const run = async (DD, fn) => { const app = await electron.launch({ executablePath: path.join(__dirname, 'node_modules/electron/dist/electron'), args: ['--no-sandbox', __dirname],
    env: { ...process.env, UNI_MULTI: U, UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('reg'), UNI_AC_PORT: '48601', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_SYNC_FIXED: '' } });
    try { const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(2000); return await fn(app, pg); } finally { await Promise.race([app.close(), sleep(15000)]); } };
  const go = (app, id) => app.evaluate(async (_, id) => global.__uni.go(id), id);
  // 1) المجلد الأول: المخاطبات بلا كلمة سر افتراضياً ← يضع المستخدم كلمة سر
  await run(A, async (app, pg) => {
    t(await go(app, 'lt') === true, 'المخاطبات تُفتح بلا كلمة سر قبل وضعها (كما في 2.32.0)');
    const r = await pg.evaluate(pw => window.desktop.changePw('lt', '', pw), PW);
    t(r === 'ok', 'وضع كلمة سر للمخاطبات' + (r === 'ok' ? '' : ': ' + r));
    t(fs.existsSync(path.join(A, 'auth.json')), 'حُفظت في auth.json بمجلد البيانات');
  });
  t(fs.existsSync(path.join(U, 'settings-mirror', 'auth.json')), 'نسخة منها في ملف المستخدم على الحاسبة (مثل الإعدادات)');
  // 2) نسخة جديدة من مجلد آخر على نفس الحاسبة: تبقى مقفلة
  await run(B, async app => {
    t(fs.existsSync(path.join(B, 'auth.json')), 'المجلد الجديد يستعيد ملف كلمات السر');
    t(await go(app, 'lt') === false, 'المخاطبات تبقى مقفلة بكلمة سرها في المجلد الجديد');
    t(await go(app, 'co') === false, 'أوامر التغيير تبقى مقفلة');
  });
  // 3) مجلد فيه auth.json خاص به لا يُستبدل
  fs.writeFileSync(path.join(C, 'auth.json'), JSON.stringify({ lt: null }));
  await run(C, async app => { t(await go(app, 'lt') === true && JSON.parse(fs.readFileSync(path.join(C, 'auth.json'), 'utf8')).lt === null, 'مجلد له ملف كلمات سر خاص به لا يُستبدل'); });
  console.log(`\n${ok} نجح، ${bad} فشل`); process.exit(bad ? 1 : 0);
})();
