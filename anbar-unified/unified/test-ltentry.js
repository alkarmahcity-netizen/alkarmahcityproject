// المخاطبات: «مدخل البيانات» لا ينتقل من صاحب القالب/الأصل ولا من مستخدم حاسبة أخرى، وتعارض التعديل على حاسبتين لا يُضيّع نسخة، وتنبيه الكتب المخفية بفلتر اللجنة
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ltentry-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; };
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => {
  const DA = mk('d'), F = path.join(DA, 'Letters-Data.json'), now = Date.now();
  const base = { v: 1, type: 'letter', status: 'draft', no: '', date: '', to: 'السيد مدير الدائرة', tos: [], body: 'متن', sign: { name: '', title: '', date: '' }, tables: [], cc: [] };
  fs.writeFileSync(F, JSON.stringify({ app: 'anbar-letters', version: 1, records: [
    Object.assign({}, base, { id: 'tplA', tpl: true, tplName: 'قالب تمديد', subject: 'طلب تمديد', entry: { name: 'منتسب آخر', date: '2026-01-05' }, updated: now - 9e5 }),
    Object.assign({}, base, { id: 'oldL', subject: 'كتاب قديم بلا مدخل بيانات', updated: now - 8e5 }),
    Object.assign({}, base, { id: 'mine', subject: 'كتاب أكتبه', entry: { name: 'مستخدم هذه الحاسبة', date: '2026-12-01' }, updated: now - 7e5 }),
    Object.assign({}, base, { id: 'comX', subject: 'كتاب لجنة حديثة', lcom: 'حديثة', entry: { name: 'مستخدم هذه الحاسبة', date: '2026-12-02' }, updated: now - 6e5 })
  ], settings: { entryName: 'مستخدم هذه الحاسبة' } }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DA, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48456', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1', UNI_SYNC_FIXED: '' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  await pg.evaluate(() => window.desktop.go('lt')); await sleep(2500);
  const lt = c => app.evaluate(async (_, c) => global.__uni.views.lt.webContents.executeJavaScript(c), c);
  const rec = id => lt(`JSON.parse(JSON.stringify(DB.records.find(x=>x.id===${JSON.stringify(id)})||null))`);
  const today = await lt(`today()`);
  // 1) كتاب قديم بلا «مدخل البيانات» لا يأخذ اسم مستخدم هذه الحاسبة
  const o = await rec('oldL'); ok('old letter without data-entry stays without a name (not this PC’s user)', o && o.entry && o.entry.name === '', JSON.stringify(o && o.entry));
  // 2) من قالب: مدخل البيانات = مستخدم هذه الحاسبة واليوم، لا صاحب القالب
  await lt(`(()=>{renderHome();const b=document.querySelector('[data-act=fromtpl][data-id=tplA]')||Object.assign(document.createElement('button'),{});b.dataset.act='fromtpl';b.dataset.id='tplA';if(!b.isConnected){document.body.appendChild(b);}b.click();return 1})()`); await sleep(600);
  const n1 = await lt(`(()=>{const r=R();return r&&{id:r.id,e:r.entry,tpl:r.tpl}})()`);
  ok('letter from a template: data-entry = this PC’s user + today (not the template’s author)', n1 && !n1.tpl && n1.e.name === 'مستخدم هذه الحاسبة' && n1.e.date === today, JSON.stringify(n1));
  // 3) نسخ كتاب كتبه غيري
  await lt(`(()=>{const r=DB.records.find(x=>x.id==='mine');r.entry={name:'منتسب آخر',date:'2026-11-11'};renderHome();const b=document.createElement('button');b.dataset.act='dup';b.dataset.id='mine';document.body.appendChild(b);b.click();return 1})()`); await sleep(600);
  const n2 = await lt(`(()=>{const r=R();return r&&{id:r.id,e:r.entry}})()`);
  ok('duplicate of someone else’s letter: data-entry = this PC’s user + today', n2 && n2.id !== 'mine' && n2.e.name === 'مستخدم هذه الحاسبة' && n2.e.date === today, JSON.stringify(n2));
  // 4) تعارض: الكتاب مفتوح وأكتب فيه، ووصلت نسخة أحدث مختلفة من حاسبة أخرى
  await lt(`(()=>{openRec('mine');const r=R();r.subject='تعديلي المحلي';touch();lastTyping=Date.now();return 1})()`); await sleep(900);
  const disk = JSON.parse(fs.readFileSync(F, 'utf8')); const m = disk.records.find(x => x.id === 'mine');
  m.subject = 'تعديل من حاسبة أخرى'; m.body = 'متن معدّل في الحاسبة الأخرى'; m.updated = Date.now() + 5000; fs.writeFileSync(F, JSON.stringify(disk));
  await lt(`window.__syncReload(),1`); await sleep(900);
  const c = await lt(`(()=>({cur:R()&&R().subject,cp:DB.records.filter(x=>x.conflictOf==='mine').map(x=>({s:x.subject,b:x.body,st:x.status}))}))()`);
  ok('conflict: my open copy kept, other PC’s version saved as a separate «(نسخة من حاسبة أخرى)»', c.cur === 'تعديلي المحلي' && c.cp.length === 1 && /نسخة من حاسبة أخرى/.test(c.cp[0].s) && c.cp[0].b === 'متن معدّل في الحاسبة الأخرى' && c.cp[0].st === 'draft', JSON.stringify(c));
  await sleep(800); const disk2 = JSON.parse(fs.readFileSync(F, 'utf8'));
  ok('both versions are on disk (nothing lost)', disk2.records.some(x => x.id === 'mine' && x.subject === 'تعديلي المحلي') && disk2.records.some(x => x.conflictOf === 'mine'));
  await lt(`window.__syncReload(),1`); await sleep(500);
  ok('same arrival twice → still one copy', (await lt(`DB.records.filter(x=>x.conflictOf==='mine').length`)) === 1);
  // 5) وصول نسخة بالمحتوى نفسه (طُبعت فقط على الحاسبة الأخرى) → لا نسخة جديدة، ويُؤخذ ختم الطباعة
  await lt(`(()=>{lastTyping=Date.now();return 1})()`);
  const cur = await rec('mine'); const d3 = JSON.parse(fs.readFileSync(F, 'utf8')); const i3 = d3.records.findIndex(x => x.id === 'mine');
  d3.records[i3] = Object.assign({}, cur, { out: { k: 'print', at: new Date().toISOString(), by: 'منتسب آخر' }, updated: Date.now() + 9000 }); fs.writeFileSync(F, JSON.stringify(d3));
  await lt(`window.__syncReload(),1`); await sleep(600);
  const c2 = await lt(`({n:DB.records.filter(x=>x.conflictOf==='mine').length,out:!!(R()&&R().out)})`);
  ok('same content (only printed elsewhere) → no extra copy, print stamp merged', c2.n === 1 && c2.out, JSON.stringify(c2));
  // 6) فلتر اللجنة: الكتب المخفية يُنبَّه عليها
  await lt(`(()=>{HF.com='حديثة';renderHome();return 1})()`); await sleep(400);
  const hb = await lt(`(()=>{const b=document.querySelector('[data-act=hfall]');return b?b.textContent:''})()`);
  ok('committee filter hides letters → visible warning «… غير ظاهر — عرض الكل»', /غير ظاهر/.test(hb), hb);
  await lt(`document.querySelector('[data-act=hfall]').click(),1`); await sleep(400);
  ok('«عرض الكل» shows all letters again', await lt(`HF.com===''&&!document.querySelector('[data-act=hfall]')&&document.body.textContent.includes('كتاب قديم بلا مدخل بيانات')`));
  const e1 = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e1.length === 0, e1.join(' | ').slice(0, 300));
  await app.close();
  R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
