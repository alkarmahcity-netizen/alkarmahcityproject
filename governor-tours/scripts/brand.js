'use strict';
// يحوّل نسخة البناء إلى علامة أخرى (مثل: node scripts/brand.js president)
// يستبدل النصوص، ويضع الصور والأيقونات، ويعدّل اسم البرنامج ومعرّفه حتى يُثبَّت بجانب الأصل.
// يُشغَّل في CI على نسخة جديدة من المستودع فقط، لا على ملفات العمل.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const name = process.argv[2];
const dir = path.join(root, 'brands', name || '');
if (!name || !fs.existsSync(path.join(dir, 'brand.json'))) { console.error('usage: node scripts/brand.js <brand>'); process.exit(1); }
const b = JSON.parse(fs.readFileSync(path.join(dir, 'brand.json'), 'utf8'));

// 1) النصوص
const hits = new Map(b.replace.map(([from]) => [from, 0]));
for (const rel of b.files) {
  const p = path.join(root, rel);
  let s = fs.readFileSync(p, 'utf8');
  for (const [from, to] of b.replace) {
    const n = s.split(from).length - 1;
    if (n) { s = s.split(from).join(to); hits.set(from, hits.get(from) + n); }
  }
  fs.writeFileSync(p, s);
}
const unused = [...hits].filter(([, n]) => !n).map(([f]) => f);
if (unused.length) { console.error('brand: replacements matched nothing (source changed?):\n' + unused.join('\n')); process.exit(1); }

// لا يبقى أثر للعلامة الأصلية في الواجهة والرسائل
const left = [];
for (const rel of b.files) {
  fs.readFileSync(path.join(root, rel), 'utf8').split('\n').forEach((line, i) => {
    if (/المحافظ(?!ة)|محافظ الأنبار|محافظة الأنبار/.test(line) && !/^\s*(\/\/|\/\*|\*)/.test(line)) left.push(`${rel}:${i + 1}: ${line.trim().slice(0, 120)}`);
  });
}
if (left.length) { console.error('brand: original wording still present:\n' + left.join('\n')); process.exit(1); }

// 2) الصور والأيقونات
const filesDir = path.join(dir, 'files');
(function copy(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) copy(p);
    else { const rel = path.relative(filesDir, p); fs.copyFileSync(p, path.join(root, rel)); }
  }
})(filesDir);

// 3) اسم البرنامج ومعرّفه
const setPath = (obj, key, val) => { const ks = key.split('.'); let o = obj; for (const k of ks.slice(0, -1)) o = o[k]; o[ks[ks.length - 1]] = val; };
const pkgPath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
for (const [k, v] of Object.entries(b.package)) setPath(pkg, k, v);
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
const capPath = path.join(root, 'capacitor.config.json');
const cap = JSON.parse(fs.readFileSync(capPath, 'utf8'));
Object.assign(cap, b.capacitor);
fs.writeFileSync(capPath, JSON.stringify(cap, null, 2) + '\n');

console.log(`brand "${name}" applied`);
