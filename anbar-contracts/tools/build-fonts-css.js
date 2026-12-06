'use strict';
/* الخطوط المفتوحة المضمَّنة في النظام الموحد (Amiri وCairo وTajawal وNoto Naskh …، رخصة OFL) مضمَّنة في المخاطبات بأسماء Anbar*.
   هذه الأداة تنسخها إلى app/fonts-embed.css لنافذة البرنامج الرئيسة بأسمائها الحقيقية، فتظهر في نموذج العقد وشاشة اللجنة وPDF،
   ويُكتب الاسم نفسه في Word. التشغيل: node tools/build-fonts-css.js */
const fs = require('fs'), path = require('path');
const NAMES = { AnbarNaskh: 'Noto Naskh Arabic', AnbarAmiri: 'Amiri', AnbarScheherazade: 'Scheherazade New', AnbarLateef: 'Lateef', AnbarMarkazi: 'Markazi Text', AnbarKufi: 'Noto Kufi Arabic',
  AnbarCairo: 'Cairo', AnbarTajawal: 'Tajawal', AnbarPlex: 'IBM Plex Sans Arabic', AnbarReemKufi: 'Reem Kufi', AnbarMessiri: 'El Messiri', AnbarRuqaa: 'Aref Ruqaa', AnbarLalezar: 'Lalezar' };
const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'letters.html'), 'utf8');
const rules = src.match(/@font-face\{font-family:'Anbar[A-Za-z]+';[^}]*\}/g) || [];
const out = rules.map(r => r.replace(/font-family:'(Anbar[A-Za-z]+)'/, (m, k) => "font-family:'" + (NAMES[k] || k) + "'").replace('font-display:block', 'font-display:swap'));
fs.writeFileSync(path.join(__dirname, '..', 'app', 'fonts-embed.css'), '/* مولَّد بـ tools/build-fonts-css.js من خطوط المخاطبات المضمَّنة (رخصة OFL) — لا يُعدَّل يدوياً */\n' + out.join('\n') + '\n');
console.log(out.length + ' قاعدة، ' + Object.values(NAMES).length + ' عائلة');
