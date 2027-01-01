// 2.43.2 ملف IDMS (ملف IDMS): ورقة الخطة + ورقتا «إعادة الاستقرار» و«المنافذ» المستقلتان (بلا عمود «نوع التمويل») تُقرأ كلها وتُطابق مع الموقف العام.
// بيانات تجريبية يُنشئها الاختبار بـ python3/openpyxl. الاستعمال: node test-idms.js
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'idms-')), F = path.join(T, 'IDMS.xlsx');
const PY = `
import openpyxl,sys
wb=openpyxl.Workbook();ws=wb.active;ws.title='الخطة 2026'
ws.append(['الباب','القسم','التسلسل','اسم المشروع','اسم الشركة','رقم العقد','نسبة الانجاز الفني'])
ws.append(['3','1','1','مشروع تخطيطي تجريبي','','',''])
ws.append(['','','','تأهيل شارع تجريبي في الرمادي','شركة الاختبار الاولى','101/2026',0.4])
def s2(name,rows,fund=False):
  w=wb.create_sheet(name);h=['ت']+(['نوع التمويل'] if fund else [])+['رقم العقد','القضاء','اسم المشروع','اسم الشركة','نسبة الانجاز الفعلي']
  w.append(h)
  for i,r in enumerate(rows,1):w.append([i]+([r[0]] if fund else [])+list(r[1:]))
s2('اعادة الاستقرار',[('', '201','الفلوجة','انشاء مدرسة تجريبية في الفلوجة','شركة الاختبار الثانية',0.5),('', '202','هيت','صيانة مستوصف تجريبي في هيت','شركة الاختبار الثالثة',0.2)])
s2('المنافذ',[('', '301','القائم','تأهيل منفذ تجريبي حدودي','شركة الاختبار الرابعة',0.7),('', '201','الفلوجة','انشاء مدرسة تجريبية في الفلوجة','شركة الاختبار الثانية',0.5)])
wb.save(sys.argv[1])`;
try { execFileSync('python3', ['-c', PY, F]); } catch (e) { console.log('SKIP: python3/openpyxl غير متوفر'); process.exit(0); }
const P = require('./planning.js'), m = P.parse(fs.readFileSync(F), 'IDMS.xlsx');
const sh = Object.entries(m.sheets).map(([n, s]) => n + ':' + s.kind);
ok('تُقرأ ورقة الخطة وورقتا «إعادة الاستقرار» و«المنافذ» معاً', sh.includes('الخطة 2026:main') && sh.includes('اعادة الاستقرار:s2') && sh.includes('المنافذ:s2'), sh.join(' | '));
const s2 = m.comps.filter(c => c.kind === 's2');
ok('مشاريع الورقتين كلها (3) والمكرر بين الورقتين يُقرأ مرة واحدة', s2.length === 3 && s2.filter(c => /مدرسة تجريبية/.test(c.name)).length === 1, s2.map(c => c.sheet + '/' + c.name).join(' | '));
ok('التمويل يؤخذ من اسم الورقة حين لا يوجد عمود «نوع التمويل»', s2.find(c => /مستوصف/.test(c.name)).fund && /استقرار/.test(s2.find(c => /مستوصف/.test(c.name)).fund) && /منافذ/.test(s2.find(c => /منفذ/.test(c.name)).fund), s2.map(c => c.fund).join(','));
ok('مفاتيح المكوّنات فريدة بين الأوراق (لا تتداخل صفوف الورقتين)', new Set(m.comps.map(c => c.key)).size === m.comps.length, m.comps.map(c => c.key).join(','));
ok('ورقة الخطة تبقى كما كانت (مفتاح M + المشروع التخطيطي)', m.comps.some(c => c.kind === 'main' && /^M\d+$/.test(c.key)) && m.projects.some(p => p.name === 'مشروع تخطيطي تجريبي'));
ok('نسب الإنجاز تُقرأ بالمقياس الصحيح', s2.find(c => /منفذ/.test(c.name)).actPct === 70, JSON.stringify(s2.find(c => /منفذ/.test(c.name))));
// الملف القديم بورقة واحدة فيها عمود «نوع التمويل» يبقى يعمل
const F2 = path.join(T, 'old.xlsx'); execFileSync('python3', ['-c', `
import openpyxl,sys
wb=openpyxl.Workbook();w=wb.active;w.title='منافذ حدودية + اعادة استقرار'
w.append(['ت','نوع التمويل','رقم العقد','القضاء','اسم المشروع','اسم الشركة'])
w.append([1,'منافذ حدودية','5','القائم','مشروع منافذ قديم','شركة قديمة'])
w.append([2,'اعادة استقرار','6','الرمادي','مشروع استقرار قديم','شركة قديمة 2'])
wb.save(sys.argv[1])`, F2]);
const m2 = P.parse(fs.readFileSync(F2), 'old.xlsx');
ok('الملف بالصيغة السابقة (ورقة واحدة بعمود التمويل) يُقرأ كما كان', m2.comps.length === 2 && m2.comps[0].key === 'S2' && m2.comps.map(c => c.fund).join(',').includes('منافذ'), m2.comps.map(c => c.key + ':' + c.fund).join(','));
R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
