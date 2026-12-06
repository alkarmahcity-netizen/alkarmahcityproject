// ملف التخطيط: عمود «نسبة الانجاز الفني» (بالزاي أو بالراء) يُقرأ، ويُعتمد إنجازاً للمكوّن قبل «الفني للجان للمكون» (الذي يبقى احتياطاً إن كان الفني فارغاً أو صفراً).
const XLW = require('./shell/xlwriter.js'), P = require('./planning.js'); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const mk = (techH, extra) => { const H = ['ت', 'الباب', 'القسم', 'نوع الاستثمار', 'فصل', 'مادة', 'نوع', 'تسلسل', 'اسم المشروع', 'اسم الشركة', 'رقم العقد', 'حالة المشروع', 'نسبة الانجاز المخطط', techH].concat(extra ? ['نسبة الانجاز الفني للجان'] : []);
  const t = v => ({ v }); const rows = [H.map(t), [1, '2', '1', '1', '1', '1', '1', '5', 'مشروع', '', '', '', '', ''].map(t),
    [2, '', '', '', '', '', '', '', 'طريق الراس', 'شركة أ', '12', 'منجز', 1, 1].concat(extra ? [''] : []).map(t), [3, '', '', '', '', '', '', '', 'مكون ثان', 'شركة ب', '13', 'مستمر', 0.5, 0.3].concat(extra ? [0.4] : []).map(t)];
  return P.parse(Buffer.from(XLW.book([{ name: 'خطة', cols: H.map(() => 14), rows }])), 't.xlsx').comps.map(c => [c.tech, c.actPct]); };
ok('«نسبة الانجاز الفني» بالزاي: الإنجاز 100% و30%', JSON.stringify(mk('نسبة الانجاز الفني')) === '[[100,100],[30,30]]', JSON.stringify(mk('نسبة الانجاز الفني')));
ok('«نسبة الانجار الفني» بالراء (كما سابقاً)', JSON.stringify(mk('نسبة الانجار الفني')) === '[[100,100],[30,30]]');
ok('«نسبة الانجاز الفني (%)»', JSON.stringify(mk('نسبة الانجاز الفني (%)')) === '[[100,100],[30,30]]', JSON.stringify(mk('نسبة الانجاز الفني (%)')));
ok('مع عمود «الفني للجان»: «نسبة الانجاز الفني» هي المعتمدة (30% لا 40%)، والفارغ يأخذ الفني', JSON.stringify(mk('نسبة الانجاز الفني', 1)) === '[[100,100],[30,30]]', JSON.stringify(mk('نسبة الانجاز الفني', 1)));
if (process.env.PLAN_XLSX) { const m = P.parse(require('fs').readFileSync(process.env.PLAN_XLSX), 'plan.xlsx'), h = m.comps.find(c => /قاعة مؤتمرات سعة 1000 شخص في الرمادي/.test(c.name) && c.kind === 'main');
  ok('ملف التخطيط الحقيقي: قاعة مؤتمرات 1000 شخص في الرمادي = 100% (لا 84%)', h && h.actPct === 100 && Math.round(h.actCom) === 84, h && JSON.stringify({ tech: h.tech, act: h.actPct, com: h.actCom })); }
for (const [s, n, d] of R) console.log(s, n, d ? '— ' + d : '');
const f = R.filter(x => x[0] === 'FAIL').length; console.log(f ? `FAILED ${f}/${R.length}` : `ALL ${R.length} PASS`); process.exit(f ? 1 : 0);
