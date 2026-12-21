// سجل التعديلات: صور التوثيق تُحذف بعد 7 أيام ويبقى القيد: node test-auditprune.js
const fs = require('fs'), path = require('path'), os = require('os'); const createAudit = require('./audit');
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'aup-')), A = path.join(T, 'audit'), now = Date.now(), DAY = 864e5;
const mkPhoto = (m, name, ageDays) => { const rel = path.join('photos', m, name); fs.mkdirSync(path.join(A, 'photos', m), { recursive: true }); const f = path.join(A, rel); fs.writeFileSync(f, 'x'); const t = new Date(now - ageDays * DAY); fs.utimesSync(f, t, t); return rel; };
const old1 = mkPhoto('2026-11', 'a.jpg', 30), old2 = mkPhoto('2026-12', 'b.jpg', 8), fresh = mkPhoto('2026-12', 'c.jpg', 2), fresh2 = mkPhoto('2026-12', 'd.jpg', 1);
fs.writeFileSync(path.join(A, 'audit-log.json'), JSON.stringify([
  { id: 1, editor: 'م1', first: now - 30 * DAY, photo: old1, photoErr: '' },
  { id: 2, editor: 'م2', first: now - 8 * DAY, photo: old2, photos: [{ at: now - 2 * DAY, file: fresh }], photoErr: '' },
  { id: 3, editor: 'م3', first: now - DAY, photo: fresh2, photoErr: '' }]));
const au = createAudit({ dir: () => T, capture: async () => null });
const n = au.prunePhotos(now);
ok('حُذفت الصورتان الأقدم من 7 أيام فقط', n === 2 && !fs.existsSync(path.join(A, old1)) && !fs.existsSync(path.join(A, old2)) && fs.existsSync(path.join(A, fresh)) && fs.existsSync(path.join(A, fresh2)), String(n));
ok('حُذف مجلد الشهر الفارغ', !fs.existsSync(path.join(A, 'photos', '2026-11')));
const L = JSON.parse(fs.readFileSync(path.join(A, 'audit-log.json'), 'utf8'));
ok('القيود كلها باقية (المعدِّل والوقت)', L.length === 3 && L.map(e => e.editor).join() === 'م1,م2,م3');
ok('القيد القديم: خانة الصورة تقول إنها حُذفت بعد 7 أيام', L[0].photo === '' && /7 أيام/.test(L[0].photoErr));
ok('القيد المستمر: تبقى صورته الأحدث صورةً رئيسية', L[1].photo === fresh && (L[1].photos || []).length === 0);
ok('القيد الحديث كما هو', L[2].photo === fresh2 && L[2].photoErr === '');
ok('التشغيل الثاني لا يحذف شيئاً', au.prunePhotos(now) === 0);
ok('بلا مجلد صور لا خطأ', createAudit({ dir: () => fs.mkdtempSync(path.join(os.tmpdir(), 'aup0-')), capture: async () => null }).prunePhotos() === 0);
const src = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
ok('main.js يجدول الحذف بعد التشغيل وكل 6 ساعات', /audit\.prunePhotos\(\)/.test(src) && /setInterval\(prune, 6 \* 3600e3\)/.test(src));
R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
