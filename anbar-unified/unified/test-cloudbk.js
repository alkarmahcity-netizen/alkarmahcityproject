// النسخة الاحتياطية المشفّرة على Google Drive (cloudbackup.js) أمام خادم يحاكي واجهة Drive:
//  • التشفير: لا يُقرأ الملف بلا كلمة السر، كلمة خاطئة أو ملف معدّل يُرفض، ولا يظهر أي نص من البيانات في الملف المرفوع.
//  • التفعيل بكلمة سر المدير فقط، وكلمة سر النسخة 12 حرفاً فأكثر، ومحفوظة مشفّرة لا نصاً.
//  • الرفع التلقائي، الاحتفاظ (يوم/شهر)، ووسم «مشبوهة» عند نقص البيانات فجأة بلا حذف أي نسخة قديمة.
//  • الاسترجاع من Drive: القائمة ← كلمة السر ← الأنظمة ← الاسترجاع الفعلي لكتاب محذوف.
// كلمات السر هنا للاختبار فقط في مجلد مؤقت. الاستعمال: DISPLAY=:97 node test-cloudbk.js
const { _electron: electron } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const T = path.join(os.tmpdir(), 'uni-cloudbk'); fs.rmSync(T, { recursive: true, force: true });
const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const PW = 'test-only-master-' + crypto.randomBytes(3).toString('hex'), BP = 'test-backup-pass-' + crypto.randomBytes(4).toString('hex');
const FILES = new Map(); let n = 0;
const srv = http.createServer((q, s) => { const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => {
  const u = new URL(q.url, 'http://x'), body = Buffer.concat(ch), J = (c, o) => { s.writeHead(c, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(o)); };
  if (u.pathname === '/token') return J(200, { access_token: 'AT', expires_in: 3600 });
  if (q.headers.authorization !== 'Bearer AT') return J(401, { error: 'auth' });
  if (q.method === 'POST' && u.pathname === '/drive/v3/files') { const m = JSON.parse(body.toString()); const id = 'F' + String(++n).padStart(12, '0'); FILES.set(id, { ...m, b: Buffer.alloc(0), t: new Date().toISOString() }); return J(200, { id }); }
  if (q.method === 'POST' && /\/permissions$/.test(u.pathname)) return J(500, { error: 'no sharing expected' });
  if (q.method === 'GET' && u.pathname === '/drive/v3/files' && /^name='/.test(u.searchParams.get('q') || '')) { const nm = /^name='((?:[^'\\]|\\.)*)'/.exec(u.searchParams.get('q'))[1].replace(/\\(.)/g, '$1');
    return J(200, { files: [...FILES.entries()].filter(([, f]) => f.name === nm && f.mimeType === 'application/vnd.google-apps.folder').map(([id]) => ({ id })) }); }
  if (q.method === 'GET' && u.pathname === '/drive/v3/files') { const par = /'([^']+)' in parents/.exec(u.searchParams.get('q'))[1];
    return J(200, { files: [...FILES.entries()].filter(([, f]) => (f.parents || []).includes(par)).map(([id, f]) => ({ id, name: f.name, modifiedTime: f.t, size: String(f.b.length) })) }); }
  let m = /^\/upload\/drive\/v3\/files\/(\w+)$/.exec(u.pathname); if (m && q.method === 'PATCH') { const f = FILES.get(m[1]); if (!f) return J(404, {}); f.b = body; return J(200, { id: m[1] }); }
  m = /^\/drive\/v3\/files\/(\w+)$/.exec(u.pathname);
  if (m && q.method === 'GET') { const f = FILES.get(m[1]); if (!f) return J(404, {}); s.writeHead(200); return s.end(f.b); }
  if (m && q.method === 'DELETE') { FILES.delete(m[1]); s.writeHead(204); return s.end(); }
  J(404, {}); }); });
const backups = () => [...FILES.values()].filter(f => /\.anbk$/.test(f.name || ''));
srv.listen(0, '127.0.0.1', async () => { const B = 'http://127.0.0.1:' + srv.address().port;
 try {
  // ---------- وحدة: التشفير والاحتفاظ والكشف ----------
  const CB = require('./cloudbackup.js')({ getCfg: () => ({}), setCfg: () => {}, onState: () => {} })._t;
  const plain = Buffer.from('بيانات سرية للمشاريع 12345'), enc = CB.seal(plain, 'كلمة-سر-طويلة-1');
  ok('round trip: decrypts with the right password', CB.open(enc, 'كلمة-سر-طويلة-1').equals(plain));
  let e1 = ''; try { CB.open(enc, 'wrong-password-xx'); } catch (e) { e1 = e.message; } ok('wrong password is refused', /غير صحيحة/.test(e1), e1);
  const t2 = Buffer.from(enc); t2[t2.length - 3] ^= 1; let e2 = ''; try { CB.open(t2, 'كلمة-سر-طويلة-1'); } catch (e) { e2 = e.message; } ok('a tampered file is refused (authenticated encryption)', !!e2);
  ok('the encrypted file shows no plain text', !enc.includes(Buffer.from('سرية')) && !enc.includes(Buffer.from('12345')));
  ok('two backups of the same data differ (random salt + IV)', !CB.seal(plain, 'كلمة-سر-طويلة-1').equals(enc));
  const day = (d, h = '10') => ({ id: d + h, name: `نسخة-مشفرة_PC1_${d}_${h}0000.anbk` });
  const now = Date.parse('2026-12-12T15:00:00');
  const L = [day('2026-12-12', '09'), day('2026-12-12', '14'), day('2026-12-11'), day('2026-11-05'), day('2026-11-20'), day('2026-10-01'), day('2025-11-02'), { id: 'o', name: 'نسخة-مشفرة_PC2_2025-01-01_100000.anbk' }];
  const del = CB.toDelete(L, 'PC1', now).map(f => f.id).sort();
  ok('retention: latest per day (30 days) + first per month (12 months), only this PC', JSON.stringify(del) === JSON.stringify(['2025-11-0210', '2026-12-1209'].sort()), JSON.stringify(del));
  ok('sudden data loss is detected', /المخاطبات/.test(CB.anomaly({ lt: { t: 'المخاطبات', n: 100 } }, { lt: { t: 'المخاطبات', n: 30 } })) && /اختفى/.test(CB.anomaly({ co: { t: 'أوامر', n: 5 } }, {})) && CB.anomaly({ lt: { n: 100 } }, { lt: { n: 95 } }) === '');

  // ---------- البرنامج كاملاً ----------
  const DD = mk('d'), p64 = s => 'p:' + Buffer.from(s).toString('base64');
  fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ master: crypto.createHash('sha256').update(`AnbarEng.v1:master:${PW}`).digest('hex') }));
  fs.writeFileSync(path.join(DD, 'gdrive-config.json'), JSON.stringify({ cid: p64('x.apps.googleusercontent.com'), cs: p64('secret-123456'), rt: p64('RT'), email: 'dept@example.com' }));
  const mkL = (id, subj) => ({ id, v: 1, type: 'letter', status: 'draft', subject: subj, body: 'نص', to: 'جهة', updated: 1700000000000, cc: [], tables: [], tos: [], signers: [], sign: {}, memo: {}, entry: {} });
  const recs = []; for (let i = 0; i < 24; i++) recs.push(mkL('L' + i, 'كتاب تجريبي رقم ' + i));
  fs.writeFileSync(path.join(DD, 'Letters-Data.json'), JSON.stringify({ app: 'anbar-letters', version: 1, records: recs, settings: {} }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48527', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1',
    UNI_GD_API: B, UNI_GD_TOKEN: B + '/token', UNI_GD_NODE: '1', UNI_CB_FIRST_MS: '2500', UNI_CB_TICK_MS: '3000', UNI_BK_FIRST_MS: '600000' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(3500);
  ok('nothing is uploaded before it is enabled', backups().length === 0);
  await pg.evaluate(() => window.AnbarAdmin.cbShow()); await sleep(500);
  const txt = await pg.evaluate(() => document.getElementById('cbOv').textContent);
  ok('the dialog shows the Drive account and the paper warning', /dept@example\.com/.test(txt) && /على ورقة/.test(txt) && /غير مفعّلة/.test(txt));
  const st0 = await pg.evaluate(() => window.desktop.cbSet({ pass: 'short', on: true }, 'x'));
  ok('enabling without the manager password is refused', /المدير/.test(st0.error || ''), JSON.stringify(st0));
  const st1 = await pg.evaluate(pw => window.desktop.cbSet({ pass: 'short', on: true }, pw), PW);
  ok('backup password shorter than 12 characters is refused', /12/.test(st1.error || ''), JSON.stringify(st1));
  await pg.evaluate(([bp, pw]) => { window.flash = window.flash || (() => {}); document.getElementById('cbP1').value = bp; document.getElementById('cbP2').value = bp; document.getElementById('cbM').value = pw; document.getElementById('cbSave').click(); }, [BP, PW]); await sleep(1200);
  const pf = JSON.parse(fs.readFileSync(path.join(DD, 'prefs.json'), 'utf8')).cloudBackup || {};
  ok('enabled from the dialog; the backup password is not stored as plain text', pf.on === true && !!pf.pass && !JSON.stringify(pf).includes(BP), JSON.stringify(Object.keys(pf)));
  await sleep(6000);
  const b1 = backups();
  ok('automatic upload: one encrypted .anbk in a private folder of the department account', b1.length === 1 && /^نسخة-مشفرة_.+_\d{4}-\d{2}-\d{2}_\d{6}\.anbk$/.test(b1[0].name) && [...FILES.values()].some(f => f.mimeType === 'application/vnd.google-apps.folder' && /مشفرة/.test(f.name)), b1.map(f => f.name).join());
  ok('the uploaded file contains no readable data (no subjects, no JSON)', b1[0] && b1[0].b.length > 100 && !b1[0].b.includes(Buffer.from('كتاب تجريبي')) && !b1[0].b.includes(Buffer.from('"records"')) && b1[0].b.slice(0, 5).toString() === 'ANBK1');
  ok('decrypts with the backup password to the full backup (letters inside)', (() => { try { const z = require('./backupset.js')({ dataDir: () => '', file: () => null, regFile: () => '', archDir: () => '', planDir: () => '', extDirs: () => [], device: () => '', write: () => {} })._zip.readZip(CB.open(b1[0].b, BP)); return JSON.parse(z['data/lt.json'].toString()).records.length === 24; } catch (e) { return false; } })());
  await sleep(4000); ok('no second upload in the same day without changes', backups().length === 1, String(backups().length));
  // فقدان مفاجئ للبيانات (كأن فيروساً أتلف الملف): نسخة «مشبوهة» ولا يُحذف شيء
  fs.writeFileSync(path.join(DD, 'Letters-Data.json'), JSON.stringify({ app: 'anbar-letters', version: 1, records: recs.slice(0, 3), settings: {} }));
  const r2 = await pg.evaluate(() => window.desktop.cbRun());
  ok('a sudden drop (24 → 3 letters) uploads a copy marked «مشبوهة» and keeps every older copy', r2.ok && /المخاطبات/.test(r2.suspect || '') && /-مشبوهة\.anbk$/.test(r2.name) && backups().length === 2 && r2.removed === 0, JSON.stringify(r2));
  const st2 = await pg.evaluate(() => window.desktop.cbGet()); ok('the warning stays visible in the dialog state', !!st2.suspect);
  const r3 = await pg.evaluate(() => window.desktop.cbRun()); ok('still suspect on the next run (no silent acceptance)', r3.ok && !!r3.suspect && r3.removed === 0, JSON.stringify(r3));
  await pg.evaluate(() => window.AnbarAdmin.cbShow()); await sleep(400);
  await pg.evaluate(pw => { window.confirm = () => true; document.getElementById('cbM').value = pw; document.getElementById('cbAccept').click(); }, PW); await sleep(800);
  const r4 = await pg.evaluate(() => window.desktop.cbRun()); ok('«✔ النقص مقصود» (manager password) accepts current data: next copy is normal', r4.ok && !r4.suspect && !/مشبوهة/.test(r4.name), JSON.stringify(r4));
  await pg.evaluate(() => document.getElementById('cbOv') && (document.getElementById('cbOv').hidden = true));
  // 2.43.3: حاسبة أخرى (أو بعد إعادة الربط) لا تعرف معرّف مجلد النسخ ← كانت تنشئ مجلداً فارغاً وتقول «لا توجد نسخ مشفّرة»
  { const gf = path.join(DD, 'gdrive-config.json'), gc = JSON.parse(fs.readFileSync(gf, 'utf8')), had = gc.folders && Object.keys(gc.folders).length; if (gc.folders) gc.folders = {}; fs.writeFileSync(gf, JSON.stringify(gc));
    const L2 = await pg.evaluate(() => window.desktop.cbList());
    ok('another computer (folder id not cached here) still sees the encrypted copies already in Drive', had && Array.isArray(L2) && L2.length === 2, JSON.stringify(L2 && (L2.error || L2.map(f => f.name))).slice(0, 200)); }
  // الاسترجاع من Drive
  await pg.evaluate(() => window.AnbarAdmin.rbShow()); await sleep(800);
  await pg.evaluate(() => document.getElementById('rbCloud').click()); await sleep(1200);
  const list = await pg.evaluate(() => [...document.querySelectorAll('#cbpOv tbody tr')].map(r => r.textContent.replace(/\s+/g, ' ')));
  ok('«☁ نسخة من Google Drive…» lists the copies (after «النقص مقصود» the suspect ones are pruned, the healthy first copy of the month stays)', list.length === 2 && !list.some(t => /مشبوهة/.test(t)), list.join(' | '));
  await pg.evaluate(() => { const rs = [...document.querySelectorAll('#cbpOv tbody tr')], sz = r => +(/(\d+) بايت/.exec(r.textContent) || [0, 0])[1]; rs.sort((a, b) => sz(b) - sz(a))[0].querySelector('[name=cbF]').checked = true; document.getElementById('cbpP').value = 'wrong-password-123'; document.getElementById('cbpGo').click(); }); await sleep(2500);
  ok('wrong backup password: refused, nothing opened', await pg.evaluate(() => !!document.getElementById('cbpOv') && !document.getElementById('cbpOv').hidden));
  await pg.evaluate(bp => { document.getElementById('cbpP').value = bp; document.getElementById('cbpGo').click(); }, BP); await sleep(3000);
  const det = await pg.evaluate(() => [...document.querySelectorAll('#rbOv tbody tr')].map(r => r.textContent.replace(/\s+/g, ' ')).filter(t => /المخاطبات/.test(t)).join(''));
  ok('the healthy copy opens: المخاطبات 24 in the copy vs 3 now', /المخاطبات.*24.*3/.test(det), det);
  await pg.evaluate(pw => { window.confirm = () => true; document.querySelectorAll('#rbOv [data-rbs]').forEach(c => { c.checked = c.dataset.rbs === 'lt'; }); document.getElementById('rbPw').value = pw; document.getElementById('rbGo').click(); }, PW); await sleep(5000);
  const nNow = JSON.parse(fs.readFileSync(path.join(DD, 'Letters-Data.json'), 'utf8')).records.length;
  ok('restore brings back all 24 letters', nNow === 24, String(nNow));
  const off = await pg.evaluate(pw => window.desktop.cbSet({ on: false }, pw), PW);
  ok('it can be switched off (manager password) and old copies stay in Drive', off.on === false && backups().length >= 2);
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, JSON.stringify(e).slice(0, 300));
  await app.close();
 } catch (e) { ok('no exception', false, e.stack); }
  srv.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
});
