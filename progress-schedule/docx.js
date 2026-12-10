/* قراءة الجداول من ملف Word (.docx): كل جدول صفوف وخلايا نصية، مع مراعاة دمج الخلايا أفقياً (gridSpan)
   وعمودياً (vMerge). الجداول المتتالية بعدد الأعمدة نفسه تُضم في ورقة واحدة (جدول كميات مقسّم على صفحات). */
'use strict';
const JSZip = require('jszip');

const ent = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');

// يقطع العناصر المتداخلة من النوع نفسه بشكل صحيح (جدول داخل جدول)
function blocks(xml, tag) {
  const out = [], open = new RegExp(`<${tag}[\\s>]|</${tag}>`, 'g');
  let depth = 0, start = -1, m;
  while ((m = open.exec(xml))) {
    if (m[0][1] !== '/') { if (depth++ === 0) start = m.index; }
    else if (--depth === 0) out.push(xml.slice(start, m.index + m[0].length));
  }
  return out;
}
function cellText(tc) {
  const inner = blocks(tc.replace(/^<w:tc[\s>]/, ''), 'w:tbl');   // جداول داخل الخلية: تُهمل نصوصها هنا
  let x = tc; for (const t of inner) x = x.replace(t, '');
  return blocks(x, 'w:p').map(p => ent((p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>|<w:tab\/>|<w:br\/>/g) || [])
    .map(t => (/^<w:t[\s>]/.test(t) ? t.replace(/<[^>]+>/g, '') : ' ')).join(''))).join(' ').replace(/\s+/g, ' ').trim();
}
function tableRows(tbl) {
  const body = tbl.replace(/^<w:tbl[\s>]/, '').replace(/<\/w:tbl>$/, '');
  return blocks(body, 'w:tr').map(tr => {
    const row = [];
    for (const tc of blocks(tr, 'w:tc')) {
      const pr = (/<w:tcPr>[\s\S]*?<\/w:tcPr>/.exec(tc) || [''])[0];
      const span = +((/<w:gridSpan w:val="(\d+)"/.exec(pr) || [])[1] || 1);
      const cont = /<w:vMerge\/>|<w:vMerge w:val="continue"\/>/.test(pr);
      row.push(cont ? '' : cellText(tc));
      for (let k = 1; k < span; k++) row.push('');
    }
    return row;
  });
}
async function readDocxTables(buf) {
  const zip = await JSZip.loadAsync(buf);
  const f = zip.file('word/document.xml');
  if (!f) throw new Error('not a Word document');
  const xml = await f.async('string');
  const body = (/<w:body>([\s\S]*)<\/w:body>/.exec(xml) || [, xml])[1];
  const tables = blocks(body, 'w:tbl').map(tableRows).filter(t => t.length);
  // ضم الجداول المتتالية ذات العدد نفسه من الأعمدة
  const sheets = [];
  for (const t of tables) {
    const w = Math.max(...t.map(r => r.length));
    const last = sheets[sheets.length - 1];
    if (last && last.w === w) last.rows.push([], ...t);
    else sheets.push({ w, rows: t });
  }
  return sheets.map((s, i) => ({ name: sheets.length > 1 ? 'Word ' + (i + 1) : 'Word', rows: s.rows }));
}
module.exports = { readDocxTables };
