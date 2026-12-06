'use strict';
/* النسخة الاحتياطية بملف واحد لنظام قسم العقود («نسخة-قسم-العقود_<التاريخ>.zip») واسترجاعها، كما في النظام الموحد:
   - يضم ملف ZIP واحد: العقود والأطراف، والقواعد والإعدادات، والمخاطبات والمطالعات، وسجل مشاريع القسم الهندسي،
     ومرفقات العقود (PDF) والخطوط المضافة (في «النسخة الكاملة»).
   - إعدادات الحاسبة (المزامنة، ربط Google Drive، المظهر) لا تدخل النسخة.
   - الاسترجاع: تُختار النسخة (ملف، أو نسخة داخلية في مجلد backups، أو النسخة اليومية القديمة لملفات JSON، أو ملف «تصدير نسخة كاملة JSON»)
     والأجزاء المطلوبة؛ وقبل أي استرجاع تُحفظ تلقائياً نسخة «قبل-الاسترجاع» من الحالة الحالية فيمكن التراجع.
     ملفات البيانات تُستبدل بما في النسخة، والمرفقات والخطوط تُضاف (لا يُحذف ما ليس في النسخة).
   بلا Electron (يُختبر في Node). */
const fs = require('fs'), fsp = fs.promises, path = require('path'), zlib = require('zlib');

/* ---------- ZIP بلا مكتبات (كما في النظام الموحد) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function dosTime(d) { return { t: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), d: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() }; }
const deflateP = b => new Promise((res, rej) => zlib.deflateRaw(b, { level: 6 }, (e, r) => e ? rej(e) : res(r)));
async function makeZip(entries) {
  const parts = [], cen = []; let off = 0; const now = dosTime(new Date());
  for (const e of entries) {
    const name = Buffer.from(e.name.replace(/\\/g, '/'), 'utf8'), raw = Buffer.isBuffer(e.data) ? e.data : Buffer.from(String(e.data), 'utf8');
    const def = await deflateP(raw), store = def.length >= raw.length, body = store ? raw : def, crc = crc32(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt16LE(now.t, 10); h.writeUInt16LE(now.d, 12);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
    parts.push(h, name, body);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(store ? 0 : 8, 10); c.writeUInt16LE(now.t, 12); c.writeUInt16LE(now.d, 14);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    cen.push(c, name); off += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(cen), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}
function readZip(buf) {
  let e = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('الملف ليس نسخة احتياطية صالحة (ZIP)');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const out = {};
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const meth = buf.readUInt16LE(p + 10), csz = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nl).toString('utf8'); p += 46 + nl + xl + cl;
    const lnl = buf.readUInt16LE(off + 26), lxl = buf.readUInt16LE(off + 28), data = buf.slice(off + 30 + lnl + lxl, off + 30 + lnl + lxl + csz);
    out[name] = meth === 0 ? data : zlib.inflateRawSync(data);
  }
  return out;
}

const PREFIX = 'نسخة-قسم-العقود', BEFORE = 'قبل-الاسترجاع', LATEST = PREFIX + '-الأحدث.zip', KEEP = 30;
/* أجزاء النسخة كما تظهر للمستخدم */
const PARTS = {
  data: { label: 'العقود والأطراف', file: 'Contracts-Data.json' },
  settings: { label: 'القواعد والمهل والعطل', file: 'Contracts-Settings.json' },
  letters: { label: 'المخاطبات والمطالعات', file: 'Letters-Data.json' },
  eng: { label: 'سجل مشاريع القسم الهندسي', file: 'Engineering-Registry.json' },
  files: { label: 'مرفقات العقود (PDF)', dir: 'files', full: true },
  fonts: { label: 'الخطوط المضافة', dir: 'خطوط', full: true }
};
const SAFE = n => /^[^\\/:*?"<>|\0]+$/.test(n) && n !== '.' && n !== '..';
const day = d => { const x = d || new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const stamp = d => { const x = d || new Date(); return day(x) + '_' + String(x.getHours()).padStart(2, '0') + String(x.getMinutes()).padStart(2, '0') + String(x.getSeconds()).padStart(2, '0'); };

module.exports = function createBackup(o) {
  const dir = () => typeof o.dir === 'function' ? o.dir() : o.dir;
  const f = n => path.join(dir(), n);
  const bdir = () => { const d = f('backups'); fs.mkdirSync(d, { recursive: true }); return d; };
  /* عدد سجلات كل جزء (للعرض قبل الاسترجاع) */
  function counts(E) {
    const r = {}, J = n => { try { return E[n] ? JSON.parse(E[n].toString('utf8')) : null; } catch (_) { return null; } };
    const A = v => Array.isArray(v) ? v : [];
    const d = J(PARTS.data.file); if (d) r.data = { records: A(d.records).length, parties: A(d.parties).length, demo: A(d.records).filter(x => x && x.demo).length };
    if (E[PARTS.settings.file]) r.settings = { present: true };
    const l = J(PARTS.letters.file); if (l) r.letters = { records: A(l.records).filter(x => x && !x.tpl).length };
    const g = J(PARTS.eng.file); if (g) r.eng = { projects: A(g.projects).length };
    for (const k of ['files', 'fonts']) { const p = PARTS[k].dir + '/', n = Object.keys(E).filter(x => x.startsWith(p) && x.length > p.length).length; if (n) r[k] = { files: n }; }
    return r;
  }
  /* محتوى النسخة من الحالة الحالية: { اسم: بيانات } */
  async function entries(opt) {
    const E = {}, only = opt && opt.parts ? new Set(opt.parts) : null, full = !opt || opt.full !== false;
    for (const [k, p] of Object.entries(PARTS)) {
      if (only && !only.has(k)) continue;
      if (p.file) { try { E[p.file] = await fsp.readFile(f(p.file)); } catch (_) {} continue; }
      if (!full) continue;
      let L = []; try { L = await fsp.readdir(f(p.dir)); } catch (_) {}
      for (const n of L) { try { const fp = path.join(f(p.dir), n); if ((await fsp.stat(fp)).isFile()) E[p.dir + '/' + n] = await fsp.readFile(fp); } catch (_) {} }
    }
    return E;
  }
  async function build(opt) {
    const E = await entries(opt), at = new Date();
    const man = { app: 'anbar-contracts', kind: 'backup', version: 1, appVersion: o.version || '', at: at.toISOString(), device: o.device ? o.device() : '', full: !opt || opt.full !== false, counts: counts(E), note: (opt && opt.note) || '' };
    return makeZip([{ name: 'manifest.json', data: JSON.stringify(man, null, 1) }, ...Object.entries(E).map(([name, data]) => ({ name, data }))]);
  }
  async function writeTo(file, opt) {
    const buf = await build(opt); fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp'; await fsp.writeFile(tmp, buf); await fsp.rename(tmp, file);
    return { file, size: buf.length };
  }
  /* النسخة الخارجية «الأحدث» في مجلد يختاره القسم (قرص آخر أو Google Drive): تُستبدل في كل مرة */
  const writeLatest = (folder, opt) => writeTo(path.join(folder, LATEST), opt);
  /* النسخة اليومية الداخلية (بلا المرفقات): ملف واحد في backups لكل يوم، آخر 30 يوماً */
  async function daily(today) {
    const out = path.join(bdir(), PREFIX + '_' + (today || day()) + '.zip');
    const r = await writeTo(out, { full: false });
    const L = fs.readdirSync(bdir()).filter(x => x.startsWith(PREFIX + '_') && /_\d{4}-\d{2}-\d{2}\.zip$/.test(x)).sort().reverse();
    for (const x of L.slice(KEEP)) { try { fs.unlinkSync(path.join(bdir(), x)); } catch (_) {} }
    return r;
  }
  /* النسخ المتاحة للاسترجاع: ملفات ZIP في backups، والنسخ اليومية القديمة (ملف JSON لكل جزء في اليوم) */
  function list(extra) {
    const out = [], B = bdir();
    for (const n of fs.readdirSync(B)) {
      const p = path.join(B, n);
      if (/\.zip$/.test(n)) { const st = fs.statSync(p); out.push({ kind: n.startsWith(BEFORE) ? 'before' : 'daily', id: 'zip:' + n, name: n, at: st.mtimeMs, size: st.size }); }
    }
    const days = new Map();
    for (const n of fs.readdirSync(B)) { const m = /^(Contracts-Data|Contracts-Settings|Letters-Data)_(\d{4}-\d{2}-\d{2})\.json$/.exec(n); if (m) { const st = fs.statSync(path.join(B, n)); const d = days.get(m[2]) || { size: 0, at: 0 }; d.size += st.size; d.at = Math.max(d.at, st.mtimeMs); days.set(m[2], d); } }
    for (const [d, v] of days) out.push({ kind: 'json', id: 'day:' + d, name: 'النسخة اليومية ' + d + ' (ملفات JSON)', at: v.at, size: v.size });
    for (const e of extra || []) { try { const st = fs.statSync(e); out.push({ kind: 'ext', id: 'file:' + e, name: path.basename(e), at: st.mtimeMs, size: st.size, file: e }); } catch (_) {} }
    return out.sort((a, b) => b.at - a.at);
  }
  /* قراءة مصدر الاسترجاع إلى { manifest, E } */
  function open(src) {
    src = String(src || '');
    if (src.startsWith('zip:')) { const n = src.slice(4); if (!SAFE(n)) throw new Error('اسم نسخة غير صحيح'); return fromBuf(fs.readFileSync(path.join(bdir(), n)), n); }
    if (src.startsWith('day:')) {
      const d = src.slice(4); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('تاريخ نسخة غير صحيح');
      const E = {}; for (const base of ['Contracts-Data', 'Contracts-Settings', 'Letters-Data']) { const p = path.join(bdir(), base + '_' + d + '.json'); if (fs.existsSync(p)) E[base + '.json'] = fs.readFileSync(p); }
      if (!Object.keys(E).length) throw new Error('لم تُعثر على ملفات النسخة اليومية ' + d);
      return { manifest: { at: d, kind: 'json-day' }, E, counts: counts(E) };
    }
    if (src.startsWith('file:')) { const p = src.slice(5); return fromBuf(fs.readFileSync(p), path.basename(p)); }
    throw new Error('مصدر النسخة غير معروف');
  }
  function fromBuf(buf, name) {
    /* ملف JSON: «تصدير نسخة كاملة (JSON)» من الإعدادات { data, settings }، أو ملف بيانات العقود نفسه */
    if (/\.json$/i.test(name || '') || (buf[0] === 0x7b) || (buf[0] === 0xef && buf[3] === 0x7b)) {
      let j; try { j = JSON.parse(buf.toString('utf8').replace(/^﻿/, '')); } catch (_) { throw new Error('الملف ليس نسخة احتياطية صالحة'); }
      const E = {};
      if (j && j.data && Array.isArray(j.data.records)) { E[PARTS.data.file] = Buffer.from(JSON.stringify({ version: 1, records: j.data.records, parties: j.data.parties || [] })); if (j.settings) E[PARTS.settings.file] = Buffer.from(JSON.stringify(j.settings)); }
      else if (j && Array.isArray(j.records) && Array.isArray(j.parties)) E[PARTS.data.file] = buf;
      else throw new Error('الملف ليس نسخة من نظام قسم العقود');
      return { manifest: { at: j.exportedAt || '', kind: 'json-export' }, E, counts: counts(E) };
    }
    const Z = readZip(buf); let man = null; try { man = JSON.parse(Z['manifest.json'].toString('utf8')); } catch (_) {}
    if (!man || man.app !== 'anbar-contracts') throw new Error('الملف ليس نسخة من نظام قسم العقود' + (man && man.app ? ' (نسخة من «' + man.app + '»)' : ''));
    delete Z['manifest.json'];
    return { manifest: man, E: Z, counts: counts(Z) };
  }
  const inspect = src => { const r = open(src); return { manifest: r.manifest, counts: r.counts, parts: Object.keys(PARTS).filter(k => r.counts[k]) }; };
  /* الاسترجاع: نسخة «قبل-الاسترجاع» أولاً، ثم الأجزاء المختارة */
  async function restore(src, parts) {
    const R = open(src), want = (parts && parts.length ? parts : Object.keys(PARTS)).filter(k => PARTS[k] && R.counts[k]);
    if (!want.length) throw new Error('لا يوجد في النسخة شيء من الأجزاء المختارة');
    /* التحقق قبل أي كتابة */
    for (const k of want) {
      const p = PARTS[k]; if (!p.file) continue; let j; try { j = JSON.parse(R.E[p.file].toString('utf8')); } catch (_) { throw new Error(p.label + ': ملف تالف في النسخة'); }
      if (k === 'data' && (!Array.isArray(j.records) || !Array.isArray(j.parties))) throw new Error('العقود والأطراف: بنية غير صحيحة');
      if (k === 'letters' && !Array.isArray(j.records)) throw new Error('المخاطبات: بنية غير صحيحة');
    }
    const before = await writeTo(path.join(bdir(), BEFORE + '_' + stamp() + '.zip'), { parts: want, note: 'نسخة تلقائية قبل الاسترجاع' });
    const done = {};
    for (const k of want) {
      const p = PARTS[k];
      if (p.file) { const t = f(p.file) + '.tmp'; fs.writeFileSync(t, R.E[p.file]); try { if (fs.existsSync(f(p.file))) fs.copyFileSync(f(p.file), f(p.file) + '.bak'); } catch (_) {} fs.renameSync(t, f(p.file)); done[k] = 1; continue; }
      const pre = p.dir + '/'; let n = 0; fs.mkdirSync(f(p.dir), { recursive: true });
      for (const [name, data] of Object.entries(R.E)) { if (!name.startsWith(pre)) continue; const b = name.slice(pre.length); if (!SAFE(b)) continue; fs.writeFileSync(path.join(f(p.dir), b), data); n++; }
      done[k] = n;
    }
    return { parts: want, done, before: path.basename(before.file), manifest: R.manifest };
  }
  return { build, writeTo, writeLatest, daily, list, inspect, restore, open, PARTS, PREFIX, LATEST, _zip: { makeZip, readZip } };
};
