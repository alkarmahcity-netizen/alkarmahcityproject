'use strict';
// حفظ قاعدة البيانات في ملف JSON على الحاسبة: كتابة ذرّية + نسخة احتياطية يومية (آخر 30 يوماً).

const fs = require('fs');
const path = require('path');
const { Store, normalizeDb } = require('./store');

function openNodeStore(dir) {
  const file = path.join(dir, 'db.json');
  const backupDir = path.join(dir, 'backups');
  fs.mkdirSync(backupDir, { recursive: true });

  let db;
  try {
    db = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') {
      const bad = file + '.corrupt-' + Date.now();
      try { fs.copyFileSync(file, bad); } catch {}
      console.error('تعذر قراءة قاعدة البيانات، حُفظت نسخة في', bad, e.message);
    }
    db = null;
  }

  const dailyBackup = () => {
    const f = path.join(backupDir, `db-${new Date().toISOString().slice(0, 10)}.json`);
    if (fs.existsSync(f)) return;
    try {
      fs.copyFileSync(file, f);
      const all = fs.readdirSync(backupDir).filter((x) => /^db-.*\.json$/.test(x)).sort();
      for (const old of all.slice(0, Math.max(0, all.length - 30))) fs.unlinkSync(path.join(backupDir, old));
    } catch (e) { console.error('النسخ الاحتياطي:', e.message); }
  };

  const adapter = {
    save(data) {
      const tmp = file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
      fs.renameSync(tmp, file);
      dailyBackup();
    },
    snapshot(label, data) {
      fs.writeFileSync(path.join(backupDir, `${label}-${Date.now()}.json`), JSON.stringify(data));
    },
  };
  const store = new Store(normalizeDb(db), adapter);
  store.file = file;
  store.dir = dir;
  return store;
}

module.exports = { openNodeStore };
