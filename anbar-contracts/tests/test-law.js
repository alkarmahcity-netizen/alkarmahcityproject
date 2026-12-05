'use strict';
/* المرجع القانوني: الإطار الحاكم، السند حسب الإطار، الغرامات، التوقف، سحب العمل، الشريك، نطاق السريان، الأحكام النافذة */
const assert = require('assert');
const Law = require('../app/law'), C = require('../app/core');
let n = 0; const t = (name, f) => { f(); n++; console.log('✓ ' + name); };
const base = o => Object.assign(C.newContract(), { fileNo: 'م-1', title: 'تأهيل طريق (مثال)', contractNo: '7/2026', amount: 1000000000, duration: 100, penaltyPct: 10, startDate: '2026-03-01', signDate: '2026-02-20', framework: '2025', status: 'active' }, o);

t('الإطار الحاكم: قبل 15/2/2026 تعليمات 2014، ومن بعده 2025', () => {
  assert.strictEqual(Law.frameworkOf('2026-02-14'), '2014');
  assert.strictEqual(Law.frameworkOf('2026-02-15'), '2025');
  assert.strictEqual(C.RULES_DEFAULT.framework2025From, '2026-02-15');
  assert.ok(C.FRAMEWORKS['2025'].includes('العقود العامة') && C.FRAMEWORKS['2014'].includes('العقود الحكومية'));
});
t('أرقام الضوابط حسب الإطار: السحب 23 و17، الإسراع 19 و16', () => {
  assert.ok(Law.basis('withdrawal', '2014').includes('الضوابط رقم (٢٣)') && Law.basis('withdrawal', '2014').includes('رقم (٢) لسنة ٢٠١٤'));
  assert.ok(Law.basis('withdrawal', '2025').includes('الضابطة رقم (١٧)') && Law.basis('withdrawal', '2025').includes('العقود العامة رقم (١) لسنة ٢٠٢٥'));
  assert.ok(Law.basis('acceleration', '2014').includes('(١٩)') && Law.basis('acceleration', '2025').includes('(١٦)'));
  assert.ok(Law.basis('withdrawal', '2025', { civil: true }).includes('(١٧٧) من القانون المدني'));
  assert.ok(C.refOf(null, 'penalty', '2014').startsWith('م9/رابعاً') && C.refOf(null, 'penalty', '2025').startsWith('م28'));
});
t('المكتبة: مصادر ثلاثة، وبحث، ومواد العقد حسب إطاره وصيغته', () => {
  for (const s of ['2014', '2025', 'civil']) assert.ok(Law.ARTICLES.some(a => a.src === s), s);
  assert.ok(Law.search('الضمان العشري').some(a => a.ref === 'م870'));
  assert.ok(Law.ARTICLES.every(a => a.k.every(k => Law.TOPICS[k])), 'موضوعات معرّفة');
  const A = Law.articlesFor({ framework: '2014', type: 'works' });
  assert.ok(A.some(a => a.ref === 'الضوابط 23') && !A.some(a => a.src === '2025' && !a.both) && A.some(a => a.ref === 'م870'));
  assert.ok(!Law.articlesFor({ framework: '2025', type: 'supply' }).some(a => a.ref === 'م870'), 'الضمان العشري للأشغال');
});
t('الغرامات: غرامة اليوم والحد الأعلى وتاريخ بلوغه، ومهلة بلوغه', () => {
  const c = base(), P = C.penaltyInfo(c, '2026-07-01');
  assert.strictEqual(P.daily, 1000000); assert.strictEqual(P.cap, 100000000); assert.strictEqual(P.end, '2026-06-08');
  assert.strictEqual(P.days, 23); assert.strictEqual(P.accrued, 23000000); assert.ok(!P.reached);
  assert.strictEqual(C.contractDeadlines(c, null, '2026-07-01').find(d => d.kind === 'penaltyMax').due, '2026-09-16');
  assert.ok(C.penaltyInfo(c, '2026-12-01').reached && C.health(c, null, '2026-12-01').reasons.some(r => r.includes('حدها الأعلى')));
  assert.strictEqual(C.penaltyInfo(Object.assign(base(), { prelimDate: '2026-06-18' }), '2026-12-01').days, 10, 'تتوقف بالاستلام الأولي');
});
t('التوقف: إشعار النفقات 30 يوماً في 2025 فقط، والحد 30 يوماً للتجهيز في 2025، وقرار الجهة بعد الحد', () => {
  const mk = o => { const c = base(o); C.applyTransition(c, 'stopped', { docNo: 's', docDate: '2026-04-01', reason: 'x' }); return c; };
  const d25 = C.contractDeadlines(mk(), null, '2026-04-05'), d14 = C.contractDeadlines(mk({ framework: '2014', signDate: '2025-05-01' }), null, '2026-04-05');
  assert.ok(d25.some(d => d.kind === 'stopNotice') && !d14.some(d => d.kind === 'stopNotice'));
  assert.strictEqual(d25.find(d => d.kind === 'stop90').due, '2026-06-30');
  assert.strictEqual(C.contractDeadlines(mk({ type: 'supply' }), null, '2026-04-05').find(d => d.kind === 'stop90').due, '2026-05-01');
  assert.strictEqual(C.contractDeadlines(mk({ type: 'supply', framework: '2014', signDate: '2025-05-01' }), null, '2026-04-05').find(d => d.kind === 'stop90').due, '2026-06-30');
  const late = C.contractDeadlines(mk(), null, '2026-07-10').find(d => d.kind === 'stopDecide'); assert.strictEqual(late.due, '2026-08-29');
});
t('سحب العمل: حالة تستلزم إنذاراً، ومهل الاعتراض والذرعة والإكمال', () => {
  const c = base(); C.applyTransition(c, 'lagging', { deviation: 45, docNo: 'م', docDate: '2026-05-01' });
  assert.ok(!C.checkTransition(c, 'withdrawn', { docNo: '1', docDate: '2026-06-01' }).block.length, 'حالة السحب اختيارية');
  const ck = C.checkTransition(c, 'withdrawn', { docNo: '1', docDate: '2026-06-01', case: 'dev40' });
  assert.ok(ck.ok && ck.warn.some(w => w.includes('15 يوم عمل') && w.includes('الضابطة رقم (17)')));
  assert.ok(C.checkTransition(c, 'withdrawn', { docNo: '1', docDate: '2026-06-01', case: 'bribe' }).warn.length === 0);
  C.applyTransition(c, 'withdrawn', { docNo: '1', docDate: '2026-06-01', case: 'dev40' });
  const d = C.contractDeadlines(c, null, '2026-06-02');
  assert.strictEqual(d.find(x => x.kind === 'wObjection').due, C.addWorkDays('2026-06-01', 14, C.RULES_DEFAULT));
  assert.strictEqual(d.find(x => x.kind === 'wMeasure').due, C.addWorkDays('2026-06-01', 30, C.RULES_DEFAULT));
  assert.strictEqual(d.find(x => x.kind === 'wComplete').due, '2028-06-01');
  assert.strictEqual(C.penaltyInfo(c, '2026-12-01').days, 0, 'الغرامات تتوقف بقرار السحب (قبل انتهاء المدة)');
});
t('الشريك (الضابطة 14) ونطاق السريان (م38) والحيود (الضابطة 15)', () => {
  const c = base({ link: { actualPct: 0.2 } });
  assert.ok(C.validateAmendment(c, { reason: 'partner', status: 'draft' }).errors.some(e => e.includes('30٪')));
  assert.ok(!C.validateAmendment(base({ link: { actualPct: 35 } }), { reason: 'partner', status: 'draft' }).errors.length);
  assert.ok(!C.validateAmendment(base({ framework: '2014', link: { actualPct: 0.1 } }), { reason: 'partner', status: 'draft' }).errors.length, 'الضابطة 14 لعقود 2025');
  assert.ok(C.validateContract(base({ amount: 80000000 })).warnings.some(w => w.includes('100 مليون')));
  assert.ok(C.validateAmendment(base(), { reason: 'deviation', status: 'draft' }).warnings.some(w => w.includes('الضابطة 15')));
});
t('الأحكام النافذة على العقد: محسوبة بأرقامه ومن إطاره', () => {
  const F = C.legalFacts(base({ link: { actualPct: 0.3, planPct: 0.75 } }), null, '2026-07-01'), by = k => F.find(f => f.topic === k);
  assert.ok(by('penalty').x.includes('1,000,000 د.ع') && by('penalty').ref.startsWith('م28'));
  assert.ok(by('lagging').x.includes('45٪') && by('lagging').x.includes('سحب') && by('lagging').lv === 'bad');
  assert.ok(by('change').x.includes('300,000,000'));
  const F14 = C.legalFacts(base({ framework: '2014', signDate: '2025-06-01' }), null, '2026-07-01');
  assert.ok(F14.find(f => f.topic === 'stop').x.includes('7 أيام عمل') && F14.find(f => f.topic === 'change').x.includes('لا سقف'));
  const pre = C.legalFacts(base({ status: 'prelim', prelimDate: '2026-06-01' }), null, '2026-07-01');
  assert.ok(pre.find(f => f.topic === 'decennial').x.includes('2036/06/01'));
  assert.ok(C.legalFacts(base({ framework: '' }), null).find(f => f.topic === 'framework').lv === 'bad');
});
t('النموذج والكتب حسب الإطار: أرقام الضوابط، مهلة التوقف، السند في الحث والإنذار', () => {
  const D = require('../app/contractdoc'), txt = B => B.map(b => b.s || '').join('\n');
  const p = { name: 'شركة (مثال)' }, c25 = base({ type: 'works' }), c14 = base({ framework: '2014', signDate: '2025-06-01' });
  const CL = { party: p, doc: { style: 'classic' } }, T25 = txt(D.blocks(c25, CL)), T14 = txt(D.blocks(c14, CL));
  assert.ok(T25.includes('الضابطة رقم (١٦)') && T25.includes('الضابطة رقم ١٧') && T25.includes('تعليمات تنفيذ العقود العامة رقم ١ لسنة ٢٠٢٥') && T25.includes('٣٠ يوماً من تاريخ نشوء السبب'), 'عقد 2025');
  assert.ok(T14.includes('الضوابط رقم (١٩)') && T14.includes('الضوابط رقم ٢٣') && T14.includes('العقود الحكومية رقم ٢ لسنة ٢٠١٤') && T14.includes('٧ أيام من تاريخ نشوء السبب'), 'عقد 2014');
  assert.ok(T25.includes('القانون المدني العراقي رقم (٤٠) لسنة ١٩٥١'));
  const w = D.formLetter('warn', c25, { party: p }, { level: 'final' }).body, w1 = D.formLetter('warn', c14, { party: p }, {}).body;
  assert.ok(w.includes('واستناداً إلى أحكام الضابطة رقم (١٧)') && w.includes('(١٧٧) من القانون المدني'), w);
  assert.ok(w1.includes('الضوابط رقم (١٨) الملحقة بتعليمات تنفيذ العقود الحكومية رقم (٢) لسنة ٢٠١٤'), w1);
  assert.ok(!D.formLetter('warn', c25, { party: p }, { cite: 'none' }).body.includes('استناداً'));
  assert.ok(D.formLetter('urge', c25, { party: p }, {}).body.includes('لذا واستناداً إلى أحكام الضابطة رقم (١٨)'));
});
t('نص القانون المدني الكامل: التحميل والبحث والربط بالمواد الملخصة', () => {
  const I = Law.civilInfo(); assert.ok(I && I.count > 1200, 'عدد المواد ' + (I && I.count));
  const a870 = Law.civilText(870); assert.ok(/عشر سنوات/.test(a870.x) && /المهندس المعماري والمقاول/.test(a870.x)); assert.ok(/عقد المقاولة/.test(a870.head));
  assert.strictEqual(Law.civilText('م146/2').n, 146); assert.ok(/كان لازماً/.test(Law.civilText(146).x));
  assert.ok(Law.civilSearch('870').some(x => x.n === 870)); assert.strictEqual(Law.civilSearch('870')[0].n, 870);
  assert.ok(Law.civilSearch('عشر سنوات تهدم').some(x => x.n === 870));
  assert.strictEqual(Law.civilText(470), null);   // ملغاة بقانون الإثبات
  for (const a of Law.ARTICLES.filter(x => x.src === 'civil')) assert.ok(Law.civilText(a.ref), 'لا نص رسمي للمادة ' + a.ref);
});
t('المناقصة في المرجع: التأمينات الأولية والإحالة وإنذار التوقيع', () => {
  assert.ok(/1٪ إلى 3٪/.test(Law.cite('bidBond', '2025'))); assert.ok(/7 أيام عمل/.test(Law.cite('awardLetter', '2025'))); assert.ok(/15 يوماً/.test(Law.cite('signWarn', '2025')));
  assert.ok(Law.TOPICS.tender);
});
console.log('law: ' + n + ' passed');
