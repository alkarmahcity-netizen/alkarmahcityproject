'use strict';
/* الترجمة بين العربية والإنكليزية:
   1) ذاكرة الترجمة: كل نص سبق إدخاله باللغتين في القوالب أو في أي أجندة محفوظة يُترجَم فوراً وبلا إنترنت
   2) قاموس المصطلحات الثابتة (التسميات، الأيام، الأشهر، القطاعات، التواريخ)
   3) ما لا يوجد فيهما يُترجم عبر الإنترنت بالمحرك المختار (Claude أو DeepL أو Google) — انظر ai-translate.js */
const norm = s => String(s || '').replace(/[ً-ْـ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim().toLowerCase();

const GLOSSARY = [
  ['المتحدثون', 'Speakers'], ['المتحدث', 'Speaker'], ['يدير الجلسة', 'Moderator'], ['المشاركون', 'Participants'], ['يقدّمه', 'Presented by'], ['يقدّمها', 'Presented by'],
  ['الكلمات', 'Addresses'], ['البرنامج', 'Programme'], ['استراحة', 'Coffee Break'], ['استراحة غداء', 'Lunch Break'], ['العقود', 'Contracts'],
  ['البرنامج التفصيلي', 'Detailed Programme'], ['الافتتاح', 'Opening'], ['الختام', 'Closing'], ['التوقيع', 'Signing'], ['جلسة حوارية', 'Panel Discussion'],
  ['ورشة عمل', 'Workshop'], ['العرض الاستراتيجي', 'Strategic Presentation'], ['الجلسة القطاعية', 'Sector Session'], ['طوال اليوم', 'All day'], ['بالتوازي', 'In parallel'],
  ['حفل الافتتاح الرسمي', 'Official Opening Ceremony'], ['السلام الوطني العراقي', 'Iraqi National Anthem'], ['افتتاح القمة', 'Opening of the Summit'],
  ['فندق موفنبيك – بغداد', 'Mövenpick Hotel, Baghdad'], ['بغداد', 'Baghdad'], ['العراق', 'Iraq']
];
const DAYS = [['السبت', 'Saturday'], ['الأحد', 'Sunday'], ['الاثنين', 'Monday'], ['الثلاثاء', 'Tuesday'], ['الأربعاء', 'Wednesday'], ['الخميس', 'Thursday'], ['الجمعة', 'Friday']];
const MONTHS = [['كانون الثاني', 'January'], ['شباط', 'February'], ['آذار', 'March'], ['نيسان', 'April'], ['أيار', 'May'], ['حزيران', 'June'], ['تموز', 'July'], ['آب', 'August'], ['أيلول', 'September'], ['تشرين الأول', 'October'], ['تشرين الثاني', 'November'], ['كانون الأول', 'December']];
const ORD = [['الأول', 'One', 'I'], ['الثاني', 'Two', 'II'], ['الثالث', 'Three', 'III'], ['الرابع', 'Four', 'IV'], ['الخامس', 'Five', 'V'], ['السادس', 'Six', 'VI'], ['السابع', 'Seven', 'VII'], ['الثامن', 'Eight', 'VIII'], ['التاسع', 'Nine', 'IX'], ['العاشر', 'Ten', 'X']];

function buildMemory(docs) {
  const ar2en = new Map(), en2ar = new Map(), pairs = [];
  const add = (a, e) => { if (!a || !e || a === e) return; if (!ar2en.has(norm(a))) { ar2en.set(norm(a), e); pairs.push([a, e]); } if (!en2ar.has(norm(e))) en2ar.set(norm(e), a); };
  for (const [a, e] of GLOSSARY) add(a, e);
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (typeof o.ar === 'string' && typeof o.en === 'string' && Object.keys(o).length <= 2) { add(o.ar.trim(), o.en.trim()); return; }
    for (const k in o) walk(o[k]);
  })(docs);
  return { ar2en, en2ar, pairs };
}
function dateAr2En(s) {
  const m = s.trim().match(/^(\S+)\s+(\d{1,2})\s+(.+?)\s+(\d{4})$/); if (!m) return null;
  const d = DAYS.find(x => norm(x[0]) === norm(m[1])), mo = MONTHS.find(x => norm(x[0]) === norm(m[3]));
  return d && mo ? `${d[1]}, ${m[2]} ${mo[1]} ${m[4]}` : null;
}
function dateEn2Ar(s) {
  const m = s.trim().match(/^([A-Za-z]+),?\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/); if (!m) return null;
  const d = DAYS.find(x => x[1].toLowerCase() === m[1].toLowerCase()), mo = MONTHS.find(x => x[1].toLowerCase() === m[3].toLowerCase());
  return d && mo ? `${d[0]} ${m[2]} ${mo[0]} ${m[4]}` : null;
}
function local(text, from, to, mem) {
  const t = String(text || '').trim(); if (!t) return '';
  if (!/[؀-ۿ]/.test(t) && from === 'ar') return t;          // نص لاتيني أصلاً (أسماء شركات…) يبقى كما هو
  if (/^[\d:.\-–\s]+$/.test(t)) return t;
  const m = from === 'ar' ? mem.ar2en : mem.en2ar;
  const hit = m.get(norm(t)); if (hit) return hit;
  if (from === 'ar') {
    const dt = dateAr2En(t); if (dt) return dt;
    let x = t.match(/^اليوم\s+(\S+)$/); if (x) { const o = ORD.find(o => norm(o[0]) === norm(x[1])); if (o) return 'Day ' + o[1]; }
    x = t.match(/^القطاع\s+(\S+)$/); if (x) { const o = ORD.find(o => norm(o[0]) === norm(x[1])); if (o) return 'SECTOR ' + o[2]; }
  } else {
    const dt = dateEn2Ar(t); if (dt) return dt;
    let x = t.match(/^Day\s+(\w+)$/i); if (x) { const o = ORD.find(o => o[1].toLowerCase() === x[1].toLowerCase()); if (o) return 'اليوم ' + o[0]; }
    x = t.match(/^SECTOR\s+([IVX]+)$/i); if (x) { const o = ORD.find(o => o[2] === x[1].toUpperCase()); if (o) return 'القطاع ' + o[0]; }
  }
  return null;
}
// تهذيب نتيجة الترجمة الآلية لتوافق أسلوب القوالب
function post(s, from, to) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (to === 'en') s = s.replace(/\bHis Excellency\b/g, 'H.E.').replace(/\bProfessor\b/g, 'Prof.').replace(/\bEngineer\b/g, 'Eng.').replace(/\bDoctor\b/g, 'Dr.').replace(/\bProgram\b/g, 'Programme');
  return s;
}
module.exports = { buildMemory, local, post, norm };
