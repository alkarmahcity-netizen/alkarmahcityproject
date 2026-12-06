'use strict';
/* النسخة الاحتياطية بملف واحد (ctbackup.js): الإنشاء، القراءة، الاسترجاع مع نسخة «قبل-الاسترجاع»، والمصادر القديمة */
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const createStore = require('../store'), createBackup = require('../ctbackup');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctbk-'));
  const st = createStore(dir), bk = createBackup({ dir, version: '9.9.9', device: () => 'حاسبة-اختبار' });
  st.saveData({ records: [{ id: 'a1', title: 'عقد (مثال)' }, { id: 'a2', title: 'عقد ثانٍ (مثال)', demo: true }], parties: [{ id: 'p1', name: 'شركة (مثال)' }] });
  st.saveSettings({ penalty: { min: 10 } });
  st.saveLetters(JSON.stringify({ app: 'anbar-letters', records: [{ id: 'l1' }, { id: 't1', tpl: true }] }));
  fs.mkdirSync(path.join(dir, 'files')); fs.writeFileSync(path.join(dir, 'files', 'abcdef12.pdf'), '%PDF-1.4 test');
  fs.mkdirSync(path.join(dir, 'خطوط')); fs.writeFileSync(path.join(dir, 'خطوط', 'Test.ttf'), Buffer.from([0, 1, 0, 0, 9]));
  fs.writeFileSync(path.join(dir, 'prefs.json'), JSON.stringify({ theme: 'olive' }));

  /* نسخة كاملة */
  const out = path.join(dir, 'out', 'نسخة-قسم-العقود_اختبار.zip'), r = await bk.writeTo(out, { full: true });
  ok(fs.existsSync(out) && r.size > 200, 'كُتبت النسخة');
  const Z = bk._zip.readZip(fs.readFileSync(out)), man = JSON.parse(Z['manifest.json']);
  ok(man.app === 'anbar-contracts' && man.appVersion === '9.9.9' && man.device === 'حاسبة-اختبار' && man.full, 'بيان النسخة');
  ok(Z['Contracts-Data.json'] && Z['Contracts-Settings.json'] && Z['Letters-Data.json'], 'ملفات البيانات في النسخة');
  ok(Z['files/abcdef12.pdf'] && Z['خطوط/Test.ttf'], 'المرفقات والخطوط في النسخة الكاملة');
  ok(!Z['prefs.json'], 'إعدادات الحاسبة لا تدخل النسخة');
  ok(man.counts.data.records === 2 && man.counts.data.parties === 1 && man.counts.data.demo === 1 && man.counts.letters.records === 1 && man.counts.files.files === 1, 'عدّ السجلات');

  /* بلا مرفقات */
  const out2 = path.join(dir, 'out', 'small.zip'); await bk.writeTo(out2, { full: false });
  const Z2 = bk._zip.readZip(fs.readFileSync(out2)); ok(!Z2['files/abcdef12.pdf'] && Z2['Contracts-Data.json'], 'النسخة بلا مرفقات');

  /* الفحص */
  const I = bk.inspect('file:' + out); ok(I.parts.join() === 'data,settings,letters,files,fonts', 'أجزاء النسخة: ' + I.parts.join());

  /* الاسترجاع: تغيير البيانات ثم استرجاع العقود فقط */
  st.saveData({ records: [{ id: 'zz', title: 'بعد النسخة' }], parties: [] });
  st.saveSettings({ penalty: { min: 15 } });
  fs.unlinkSync(path.join(dir, 'files', 'abcdef12.pdf'));
  const R = await bk.restore('file:' + out, ['data', 'files']);
  ok(R.parts.join() === 'data,files' && R.done.files === 1, 'الأجزاء المسترجعة');
  ok(st.load().data.records.map(x => x.id).join() === 'a1,a2', 'استُرجعت العقود');
  ok(st.load().settings.penalty.min === 15, 'القواعد لم تُسترجع (لم تُختر)');
  ok(fs.existsSync(path.join(dir, 'files', 'abcdef12.pdf')), 'استُرجع المرفق');
  ok(/^قبل-الاسترجاع_/.test(R.before) && fs.existsSync(path.join(dir, 'backups', R.before)), 'نسخة قبل الاسترجاع');
  const ZB = bk._zip.readZip(fs.readFileSync(path.join(dir, 'backups', R.before)));
  ok(JSON.parse(ZB['Contracts-Data.json']).records[0].id === 'zz', 'نسخة قبل الاسترجاع فيها الحالة السابقة');

  /* التراجع من نسخة «قبل-الاسترجاع» عبر القائمة */
  const L = bk.list(); const b = L.find(x => x.kind === 'before'); ok(b && b.id === 'zip:' + R.before, 'القائمة تعرض نسخة قبل الاسترجاع');
  await bk.restore(b.id, ['data']); ok(st.load().data.records[0].id === 'zz', 'التراجع عن الاسترجاع');

  /* النسخة اليومية ZIP وملفات JSON اليومية القديمة */
  await bk.daily('2026-01-02'); st.backup('2026-01-03');
  const L2 = bk.list(); ok(L2.some(x => x.id === 'zip:نسخة-قسم-العقود_2026-01-02.zip' && x.kind === 'daily'), 'النسخة اليومية ZIP');
  ok(L2.some(x => x.id === 'day:2026-01-03' && x.kind === 'json'), 'النسخة اليومية القديمة (JSON)');
  ok(bk.inspect('day:2026-01-03').parts.includes('data'), 'فحص النسخة اليومية القديمة');

  /* ملف «تصدير نسخة كاملة (JSON)» */
  const js = path.join(dir, 'out', 'old.json'); fs.writeFileSync(js, JSON.stringify({ exportedAt: '2026-01-01T00:00:00Z', data: { records: [{ id: 'j1' }], parties: [] }, settings: { penalty: { min: 12 } } }));
  ok(bk.inspect('file:' + js).parts.join() === 'data,settings', 'تصدير JSON يُقرأ');
  await bk.restore('file:' + js); ok(st.load().data.records[0].id === 'j1' && st.load().settings.penalty.min === 12, 'استرجاع من تصدير JSON');

  /* النسخة الخارجية «الأحدث» */
  const ext = path.join(dir, 'ext'); const W = await bk.writeLatest(ext); ok(path.basename(W.file) === 'نسخة-قسم-العقود-الأحدث.zip' && fs.existsSync(W.file), 'النسخة الخارجية');
  ok(bk.list([W.file]).some(x => x.kind === 'ext'), 'النسخة الخارجية في القائمة');

  /* حماية: ملف ليس نسخة، وأسماء خطرة */
  const bad = path.join(dir, 'out', 'bad.zip'); fs.writeFileSync(bad, await bk._zip.makeZip([{ name: 'manifest.json', data: JSON.stringify({ app: 'other' }) }]));
  assert.throws(() => bk.inspect('file:' + bad), /ليس نسخة من نظام قسم العقود/); n++;
  assert.throws(() => bk.inspect('zip:../x.zip'), /غير صحيح/); n++;
  const evil = path.join(dir, 'out', 'evil.zip');
  fs.writeFileSync(evil, await bk._zip.makeZip([{ name: 'manifest.json', data: JSON.stringify({ app: 'anbar-contracts' }) }, { name: 'files/../../evil.txt', data: 'x' }, { name: 'files/good.pdf', data: 'y' }]));
  await bk.restore('file:' + evil, ['files']); ok(!fs.existsSync(path.join(dir, '..', 'evil.txt')) && !fs.existsSync(path.join(dir, 'evil.txt')) && fs.existsSync(path.join(dir, 'files', 'good.pdf')), 'لا كتابة خارج المجلد');
  const broken = path.join(dir, 'out', 'broken.zip');
  fs.writeFileSync(broken, await bk._zip.makeZip([{ name: 'manifest.json', data: JSON.stringify({ app: 'anbar-contracts' }) }, { name: 'Contracts-Data.json', data: '{"records":5}' }]));
  await assert.rejects(bk.restore('file:' + broken, ['data']), /بنية غير صحيحة/); n++;
  ok(st.load().data.records[0].id === 'j1', 'نسخة تالفة لا تغيّر البيانات');

  fs.rmSync(dir, { recursive: true, force: true });
  console.log('test-backup: ' + n + ' اختباراً ناجحاً');
})().catch(e => { console.error(e); process.exit(1); });
