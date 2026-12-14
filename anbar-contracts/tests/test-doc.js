'use strict';
// نموذج عقد تنفيذ عمل: التفقيط، والبنود من بيانات العقد، والنقص، وملف Word سليم
const assert = require('assert');
const D0 = require('../app/contractdoc.js');
// النمط التقليدي (عقد تنفيذ عمل بأحد عشر بنداً) يبقى متاحاً: تختبره الحالات القديمة صراحة
const CL = o => Object.assign({}, o, { doc: Object.assign({ style: 'classic' }, (o || {}).doc) });
const D = Object.assign({}, D0, { blocks: (c, o) => D0.blocks(c, CL(o)), clauseOutline: (c, o) => D0.clauseOutline(c, CL(o)) });

// التفقيط
const W = { 1000: 'ألف', 2000: 'ألفان', 10000: 'عشرة آلاف', 250000: 'مائتان وخمسون ألف', 365: 'ثلاثمائة وخمسة وستون', 11: 'أحد عشر', 3000000: 'ثلاثة ملايين',
  10000000: 'عشرة ملايين', 4250000000: 'أربعة مليارات ومائتان وخمسون مليون', 1500000: 'مليون وخمسمائة ألف', 21: 'واحد وعشرون', 120: 'مائة وعشرون' };
for (const [n, w] of Object.entries(W)) assert.strictEqual(D.words(+n), w, n);
assert.strictEqual(D.numAr(4250000000), '٤,٢٥٠,٠٠٠,٠٠٠');

const c = { contractNo: '41/2026', title: 'تبليط شارع الملعب', amount: '4250000000', duration: '365', method: 'direct', funding: 'تنمية الأقاليم 2026', award: { letterNo: '1234', date: '2026-03-01' }, afforest: true, startBasis: 'site', signDate: '2026-03-10' };
const p = { id: 'p1', name: 'شركة النور للمقاولات', manager: 'أحمد علي ، سعد محمد', reg: { unifiedId: '123', classId: '9', address: 'الرمادي', account: '555', bank: 'مصرف الرشيد' } };
const txt = B => B.map(b => [b.s, b.top, b.mul, (b.items || []).join(' '), b.right && b.right.lines.join(' '), b.left && b.left.lines.join(' ')].filter(Boolean).join(' ')).join('\n');
let B = D.blocks(c, { party: p }), T = txt(B);
assert.ok(T.includes('عقد تنفيذ عمل رقم ( ٤١ ) لسنة ٢٠٢٦'));
assert.strictEqual(B[0].side, 'تعاقد مباشر');
assert.ok(T.includes('شركة النور للمقاولات / يمثلها السيد أحمد علي المدير المفوض'), 'أول مدير مفوض، بلا تكرار «شركة»');
assert.ok(T.includes('(٣٦٥ يوم) ثلاثمائة وخمسة وستون يوم تقويمي'));
assert.ok(T.includes('أيام من تاريخ تسليم الموقع'), 'حدث المباشرة من أساس المباشرة');
assert.ok(T.includes('(٤,٢٥٠,٠٠٠,٠٠٠) أربعة مليارات ومائتان وخمسون مليون دينار'));
assert.ok(T.includes('(١٠,٠٠٠,٠٠٠) عشرة ملايين دينار من مبلغ العقد'), 'التشجير');
assert.ok(T.includes('الفارشات التخصصية'), 'طريق: الفارشات الليزرية');
assert.ok(T.includes('تعليمات تنفيذ العقود الحكومية المرقمة (٢) لسنة ٢٠١٤'));
assert.ok(T.includes('تم توقيع العقد في ديوان محافظة الانبار بتاريخ ٢٠٢٦/٣/١٠'));
assert.ok(T.includes('رقم حساب الطرف الثاني (٥٥٥ مصرف الرشيد)'));
assert.ok(T.includes('رقم البطاقة الموحدة / ١٢٣'));
assert.deepStrictEqual(D.missing(c, p, null), []);
// بلا تشجير ولا طريق، وإطار 2025، وشريك
const c2 = Object.assign({}, c, { afforest: false, title: 'بناء مدرسة', framework: '2025', doc: { partnerId: 'p2', partnership: { general: '77' } } });
const pt = { id: 'p2', name: 'شركة الرافدين' };
B = D.blocks(c2, { party: p, partner: pt }); T = txt(B);
assert.ok(!T.includes('وزارة الزراعة') && !T.includes('الفارشات'));
assert.ok(B.some(b => b.t === 'li' && b.n === '١' && b.s.startsWith('(٣,٣ %) من قيمة العقد')), 'الترقيم يبدأ من ١ دون التشجير');
assert.ok(T.includes('المرقمة (١) لسنة ٢٠٢٥'));
assert.ok(T.includes('وشريكه شركة الرافدين / يمثلها السيد ..............'));
assert.ok(T.includes('العدد العمومي /٧٧'));
assert.deepStrictEqual(D.missing(c2, p, pt), []);
assert.ok(D.missing({}, null, null).includes('مبلغ العقد'));
// قيم النموذج العامة
B = D.blocks(c, { party: p, doc: { firstParty: { name: 'س ص' }, signOfficer: 'ع ل', signInternal: true } }); T = txt(B);
assert.ok(T.includes('يمثلها المهندس س ص / محافظ الانبار') && T.includes('مدير شعبة التعاقدات'));
B = D.blocks(c, { party: p }); T = txt(B);
assert.ok(!/وهب|مصطفى/.test(T), 'أسماء قسم العقود لا تُطبع في العقد افتراضاً');
assert.ok(txt(D.blocks(c, { party: p, doc: { signInternal: true } })).includes('وهب محمد كناص مدير شعبة التعاقدات'), 'وتُطبع إذا اختيرت');
assert.strictEqual(B.find(b => b.t === 'sign').gap, 10, '١٠ سم بين المتن والتواقيع');
assert.ok(D.blockHtml(B.find(b => b.t === 'sign')).includes('margin-block-start:10cm'));
assert.ok(!D.blocks(c, { party: p, doc: { signOfficer: '' } }).some(b => b.t === 'sign' && b.left.lines.includes('مدير شعبة التعاقدات')));

// Word: zip سليم (CRC وفهرس مركزي) ونص عربي
const z = Buffer.from(D.docx(D.blocks(c, { party: p })));
const eocd = z.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
const n = z.readUInt16LE(eocd + 10), cdOff = z.readUInt32LE(eocd + 16); let off = cdOff; const names = {};
for (let i = 0; i < n; i++) {
  const nl = z.readUInt16LE(off + 28), lo = z.readUInt32LE(off + 42), name = z.slice(off + 46, off + 46 + nl).toString();
  const size = z.readUInt32LE(lo + 18), ln = z.readUInt16LE(lo + 26), data = z.slice(lo + 30 + ln, lo + 30 + ln + size);
  assert.strictEqual(D.crc32(data), z.readUInt32LE(off + 16), 'CRC ' + name); names[name] = data.toString('utf8'); off += 46 + nl;
}
assert.ok(names['word/document.xml'].includes('البند الحادي عشر') && names['word/document.xml'].includes('<w:bidi/>'));
assert.ok(names['word/footer1.xml'].includes('NUMPAGES'));

// كتب القسم وأوامره (من كتب صادرة)
let L = D.referralLetter(c2, { party: p, partner: pt }, { committeeNo: '6990', committeeDate: '2026-03-15', site: 'قضاء الكرمة' });
assert.strictEqual(L.to, 'شركة (النور) للمقاولات وشريكه شركة (الرافدين)');
assert.ok(L.body.includes('بالأمر الإداري المرقم ٦٩٩٠ في ٢٠٢٦/٣/١٥') && L.body.includes('بأسلوب التعاقد المباشر') && L.body.includes('٣- مدة الصيانة / ٣٦٠ يوم تقويمي') && L.body.includes('٥- موقع المشروع / قضاء الكرمة'));
assert.ok(L.body.includes('أربعة مليارات ومائتان وخمسون مليون دينار عراقي'));
// قرار مجلس الوزراء 398/2026: ديباجة كتاب الإحالة تشير إلى تدقيق ديوان الرقابة المالية
assert.ok(L.body.includes('استكمال إجراءات تدقيق الوثائق وإجراءات التعاقد من قبل ديوان الرقابة المالية الاتحادي استناداً الى قرار مجلس الوزراء رقم (٣٩٨) لسنة ٢٠٢٦ تم الإحالة'));
{ const La = D.referralLetter(Object.assign({}, c2, { award: { auditNo: '1234', auditDate: '2026-11-02' } }), { party: p, partner: pt }, {});
  assert.ok(La.body.includes('بموجب كتابه المرقم ١٢٣٤ في ٢٠٢٦/١١/٢'), 'رقم كتاب الديوان');
  const Ln = D.referralLetter(c2, { party: p, partner: pt }, { audit398: 'no' });
  assert.ok(!Ln.body.includes('ديوان الرقابة'), 'حذف العبارة يدوياً');
  const small = Object.assign({}, c2, { amount: 900000000 });
  assert.ok(!D.referralLetter(small, { party: p, partner: pt }, {}).body.includes('ديوان الرقابة'), 'إحالة دون المليار: لا تُذكر');
  assert.ok(D.referralLetter(small, { party: p, partner: pt }, { audit398: 'yes' }).body.includes('ديوان الرقابة'), 'فرض العبارة');
  assert.ok(!D.referralLetter(Object.assign({}, c2, { amount: 1000000000 }), { party: p, partner: pt }, {}).body.includes('ديوان الرقابة'), 'مليار بالضبط: لا تُذكر (أكثر من مليار فقط)');
  assert.ok(D.referralLetter(small, { party: p, partner: pt, doc: { auditMin: 500000000 } }, {}).body.includes('ديوان الرقابة'), 'الحد من الإعدادات'); }
assert.deepStrictEqual([L.sign.name, L.sign.title, L.closing, L.type], ['عمر مشعان دبوس', 'محافظ الانبار', 'مع التقدير', 'letter']);
assert.ok(L.cc[L.cc.length - 1].startsWith('شعبة التعاقدات'));
L = D.formLetter('terminate', c, { party: p }, { reqNo: 'م/5', reqDate: '2025-11-23' });
assert.strictEqual(L.type, 'order');
assert.ok(L.body.includes('كتاب شركة (النور) للمقاولات المرقم م/٥ في ٢٠٢٥/١١/٢٣') && L.body.includes('لعدم إمكانية المباشرة الفعلية'));
assert.ok(L.body.includes('الفسخ الرضائي للعقد المرقم (٤١ في ٢٠٢٦/٣/١٠)') && L.body.includes('٥- يعتبر هذا الأمر نافذاً'));
assert.ok(L.cc.some(x => x.includes('كتابكم أعلاه')));
L = D.formLetter('unwithdraw', c, { party: p }, { style: 'short', approvalNo: '251554', amendRef: 'وملحقه رقم 1 في 2018/11/12', pledgeNo: '23148', pledgeDate: '2025-09-29' });
assert.ok(L.body.includes('مجلس الوزراء / المجلس الوزاري للاقتصاد') && L.body.includes('للمرة الثانية') && L.body.includes('(٤١ في ٢٠٢٦/٣/١٠ وملحقه رقم ١ في ٢٠١٨/١١/١٢)') && L.body.includes('بالعدد ٢٣١٤٨ في ٢٠٢٥/٩/٢٩'));
assert.strictEqual(L.cc[L.cc.length - 1], 'شعبة الادارة / للحفظ.');
// أمر إنهاء العقد: بالتراضي، ومن طرف واحد، وبعد التوقف، وللمصلحة العامة
{ const mk = (tt, by) => Object.assign(JSON.parse(JSON.stringify(c)), { status: 'terminated', framework: '2025', history: [{ from: 'active', to: 'terminated', at: '2026-07-01T00:00:00Z', data: { termType: tt, termBy: by, reason: 'عدم توفر التخصيص المالي', docNo: '3', docDate: '2026-07-01' } }] });
  let x = mk('unilateral', 'buyer'); assert.deepStrictEqual([D.FORM_DEFAULTS(x).termination.termType, D.FORM_DEFAULTS(x).termination.reason], ['unilateral', 'عدم توفر التخصيص المالي']);
  L = D.formLetter('termination', x, { party: p }, {}); assert.strictEqual(L.subject, 'إنهاء عقد');
  assert.ok(L.body.startsWith('للمبررات الآتية :- عدم توفر التخصيص المالي') && L.body.includes('(٤٪) من قيمة الأعمال غير المنفذة') && L.body.includes('١- إنهاء العقد المرقم'));
  L = D.formLetter('termination', mk('mutual', 'supplier'), { party: p }, { reqNo: 'م/5', reqDate: '2026-06-20' });
  assert.ok(L.body.includes('بموجب كتابها المرقم م/٥ في ٢٠٢٦/٦/٢٠') && L.body.includes('رضائياً') && L.body.includes('أي التزام مالي (تعويض)') && !L.body.includes('(٤٪)'));
  L = D.formLetter('termination', mk('stop90', 'buyer'), { party: p }, { stopDays: 120 });
  assert.ok(L.body.includes('لمدة (١٢٠) يوماً') && L.body.includes('المادة (٢٣)'));
  L = D.formLetter('termination', Object.assign(mk('public', 'buyer'), { framework: '2014' }), { party: p }, {});
  assert.ok(L.body.startsWith('للمصلحة العامة') && L.body.includes('(٥٪) من (٨٠٪)')); }
// أمر سحب العمل: الحالة والمرة من سجل الحالات، والمهل من القواعد
{ const cw = Object.assign(JSON.parse(JSON.stringify(c)), { status: 'withdrawn', framework: '2025', history: [{ from: 'active', to: 'withdrawn', at: '2026-06-01T00:00:00Z', data: { docNo: '5', docDate: '2026-06-01', case: 'dev40' } }] });
  assert.deepStrictEqual([D.FORM_DEFAULTS(cw).withdraw.case, D.FORM_DEFAULTS(cw).withdraw.nth], ['dev40', 'الأولى']);
  assert.deepStrictEqual([D.FORM_DEFAULTS(cw).unwithdraw.withdrawNo, D.FORM_DEFAULTS(cw).unwithdraw.nth, D.FORM_DEFAULTS(cw).unwithdraw.approval], ['5', 'الأولى', 'اللجنة المركزية للمصادقة على الإحالة']);
  L = D.formLetter('withdraw', cw, { party: p }, { style: 'detailed', reason: 'توقف العمل في الموقع', warnNo: '300', warnDate: '2026-05-01', deviation: 45 });
  assert.strictEqual(L.type, 'order'); assert.strictEqual(L.subject, 'سحب عمل');
  assert.ok(L.body.includes('تجاوز الانحراف عن جدول التقدم 40٪ (بلغ الانحراف ٤٥٪)، توقف العمل في الموقع') && L.body.includes('إنذارنا الموجّه إليكم المرقم ٣٠٠ في ٢٠٢٦/٥/١'));
  assert.ok(L.body.includes('الضابطة رقم (١٧)') && L.body.includes('١- سحب العمل للمرة الأولى من شركة (النور) للمقاولات') && L.body.includes('الاحتفاظ بخطاب ضمان حسن التنفيذ'));
  assert.ok(L.body.includes('خلال (٣٠) يوم عمل') && L.body.includes('إيقاف احتساب الغرامات التأخيرية') && L.body.includes('خلال (١٤) يوم عمل') && L.body.includes('٨- ينفذ هذا الأمر'));
  L = D.formLetter('withdraw', cw, { party: p }, { style: 'detailed', guarantee: 'liquidate', complete: 'other' });
  assert.ok(L.body.includes('مصادرة (تسييل) خطاب ضمان') && L.body.includes('عن طريق مقاول آخر')); }
// نماذج القسم المعتمدة: سحب العمل (الأولى والثانية) وإلغاؤه
{ const cw = Object.assign(JSON.parse(JSON.stringify(c)), { status: 'withdrawn', framework: '2014', type: 'works', contractNo: '669/2012', listing: { district: 'الفلوجة' }, history: [{ from: 'active', to: 'withdrawn', at: '2025-01-05T00:00:00Z', data: { docNo: '5', docDate: '2025-01-05', case: 'dev40' } }] });
  assert.strictEqual(D.FORM_DEFAULTS(cw).withdraw.style, 'dept'); assert.strictEqual(D.FORM_DEFAULTS(cw).withdraw.memo, 'لجنة متابعة مشاريع قضاء الفلوجة');
  L = D.formLetter('withdraw', cw, { party: p }, { warnNo: '29087', warnDate: '2024-11-17', warn2No: '30645', warn2Date: '2024-12-08' });
  assert.ok(L.body.startsWith('بالنظر لإخلال شركة (النور للمقاولات)') && L.body.includes('العقد المرقم (٦٦٩ لسنة ٢٠١٢)'), L.body.slice(0, 120));
  assert.ok(L.body.includes('مذكرة لجنة متابعة مشاريع قضاء الفلوجة') && L.body.includes('بالأعداد ٢٩٠٨٧ في ٢٠٢٤/١١/١٧ و٣٠٦٤٥ في ٢٠٢٤/١٢/٨'));
  assert.ok(L.body.includes('المادة (٦٥) من الشروط العامة') && L.body.includes('الفصل الثالث من تعليمات تنفيذ العقود الحكومية رقم (٢) لسنة ٢٠١٤') && L.body.includes('٧- ينفذ أمرنا هذا') && !L.body.includes('للمرة الثانية'));
  assert.ok(L.cc.some(x => x.startsWith('قائمقامية قضاء (الفلوجة)')) && L.cc[L.cc.length - 1] === 'شعبة المتابعة / إضبارة سحب العمل / مع الأوليات.');
  L = D.formLetter('withdraw', cw, { party: p }, { nth: 'الثانية', extDays: 120, pledgeNo: '30382', pledgeDate: '2024-12-03' });
  assert.ok(L.body.startsWith('(سحب عمل للمرة الثانية)') && L.body.includes('فترة تمديد لمدة (١٢٠) يوم') && L.body.includes('التعهد القانوني ذي العدد ٣٠٣٨٢ في ٢٠٢٤/١٢/٣'));
  L = D.formLetter('withdraw', Object.assign({}, cw, { framework: '2025' }), { party: p }, {}); assert.ok(L.body.includes('تعليمات تنفيذ العقود العامة رقم (١) لسنة ٢٠٢٥') && !L.body.includes('الفصل الثالث'));
  L = D.formLetter('unwithdraw', cw, { party: p }, { approvalNo: '1200', approvalDate: '2026-06-10', memoDate: '2026-06-08' });
  assert.ok(L.body.startsWith('استناداً إلى الصلاحيات المخولة لنا، وبناءً على موافقة اللجنة المركزية') && L.body.includes('أولاً: إلغاء الأمر الإداري المرقم ٥ في ٢٠٢٥/١/٥ الخاص بسحب العمل للمرة الأولى من شركة النور للمقاولات'));
  assert.ok(L.body.includes('ثانياً: لا يترتب على إلغاء قرار سحب العمل أي إعفاء') && L.body.includes('سابعاً: تلتزم الشركة') && L.body.includes('وثيقة التأمين'));
  assert.ok(L.cc[0].includes('مطالعة قسم الشؤون القانونية المؤرخة في ٢٠٢٦/٦/٨')); }
// أمر إلغاء المناقصة قبل توقيع العقد: النوع والمبرر من سجل الحالات، أو من النموذج
{ const cc = Object.assign(JSON.parse(JSON.stringify(c)), { status: 'cancelled', tender: { no: '17' }, award: { letterNo: '880', date: '2026-02-01' },
    history: [{ from: 'pending', to: 'cancelled', at: '2026-02-20T00:00:00Z', data: { cancelKind: 'other', reason: 'انتفاء الحاجة إلى المشروع بقرار المحافظ', docNo: '9', docDate: '2026-02-20' } }] });
  assert.deepStrictEqual([D.FORM_DEFAULTS(cc).cancelSign.cancelKind, D.FORM_DEFAULTS(cc).cancelSign.reason], ['other', 'انتفاء الحاجة إلى المشروع بقرار المحافظ']);
  L = D.formLetter('cancelSign', cc, { party: p }, {});
  assert.strictEqual(L.type, 'order'); assert.strictEqual(L.subject, 'إلغاء مناقصة قبل توقيع العقد');
  assert.ok(L.body.startsWith('للمبررات الآتية :- انتفاء الحاجة إلى المشروع بقرار المحافظ .'));
  assert.ok(L.body.includes('١- إلغاء المناقصة العامة المرقمة (١٧)') && L.body.includes('بكتابنا المرقم ٨٨٠ في ٢٠٢٦/٢/١') && L.body.includes('إعادة التأمينات الأولية إلى جميع مقدمي العطاءات') && L.body.includes('٤- ينفذ هذا الأمر'));
  L = D.formLetter('cancelSign', cc, { party: p }, { cancelKind: 'nokol', reason: 'عدم حضور الشركة لتوقيع العقد', warnNo: '901', warnDate: '2026-02-05' });
  assert.strictEqual(L.subject, 'إلغاء إحالة لنكول المرشح عن توقيع العقد');
  assert.ok(L.body.includes('ناكلة') && L.body.includes('رغم إنذارها بكتابنا المرقم ٩٠١ في ٢٠٢٦/٢/٥') && L.body.includes('مصادرة التأمينات الأولية') && L.body.includes('المادة (٢٩)'));
  assert.ok(L.cc.some(x => x.includes('لتنفيذ الفقرة (٣)'))); }
// إعلان مناقصة عامة (من الإعلان رقم ٣٢ لسنة ٢٠٢٦ / تجهيز): الجدول بالنسب ٦٠٪ و٣٠٪ و١٪ من الكلفة، وأيام الأسبوع، والتجهيز بنصه
const ct = { type: 'supply', title: 'تجهيز مواد تعقيم لمديرية ماء الانبار', amount: '994800000', duration: '240', funding: 'خطة محافظة الانبار / المنافذ الحدودية', beneficiary: 'مديرية ماء الانبار', award: { tenderNo: '32' } };
L = D.formLetter('tender', ct, {}, Object.assign(D.FORM_DEFAULTS(ct).tender, { confDate: '2026-12-09', closeDate: '2026-12-16', year: '2026' }));
assert.strictEqual(L.subject, 'إعلان مناقصة عامة رقم (٣٢) لسنة ٢٠٢٦/ تجهيز');
assert.ok(L.noTo && L.closing === '' && L.body.includes('[[جدول 1]]'));
assert.deepStrictEqual(L.tables[0].rows[0], ['تجهيز مواد تعقيم لمديرية ماء الانبار', '٩٩٤,٨٠٠,٠٠٠', '٢٤٠ يوم تقويمي', '٥٩٦,٨٨٠,٠٠٠', '٢٩٨,٤٤٠,٠٠٠', '٩,٩٤٨,٠٠٠']);
assert.strictEqual(L.tables[0].cols[2], 'مدة التجهيز');
assert.ok(L.body.includes('قاعة دار الضيافة يوم (الاربعاء) الموافق ٢٠٢٦/١٢/٩') && L.body.includes('من يوم (الاربعاء) الموافق ٢٠٢٦/١٢/١٦'));
assert.ok(L.body.includes('الإعلان ضمن تخصيصات خطة محافظة الانبار / المنافذ الحدودية') && L.body.includes('{_:متطلبات التأهيل القانونية:}'));
assert.ok(L.body.includes('تعليمات تنفيذ العقود العامة رقم (١) لسنة ٢٠٢٥') && L.body.includes('مخازن مديرية ماء الانبار') && L.body.includes('(٢٥٠,٠٠٠) مائتان وخمسون ألف دينار'));
assert.ok(L.body.includes('٢١- للاستفسار أكثر') && L.body.includes('٢٠- لديوان المحافظة صلاحية إلغاء المناقصة'));
assert.strictEqual(L.cc[0], 'وزارة التخطيط / دائرة العقود الحكومية العامة / قسم المناقصات والعقود / للتفضل بالاطلاع ... مع التقدير.');
assert.strictEqual(L.attach, 'جدول كميات.\nالوثيقة القياسية الخاصة بتجهيز السلع.\nقرص CD.');
L = D.formLetter('tender', Object.assign({}, ct, { type: 'works' }), {}, {});
assert.ok(L.subject.endsWith('/ تنفيذ') && L.tables[0].cols[2] === 'مدة التنفيذ' && L.body.includes('هوية تصنيف شركات المقاولات') && !L.body.includes('يلتزم المجهز'));
// كتاب حث (من كتاب صادر من القسم الهندسي)
L = D.formLetter('urge', c, { party: p }, Object.assign(D.FORM_DEFAULTS(c).urge, { area: 'الكرمة', sourceDate: '2026-10-27' }));
assert.ok(L.subject === 'حث' && L.to === 'شركة (النور) للمقاولات' && L.body.startsWith('بناءً على ما جاء بمطالعة لجنة المتابعة لمشاريع قضاء (الكرمة) المؤرخة في ٢٠٢٦/١٠/٢٧'));
assert.ok(L.body.includes('نحثكم على تكثيف الجهود') && L.closing === '' && L.sign.name === 'جاسم محمد عسل' && L.sign.hon === '');
assert.strictEqual(L.cc[L.cc.length - 1], 'الاضبارة.');
{ const wc = Object.assign({}, c, { contractNo: '130/2025' });
  const W = lv => D.formLetter('warn', wc, { party: p }, Object.assign(D.FORM_DEFAULTS(wc).warn, { level: lv }, lv === 'final' ? { prev1No: '2901', prev1Date: '2026-08-02', prev2No: '3100', prev2Date: '2026-09-01' } : {}));
  const w1 = W('1'), w2 = W('2'), wf = W('final');
  assert.deepStrictEqual([w1.subject, w2.subject, wf.subject], ['إنذار', 'إنذار ثاني', 'إنذار نهائي']);
  assert.ok(w1.body.startsWith('بالنظر لعدم ايفائكم بالتزاماتكم التعاقدية') && w1.body.includes('العقد المرقم ١٣٠ لسنة ٢٠٢٥') && w1.body.includes('خلال مدة (١٤) يوم'));
  assert.ok(!w1.body.includes('نهائياً') && w1.body.endsWith('سيتم اتخاذ الإجراءات القانونية بحقكم.'));
  assert.ok(wf.body.includes('بإنذارينا المرقمين ٢٩٠١ في ٢٠٢٦/٨/٢ و٣١٠٠ في ٢٠٢٦/٩/١') && wf.body.includes('ننذركم إنذاراً نهائياً') && wf.body.includes('سيتم سحب العمل منكم'));
  assert.ok(w1.sign.name === 'جاسم محمد عسل' && w1.sign.hon === '' && w1.closing === '');
    assert.ok(w1.dept === 'legal' && /^القانونية \/ إضبارة /.test(w1.cc[w1.cc.length - 1]) && w1.cc.includes('قسم العقود / للتفضل بالاطلاع والعلم ... مع التقدير.'));
  const wc2 = D.formLetter('warn', wc, { party: p }, { dept: 'ct' });
  assert.ok(wc2.dept === 'ct' && /^شعبة التعاقدات \/ إضبارة .* \/ العقد المرقم \(١٣٠ لسنة ٢٠٢٥\) \.$/.test(wc2.cc[wc2.cc.length - 1]));
  assert.strictEqual(D.formLetter('urge', c, { party: p }, D.FORM_DEFAULTS(c).urge).dept, 'eng');
  assert.strictEqual(D.FORMS.warn.fields[1][2], 'select'); }

// حذف البنود والفقرات وإضافتها وإعادة الترقيم
{ const H = B => B.filter(b => b.t === 'h').map(b => b.n + ' ' + b.s);
  const base = D.blocks(c, { party: p }); assert.strictEqual(H(base).length, 11);
  assert.deepStrictEqual(D.blocks(Object.assign({}, c, { doc: { cl: {} } }), { party: p }), base);
  const O = D.clauseOutline(c, { party: p });
  assert.strictEqual(O.length, 11); assert.strictEqual(O[2].key, 'g3'); assert.ok(O[2].items[1].text.startsWith('مبلغ العقد الكلي'));
  assert.ok(O[3].items[0].kids === 1 && O[3].items[2].kids === 2);   // المعادلة وأ- ب- تتبع فقرتها
  const cl = { off: ['g2', 'g3:2', 'g4:3'], txt: { 'g1:2': 'نص معدّل للفقرة.' }, more: { g7: ['رسم إضافي (مثال).'] },
    add: [{ id: 'u1', after: 'g10', title: 'التحميلات الإدارية.', items: ['فقرة أولى (مثال).', '', 'فقرة ثانية (مثال).'] }, { id: 'u2', after: 'start', title: 'تعريفات.', items: ['تعريف (مثال).'] }] };
  const X = D.blocks(Object.assign({}, c, { doc: { cl } }), { party: p }), hs = H(X), T2 = txt(X);
  assert.strictEqual(hs.length, 12);
  assert.strictEqual(hs[0], 'البند الأول:- تعريفات.'); assert.strictEqual(hs[1], 'البند الثاني:- موضوع العقد .');
  assert.ok(hs[2].startsWith('البند الثالث') && hs[2].endsWith('مبلغ العقد وشروط الدفع .'));
  assert.ok(hs[3].startsWith('البند الرابع') && hs[10].includes('التحميلات الإدارية') && hs[11].startsWith('البند الثاني عشر') && hs[11].endsWith('سريان العقد.'));
  assert.ok(!T2.includes('مدة العقد الكلية (') && !T2.includes('مبلغ العقد الكلي') && T2.includes('نص معدّل للفقرة.') && !T2.includes('عند تجاوز الطرف الثاني للغرامات') );
  assert.ok(!T2.includes('في حال كان المشروع في المراحل النهائية'));   // حذف الفقرة يحذف فروعها
  assert.ok(T2.includes('رسم إضافي (مثال).') && T2.includes('فقرة ثانية (مثال).'));
  const g3 = X.slice(X.findIndex(b => b.s === 'مبلغ العقد وشروط الدفع .'));
  assert.deepStrictEqual(g3.filter(b => b.t === 'li' && !b.lvl).slice(0, 2).map(b => b.n), ['١', '٢']);   // إعادة ترقيم الفقرات
  const u1 = X.slice(X.findIndex(b => b.key === 'u1') + 1, X.findIndex(b => b.key === 'u1') + 3); assert.deepStrictEqual(u1.map(b => b.n), ['١', '٢']);
  assert.ok(T2.includes('وفقا لشروط الدفع المبينة في البند الثالث اعلاه'));   // الإحالة إلى بند الدفع بعد إعادة الترقيم (بقي الثالث)
  const Y = txt(D.blocks(Object.assign({}, c, { doc: { cl: { off: ['g1'] } } }), { party: p }));
  assert.ok(Y.includes('وفقا لشروط الدفع المبينة في البند الثاني اعلاه'));   // حذف البند الأول: يصير بند الدفع الثاني وتتبعه الإحالة
  assert.ok(D.docx(X).length > 1000 && X.every(b => D.blockHtml(b) !== ''));
  assert.ok(D.CLAUSE_LIB.length >= 4 && D.CLAUSE_LIB.every(l => l.title && l.items.length)); }

// نمط عقود الديوان الحالي (عقد رقم ٧٦ لسنة ٢٠٢٦): الافتراضي
{ const H = B => B.filter(b => b.t === 'h').map(b => b.n + b.s);
  const p2 = Object.assign({}, p, { reg: Object.assign({}, p.reg, { email: 'info@example.com', phone: '07700000000' }) });
  const B7 = D0.blocks(c2, { party: p2, partner: pt, doc: { style: 'ct', signInternal: true, contractsManager: { name: 'مدير (مثال)', title: 'مدير قسم العقود' } } }), T7 = txt(B7), h = H(B7);
  assert.strictEqual(B7[0].t, 'title2'); assert.ok(B7[0].lines[0] === 'عقد (بناء مدرسة)' && B7[0].lines[1] === 'المرقم ( ٤١ / ٢٠٢٦ )');
  assert.strictEqual(h.length, 14); assert.strictEqual(h[0], 'البند الأول:- أطراف العقد.'); assert.strictEqual(h[13], 'البند الرابع عشر:- نفاذية العقد.');
  assert.ok(B7.filter(b => b.t === 'h').every(b => b.u), 'عناوين البنود مسطرة');
  assert.ok(T7.includes('تعليمات تنفيذ العقود العامة رقم ١ لسنة ٢٠٢٥') && !T7.includes('العقود الحكومية رقم ١ لسنة ٢٠٢٥'));
  assert.ok(T7.includes('info@example.com') && T7.includes('معلومات الاتصال الخاصة'));
  const sc = B7.find(b => b.t === 'signc'); assert.ok(sc && sc.items[0][0] === 'مدير (مثال)' && sc.items[0][1] === 'مدير قسم العقود');
  assert.ok(B7.every(b => D0.blockHtml(b) !== ''));
  const B14 = txt(D0.blocks(Object.assign({}, c, { framework: '2014' }), { party: p, doc: { style: 'ct' } })); assert.ok(B14.includes('تعليمات تنفيذ العقود الحكومية رقم ٢ لسنة ٢٠١٤'));
  // التبديل للنمط التقليدي من العقد أو من القيم العامة
  assert.strictEqual(D0.blocks(Object.assign({}, c, { doc: { style: 'classic' } }), { party: p })[0].t, 'title');
  assert.strictEqual(D0.blocks(c, { party: p, doc: { style: 'classic' } })[0].t, 'title');
  // حذف بند وإعادة الترقيم والإحالة إلى بند الدفع (الرابع)
  const X = D0.blocks(Object.assign({}, c2, { doc: { style: 'ct', cl: { off: ['g9'] } } }), { party: p2, partner: pt }), hx = H(X);
  // بنود حُرّرت في الإصدار ٠.١٤ بلا نمط محفوظ: تبقى على النمط التقليدي كي لا تختلط مفاتيحها
  assert.strictEqual(D0.blocks(Object.assign({}, c2, { doc: { cl: { off: ['g9'] } } }), { party: p2 })[0].t, 'title');
  assert.strictEqual(D0.docStyle({ doc: { cl: {} } }, {}), 'classic'); assert.strictEqual(D0.docStyle({}, {}), 'm26md');
  assert.ok(!D0.blocks(c2, { party: p2, doc: { style: 'ct' } }).some(b => b.t === 'signc'), 'دون تواقيع قسم العقود افتراضاً');
  assert.strictEqual(hx.length, 13); assert.ok(hx[8].startsWith('البند التاسع') && hx[8].includes('تسوية المنازعات'));
  assert.ok(D0.clauseOutline(c2, { party: p2, doc: { style: 'ct' } }).length === 14);
  // Word بترويسة قسم العقود وشريط التذييل في كل صفحة
  const img = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const z7 = Buffer.from(D0.docx(B7, { lh: { head: img, foot: img } })).toString('latin1');
  for (const f of ['word/header1.xml', 'word/media/head.jpg', 'word/media/foot.jpg', 'word/_rels/header1.xml.rels', 'word/_rels/footer1.xml.rels']) assert.ok(z7.includes(f), f);
  assert.ok(D0.docx(B7).length > 1000, 'دون ترويسة أيضاً'); }
// نموذج عقود ٢٠٢٦ (الافتراضي، من مسودتي عقد وحدة ماء وعقد طريق): ١٣ بنداً بمواد التعليمات، وصفحة توقيع الطرفين فقط
{ const H = B => B.filter(b => b.t === 'h').map(b => b.n + b.s), T = B => B.map(b => [b.s, (b.lines || []).join(' '), (b.cols || []).flat().join(' ')].filter(Boolean).join(' ')).join('\n');
  const pr = { name: 'شركة الفرات (مثال)', reg: { address: 'الرمادي (مثال)', email: 'x@example.com', unifiedId: '77' } }, P26 = { party: pr, doc: { style: 'm26' } };
  const cw = { contractNo: '12/2026', title: 'تجهيز ونصب وحدة ماء مجمعة (مثال)', type: 'supply', framework: '2025', amount: '250000000', duration: '120', afforest: true, signDate: '2026-05-19', award: { letterNo: '555', date: '2026-04-19' } };
  const W = D0.blocks(cw, P26), tw = T(W), hw = H(W);
  assert.strictEqual(W[0].t, 'title26'); assert.deepStrictEqual(W[0].lines, ['عقد مشروع (تجهيز ونصب وحدة ماء مجمعة (مثال))', 'المرقم ( ١٢ - ٢٠٢٦ )', 'أُبرم هذا العقد بتاريخ ( ٢٠٢٦/٥/١٩ )']);
  assert.strictEqual(hw.length, 13); assert.strictEqual(hw[0], 'البند الأول: موضوع العقد.'); assert.strictEqual(hw[12], 'البند الثالث عشر: نفاذية العقد.');
  assert.ok(tw.includes('مبلغ العقد الكلي: (٢٥٠,٠٠٠,٠٠٠) دينار عراقي فقط (مائتان وخمسون مليون) دينار عراقي') && tw.includes('مدة العقد الكلية (١٢٠) (مائة وعشرون) يوماً تقويمياً'));
  assert.ok(tw.includes('استناداً إلى كتاب الإحالة المرقم (٥٥٥) في (٢٠٢٦/٤/١٩)') && tw.includes('يُستقطع مبلغ (١٠,٠٠٠,٠٠٠ عشرة ملايين) دينار عراقي'));
  assert.ok(tw.includes('فحوصات الضغط والتسرب') && tw.includes('المبادرات والتعهدات') && tw.includes('الوحدة ومكوناتها'), 'تجهيز ماء');
  assert.ok(tw.includes('المادة (٣٤/خامساً)') && tw.includes('(١٨-سادساً)') && tw.includes('البريد الإلكتروني الرسمي للطرف الثاني: (x@example.com)'));
  assert.ok(tw.includes('بمبلغ (١,٠٠٠,٠٠٠) مليون دينار عراقي عن كل يوم تأخير') && tw.includes('خلال (١٥) خمسة عشر يوماً من تاريخ المباشرة'));
  const S = W[W.length - 1]; assert.strictEqual(S.t, 'sign26'); assert.strictEqual(S.title, 'توقيع طرفي العقد');
  assert.deepStrictEqual(S.cols[S.cols.length - 1].slice(0, 3), ['الطرف الأول', 'المهندس عمر مشعان دبوس', 'محافظ الانبار / إضافةً لوظيفته']);
  assert.ok(S.cols[0][0] === 'الطرف الثاني' && S.cols[0].includes('شركة (الفرات (مثال))') && S.cols[0].includes('رقم البطاقة الموحدة: ٧٧'), 'الطرف الثاني يميناً (أول عمود) والأول يساراً');
  assert.ok(!/وهب|مصطفى نازك|مدير قسم العقود/.test(JSON.stringify(W)), 'لا أسماء لقسم العقود');
  // طريق: مسارات الطرق وPower Curber وتنظيم المرور؛ أشغال عامة بلا ألفاظ الطرق؛ عدد صفحات جدول الكميات
  const R2 = T(D0.blocks(Object.assign({}, cw, { type: 'works', title: 'تأهيل طرق شارع ٢٠ (مثال)', doc: { boqPages: 7, boqItems: 26 } }), P26));
  assert.ok(R2.startsWith('عقد تنفيذ مشروع') && R2.includes('أو مسارات الطرق') && R2.includes('Power Curber') && R2.includes('خطة السلامة المرورية') && R2.includes('المؤلف من (٧) صفحات والمتضمن (٢٦) فقرة'));
  assert.ok(!R2.includes('المبادرات والتعهدات') && !R2.includes('فحوصات الضغط'));
  const G2 = T(D0.blocks(Object.assign({}, cw, { type: 'works', title: 'بناء مدرسة (مثال)' }), P26));
  assert.ok(!/الطرق|التبليط|Power Curber|المياه/.test(G2), 'أشغال عامة: ' + (G2.match(/.{30}(الطرق|التبليط|المياه).{30}/) || [''])[0]);
  assert.strictEqual(D0.blocks(Object.assign({}, cw, { framework: '2014' }), P26)[0].t, 'title2', 'عقود ٢٠١٤ بنموذج الترويسة الرسمية');
  // تحرير البنود: حذف القوة القاهرة (الثامن) تعيد ترقيم الإحالة إلى بند الدفع (الثالث يبقى)
  const E = D0.blocks(Object.assign({}, cw, { doc: { style: 'm26', cl: { off: ['g8'] } } }), P26); assert.strictEqual(H(E).length, 12);
  assert.ok(T(E).includes('وفق البند الخامس من العقد'));
  assert.ok(D0.clauseOutline(cw, P26).length === 13);
  const z = Buffer.from(D0.docx(W)).toString('utf8');
  assert.ok(!z.includes('w:type="page"'), 'دون فاصل صفحة قبل التواقيع');
  assert.strictEqual(S.closing, 'وتم التوقيع في ديوان محافظة الانبار بتاريخ ( ٢٠٢٦/٥/١٩ )');
  assert.ok(W[W.length - 2].keep && W[W.length - 3].t === 'h', 'البند الأخير مربوط بالتواقيع');
  for (const f of ['thickThinMediumGap', 'NUMPAGES', 'توقيع طرفي العقد', 'وتم التوقيع في ديوان محافظة الانبار', 'w:cantSplit', 'البند الثالث عشر']) assert.ok(z.includes(f), f);
  assert.ok(W.every(b => D0.blockHtml(b) !== ''));
  // الافتراضي: نص نموذج ٢٠٢٦ نفسه بالترويسة الجديدة (الرقم والتاريخ في مربع الترويسة) والتواقيع مع البند الأخير
  const N = D0.blocks(cw, { party: pr });
  assert.deepStrictEqual([N[0].t, N[0].s, N[0].sub, N[0].no, N[0].date], ['title3', 'عقد مشروع (تجهيز ونصب وحدة ماء مجمعة (مثال))', 'أُبرم هذا العقد بتاريخ ( ٢٠٢٦/٥/١٩ )', '( ١٢ - ٢٠٢٦ )', '٢٠٢٦/٥/١٩']);
  assert.deepStrictEqual(H(N), hw); assert.strictEqual(N[N.length - 1].t, 'sign26');
  assert.strictEqual(D0.blocks(Object.assign({}, cw, { doc: { cl: { off: ['g8'] }, style: 'm26md' } }), { party: pr }).filter(b => b.t === 'h').length, 12, 'تحرير البنود يسري عليه');
  const img = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), zn = Buffer.from(D0.docx(N, { lh: { logo: img, wm: img } })).toString('utf8');
  for (const f of ['word/media/logo.jpg', 'behindDoc="1"', 'توقيع طرفي العقد', 'وتم التوقيع في ديوان محافظة الانبار', 'البند الثالث عشر', '( ١٢ - ٢٠٢٦ )']) assert.ok(zn.includes(f), f);
  assert.ok(!zn.includes('توقيع الطرف الثاني ....') && !zn.includes('توقيع الطرف الأول ....'), 'لا توقيعات في التذييل');
  const zo = Buffer.from(D0.docx(N, { lh: { logo: img, wm: img, org: img, basm: img } })).toString('utf8'); for (const f of ['word/media/org.jpg', 'word/media/basm.jpg', 'r:embed="rIdO"', 'r:embed="rIdB"']) assert.ok(zo.includes(f), f);
  assert.ok(zn.indexOf('>الطرف الثاني<') < zn.indexOf('>الطرف الأول<'), 'جدول التواقيع: الثاني أولاً (يميناً)');
  // تنسيق الطباعة في Word: خط العنوان والبنود والتواقيع وحجمها، وتنزيل التواقيع وتصعيدها
  const zf = Buffer.from(D0.docx(N, { fmt: { titleFont: 'Amiri', titleSize: 20, bodyFont: 'Tahoma', bodySize: 11, signFont: 'Arial', signSize: 13, signShift: 30 } })).toString('utf8');
  const docf = zf.slice(zf.indexOf('<w:body>'), zf.indexOf('</w:body>'));
  assert.ok(/w:ascii="Amiri"[^>]*\/><w:b\/><w:bCs\/><w:color w:val="1F3A5F"\/><w:sz w:val="40"\/>/.test(docf), 'العنوان Amiri بحجم ٢٠');
  assert.ok(docf.includes('w:ascii="Tahoma"') && docf.includes('<w:sz w:val="22"/>'), 'البنود Tahoma بحجم ١١');
  const sg = docf.slice(docf.indexOf('وتم التوقيع') - 400);
  assert.ok(sg.includes('w:ascii="Arial"') && sg.includes('<w:sz w:val="26"/>') && !sg.includes('Tahoma'), 'التواقيع Arial بحجم ١٣');
  assert.ok(docf.includes('w:before="1701" w:after="0" w:line="20"'), 'تنزيل التواقيع ٣٠ مم');
  const zu = Buffer.from(D0.docx(N, { fmt: { signShift: -5 } })).toString('utf8'); assert.ok(!zu.includes('w:line="20"') && zu.includes('w:before="0" w:after="120"'), 'التصعيد يقلّص المسافة فوق التواقيع');
  assert.ok(D0.FMT_FONTS.includes('Simplified Arabic')); }
// نموذج ٢٠٢٦ للاستشارية والإشراف والخدمات: ١٣ بنداً بأحكام الضابطة (١١) و(١٢) و(٦) والمادتين (٢٣) و(٢٨)، والتواقيع مع البند الأخير
{ const H = B => B.filter(b => b.t === 'h').map(b => b.s.trim()), T = B => B.map(b => [b.s, b.top, b.bottom, (b.lines || []).join(' '), (b.cols || []).flat().join(' ')].filter(Boolean).join(' ')).join('\n');
  const cs = { contractNo: '5/2026', title: 'عقد استشاري تصميم جسر الكرمة (مثال)', type: 'consult', framework: '2025', amount: '120000000', duration: '90', signDate: '2026-12-01', award: { letterNo: '77', date: '2026-11-20' }, doc: { style: 'm26' } };
  const pr = { name: 'مكتب الهندسة الاستشاري (مثال)', reg: { manager: 'المدير (مثال)', unifiedId: '9' } };
  const Dz = D0.blocks(cs, { party: pr }), td = T(Dz), hd = H(Dz);
  assert.deepStrictEqual(Dz[0].lines[0], 'عقد خدمات استشارية لتصميم مشروع (جسر الكرمة (مثال))');
  assert.strictEqual(hd.length, 13); assert.deepStrictEqual([hd[2], hd[4], hd[7], hd[8], hd[12]], ['أجور العقد وشروط الدفع.', 'الكادر الاستشاري.', 'المسؤولية المهنية وأخطاء التصميم.', 'ملكية المخرجات والسرية.', 'نفاذية العقد.']);
  assert.ok(td.includes('الطرف الثاني (الاستشاري):') === false && Dz.some(b => b.k === 'الطرف الثاني (الاستشاري):') && td.includes('مكتب الهندسة الاستشاري (مثال)، يمثلها السيد (المدير (مثال))'));
  assert.ok(td.includes('الضابطة رقم (١١)') && td.includes('الضابطة رقم (١٢)') && td.includes('الضابطة رقم (٦)') && td.includes('المادة (٢٣)') && td.includes('المادة (٨٧٠) من القانون المدني') && td.includes('(٥%) من مبلغ عقد التنفيذ'));
  assert.ok(td.includes('أجور المرحلة') && td.includes('مدة المرحلة') && td.includes('(٦٠) ستين يوماً') && td.includes('(٤٠) يوم عمل'));
  assert.ok(!/جدول الكميات المسعر|Power Curber|الفارشات|فترة الصيانة/.test(td), 'لا نص الأشغال');
  const S2 = Dz[Dz.length - 1]; assert.ok(S2.t === 'sign26' && S2.cols[0][0] === 'الطرف الثاني (الاستشاري)' && S2.cols[S2.cols.length - 1][0] === 'الطرف الأول');
  const Sv = D0.blocks(Object.assign({}, cs, { type: 'supervision', title: 'الإشراف على تنفيذ طريق الكرمة (مثال)' }), { party: pr }), ts = T(Sv);
  assert.strictEqual(Sv[0].lines[0], 'عقد خدمات الإشراف على تنفيذ مشروع (طريق الكرمة (مثال))');
  assert.ok(ts.includes('نسبةً من مبلغ عقد التنفيذ لا أجوراً شهرية') && ts.includes('يتحمل مقاول التنفيذ أجور الإشراف') && !ts.includes('المسؤولية العشرية'));
  const Nc = D0.blocks(Object.assign({}, cs, { special: { perfPct: 0 } }), { party: pr }); assert.ok(T(Nc).includes('لا يُطلب من الطرف الثاني ضمان حسن الأداء'));
  const Sr = D0.blocks(Object.assign({}, cs, { type: 'services', title: 'خدمات تنظيف (مثال)' }), { party: pr }); assert.ok(Sr[0].lines[0].startsWith('عقد تقديم خدمات (') && H(Sr)[4] === 'كادر مقدم الخدمة.');
  assert.strictEqual(D0.blocks(Object.assign({}, cs, { doc: {} }), { party: pr })[0].t, 'title3', 'الافتراضي بالترويسة الجديدة');
  assert.strictEqual(D0.blocks(Object.assign({}, cs, { framework: '2014' }), { party: pr })[0].t, 'title2', 'عقود ٢٠١٤ بنموذج الترويسة الرسمية');
  assert.strictEqual(H(D0.blocks(Object.assign({}, cs, { doc: { style: 'm26', cl: { off: ['g8'] } } }), { party: pr })).length, 12, 'تحرير البنود');
  assert.ok(D0.docx(Dz).length > 1000 && Dz.every(b => D0.blockHtml(b) !== '')); }
// النموذج الجديد: نص الترويسة الرسمية نفسه (١٤ بنداً) والعنوان «عقد مشروع» والرقم والتاريخ في مربع الترويسة
{ const cm = Object.assign({}, c2, { doc: { style: 'modern' } }), M = D0.blocks(cm, { party: p });
  assert.deepStrictEqual([M[0].t, M[0].s, M[0].no], ['title3', 'عقد مشروع (بناء مدرسة)', '( ٤١ - ٢٠٢٦ )']); assert.ok(M[0].sub.startsWith('أبرم هذا العقد بتاريخ'));
  assert.strictEqual(M.filter(b => b.t === 'h').length, 14); assert.ok(D0.blockHtml(M[0]).includes('cd-title3'));
  assert.strictEqual(D0.blocks(Object.assign({}, c2, { doc: { style: 'modern', cl: { off: ['g9'] } } }), { party: p }).filter(b => b.t === 'h').length, 13, 'تحرير البنود يسري عليه');
  assert.strictEqual(D0.blocks(c2, { party: p, doc: { style: 'modern' } })[0].t, 'title3', 'من القيم العامة');
  assert.deepStrictEqual(Object.keys(D0.STYLES).sort(), ['classic', 'ct', 'm26', 'm26md', 'modern']);
  const img = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), zm = Buffer.from(D0.docx(M, { lh: { logo: img, wm: img } })).toString('utf8');
  for (const f of ['word/media/logo.jpg', 'word/media/wm.jpg', 'behindDoc="1"', 'w:pgBorders', 'NUMPAGES', '( ٤١ - ٢٠٢٦ )']) assert.ok(zm.includes(f) || Buffer.from(zm, 'latin1').includes(f), f);
  assert.ok(D0.docx(M).length > 1000, 'دون صور'); }
// قرار اللجنة المركزية في كتاب الإحالة: أمر التشكيل وملحقاته من القيم العامة
assert.deepStrictEqual(D0.centralOrders('٦٩٩٠ في ٢٠٢٦/٣/١٥\n8675 في 2026/4/2'), [{ no: '6990', date: '2026-03-15' }, { no: '8675', date: '2026-04-02' }]);
{ const L2 = D0.referralLetter(Object.assign({}, c2, { award: { approvalDate: '2026-04-10', approvedAmount: 950000000, approvedDuration: 200 } }), { party: p, partner: pt, doc: { centralOrders: '6990 في 2026/3/15\n8675 في 2026/4/2' } }, {});
  assert.ok(L2.body.startsWith('بناءً على ما جاء بقرار اللجنة المركزية للمصادقة على الإحالة'), L2.body);
  assert.ok(L2.body.includes('بالأمر الإداري المرقم ٦٩٩٠ في ٢٠٢٦/٣/١٥ وملحقه بالعدد') && L2.body.includes('٨٦٧٥ في ٢٠٢٦/٤/٢') && L2.body.includes('٢٠٢٦/٤/١٠'));
  assert.ok(L2.body.includes('تسعمائة وخمسون مليون') && L2.body.includes('٢٠٠ يوم')); }
{ const M = D0.formLetter('centralMin', c2, { party: p, doc: { centralMembers: 'أ (مثال) / مدير / رئيساً\nب (مثال) / مهندس / عضواً' } }, {});
  assert.ok(M.body.includes('اجتمعت اللجنة المركزية للمصادقة على الإحالة') && M.body.includes('المصادقة على توصية لجنة تحليل وتقييم العطاءات'));
  assert.ok(D0.STAGE_FORMS.some(s => s[0] === 'اللجنة المركزية للمصادقة على الإحالة' && s[1].includes('centralMin'))); }
// خطاب ملحق العقد: السند من سبب الملحق، والمبلغ والمدة الجديدان من الأصليين والملاحق الموقعة السابقة، وضمان الزيادة، وتوقيع الطرفين
{ const cA = Object.assign({}, c2, { framework: '2025', amount: 1000000000, duration: 300, amendments: [
    { id: 'p1', no: '1', date: '2026-10-01', reason: 'extension', durationDelta: 20, status: 'signed' },
    { id: 'a2', no: '2', date: '2026-12-25', reason: 'change_order', reasonText: 'زيادة كميات (مثال)', amountDelta: 60000000, durationDelta: 3, source: 'co', sourceRef: '776678', status: 'draft' }] });
  const A = D0.amendBlocks(cA, cA.amendments[1], { party: p }), txt = A.map(b => b.s || (b.lines || []).join(' ') || '').join('\n');
  assert.ok(A[0].t === 'title26' || A[0].t === 'title3'); assert.ok((A[0].s || A[0].lines[0]).startsWith('ملحق رقم (٢) لعقد مشروع'));
  assert.ok(txt.includes('المادة (٢٥)'), 'سند أمر التغيير'); assert.ok(txt.includes('٧٧٦٦٧٨'));
  assert.ok(txt.includes('(١,٠٦٠,٠٠٠,٠٠٠)'), 'المبلغ الجديد'); assert.ok(txt.includes('لتصبح المدة الكلية للعقد (٣٢٣)'), 'المدة بعد الملحق السابق');
  assert.ok(txt.includes('(٣,٠٠٠,٠٠٠)') && txt.includes('(٣٠) يوم عمل'), 'ضمان الزيادة'); assert.ok(txt.includes('بتمديد خطابات الضمان'));
  const sg = A[A.length - 1]; assert.strictEqual(sg.t, 'sign26'); assert.deepStrictEqual(sg.cols.map(x => x[0]), ['الطرف الثاني', 'الطرف الأول']);
  assert.ok(D0.blockHtml(sg).includes('cd-sign26')); assert.ok(D0.docx(A).length > 1000, 'Word');
  const E = D0.amendBlocks(cA, cA.amendments[0], { party: p }).map(b => b.s || '').join('\n');
  assert.ok(E.includes('المادة (٢٢)') && !E.includes('مبلغ العقد بمبلغ') && !E.includes('ضمان حسن تنفيذ عن مبلغ الزيادة'), 'ملحق مدة فقط'); }
// إعلان المناقصة قبل العقد: المدة من الإدراج، وعمودها حسب الصيغة (التنفيذ/التجهيز)
{ const T1 = D0.formLetter('tender', Object.assign({}, c2, { duration: '', type: 'supply', listing: { duration: 90 } }), { party: p }, {});
  const all = JSON.stringify(T1); assert.ok(all.includes('مدة التجهيز') && all.includes('٩٠ يوم تقويمي'), 'مدة التجهيز من الإدراج');
  const T2 = JSON.stringify(D0.formLetter('tender', Object.assign({}, c2, { duration: '', type: 'works', listing: { duration: 120 } }), { party: p }, {}));
  assert.ok(T2.includes('مدة التنفيذ') && T2.includes('١٢٠ يوم تقويمي')); }
// محضرا اللجنتين من شاشة اللجنة: الحاضر والظرف في الفتح، والمبلغ المدقق والتأهيل في التحليل، والمعاينة HTML
{ const cm = Object.assign({}, c2, { tender: { no: '7', estimate: 900000000 }, bids: [
    { id: 'x1', company: 'أ (مثال)', amount: 880000000, corrAmount: 870000000, bondAmount: '', rank: 1, qLegal: true, qFin: true, qTech: true, rep: 'م (مثال)' },
    { id: 'x2', company: 'ب (مثال)', amount: 850000000, bondAmount: '', excluded: true, qFin: false, sealed: false }] });
  const O = D0.formLetter('openMin', cm, { party: p }, { members: 'ر (مثال) / مهندس\nع (مثال) / محاسب' });
  assert.deepStrictEqual(O.tables[0].rows.map(r => [r[5], r[6]]), [['م (مثال)', ' '], [' ', 'الظرف غير مختوم أو غير مغلق']]);
  const A = D0.formLetter('analysis', cm, { party: p }, {}), r = A.tables[0].rows;
  assert.ok(r[0][2] === '٨٧٠,٠٠٠,٠٠٠' && r[1][2] === 'لا تغيير' && r[1][5] === 'غير مستجيب: لم يستوفِ الكفاءة المالية', JSON.stringify(r));
  assert.ok(A.body.includes('بمبلغ (٨٧٠,٠٠٠,٠٠٠)'), 'التوصية بالمبلغ المدقق');
  const H = D0.letterHtml(O); assert.ok(H.includes('mn-page') && H.includes('<table class="mn-t">') && H.includes('ر (مثال)') && H.includes('رئيس اللجنة') && !H.includes('[[جدول')); }
console.log('✓ نموذج العقد: حذف البنود وإضافتها، التفقيط، البنود، النقص، Word، الإحالة والفسخ وإلغاء السحب وإعلان المناقصة والحث والإنذارات');
