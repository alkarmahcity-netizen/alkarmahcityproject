'use strict';
/* قارئ xlsx صغير دون مكتبات خارجية (على نهج xlmerge.js في النظام الموحد): يفك ملف ZIP بـ zlib،
   ويقرأ الأوراق إلى صفوف من الخلايا: { t: 's' نص | 'n' رقم | 'd' تاريخ (منسَّق تاريخاً في Excel)، v }.
   التاريخ يُرجع كما خزّنه Excel (سنة-شهر-يوم)، وتصحيح تبديل اليوم والشهر في importer.js. */
const zlib = require('zlib');

function unzip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('ليس ملف Excel صالحاً (xlsx)');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const out = new Map();
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const meth = buf.readUInt16LE(p + 10), csz = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nl).toString('utf8'); p += 46 + nl + xl + cl;
    const ds = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28), raw = buf.slice(ds, ds + csz);
    out.set(name, meth === 8 ? zlib.inflateRawSync(raw) : Buffer.from(raw));
  }
  return out;
}
const dec = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
const attrs = s => { const o = {}; String(s || '').replace(/([\w:]+)="([^"]*)"/g, (_, k, v) => { o[k] = v; }); return o; };
const colN = L => { let n = 0; for (const ch of L) n = n * 26 + ch.charCodeAt(0) - 64; return n; };
const pad = n => String(n).padStart(2, '0');
/* رقم Excel التسلسلي ← سنة-شهر-يوم (نظام 1900) */
function serialISO(x) { const d = new Date(Math.round((x - 25569) * 864e5)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
const DATE_IDS = new Set([14, 15, 16, 17, 22, 27, 30, 36, 45, 46, 47, 50, 57]);

function readXlsx(buf, opt) {
  const visibleOnly = !!(opt && opt.visibleOnly);   // ملف التخطيط: الأوراق المخفية نسخ قديمة، فلا تُقرأ
  const z = unzip(buf), txt = n => (z.has(n) ? z.get(n).toString('utf8') : '');
  const rels = {}; txt('xl/_rels/workbook.xml.rels').replace(/<Relationship\b([^>]*)\/?>/g, (_, a) => { const o = attrs(a); rels[o.Id] = o.Target; });
  const sst = []; txt('xl/sharedStrings.xml').replace(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g, (m, inner) => { const t = (inner || '').replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').match(/<t\b[^>]*>([\s\S]*?)<\/t>/g) || []; sst.push(t.map(x => dec(x.replace(/<t\b[^>]*>|<\/t>/g, ''))).join('')); });
  const st = txt('xl/styles.xml'), fmts = {};
  st.replace(/<numFmt\b([^>]*)\/?>/g, (_, a) => { const o = attrs(a); fmts[o.numFmtId] = dec(o.formatCode || ''); });
  const xfs = []; const cx = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st);
  if (cx) cx[1].replace(/<xf\b([^>]*?)(?:\/>|>[\s\S]*?<\/xf>)/g, (_, a) => { const id = +(attrs(a).numFmtId || 0); const f = fmts[id] || ''; xfs.push(DATE_IDS.has(id) || (/[dy]/i.test(f.replace(/"[^"]*"|\[[^\]]*\]/g, '')) && !/^[#0.,%\s]*$/.test(f))); });
  const sheets = [];
  txt('xl/workbook.xml').replace(/<sheet\b([^>]*)\/?>/g, (_, a) => {
    const o = attrs(a), hidden = /hidden/i.test(o.state || ''); if (hidden && visibleOnly) return; const path = 'xl/' + String(rels[o['r:id']] || '').replace(/^\/?xl\//, '').replace(/^\//, '');
    const rows = []; const xml = txt(path);
    const sd = /<sheetData\b[^>]*?(?:\/>|>([\s\S]*?)<\/sheetData>)/.exec(xml);
    if (sd && sd[1]) sd[1].replace(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g, (_, ra, inner) => {
      const r = +attrs(ra).r, row = [];
      (inner || '').replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (__, ca, ci) => {
        const o2 = attrs(ca), m = /^([A-Z]+)(\d+)$/.exec(o2.r || ''); if (!m) return;
        const c = colN(m[1]) - 1, vm = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(ci || ''), is = /<is>([\s\S]*?)<\/is>/.exec(ci || '');
        let cell = null;
        if (o2.t === 's' && vm) cell = { t: 's', v: sst[+vm[1]] || '' };
        else if (o2.t === 'inlineStr' && is) cell = { t: 's', v: dec(is[1].replace(/<[^>]+>/g, '')) };
        else if ((o2.t === 'str' || o2.t === 'e') && vm) cell = { t: 's', v: dec(vm[1]) };
        else if (vm && vm[1] !== '') { const x = +vm[1]; cell = isFinite(x) && xfs[+(o2.s || 0)] && x > 0 && x < 2958466 ? { t: 'd', v: serialISO(x) } : { t: 'n', v: x }; }
        if (cell) row[c] = cell;
      });
      rows[r - 1] = row;
    });
    sheets.push({ name: dec(o.name), hidden, rows: Array.from(rows, r => r || []) });
  });
  return { sheets };
}
module.exports = { readXlsx, serialISO };
