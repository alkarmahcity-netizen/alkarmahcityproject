'use strict';
// يجهّز ملفات واجهة تطبيق الأندرويد في مجلد mobile-www (يُنسخ داخل التطبيق عبر Capacitor)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'mobile-www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const copy = (from, to) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
};

copy(path.join(root, 'public'), out);
for (const f of ['phone.js', 'store.js', 'excel.js', 'api.js']) copy(path.join(root, 'lib', f), path.join(out, 'lib', f));
copy(require.resolve('exceljs/dist/exceljs.min.js'), path.join(out, 'vendor', 'exceljs.min.js'));
const fonts = path.join(path.dirname(require.resolve('@fontsource/cairo/package.json')), 'files');
for (const f of fs.readdirSync(fonts)) {
  if (/^cairo-(arabic|latin)-(400|600|700)-normal\.woff2$/.test(f)) copy(path.join(fonts, f), path.join(out, 'fonts', f));
}
console.log('mobile-www جاهز:', fs.readdirSync(out).join(', '));
