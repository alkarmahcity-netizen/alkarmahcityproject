// اختبار توافق Electron 44 (إصلاحات 2.28.x): node test-e44compat.js
const fs = require('fs'), path = require('path'); let ok = 0, bad = 0;
const t = (c, m) => { if (c) { ok++; console.log('  ✓', m); } else { bad++; console.log('  ✗', m); } };
const rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const code = f => rd(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/return \(f ?&& ?f\.path\) ?\|\| ?'';/g, '');   // الاحتياط بعد webUtils مسموح
const pk = JSON.parse(rd('package.json')), sp = rd('shell-preload.js'), fx = rd('shell/finxl.js'), mj = rd('main.js');
const ev = (() => { try { return JSON.parse(rd('node_modules/electron/package.json')).version; } catch { return ''; } })();
t(/^\^?~?44\.12\.1$/.test(pk.devDependencies?.electron || pk.dependencies?.electron || '') && ev === '44.12.1', `إصدار Electron 44.12.1 (المثبّت: ${ev || '—'})`);
t(/webUtils/.test(sp) && /getPathForFile/.test(sp) && /pathOf/.test(sp), 'مسار الملف المسحوب عبر webUtils.getPathForFile (بدل file.path المحذوف)');
t(/const filePath=f=>\{try\{const p=window\.desktop&&window\.desktop\.pathOf/.test(fx) && /finx\.use\(filePath\(file\)\)/.test(fx), 'استيراد Excel في finxl.js يستخدم filePath() لا file.path');
const files = ['main.js', 'shell-preload.js', 'shell/finxl.js', 'shell/index.html', 'app/at.html'].filter(f => fs.existsSync(path.join(__dirname, f)));
const usesOld = files.filter(f => /\b(?:file|f|e\.dataTransfer\.files\[\d\])\.path\b/.test(code(f)));
t(usesOld.length === 0, 'لا استخدام لـ file.path في الواجهة' + (usesOld.length ? ': ' + usesOld.join(',') : ''));
const sb = mj.slice(mj.indexOf('function setBV'), mj.indexOf('function setBV') + 3000);
t(/removeListener|removeAllListeners|\.off\(/.test(sb) || /once\(/.test(sb), 'setBV يزيل المستمعين القديمين (لا تسرّب مستمعين عند تبديل الأنظمة)');
console.log(`\n${ok} نجح، ${bad} فشل`); process.exit(bad ? 1 : 0);
