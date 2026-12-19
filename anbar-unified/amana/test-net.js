// صافي مبالغ الأوامر: الإجمالي − الملغى + الملاحق، وربط الملحق بأمره الأصلي — xvfb-run -a node test-net.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const D = path.join(os.tmpdir(), 'amana-net-test'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const t0 = Date.now() - 1e6, M = 1e6;
const mk = (id, no, name, amount, o = {}) => Object.assign({ id, type: 'p', kind: 'p', year: 2025, orderNo: no, orderDate: '2025-03-01', name, district: 'الرمادي', amount, exec: ['م.أ أ أ'], recv: [], advances: [], progress: 0, status: 'run', updated: t0 }, o);
fs.writeFileSync(path.join(D, 'AmanaProjects-Data.json'), JSON.stringify({ records: [
  { id: 'am-settings', type: 's', updated: t0, dedupeV: 2, audNoCtl: 1, audGov: 1, audDiv: 1, audMoa: 1 },
  mk('a', '501', 'صيانة طريق الف', 100 * M, { advances: [{ id: 'x', no: '1', raised: 30 * M, paid: 30 * M }] }),
  mk('b', '502', 'اكساء شارع باء', 50 * M, { status: 'cancel', cancel: { by: 'xl', reason: 'ملغى' } }),
  mk('c', '601', 'ملحق الأمر الإداري ٥٠١ في ٣-٤-٢٠٢٥ زيادة كميات', 20 * M, { kind: 'add' }),
  mk('d', '602', 'ملحق الامر 502', 10 * M, { kind: 'add' }),
  mk('e', '603', 'ملحق الأمر الإداري 501', 100 * M, { kind: 'add', exec: ['اعفاء م.س س س ويكون م.ص ص ص بديلاً عنه'] }),
  mk('f', '604', 'ملحق الأمر الإداري 9999', 5 * M, { kind: 'add' }),
  mk('g', '605', 'ملحق الأمر الإداري 501 (اعمال اضافية)', 7 * M, { src: 'fill' }),
  mk('i', '701', 'ملحق تاهيل دور الإدارة المحلية عدد 4 التابعة للديوان', 3 * M, { kind: 'add' }),
  mk('j', '520', 'تاهيل دور الإدارة المحلية عدد4 التابعة للديوان', 40 * M),
  mk('h', '501', 'صيانة طريق الف', 100 * M, { year: 2024, orderDate: '2024-02-01' })] }));
(async () => {
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, AMANA_DATA_DIR: D } });
  let pg = null; for (let i = 0; i < 40 && !pg; i++) { pg = app.windows().find(w => /shell\.html/.test(w.url())); if (!pg) await sleep(250); }
  await sleep(3000);
  const am = c => app.evaluate(async (_, c) => global.__amana.views.am.webContents.executeJavaScript(c), c);
  await am(`(()=>{YEAR='2025';render();return 1})()`);
  const n = await am(`netAmounts()`);
  ok('old «ملحق» record imported as a project becomes an amendment', await am(`P().find(p=>p.id==='g').kind==='add'`));
  ok('gross = original 2025 orders incl. the cancelled one (100 + 50 + 40)', n.G === 190 * M, JSON.stringify(n));
  ok('amended = amount addenda (20 + 10 + 7 + 3 by name + unlinked 5); committee-only addendum not added', n.A === 45 * M && n.nA === 5, JSON.stringify(n));
  ok('cancelled = cancelled order 50 + its addendum 10', n.C === 60 * M && n.nC === 1, JSON.stringify(n));
  ok('net = 190 − 60 + 45 = 175', n.net === 175 * M && n.nU === 1, JSON.stringify(n));
  const a = await am(`(()=>{const c=calc(P().find(p=>p.id==='a'));return [c.amt,c.rem,Math.round(c.fin*10)/10]})()`);
  ok('project amount includes its live addenda (100 + 20 + 7), remaining and spend % follow', JSON.stringify(a) === JSON.stringify([127 * M, 97 * M, 23.6]), JSON.stringify(a));
  ok('addendum without an order number links by project name (spacing «عدد4» / «عدد 4» ignored)', await am(`calc(P().find(p=>p.id==='j')).amt===43*1e6`));
  ok('addendum links to the same-year order, not the 2024 order with the same number', await am(`calc(P().find(p=>p.id==='h')).amt===100*1e6`));
  const dash = await am(`document.getElementById('main').textContent`);
  ok('dashboard: gross, cancelled, amended and net boxes', /إجمالي مبالغ الأوامر الإدارية/.test(dash) && /− 60,000,000/.test(dash) && /\+ 45,000,000/.test(dash) && /المجموع الصافي المتبقي/.test(dash) && /175,000,000/.test(dash), dash.slice(0, 300));
  ok('dashboard warns about the addendum with an unknown original order', /1 ملحق لم يُعرف أمره الأصلي \(5,000,000 د\)/.test(dash));
  const card = await am(`(()=>{openProj('a');const t=document.querySelector('.modal').textContent;document.querySelector('.modal').remove();openProj('f');const m=document.querySelector('.modal');const t2=m.textContent;m.querySelector('[data-f=addOf]').value='502';return {t,t2}})()`);
  ok('project card shows the addenda and the amount with them', /المبلغ مع الملاحق 127,000,000/.test(card.t), card.t.slice(0, 200));
  ok('addendum card: unknown original order field', /لم يُعرف الأمر الأصلي/.test(card.t2));
  await am(`(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());const p=P().find(x=>x.id==='f');p.addOf='501';p.updated=Date.now();render();return 1})()`);
  const n2 = await am(`(()=>{return [netAmounts().nU,calc(P().find(p=>p.id==='a')).amt]})()`);
  ok('linking the addendum manually (رقم الأمر الأصلي) adds it to the project', n2[0] === 0 && n2[1] === 132 * M, JSON.stringify(n2));
  /* موقف Excel: المبلغ يُصدَّر مع الملاحق ولا يتضاعف عند إعادة الاستيراد */
  await am(`(async()=>{let B;const o=saveFile;saveFile=(n,b)=>{B=b};exportXlsx();saveFile=o;await importFiles([new File([B],'mawqif.xlsx')]);await new Promise(r=>setTimeout(r,400));document.querySelectorAll('.modal').forEach(m=>m.remove());return 1})()`);
  const r = await am(`[P().find(p=>p.id==='a').amount,calc(P().find(p=>p.id==='a')).amt]`);
  ok('re-importing the exported موقف keeps the order amount (addenda not doubled)', r[0] === 100 * M && r[1] === 132 * M, JSON.stringify(r));
  await app.close();
  R.forEach(([s, n, d]) => console.log(s, n, s === 'FAIL' ? '— ' + d : ''));
  const f = R.filter(x => x[0] === 'FAIL').length; console.log(`${R.length - f}/${R.length}`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
