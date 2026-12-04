'use strict';
/* تخزين بيانات نظام قسم العقود على القرص (دون Electron، فيُختبر في Node):
   - Contracts-Data.json: { version, records: [عقد...], parties: [طرف...] } — كل سجل بمعرّف ووقت تعديل (updated)،
     بالشكل الذي تستعمله مزامنة النظام الموحد، فيُضاف إليها في المرحلة الثانية دون تحويل.
   - Contracts-Settings.json: القواعد والمهل والعطل الرسمية (يعدّلها القسم).
   - audit.log: سجل تدقيق يُضاف إليه فقط (من، متى، أي حاسبة، ماذا).
   - Letters-Data.json: المخاطبات والمطالعات (بصيغة برنامج المخاطبات في النظام الموحد: { app, version, records, settings }).
   - backups/: نسخة يومية من الملفات الثلاثة، آخر 30 يوماً. */
const fs = require('fs');
const path = require('path');

const DATA_FILE = 'Contracts-Data.json', SETTINGS_FILE = 'Contracts-Settings.json', LETTERS_FILE = 'Letters-Data.json', AUDIT_FILE = 'audit.log', KEEP = 30;

module.exports = function createStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const f = n => path.join(dir, n);
  function atomicWrite(file, text) {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, text, 'utf8');
    try { if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak'); } catch (_) {}
    fs.renameSync(tmp, file);
  }
  /* يقرأ الملف، وإن كان تالفاً يرجع إلى النسخة .bak (آخر حفظ سليم) */
  function readJSON(name, fallback) {
    for (const p of [f(name), f(name) + '.bak']) {
      try { if (fs.existsSync(p)) return { value: JSON.parse(fs.readFileSync(p, 'utf8')), from: p }; } catch (_) {}
    }
    return { value: fallback, from: null };
  }
  function load() {
    const d = readJSON(DATA_FILE, null), s = readJSON(SETTINGS_FILE, null);
    const data = d.value && typeof d.value === 'object' ? d.value : {};
    return {
      data: { version: 1, records: Array.isArray(data.records) ? data.records : [], parties: Array.isArray(data.parties) ? data.parties : [] },
      settings: s.value && typeof s.value === 'object' ? s.value : null,
      recovered: !!(d.from && d.from.endsWith('.bak'))
    };
  }
  function check(data) {
    if (!data || !Array.isArray(data.records) || !Array.isArray(data.parties)) throw new Error('بنية البيانات غير صحيحة');
    const ids = new Set(); for (const r of data.records) { if (!r || !r.id) throw new Error('سجل بلا معرّف'); if (ids.has(r.id)) throw new Error('معرّف مكرر: ' + r.id); ids.add(r.id); }
  }
  function saveData(data) { check(data); atomicWrite(f(DATA_FILE), JSON.stringify({ version: 1, records: data.records, parties: data.parties }, null, 1)); return true; }
  function saveSettings(s) { if (!s || typeof s !== 'object') throw new Error('إعدادات غير صحيحة'); atomicWrite(f(SETTINGS_FILE), JSON.stringify(s, null, 1)); return true; }
  /* المخاطبات: نص JSON كما تكتبه الصفحة (يُتحقق أنه JSON فيه records قبل الحفظ) */
  function loadLetters() { const r = readJSON(LETTERS_FILE, null); return r.value ? JSON.stringify(r.value) : null; }
  function saveLetters(text) {
    const d = JSON.parse(text); if (!d || !Array.isArray(d.records)) throw new Error('بيانات المخاطبات غير صحيحة');
    atomicWrite(f(LETTERS_FILE), text); return true;
  }
  /* كتب عقد معيّن (المربوطة به من ملف العقد) */
  function lettersOf(ctId) {
    const r = readJSON(LETTERS_FILE, null), recs = r.value && Array.isArray(r.value.records) ? r.value.records : [];
    return recs.filter(x => x && !x.tpl && x.ctId === ctId).map(x => ({ id: x.id, type: x.type, no: x.no || '', date: x.date || '', subject: x.subject || '', status: x.status || '', out: !!x.out, updated: x.updated || 0 }));
  }
  function audit(entry) {
    const line = JSON.stringify(Object.assign({ at: new Date().toISOString() }, entry)) + '\n';
    fs.appendFileSync(f(AUDIT_FILE), line, 'utf8'); return true;
  }
  function readAudit(limit) {
    try { const lines = fs.readFileSync(f(AUDIT_FILE), 'utf8').split('\n').filter(Boolean); return lines.slice(-(limit || 500)).map(l => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean).reverse(); } catch (_) { return []; }
  }
  /* نسخة يومية: تُكتب مرة باليوم ثم تُحدَّث إن تغيرت البيانات، ويُحذف ما زاد على 30 يوماً */
  function backup(today) {
    const bdir = f('backups'); fs.mkdirSync(bdir, { recursive: true });
    const day = today || new Date().toISOString().slice(0, 10); let n = 0;
    for (const name of [DATA_FILE, SETTINGS_FILE, LETTERS_FILE]) {
      if (!fs.existsSync(f(name))) continue;
      const out = path.join(bdir, name.replace('.json', '') + '_' + day + '.json');
      if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(f(name)).mtimeMs) { fs.copyFileSync(f(name), out); n++; }
    }
    const files = fs.readdirSync(bdir).filter(x => /_\d{4}-\d{2}-\d{2}\.json$/.test(x));
    const days = [...new Set(files.map(x => x.slice(-15, -5)))].sort().reverse();
    for (const old of days.slice(KEEP)) for (const x of files) if (x.endsWith(old + '.json')) fs.unlinkSync(path.join(bdir, x));
    return n;
  }
  return { dir, load, saveData, saveSettings, loadLetters, saveLetters, lettersOf, audit, readAudit, backup, file: f };
};
