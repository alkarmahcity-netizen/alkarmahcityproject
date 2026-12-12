// الحضور والدوام: بطاقة تنبيه في الواجهة الرئيسية عند تقديم واجب (حاسبة المدير)، وبطاقة القرار عند اللجنة مع طباعة «ورقة الواجب» بارتفاع 10 سم
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'atal-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const MP = process.env.AT_TEST_PW || crypto.randomBytes(6).toString('hex'), CP = 'c' + crypto.randomBytes(5).toString('hex');
  const DA = mk('da'), SV = mk('save'); fs.writeFileSync(path.join(DA, 'auth.json'), JSON.stringify({ master: crypto.createHash('sha256').update(`AnbarEng.v1:master:${MP}`).digest('hex') }));
  const SH = process.env.AT_SHOTS;
  const launch = () => electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: path.join(T, 'u'), UNI_DATA_DIR: DA, ANBAR_REG_DIR: path.join(T, 'r'), UNI_AC_PORT: '48653', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_SYNC_FIXED: '', UNI_TEST_SAVE_DIR: SV } });
  let A = await launch(); let pa = await A.firstWindow(); await pa.waitForLoadState('domcontentloaded'); await sleep(1500);
  const V = c => A.evaluate(async (_, c) => global.__uni.views.at.webContents.executeJavaScript(c), c);
  /* نافذة البطاقات: موجودة؟ ونصها */
  const AW = c => A.evaluate(async ({ BrowserWindow }, c) => { const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed() && /atalert\.html/.test(x.webContents.getURL())); if (!w) return null; return c ? w.webContents.executeJavaScript(c) : { vis: w.isVisible(), b: w.getBounds() }; }, c);
  ok('no alert window when nothing is pending', (await AW()) === null);
  await pa.evaluate(() => window.desktop.go('at')); await sleep(2500);
  // مدير القسم يدخل من هذه الحاسبة (تصبح «حاسبة المدير») ويعيّن حساب اللجنة
  await V(`(()=>{document.getElementById('toMgr').click();mp.value=${JSON.stringify(MP)};document.getElementById('fMgr').requestSubmit();return 1})()`); await sleep(1200);
  await V(`(async()=>{document.querySelector('[data-tab=acc]').click();await new Promise(r=>setTimeout(r,600));const tr=[...document.querySelectorAll('#accB tr')].find(t=>t.querySelector('.nm').value==='لجنة تدقيق السلف');tr.querySelector('.us').value='salaf';tr.querySelector('.pw').value=${JSON.stringify(CP)};tr.querySelector('[data-sv]').click();await new Promise(r=>setTimeout(r,800));return 1})()`);
  await V(`document.getElementById('bOut').click()`); await sleep(600);
  // رئيس اللجنة يدخل (وهذه الحاسبة أيضاً «حاسبة اللجنة» في الاختبار) ويقدّم واجب الغد
  await V(`(()=>{lu.value='salaf';lp.value=${JSON.stringify(CP)};document.getElementById('fCom').requestSubmit();return 1})()`); await sleep(1200);
  await V(`(async()=>{document.querySelector('[data-tab=staff]').click();await new Promise(r=>setTimeout(r,400));for(const [n,t] of [['منتسبة أ','مهندسة مدني'],['منتسب ب','مهندس']]){document.getElementById('sAdd').click();const tr=[...document.querySelectorAll('#stB tr')].pop();tr.querySelector('.n').value=n;tr.querySelector('.t').value=t;}document.getElementById('sSave').click();await new Promise(r=>setTimeout(r,800));return 1})()`);
  const ids = (await V(`window.desktop.atData()`)).staff.map(x => x.id);
  await V(`(async()=>{document.querySelector('[data-tab=creq]').click();await new Promise(r=>setTimeout(r,600));aE.value=${JSON.stringify(ids[0])};aR.value='استلام أولي مشروع مدرسة';aP.value='قضاء القائم';document.getElementById('aGo').click();await new Promise(r=>setTimeout(r,900));return 1})()`);
  await sleep(1500);
  const w1 = await AW(), t1 = w1 && await AW(`document.body.innerText`);
  ok('manager PC: alert card appears over the program (committee + employee + tomorrow)', !!w1 && w1.vis && /لجنة تدقيق السلف/.test(t1) && /منتسبة أ/.test(t1) && /غداً/.test(t1) && /استلام أولي/.test(t1) && /فتح الطلبات/.test(t1), String(t1).slice(0, 300));
  const mb = await A.evaluate(({ BrowserWindow }) => { const w = global.__uni && global.__uni.win; const m = w || BrowserWindow.getAllWindows().find(x => /index\.html/.test(x.webContents.getURL())); return m.getContentBounds(); });
  ok('card window sits inside the main window, bottom-left corner', w1 && w1.b.x >= mb.x && w1.b.x < mb.x + 60 && w1.b.y + w1.b.height <= mb.y + mb.height && w1.b.y > mb.y + mb.height / 3, JSON.stringify({ w: w1 && w1.b, mb }));
  if (SH) { await sleep(400); require('child_process').execSync(`import -display ${process.env.DISPLAY} -window root "${path.join(SH, 'بطاقة-1-عند-المدير.png')}"`); }
  // «فتح الطلبات للموافقة»: ينتقل الى التبويب، وبعد دخول المدير يفتح «الطلبات» مباشرة
  await V(`document.getElementById('bOut').click()`); await sleep(500);
  await AW(`document.querySelector('[data-open]').click(),1`); await sleep(1200);
  await V(`(()=>{document.getElementById('toMgr').click();mp.value=${JSON.stringify(MP)};document.getElementById('fMgr').requestSubmit();return 1})()`); await sleep(1500);
  ok('«open requests» → after manager login the requests tab is shown', await V(`!document.getElementById('tab-req').classList.contains('hide') && /استلام أولي/.test(document.getElementById('reqs').textContent)`));
  // المدير يوافق ← تختفي بطاقة الطلب وتظهر بطاقة القرار (حاسبة اللجنة)
  await V(`(async()=>{document.querySelector('#reqs input').value='يُعتمد';document.querySelector('#reqs [data-dc$="|1"]').click();await new Promise(r=>setTimeout(r,900));return 1})()`); await sleep(1200);
  const t2 = await AW(`document.body.innerText`);
  ok('after the decision: request card gone, committee sees «وافق مدير القسم» with print button', !!t2 && /وافق مدير القسم/.test(t2) && /طباعة ورقة الواجب/.test(t2) && !/بانتظار قرارك/.test(t2) && /يُعتمد/.test(t2), String(t2).slice(0, 300));
  if (SH) { const b64 = await A.evaluate(async ({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(x => /atalert/.test(x.webContents.getURL())); return (await w.webContents.capturePage()).toPNG().toString('base64'); }); fs.writeFileSync(path.join(SH, 'بطاقة-2-عند-اللجنة.png'), Buffer.from(b64, 'base64')); }
  // طباعة ورقة الواجب من البطاقة
  await AW(`document.querySelector('[data-slip]').click(),1`); await sleep(2500);
  const pdf = fs.existsSync(path.join(SV, 'slip-1.pdf')) ? fs.readFileSync(path.join(SV, 'slip-1.pdf'), 'latin1') : ''; const mbx = (pdf.match(/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/) || []).slice(1).map(Number);
  ok('slip printed: page 210 × 100 mm', mbx.length === 2 && Math.abs(mbx[0] - 595.3) < 2 && Math.abs(mbx[1] - 283.5) < 2, JSON.stringify(mbx));
  const sh = fs.existsSync(path.join(SV, 'slip-1.html')) ? fs.readFileSync(path.join(SV, 'slip-1.html'), 'utf8') : '';
  ok('slip: employee, date, duty, place, approval + 3 signatures', /منتسبة أ/.test(sh) && /استلام أولي مشروع مدرسة/.test(sh) && /قضاء القائم/.test(sh) && /تمت الموافقة/.test(sh) && /قُدِّم مسبقاً/.test(sh) && /رئيس اللجنة/.test(sh) && /مدير قسم الشؤون الهندسية/.test(sh) && /المنتسب<i>/.test(sh));
  ok('after printing the card closes (no more alerts → window closed)', (await AW()) === null);
  const pf = JSON.parse(fs.readFileSync(path.join(DA, 'prefs.json'), 'utf8'));
  ok('seen alerts remembered on this PC (manager PC + committee PC flags)', pf.atMgrPc === 1 && (pf.atComs || []).includes('c10') && (pf.atSeen || []).some(k => /^d:/.test(k)), JSON.stringify(pf).slice(0, 200));
  // من صفحة الحضور: زر «ورقة الواجب» في طلبات المدير
  await V(`(async()=>{document.getElementById('rqF').value='all';document.getElementById('rqF').onchange();await new Promise(r=>setTimeout(r,300));document.querySelector('#reqs [data-sl]').click();await new Promise(r=>setTimeout(r,2500));return 1})()`);
  ok('print slip from the requests table too', fs.existsSync(path.join(SV, 'slip-2.pdf')));
  // قبل القرار لا تُطبع، ولجنة أخرى لا تطبع ورقة لجنة غيرها
  const cid = 'c10'; const rq2 = await V(`(async()=>{await window.desktop.atLogout();return 1})()`);
  await V(`(()=>{lu.value='salaf';lp.value=${JSON.stringify(CP)};document.getElementById('fCom').requestSubmit();return 1})()`); await sleep(1200);
  const pend = await V(`window.desktop.atReq({type:'d',emp:${JSON.stringify(ids[1])},from:window.AtRep.addD(window.AtRep.today(),2),reason:'كشف'})`);
  ok('a pending request cannot be printed', !!(await V(`window.desktop.atSlip('${cid}',${JSON.stringify(pend.id)})`)).error);
  ok('a committee cannot print another committee’s slip', !!(await V(`window.desktop.atSlip('c01','x')`)).error);
  const e1 = await A.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e1.length === 0, e1.join(' | ').slice(0, 300));
  await A.close();
  // إعادة التشغيل: الطلب الجديد (بعد غد) يظهر من جديد عند المدير، وما اطّلع عليه لا يعود
  A = await launch(); pa = await A.firstWindow(); await sleep(4500);
  const t3 = await AW(`document.body.innerText`);
  ok('after restart: only the unseen pending request is shown', !!t3 && /بعد غد/.test(t3) && !/وافق مدير القسم/.test(t3), String(t3).slice(0, 200));
  await AW(`document.querySelector('[data-seen]').click(),1`); await sleep(1000);
  ok('«تم الاطلاع» hides it', (await AW()) === null);
  await A.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
