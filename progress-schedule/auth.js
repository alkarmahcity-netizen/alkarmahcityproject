'use strict';
/* حسابات المستخدمين: اسم المستخدم وكلمة السر والصلاحية — تُحفظ في users.json داخل مجلد إعدادات البرنامج.
   كلمات السر لا تُحفظ نصاً: تُخزَّن بصمتها (scrypt) مع ملح عشوائي لكل مستخدم.
   الصلاحيات: admin مدير النظام (كل شيء + إدارة المستخدمين)، edit مهندس (تعديل وحفظ)، view مشاهدة فقط. */
const fs = require('fs');
const crypto = require('crypto');

const ROLES = ['admin', 'edit', 'view'];
const MIN_PASS = 4;
const hash = (pass, salt) => crypto.scryptSync(String(pass), salt, 32).toString('hex');
const same = (a, b) => { const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex'); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const key = u => String(u || '').trim().toLowerCase();
const pub = u => u && { u: u.u, name: u.name || u.u, role: u.role, active: u.active !== false, created: u.created, last: u.last || null };

function Auth(file) {
  let db = load();
  let cur = null;                       // المستخدم الداخل حالياً
  const fails = {};                     // محاولات خاطئة متتالية لكل اسم
  function load() { try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); if (Array.isArray(d.users)) return d; } catch (_) {} return { users: [] }; }
  function store() {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 1), 'utf8');
    fs.renameSync(tmp, file);
  }
  const find = u => db.users.find(x => key(x.u) === key(u));
  const admins = () => db.users.filter(x => x.role === 'admin' && x.active !== false);
  const err = e => ({ error: e });
  function checkName(u) {
    u = String(u || '').trim();
    if (!/^[\p{L}\p{N}._@-]{2,32}$/u.test(u)) return 'اسم المستخدم من 2 الى 32 حرفاً أو رقماً بلا مسافات';
    return null;
  }
  const checkPass = p => (String(p || '').length < MIN_PASS ? `كلمة السر لا تقل عن ${MIN_PASS} أحرف` : null);
  function setPass(rec, p) { rec.salt = crypto.randomBytes(16).toString('hex'); rec.hash = hash(p, rec.salt); }
  function newRecovery() {
    const code = crypto.randomBytes(9).toString('hex').toUpperCase().match(/.{6}/g).join('-');
    db.recovery = { salt: crypto.randomBytes(16).toString('hex') }; db.recovery.hash = hash(code, db.recovery.salt);
    return code;
  }
  const isAdmin = () => cur && cur.role === 'admin';

  return {
    ROLES,
    state: () => ({ hasUsers: db.users.length > 0, user: pub(cur) }),
    current: () => pub(cur),
    can: what => !!cur && (what === 'edit' ? cur.role !== 'view' : what === 'admin' ? cur.role === 'admin' : true),
    /* أول تشغيل: إنشاء حساب مدير النظام ورمز الاسترجاع */
    setup({ u, name, pass }) {
      if (db.users.length) return err('الحسابات منشأة مسبقاً');
      const e = checkName(u) || checkPass(pass); if (e) return err(e);
      const rec = { u: String(u).trim(), name: String(name || '').trim() || String(u).trim(), role: 'admin', active: true, created: new Date().toISOString() };
      setPass(rec, pass); db.users.push(rec);
      const recovery = newRecovery(); rec.last = new Date().toISOString(); store();
      cur = rec; return { user: pub(rec), recovery };
    },
    login({ u, pass }) {
      const k = key(u), f = fails[k];
      if (f && f.n >= 5 && Date.now() - f.t < 30000) return err('محاولات خاطئة كثيرة: انتظر 30 ثانية ثم أعد المحاولة');
      const rec = find(u);
      if (!rec || !rec.hash || !same(hash(pass, rec.salt), rec.hash)) {
        fails[k] = { n: (f && Date.now() - f.t < 30000 ? f.n : 0) + 1, t: Date.now() };
        return err('اسم المستخدم أو كلمة السر غير صحيحة');
      }
      if (rec.active === false) return err('هذا الحساب موقوف: راجع مدير النظام');
      delete fails[k]; rec.last = new Date().toISOString(); store();
      cur = rec; return { user: pub(rec) };
    },
    logout() { cur = null; return true; },
    list() { if (!isAdmin()) return err('هذه العملية لمدير النظام فقط'); return { users: db.users.map(pub) }; },
    /* إضافة مستخدم أو تعديله (مدير النظام) — orig: الاسم القديم عند التعديل */
    save({ orig, u, name, role, pass, active }) {
      if (!isAdmin()) return err('هذه العملية لمدير النظام فقط');
      if (!ROLES.includes(role)) return err('صلاحية غير معروفة');
      const e = checkName(u); if (e) return err(e);
      const rec = orig ? find(orig) : null;
      if (orig && !rec) return err('المستخدم غير موجود');
      const other = find(u); if (other && other !== rec) return err('اسم المستخدم مستعمل لحساب آخر');
      if (!rec || pass) { const pe = checkPass(pass); if (pe) return err(pe); }
      if (rec && rec.role === 'admin' && rec.active !== false && (role !== 'admin' || active === false) && admins().length < 2) return err('لا بد من بقاء مدير نظام فعّال واحد على الأقل');
      const r = rec || { created: new Date().toISOString() };
      Object.assign(r, { u: String(u).trim(), name: String(name || '').trim() || String(u).trim(), role, active: active !== false });
      if (pass) setPass(r, pass);
      if (!rec) db.users.push(r);
      store(); return { user: pub(r) };
    },
    remove(u) {
      if (!isAdmin()) return err('هذه العملية لمدير النظام فقط');
      const rec = find(u); if (!rec) return err('المستخدم غير موجود');
      if (rec === cur) return err('لا يمكن حذف حسابك وأنت داخل به');
      if (rec.role === 'admin' && rec.active !== false && admins().length < 2) return err('لا بد من بقاء مدير نظام فعّال واحد على الأقل');
      db.users = db.users.filter(x => x !== rec); store(); return { ok: true };
    },
    password({ old, pass }) {
      if (!cur) return err('سجّل الدخول أولاً');
      if (!same(hash(old, cur.salt), cur.hash)) return err('كلمة السر الحالية غير صحيحة');
      const e = checkPass(pass); if (e) return err(e);
      setPass(cur, pass); store(); return { ok: true };
    },
    /* نسيان كلمة سر مدير النظام: رمز الاسترجاع الذي ظهر عند الإنشاء يعيد تعيينها، ثم يُولَّد رمز جديد */
    recover({ code, u, pass }) {
      if (!db.recovery || !same(hash(String(code || '').trim().toUpperCase(), db.recovery.salt), db.recovery.hash)) return err('رمز الاسترجاع غير صحيح');
      const rec = find(u); if (!rec || rec.role !== 'admin') return err('اكتب اسم مستخدم لحساب مدير النظام');
      const e = checkPass(pass); if (e) return err(e);
      setPass(rec, pass); rec.active = true;
      const recovery = newRecovery(); store();
      return { ok: true, recovery };
    },
    newRecovery() { if (!isAdmin()) return err('هذه العملية لمدير النظام فقط'); const recovery = newRecovery(); store(); return { recovery }; }
  };
}
module.exports = { Auth, ROLES };
