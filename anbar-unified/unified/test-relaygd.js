// دوال Drive للقناة الاحتياطية (gdrive.js rl*) أمام خادم يحاكي واجهة Google Drive
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const T = path.join(os.tmpdir(), 'uni-relaygd'); fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T, { recursive: true });
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const FILES = new Map(); let n = 0; const seen = [];
const srv = http.createServer((q, s) => { const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => {
  const u = new URL(q.url, 'http://x'), body = Buffer.concat(ch), J = (c, o) => { s.writeHead(c, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(o)); };
  seen.push(q.method + ' ' + u.pathname);
  if (u.pathname === '/token') return J(200, { access_token: 'AT', expires_in: 3600 });
  if (q.headers.authorization !== 'Bearer AT') return J(401, { error: 'auth' });
  if (q.method === 'POST' && u.pathname === '/drive/v3/files') { const m = JSON.parse(body.toString()); const id = 'F' + String(++n).padStart(12, '0'); FILES.set(id, { ...m, b: Buffer.alloc(0), t: new Date().toISOString() }); return J(200, { id }); }
  if (q.method === 'GET' && u.pathname === '/drive/v3/files') { const qq = u.searchParams.get('q'); const par = /'([^']+)' in parents/.exec(qq)[1];
    const L = [...FILES.entries()].filter(([, f]) => (f.parents || []).includes(par)).map(([id, f]) => ({ id, name: f.name, modifiedTime: f.t, size: String(f.b.length) }));
    const pt = +(u.searchParams.get('pageToken') || 0), page = L.slice(pt, pt + 2); return J(200, { files: page, nextPageToken: pt + 2 < L.length ? String(pt + 2) : undefined }); }
  let m = /^\/upload\/drive\/v3\/files\/(\w+)$/.exec(u.pathname); if (m && q.method === 'PATCH') { const f = FILES.get(m[1]); if (!f) return J(404, {}); f.b = body; f.t = new Date().toISOString(); return J(200, { id: m[1] }); }
  m = /^\/drive\/v3\/files\/(\w+)$/.exec(u.pathname);
  if (m && q.method === 'GET') { const f = FILES.get(m[1]); if (!f) return J(404, {}); s.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return s.end(f.b); }
  if (m && q.method === 'DELETE') { FILES.delete(m[1]); s.writeHead(204); return s.end(); }
  J(404, { error: 'nf ' + q.method + ' ' + u.pathname }); }); });
srv.listen(0, '127.0.0.1', async () => {
  const B = 'http://127.0.0.1:' + srv.address().port; process.env.UNI_GD_API = B; process.env.UNI_GD_TOKEN = B + '/token';
  const p64 = s => 'p:' + Buffer.from(s).toString('base64');
  const cfgA = path.join(T, 'a.json'), cfgB = path.join(T, 'b.json');
  for (const f of [cfgA, cfgB]) fs.writeFileSync(f, JSON.stringify({ cid: p64('x.apps.googleusercontent.com'), cs: p64('secret-123456'), rt: p64('RT') }));
  const A = require('./gdrive')({ file: () => cfgA }), Bd = require('./gdrive')({ file: () => cfgB });
  try {
    const fol = await A.rlFolder(); ok('حاسبة القسم تنشئ مجلد القناة مرة واحدة', fol && (await A.rlFolder()) === fol && [...FILES.values()].filter(f => f.mimeType === 'application/vnd.google-apps.folder').length === 1);
    const bin = Buffer.from([0, 1, 2, 255, 254, 10, 13, 0]);
    const id = await Bd.rlPut('up-x.bin', bin, null, fol);
    ok('حاسبة اللجنة ترفع إلى مجلد القسم نفسه (لا تنشئ مجلداً خاصاً بها)', FILES.get(id).parents[0] === fol && [...FILES.values()].filter(f => f.mimeType === 'application/vnd.google-apps.folder').length === 1);
    for (let i = 0; i < 4; i++) await A.rlPut('dn-' + i + '.bin', Buffer.from('x' + i), null, fol);
    const L = await A.rlList(fol); ok('قائمة المجلد كاملة عبر الصفحات', L.length === 5 && L.every(f => f.id && f.name && f.modified > 0), JSON.stringify(L));
    const got = await A.rlGet(id); ok('التنزيل يعيد البايتات كما هي (ثنائي)', Buffer.compare(got, bin) === 0, got.toString('hex'));
    const id2 = await A.rlPut('dn-0.bin', Buffer.from('new'), L.find(f => f.name === 'dn-0.bin').id, fol); ok('تحديث ملف موجود على المعرّف نفسه', (await A.rlGet(id2)).toString() === 'new' && (await A.rlList(fol)).length === 5);
    await A.rlDel(id); ok('الحذف', !FILES.has(id));
    let e1; try { await A.rlGet(id); } catch (e) { e1 = e; } ok('ملف محذوف: خطأ «gone» يُفهم', e1 && e1.gone);
    let e2; try { await A.rlPut('dn-9.bin', Buffer.from('z'), id, fol); } catch (e) { e2 = e; } ok('رفع على معرّف محذوف: «gone» فيُنشأ من جديد', e2 && e2.gone);
  } catch (e) { ok('بلا استثناء', false, e.stack); }
  srv.close(); R.forEach(r => console.log(r[0], r[1], r[0] === 'FAIL' ? '\n     ' + r[2] : '')); const f = R.filter(r => r[0] === 'FAIL').length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
});
