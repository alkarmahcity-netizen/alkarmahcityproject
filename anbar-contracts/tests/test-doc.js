'use strict';
// نموذج عقد تنفيذ عمل: التفقيط، والبنود من بيانات العقد، والنقص، وملف Word سليم
const assert = require('assert');
const D = require('../app/contractdoc.js');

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
B = D.blocks(c, { party: p, doc: { firstParty: { name: 'س ص' }, signOfficer: 'ع ل' } }); T = txt(B);
assert.ok(T.includes('يمثلها المهندس س ص / محافظ الانبار') && T.includes('مدير شعبة التعاقدات'));
B = D.blocks(c, { party: p }); T = txt(B);
assert.ok(T.includes('وهب محمد كناص مدير شعبة التعاقدات'), 'مدير شعبة التعاقدات افتراضاً');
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
assert.deepStrictEqual([L.sign.name, L.sign.title, L.closing, L.type], ['عمر مشعان دبوس', 'محافظ الانبار', 'مع التقدير', 'letter']);
assert.ok(L.cc[L.cc.length - 1].startsWith('شعبة التعاقدات'));
L = D.formLetter('terminate', c, { party: p }, { reqNo: 'م/5', reqDate: '2025-11-23' });
assert.strictEqual(L.type, 'order');
assert.ok(L.body.includes('كتاب شركة (النور) للمقاولات المرقم م/٥ في ٢٠٢٥/١١/٢٣') && L.body.includes('لعدم إمكانية المباشرة الفعلية'));
assert.ok(L.body.includes('الفسخ الرضائي للعقد المرقم (٤١ في ٢٠٢٦/٣/١٠)') && L.body.includes('٥- يعتبر هذا الأمر نافذاً'));
assert.ok(L.cc.some(x => x.includes('كتابكم أعلاه')));
L = D.formLetter('unwithdraw', c, { party: p }, { approvalNo: '251554', amendRef: 'وملحقه رقم 1 في 2018/11/12', pledgeNo: '23148', pledgeDate: '2025-09-29' });
assert.ok(L.body.includes('مجلس الوزراء / المجلس الوزاري للاقتصاد') && L.body.includes('للمرة الثانية') && L.body.includes('(٤١ في ٢٠٢٦/٣/١٠ وملحقه رقم ١ في ٢٠١٨/١١/١٢)') && L.body.includes('بالعدد ٢٣١٤٨ في ٢٠٢٥/٩/٢٩'));
assert.strictEqual(L.cc[L.cc.length - 1], 'شعبة الادارة / للحفظ.');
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
console.log('✓ نموذج العقد: حذف البنود وإضافتها، التفقيط، البنود، النقص، Word، الإحالة والفسخ وإلغاء السحب وإعلان المناقصة والحث والإنذارات');
