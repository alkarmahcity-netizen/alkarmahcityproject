'use strict';
// تخزين البيانات في ملف JSON واحد مع كتابة ذرّية ونسخ احتياطية يومية.
// كافٍ تماماً لأربعة مستخدمين على حاسبة واحدة أو شبكة محلية.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const COLLECTIONS = ['tours', 'tourRows', 'meetings', 'meetingItems', 'directives', 'entities', 'log'];

function emptyDb() {
  const db = { version: 0, users: [], settings: defaultSettings() };
  for (const c of COLLECTIONS) db[c] = [];
  return db;
}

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
  };
}

class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'db.json');
    this.backupDir = path.join(dir, 'backups');
    fs.mkdirSync(this.backupDir, { recursive: true });
    this.db = this._load();
    this._timer = null;
  }

  _load() {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const db = JSON.parse(raw);
      const base = emptyDb();
      for (const k of Object.keys(base)) if (db[k] === undefined) db[k] = base[k];
      db.settings = { ...defaultSettings(), ...db.settings };
      return db;
    } catch (e) {
      if (e.code !== 'ENOENT') {
        // ملف تالف: نحتفظ به جانباً ولا نمسحه
        const bad = this.file + '.corrupt-' + Date.now();
        try { fs.copyFileSync(this.file, bad); } catch {}
        console.error('تعذر قراءة قاعدة البيانات، حُفظت نسخة في', bad, e.message);
      }
      return emptyDb();
    }
  }

  /** حفظ فوري ذرّي (كتابة ملف مؤقت ثم إعادة تسمية) */
  saveNow() {
    clearTimeout(this._timer);
    this._timer = null;
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 1));
    fs.renameSync(tmp, this.file);
    this._dailyBackup();
  }

  /** وضع علامة تغيير وحفظ خلال لحظات */
  touch() {
    this.db.version++;
    if (!this._timer) this._timer = setTimeout(() => this.saveNow(), 300);
  }

  _dailyBackup() {
    const day = new Date().toISOString().slice(0, 10);
    const f = path.join(this.backupDir, `db-${day}.json`);
    if (fs.existsSync(f)) return;
    try {
      fs.copyFileSync(this.file, f);
      // الإبقاء على آخر 30 نسخة
      const all = fs.readdirSync(this.backupDir).filter((x) => /^db-.*\.json$/.test(x)).sort();
      for (const old of all.slice(0, Math.max(0, all.length - 30))) fs.unlinkSync(path.join(this.backupDir, old));
    } catch (e) { console.error('النسخ الاحتياطي:', e.message); }
  }

  static id() { return crypto.randomBytes(8).toString('hex'); }

  list(col) { return this.db[col]; }
  get(col, id) { return this.db[col].find((x) => x.id === id); }

  insert(col, obj) {
    const now = new Date().toISOString();
    const rec = { ...obj, id: Store.id(), createdAt: now, updatedAt: now };
    this.db[col].push(rec);
    this.touch();
    return rec;
  }

  update(col, id, patch) {
    const rec = this.get(col, id);
    if (!rec) return null;
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'id' || k === 'createdAt') continue;
      rec[k] = v;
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
    this.db.log.push({ id: Store.id(), at: new Date().toISOString(), user, action, details });
    if (this.db.log.length > 5000) this.db.log.splice(0, this.db.log.length - 5000);
    this.touch();
  }
}

module.exports = { Store, COLLECTIONS, defaultSettings };
