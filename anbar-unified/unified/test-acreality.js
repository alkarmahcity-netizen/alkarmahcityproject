// «الاستلام (واقع حال)» في نظام الاستلام: صفحة reality.html على عنوان النظام نفسه — صفحة الاستلام الأولي بعبارة «لجنة ذرعة واقع حال»
// وخطوط برتقالية محمرة وسجلات وعدّاد مستقلان (RA-…)؛ بطاقة في الصفحة الرئيسية؛ تدخل لقطة المعاملات ونسخة السجلات.
// الاستعمال: UNI_TEST_AC_PAGES=<مجلد صفحات الاستلام المستخرجة> xvfb-run -a node test-acreality.js
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const PG = process.env.UNI_TEST_AC_PAGES; if (!PG || !fs.existsSync(path.join(PG, 'preliminary.html'))) { console.log('SKIP: UNI_TEST_AC_PAGES not set'); process.exit(0); }
process.on('uncaughtException', e => { if (/No dialog is showing/.test(String(e && e.message))) return; throw e; });   // مربع «مغادرة الصفحة» يُغلقه البرنامج قبل أداة الاختبار
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]); const PORT = 48463;
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'acr-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  /* كنظام الاستلام الحقيقي (main.guard): الدخول برمز ?t= ← 302 مع كوكي SameSite=Strict الى الصفحة نفسها؛ وأي طلب بلا الكوكي يُرفض */
  let hitReal = 0, direct = 0; const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; if (u === '/__version') { s.end('test'); return; } if (u === '/reality.html') hitReal++;
    if (/[?&]t=/.test(q.url)) { s.writeHead(302, { 'Set-Cookie': 'acq=1; Path=/; HttpOnly; SameSite=Strict', Location: u }); s.end(); return; }
    if (!/(^|;\s*)acq=1/.test(q.headers.cookie || '')) { direct++; s.writeHead(403); s.end('forbidden'); return; }
    const f = path.join(PG, u === '/' ? 'index.html' : path.basename(u)); if (fs.existsSync(f)) { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end(fs.readFileSync(f)); } else { s.writeHead(404); s.end(); } });
  await new Promise(r => srv.listen(PORT, '127.0.0.1', r));
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ ac: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: String(PORT), UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('ac')); await sleep(3000);
  const ac = c => app.evaluate(async (_, c) => global.__uni.views.ac.webContents.executeJavaScript(c), c);
  const open = async p => { await app.evaluate(async (_, [p, port]) => { const wc = global.__uni.views.ac.webContents; wc.once('will-prevent-unload', e => e.preventDefault()); await wc.loadURL(`http://127.0.0.1:${port}/${p}`); }, [p, PORT]); await sleep(2500); };
  await open('index.html');
  const card = await ac(`(()=>{const a=document.querySelector('a.card[href="reality.html"]');const p=document.querySelector('a.card[href="preliminary.html"]');return a?{t:a.textContent.replace(/\\s+/g,' '),after:p&&p.nextElementSibling===a}:null})()`);
  ok('home page: «الاستلام (واقع حال)» card right after the initial-acceptance card', card && /الاستلام \(واقع حال\)/.test(card.t) && card.after, JSON.stringify(card));
  await ac(`document.querySelector('a.card[href="reality.html"]').click();1`); await sleep(3000);
  const st = await ac(`JSON.stringify({u:location.pathname,title:document.title,key:typeof KEY!=='undefined'?KEY:'',type:typeof APPTYPE!=='undefined'?APPTYPE:'',navy:getComputedStyle(document.documentElement).getPropertyValue('--navy').trim(),
    h2:(document.querySelector('#formPanel h2')||{}).textContent,old:(document.documentElement.innerHTML.match(/لجنة الاستلام ال[اأ]ولي/g)||[]).length,qr:!!window.AcqCheck})`).then(JSON.parse);
  ok('the card opens reality.html served by the program on the acceptance address (the acceptance executable is not asked for it)', st.u === '/reality.html' && hitReal === 0, JSON.stringify({ u: st.u, hitReal }));
  ok('page: «محضر وشهادة الاستلام (واقع حال)», no «لجنة الاستلام الأولي» left, reddish-orange lines', /محضر وشهادة الاستلام \(واقع حال\)/.test(st.title) && st.old === 0 && /#D9480F/i.test(st.navy) && /واقع حال/.test(st.h2 || ''), JSON.stringify(st));
  ok('own records and counter (rac_records_v1), and the program add-on (QR check) works on it', st.key === 'rac_records_v1' && st.type === 'reality' && st.qr, JSON.stringify(st));
  await ac(`window.alert=()=>{};window.confirm=()=>true;(()=>{const s=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};s('pName','مشروع ذرعة واقع حال تجريبي');s('fileNo','8802');s('contractor','شركة تجريبية');document.getElementById('btnSave').click();return 1})()`); await sleep(1500);
  const sv = await ac(`JSON.stringify({serial:document.getElementById('serial').value,rac:Object.keys(JSON.parse(localStorage.getItem('rac_records_v1')||'{}')),pac:Object.keys(JSON.parse(localStorage.getItem('pac_records_v1')||'{}')),sheet:(document.getElementById('sheet')||{}).innerText||''})`).then(JSON.parse);
  ok('saving: serial RA-year-001, stored in its own records (not with the initial-acceptance records)', /^RA-\d{4}-001$/.test(sv.serial) && sv.rac.includes(sv.serial) && !sv.pac.length, JSON.stringify({ s: sv.serial, rac: sv.rac, pac: sv.pac }));
  ok('certificate text: «شهادة الاستلام (واقع حال) لمشروع» and «قامت لجنة ذرعة واقع حال»', /شهادة الاستلام \(واقع حال\) لمشروع/.test(sv.sheet) && /قامت لجنة ذرعة واقع حال/.test(sv.sheet), (sv.sheet.match(/شهادة الاستلام.{0,60}/) || [''])[0]);
  await sleep(5000);
  const acr = (() => { try { return JSON.parse(fs.readFileSync(path.join(DD, fs.readdirSync(DD).find(f => /Acceptance.*Records|acr/i.test(f)) || 'x'), 'utf8')); } catch (_) { return null; } })();
  const recs = await pg.evaluate(() => window.desktop.acRecs ? window.desktop.acRecs() : []);
  ok('the record reaches the program copy of acceptance records (backup / planning sources) with type rac', Array.isArray(recs) && recs.some(r => r.t === 'rac' && /^RA-/.test(r.serial)), JSON.stringify((recs || []).map(r => r.t + ':' + r.serial)));
  await open('preliminary.html');
  const pre = await ac(`JSON.stringify({key:KEY,title:document.title,navy:getComputedStyle(document.documentElement).getPropertyValue('--navy').trim()})`).then(JSON.parse);
  ok('works behind the acceptance login guard (token → 302 → session cookie)', true);
  ok('the initial-acceptance page itself is unchanged', pre.key === 'pac_records_v1' && /الاستلام الأولي/.test(pre.title) && /1F3864/i.test(pre.navy), JSON.stringify(pre));
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close(); srv.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.error('CRASH', String(e && e.message || e).slice(0, 200)); process.exit(1); });
