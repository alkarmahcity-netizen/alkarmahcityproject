// قاعدة البيانات في الذاكرة مع طبقة حفظ قابلة للتبديل:
// على الحاسبة: ملف JSON (store-node.js) — على الهاتف: IndexedDB (public/local-backend.js)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GT_store = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COLLECTIONS = ['tours', 'tourRows', 'meetings', 'meetingItems', 'directives', 'entities', 'log'];
  // الصفوف التي تُرسل للجهات: لكل صف «رمز متابعة» قصير تكتبه الجهة في ردها
  const ACTIONABLE = ['tourRows', 'meetingItems', 'directives'];
  const REF_CHARS = 'ACDEFHKLMNPRTUVWXY34679'; // بلا حروف وأرقام متشابهة (O/0، I/1، S/5، B/8)

  function defaultSettings() {
    return {
      orgName: 'محافظة الأنبار - مكتب السيد المحافظ',
      messageTemplate:
        'توجيه السيد محافظ الأنبار المحترم\n' +
        '{المصدر}\n' +
        'إلى: {الجهة}\n' +
        '──────────\n' +
        'الاسم: {الاسم}\n' +
        'الهاتف: {الهاتف}\n' +
        'نوع الطلب: {نوع_الطلب}\n' +
        'التوجيه: {التوجيه}\n' +
        'رمز المتابعة: {الرمز}\n' +
        '──────────\n' +
        'يرجى اتخاذ الإجراء اللازم وإعلامنا بالنتيجة.\n' +
        '{طريقة_الرد}\n' +
        '{الجهة_المرسلة}',
      waIdleMinutes: 15,
      sendDelaySeconds: 4,
      usersMaySend: true,
      lanAccess: false,
      replyCodes: true,
      sendAsCard: true,
      // التذكير: بعد كم يوم بلا رد تُعد الجهة «لم تُجب»، وماذا يحدث عند فتح واتساب (ask/auto/off)
      reminderDays: 3,
      autoRemind: 'ask',
      reminderTemplate:
        'تذكير بخصوص توجيه سابق\n' +
        'تم إرسال توجيه إلى {الجهة} بتاريخ {تاريخ_الإرسال} بخصوص الموضوع نفسه المذكور سابقاً:\n' +
        '{الموضوع}\n' +
        'ولم تصلنا أي إجابة لحد الآن.\n' +
        'رمز المتابعة: {الرمز}\n' +
        '──────────\n' +
        'يرجى الرد على هذه الرسالة بأحد الرقمين مع ذكر السبب:\n' +
        '1 ← تم الإنجاز (مع ذكر التفاصيل)\n' +
        '2 ← لم يتم الالتزام (مع ذكر السبب)\n' +
        '{الجهة_المرسلة}',
    };
  }

  function emptyDb() {
    const db = { version: 0, users: [], settings: defaultSettings(), replySeen: [] };
    for (const c of COLLECTIONS) db[c] = [];
    return db;
  }

  function normalizeDb(db) {
    const base = emptyDb();
    db = db && typeof db === 'object' ? db : base;
    for (const k of Object.keys(base)) if (db[k] === undefined) db[k] = base[k];
    db.settings = Object.assign(defaultSettings(), db.settings);
    // ترقية: إعطاء رمز متابعة لكل صف قديم لا يملكه
    const used = new Set();
    for (const c of ACTIONABLE) for (const r of db[c]) if (r.ref) used.add(r.ref);
    for (const c of ACTIONABLE) for (const r of db[c]) if (!r.ref) r.ref = newRef(used);
    return db;
  }

  function randInt(n) {
    const b = new Uint32Array(1);
    (globalThis.crypto || require('crypto').webcrypto).getRandomValues(b);
    return b[0] % n;
  }
  /** رمز من 3 أحرف (أو 4 إذا ازدحمت الرموز) فريد بين كل الصفوف */
  function newRef(used) {
    for (let len = 3; ; len++) {
      for (let tries = 0; tries < 60; tries++) {
        let r = '';
        for (let i = 0; i < len; i++) r += REF_CHARS[randInt(REF_CHARS.length)];
        if (!/\d/.test(r) || !/[A-Z]/.test(r)) continue; // حرف ورقم معاً حتى لا يُخلط بالأرقام أو الكلمات
        if (!used.has(r)) { used.add(r); return r; }
      }
    }
  }

  function newId() {
    const b = new Uint8Array(8);
    (globalThis.crypto || require('crypto').webcrypto).getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }

  /** adapter: { save(db) , snapshot?(label, db) } — الحفظ يتم بعد لحظات من آخر تعديل */
  class Store {
    constructor(db, adapter) {
      this.db = normalizeDb(db);
      this.adapter = adapter || { save() {} };
      this._timer = null;
    }
    saveNow() {
      clearTimeout(this._timer);
      this._timer = null;
      return this.adapter.save(this.db);
    }
    touch() {
      this.db.version++;
      if (!this._timer) this._timer = setTimeout(() => {
        Promise.resolve(this.saveNow()).catch((e) => console.error('تعذر الحفظ:', e));
      }, 300);
    }
    static id() { return newId(); }
    usedRefs() { const u = new Set(); for (const c of ACTIONABLE) for (const r of this.db[c]) if (r.ref) u.add(r.ref); return u; }
    refTaken(ref) { return ACTIONABLE.some((c) => this.db[c].some((r) => r.ref === ref)); }
    list(col) { return this.db[col]; }
    get(col, id) { return this.db[col].find((x) => x.id === id); }
    insert(col, obj) {
      const now = new Date().toISOString();
      const rec = Object.assign({}, obj, { id: newId(), createdAt: now, updatedAt: now });
      if (ACTIONABLE.includes(col) && (!rec.ref || this.refTaken(rec.ref))) rec.ref = newRef(this.usedRefs());
      this.db[col].push(rec);
      this.touch();
      return rec;
    }
    update(col, id, patch) {
      const rec = this.get(col, id);
      if (!rec) return null;
      for (const k of Object.keys(patch)) {
        if (k === 'id' || k === 'createdAt') continue;
        rec[k] = patch[k];
      }
      rec.updatedAt = new Date().toISOString();
      this.touch();
      return rec;
    }
    remove(col, id) {
      const i = this.db[col].findIndex((x) => x.id === id);
      if (i < 0) return false;
      this.db[col].splice(i, 1);
      this.touch();
      return true;
    }
    log(user, action, details) {
      this.db.log.push({ id: newId(), at: new Date().toISOString(), user, action, details });
      if (this.db.log.length > 5000) this.db.log.splice(0, this.db.log.length - 5000);
      this.touch();
    }
  }

  return { Store, COLLECTIONS, ACTIONABLE, defaultSettings, emptyDb, normalizeDb, newRef };
});
