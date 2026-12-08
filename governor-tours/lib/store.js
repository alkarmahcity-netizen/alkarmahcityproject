// قاعدة البيانات في الذاكرة مع طبقة حفظ قابلة للتبديل:
// على الحاسبة: ملف JSON (store-node.js) — على الهاتف: IndexedDB (public/local-backend.js)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GT_store = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COLLECTIONS = ['tours', 'tourRows', 'meetings', 'meetingItems', 'directives', 'entities', 'log'];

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
        '──────────\n' +
        'يرجى اتخاذ الإجراء اللازم وإعلامنا بالنتيجة.\n' +
        '{الجهة_المرسلة}',
      waIdleMinutes: 15,
      sendDelaySeconds: 4,
      usersMaySend: true,
      lanAccess: false,
    };
  }

  function emptyDb() {
    const db = { version: 0, users: [], settings: defaultSettings() };
    for (const c of COLLECTIONS) db[c] = [];
    return db;
  }

  function normalizeDb(db) {
    const base = emptyDb();
    db = db && typeof db === 'object' ? db : base;
    for (const k of Object.keys(base)) if (db[k] === undefined) db[k] = base[k];
    db.settings = Object.assign(defaultSettings(), db.settings);
    return db;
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
    list(col) { return this.db[col]; }
    get(col, id) { return this.db[col].find((x) => x.id === id); }
    insert(col, obj) {
      const now = new Date().toISOString();
      const rec = Object.assign({}, obj, { id: newId(), createdAt: now, updatedAt: now });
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

  return { Store, COLLECTIONS, defaultSettings, emptyDb, normalizeDb };
});
