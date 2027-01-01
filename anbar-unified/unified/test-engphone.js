// 2.43.4: سرعة البحث عن المهندس المقيم/المشرف + إضافة وتعديل رقم الهاتف من البرنامج (بيانات اصطناعية فقط)
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'engph-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'), RG = mk('r');
  const F = ['سامر','باسل','نائل','رائد','كامل','هاني','وائل','جابر','ناجي','فارس'];
  const nm = i => 'م ' + F[i % 10] + ' ' + F[(i * 3 + 1) % 10] + ' ' + F[(i * 7 + 2) % 10] + ' ' + i;
  const projects = Array.from({ length: 240 }, (_, i) => ({ fileNo: String(100 + i), name: 'مشروع اختبار ' + i, contractor: 'شركة مثال', contractNo: String(i), status: 'مستمر', district: 'هيت', resident: nm(i % 90), residentOffice: 'دائرة اختبار', staff: [{ name: nm(90 + i % 60), dept: 'دائرة اختبار', role: 'مهندس مشرف' }] }));
  const roster = Array.from({ length: 200 }, (_, i) => ({ name: nm(i), dept: 'دائرة اختبار', title: 'مهندس' }));
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ app: 'anbar-projects-shared', version: 1, roster, rosterAt: 1, rosterSrc: 'اختبار', engineers: [{ name: nm(1), role: 'مهندس مقيم', dept: 'دائرة اختبار', phone: '07700000001' }], projects, links: {}, meta: {} }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: RG, UNI_AC_PORT: '48611', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('sit')); await sleep(1200);
  // الجدول الرئيسي: البحث يعرض أول 60 نتيجة مع «عرض الكل»
  let r = await pg.evaluate(async () => { const s = document.getElementById('q'); s.value = 'مشروع'; s.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 700));
    const a = document.querySelectorAll('#tbl tr[data-fn]').length, b = !!document.querySelector('#tbl [data-tblall]'); document.querySelector('#tbl [data-tblall]').click(); await new Promise(r => setTimeout(r, 300));
    const c = document.querySelectorAll('#tbl tr[data-fn]').length; s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 700)); return { a, b, c, d: document.querySelectorAll('#tbl tr[data-fn]').length, e: !!document.querySelector('#tbl [data-tblall]') }; });
  ok('main search shows first 60 + «عرض الكل»; the button shows all; no search = full table', r.a === 60 && r.b && r.c === 240 && r.d === 240 && !r.e, JSON.stringify(r));
  await pg.evaluate(() => document.querySelector('.st[data-st="eng"]').click()); await sleep(1000);
  const search = q => pg.evaluate(async q => { const rb = document.getElementById('rosterBox').firstChild; const s = document.getElementById('eq'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 500)); return { n: (window.__engList || []).length, same: document.getElementById('rosterBox').firstChild === rb }; }, q);
  r = await search(F[1] + ' 1'); ok('engineer search works and does not rebuild the names-form box', r.n >= 1 && r.same, JSON.stringify(r));
  r = await search(nm(1)); ok('search card shows phone with ✎ edit', await pg.evaluate(() => { const b = document.querySelector('#engs [data-eph]'); return !!b && b.dataset.ev === '07700000001'; }), JSON.stringify(r));
  const edit = (v, btn = 'phok') => pg.evaluate(async ({ v, btn }) => { document.querySelector('#engs [data-eph]').click(); await new Promise(r => setTimeout(r, 100)); const i = document.querySelector('#engs .phin'); i.value = v; document.querySelector('#engs [data-' + btn + ']').click(); await new Promise(r => setTimeout(r, 400)); const b = document.querySelector('#engs [data-eph]'); return { ev: b ? b.dataset.ev : null, open: !!document.querySelector('#engs .phin'), toast: (document.querySelector('.flash,#flash,.toast') || {}).textContent || '' }; }, { v, btn });
  r = await edit('0770 000 0012'); ok('edit phone: spaces removed, saved 07700000012', r.ev === '07700000012', JSON.stringify(r));
  r = await pg.evaluate(async () => { document.querySelector('#engs .phin') && 0; document.querySelector('#engs [data-eph]').click(); await new Promise(r => setTimeout(r, 100)); const i = document.querySelector('#engs .phin'); i.value = '12345'; document.querySelector('#engs [data-phok]').click(); await new Promise(r => setTimeout(r, 300)); return { open: !!document.querySelector('#engs .phin') }; });
  ok('invalid number is refused (edit box stays open)', r.open, JSON.stringify(r));
  await pg.evaluate(() => { const x = document.querySelector('#engs [data-phx]'); if (x) x.click(); }); await sleep(300);
  const disk = () => { const j = JSON.parse(fs.readFileSync(path.join(RG, 'registry.json'), 'utf8')); return j.engineers || []; };
  let e1 = disk().find(e => e.name === nm(1)); ok('saved to the shared registry (synced) and marked manual', e1 && e1.phone === '07700000012' && e1.phoneManual, JSON.stringify(e1));
  // إضافة رقم لمشرف بلا رقم (غير موجود في قائمة المهندسين)
  await search(nm(95)); r = await pg.evaluate(() => { const b = document.querySelector('#engs [data-eph]'); return b ? { ev: b.dataset.ev, t: b.textContent } : null; });
  ok('engineer without phone shows «+ إضافة»', r && r.ev === '' && /إضافة/.test(r.t), JSON.stringify(r));
  r = await edit('+964 780 000 0013'); ok('add phone in +964 form → 07800000013', r.ev === '07800000013', JSON.stringify(r));
  ok('new supervisor added to the engineers list with the phone', (disk().find(e => e.name === nm(95)) || {}).phone === '07800000013');
  // نافذة المشروع تأخذ الرقم الجديد + قائمة واتساب
  r = await pg.evaluate(async () => { document.querySelector('#engs [data-eph]').click(); await new Promise(r => setTimeout(r, 100)); window.confirm = () => true; document.querySelector('#engs [data-phdel]').click(); await new Promise(r => setTimeout(r, 400)); const b = document.querySelector('#engs [data-eph]'); return { ev: b && b.dataset.ev }; });
  ok('delete phone works', r.ev === '' && (disk().find(e => e.name === nm(95)) || {}).phone === '', JSON.stringify(r));
  // الجدول المجمّع (بلا بحث) فيه زر التعديل أيضاً
  await search(''); r = await pg.evaluate(() => document.querySelectorAll('#engs td.eph [data-eph]').length);
  ok('grouped engineers table has phone add/edit buttons', r > 100, r);
  // الاستيراد لا يمحو الرقم اليدوي
  r = await pg.evaluate(() => { const s = AnbarReg.state(); const e = (s.engineers || []).find(x => x.phoneManual && x.phone); return e ? e.phone : null; });
  ok('manual phone kept in state', r === '07700000012', r);
  const er = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', er.length === 0, er.join(' | ').slice(0, 300));
  await app.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
