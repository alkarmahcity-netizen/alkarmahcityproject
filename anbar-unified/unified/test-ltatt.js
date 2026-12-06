// المخاطبات — المرفقات: 1 سم أسفل المتن أقصى اليمين، ولا تتأثر بمسافة توقيع صاحب الكتاب
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ltatt-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48527', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  await pg.evaluate(() => window.desktop.go('lt')); await sleep(2500);
  const lt = c => app.evaluate(async (_, c) => global.__uni.views.lt.webContents.executeJavaScript(c), c);
  const mkL = (type, att) => lt(`(()=>{window.confirm=()=>true;document.querySelector('[data-act=new][data-t=${type}]').click();const r=R();r.subject='كتاب تجريبي';r.to='شركة تجريبية';r.body='نص الكتاب التجريبي للتحقق من موضع المرفقات.';r.attach=${JSON.stringify(att)};touch();renderForm();renderPreview(true);return 1})()`);
  const meas = () => lt(`(()=>{const p=document.querySelector('.page'),mm=document.createElement('div');mm.style.cssText='position:absolute;width:100mm;height:0';p.appendChild(mm);const k=mm.getBoundingClientRect().width/100;mm.remove();
    const b=(p.querySelector('.close')||p.querySelector('.body')).getBoundingClientRect(),a=p.querySelector('.att .h'),s=p.querySelector('.sig'),pr=p.getBoundingClientRect();
    const ar=a&&a.getBoundingClientRect(),sr=s&&s.getBoundingClientRect();
    return JSON.stringify({att:ar?(ar.top-b.bottom)/k:null,sig:sr?(sr.top-b.bottom)/k:null,right:ar?(pr.right-ar.right)/k:null,bodyRight:(pr.right-b.right)/k,inTail:!!(a&&a.closest('.tail'))})})()`).then(JSON.parse);
  await mkL('letter', 'نسخة من العقد\nكشف الكميات');
  let m = await meas(); const r0 = m;
  ok('attachments start ≈1 cm below the letter text (body, or its closing line if present)', m.att != null && Math.abs(m.att - 10) <= 2.5, JSON.stringify(m));
  ok('attachments at far right (aligned with the body\'s right edge)', m.right != null && Math.abs(m.right - m.bodyRight) <= 1.5, JSON.stringify(m));
  for (const g of [40, 8]) {
    await lt(`(()=>{DB.settings.po=Object.assign({},DB.settings.po||{},{sgMm:${g},sgGap:${g}});renderPreview(true);return 1})()`); await sleep(800);
    m = await meas();
    ok(`signature gap ${g} mm: attachments stay ≈1 cm below the body (independent of the signature)`, m.att != null && Math.abs(m.att - r0.att) <= 1, JSON.stringify(m));
  }
  ok('the signature still follows its own gap setting', m.sig != null && Math.abs(m.sig - r0.sig) > 5, JSON.stringify({ now: m.sig, before: r0.sig }));
  ok('Word export: attachments heading has 1 cm spacing before (567 twips)', await lt(`String(buildDocx).includes("run('المرفقات :',{sz:11,b:1,u:1}),{before:567,after:0}")`));
  await lt(`(()=>{DB.settings.po=Object.assign({},DB.settings.po||{},{sgMm:20,sgGap:20});return 1})()`);
  await lt(`(()=>{const r=R();r.attach='';touch();renderForm();renderPreview(true);return 1})()`); await sleep(800); m = await meas();
  ok('no attachments: no heading, the signature row is unchanged', m.att == null && m.sig != null, JSON.stringify(m));
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await lt(`(()=>{const r=R();r.attach='نسخة من العقد\\nكشف الكميات';touch();renderForm();renderPreview(true);return 1})()`); await sleep(800);
  if (process.env.SHOT) { const img = await app.evaluate(async () => { const wc = global.__uni.views.lt.webContents; return (await wc.capturePage()).toPNG().toString('base64'); }); fs.writeFileSync(process.env.SHOT, Buffer.from(img, 'base64')); }
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
