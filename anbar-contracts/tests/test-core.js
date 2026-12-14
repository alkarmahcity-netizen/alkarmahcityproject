'use strict';
// اختبارات نواة نظام العقود: node tests/test-core.js
const assert = require('assert');
const C = require('../app/core.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓ ' + name); };
const R = JSON.parse(JSON.stringify(C.RULES_DEFAULT));

function sample(over) {
  return Object.assign(C.newContract(), { fileNo: '125', title: 'تأهيل طريق', framework: '2025', amount: 1000000, duration: 100, penaltyPct: 10, award: { approvalDate: '2026-01-02', date: '2026-01-04', notifyDate: '2026-01-05' } }, over || {});
}
function activate(c, start) {
  c.contractNo = '7/2026'; c.signDate = '2026-01-20';
  c.guarantees.push({ id: 'g1', type: 'performance', form: 'lg', bankName: 'الرافدين', amount: 50000, issueDate: '2026-01-15', expiryDate: '2027-06-30', status: 'valid' });
  const ck = C.checkTransition(c, 'active', { docDate: start || '2026-02-01' }, R); assert.ok(ck.ok, ck.block.join(' | '));
  C.applyTransition(c, 'active', { docDate: start || '2026-02-01' }, 'test');
}

t('أيام العمل تتخطى الجمعة والسبت والعطل', () => {
  assert.strictEqual(C.addWorkDays('2026-12-03', 1, R), '2026-12-06');   // الخميس + 1 = الأحد
  const R2 = Object.assign({}, R, { holidays: ['2026-12-06'] });
  assert.strictEqual(C.addWorkDays('2026-12-03', 1, R2), '2026-12-07');
  assert.strictEqual(C.addWorkDays('2026-12-06', 5, R), '2026-12-13');   // الأحد + 5 أيام عمل = الأحد التالي
});

t('إضافة الأشهر تحترم نهاية الشهر', () => {
  assert.strictEqual(C.addMonths('2026-01-31', 1), '2026-02-28');
  assert.strictEqual(C.addMonths('2026-03-15', 12), '2027-03-15');
});

t('لا نفاذ دون رقم العقد وتاريخه وخطاب حسن التنفيذ', () => {
  const c = sample();
  const ck = C.checkTransition(c, 'active', { docDate: '2026-02-01' }, R);
  assert.ok(!ck.ok);
  assert.ok(ck.block.some(b => b.includes('رقم العقد')));
  assert.ok(ck.block.some(b => b.includes('حسن التنفيذ')));
  activate(c);
  assert.strictEqual(c.status, 'active'); assert.strictEqual(c.startDate, '2026-02-01');
});

t('انتقال غير مسموح يُمنع', () => {
  const c = sample();
  assert.ok(!C.checkTransition(c, 'final', { docNo: '1', docDate: '2026-02-01' }, R).ok);
  assert.deepStrictEqual(C.allowedTransitions(c).sort(), ['active', 'cancelled']);
});

t('تاريخ الإنجاز يضيف المدد الموقعة وأيام التوقف', () => {
  const c = sample(); activate(c);
  assert.strictEqual(C.completionDate(c, '2026-03-01'), '2026-05-11');   // 1/2 + 100 يوم - 1
  c.amendments.push({ id: 'a1', reason: 'extension', durationDelta: 20, status: 'signed', no: '1', date: '2026-03-01' });
  c.amendments.push({ id: 'a2', reason: 'extension', durationDelta: 50, status: 'draft' });   // المسودة لا تُحتسب
  assert.strictEqual(C.completionDate(c, '2026-03-01'), '2026-05-31');
  C.applyTransition(c, 'stopped', { docNo: 's', docDate: '2026-03-10', reason: 'x' });
  C.applyTransition(c, 'active', { docNo: 'r', docDate: '2026-03-20' });
  assert.strictEqual(C.stoppedDays(c, '2026-04-01'), 10);
  assert.strictEqual(C.completionDate(c, '2026-04-01'), '2026-06-10');
});

t('المبلغ الحالي من الملاحق الموقعة فقط', () => {
  const c = sample();
  c.amendments = [{ id: 'a', reason: 'change_order', amountDelta: 100000, status: 'signed' }, { id: 'b', reason: 'change_order', amountDelta: -20000, status: 'signed' }, { id: 'd', reason: 'change_order', amountDelta: 999, status: 'draft' }];
  assert.strictEqual(C.currentAmount(c), 1080000);
});

t('سقف أوامر التغيير 30٪ يمنع في 2025 ولا يمنع في 2014', () => {
  const c = sample(); c.amendments = [{ id: 'a', reason: 'change_order', amountDelta: 250000, status: 'signed', no: '1', date: '2026-02-01' }];
  const a = { id: 'b', reason: 'change_order', amountDelta: 100000, status: 'draft' };
  assert.ok(C.validateAmendment(c, a, R).errors.some(e => e.includes('30')));
  c.framework = '2014';
  assert.strictEqual(C.validateAmendment(c, a, R).errors.length, 0);
});

t('الملحق الموقّع لا يكون أقدم من سابقه', () => {
  const c = sample(); c.amendments = [{ id: 'a', reason: 'other', status: 'signed', no: '1', date: '2026-05-01' }];
  const v = C.validateAmendment(c, { id: 'b', reason: 'other', status: 'signed', no: '2', date: '2026-04-01' }, R);
  assert.ok(v.errors.some(e => e.includes('أقدم')));
});

t('لا تمديد بعد الاستلام الأولي', () => {
  const c = sample(); c.prelimDate = '2026-06-01';
  assert.ok(C.validateAmendment(c, { id: 'x', reason: 'extension', durationDelta: 10, status: 'draft' }, R).errors.length);
});

t('التمديدات فوق 25٪ تُحوَّل إلى اللجنة المركزية', () => {
  const c = sample(); const v = C.validateAmendment(c, { id: 'x', reason: 'extension', durationDelta: 30, status: 'draft' }, R);
  assert.ok(v.transfer.length);
});

t('الغرامة خارج 10–25٪ والتحميلات فوق 20٪ تُرفض', () => {
  assert.ok(C.validateContract(sample({ penaltyPct: 30 }), R).errors.length);
  assert.ok(C.validateContract(sample({ overheadPct: 21 }), R).errors.length);
  assert.strictEqual(C.validateContract(sample(), R).errors.length, 0);
  assert.strictEqual(C.validateContract(sample({ fileNo: '', contractNo: '' }), R).errors.length, 0, 'رقم الاضبارة لا يُطلب');
  assert.ok(C.validateContract(sample({ title: '' }), R).errors.length);
});

t('اقتراح الإطار من تاريخ الإبرام', () => {
  assert.strictEqual(C.suggestFramework({ signDate: '2024-05-01' }, R), '2014');
  assert.strictEqual(C.suggestFramework({ signDate: '2026-05-01' }, R), '2025');
});

t('خطاب حسن التنفيذ: تنبيه دون 5٪، ومنع إطلاقه قبل القبول النهائي', () => {
  const c = sample();
  assert.ok(C.validateGuarantee(c, { type: 'performance', form: 'cash', amount: 40000 }, R).warnings.length);
  const g = { id: 'g', type: 'performance', amount: 50000, status: 'valid' };
  c.status = 'active';
  assert.ok(C.validateMove(c, g, { type: 'release', date: '2026-06-01' }).errors.length);
  c.status = 'final';
  assert.strictEqual(C.validateMove(c, g, { type: 'release', date: '2026-06-01' }).errors.length, 0);
  C.applyMove(g, { type: 'release', date: '2026-06-01' }); assert.strictEqual(g.status, 'released');
  assert.ok(C.validateMove(c, g, { type: 'extend', date: '2026-06-02', newExpiry: '2027-01-01' }).errors.length);   // لا حركة على المطلق
});

t('تخفيض خطاب حسن التنفيذ بعد الاستلام الأولي: 2025 فقط', () => {
  const g = { id: 'g', type: 'performance', amount: 50000, status: 'valid' };
  const c = sample({ status: 'prelim' });
  assert.strictEqual(C.validateMove(c, g, { type: 'reduce', date: '2026-06-01', newAmount: 25000 }).errors.length, 0);
  c.framework = '2014';
  assert.ok(C.validateMove(c, g, { type: 'reduce', date: '2026-06-01', newAmount: 25000 }).errors.length);
});

t('المهل: التوقيع حسب الإطار، والأرشفة، وانتهاء الضمان', () => {
  const c = sample();   // 2025: 30 يوماً من التبلغ 5/1
  let d = C.contractDeadlines(c, R, '2026-01-10');
  const sign = d.find(x => x.kind === 'sign'); assert.strictEqual(sign.due, '2026-02-04'); assert.strictEqual(sign.state, 'scheduled');
  assert.strictEqual(C.contractDeadlines(c, R, '2026-03-01').find(x => x.kind === 'sign').state, 'missed');
  c.framework = '2014'; d = C.contractDeadlines(c, R, '2026-01-10');
  assert.strictEqual(d.find(x => x.kind === 'sign').due, C.addWorkDays('2026-01-05', 14, R));
  assert.ok(!d.find(x => x.kind === 'archive'));   // لا أرشفة في 2014
  c.framework = '2025'; activate(c);
  d = C.contractDeadlines(c, R, '2026-02-02');
  assert.strictEqual(d.find(x => x.kind === 'sign').state, 'met');
  assert.strictEqual(d.find(x => x.kind === 'archive').due, C.addWorkDays('2026-01-20', 14, R));
  assert.ok(d.find(x => x.kind === 'gExpiry' && x.due === '2027-06-30'));
  c.archiveNo = 'A-1'; c.archiveDate = '2026-01-25';
  assert.strictEqual(C.contractDeadlines(c, R, '2026-02-02').find(x => x.kind === 'archive').state, 'met');
});

t('مهل التوقف (30 و90 يوماً) وضمان الملحق', () => {
  const c = sample(); activate(c);
  C.applyTransition(c, 'stopped', { docNo: 's', docDate: '2026-03-01', reason: 'x' });
  const d = C.contractDeadlines(c, R, '2026-03-05');
  assert.strictEqual(d.find(x => x.kind === 'stop90').due, '2026-05-30');
  assert.strictEqual(d.find(x => x.kind === 'stopNotice').due, '2026-03-31');
  c.amendments.push({ id: 'am', no: '1', reason: 'change_order', amountDelta: 50000, status: 'signed', date: '2026-03-02' });
  let ag = C.contractDeadlines(c, R, '2026-03-05').find(x => x.kind === 'amendGuarantee'); assert.strictEqual(ag.state, 'scheduled');
  c.guarantees.push({ id: 'g2', type: 'amendment', amendmentId: 'am', amount: 2500, issueDate: '2026-03-04', expiryDate: '2027-03-04', status: 'valid' });
  ag = C.contractDeadlines(c, R, '2026-03-05').find(x => x.kind === 'amendGuarantee'); assert.strictEqual(ag.state, 'met');
});

t('الاستلام الأولي يولّد الصيانة والقبول النهائي، والإغلاق يتطلب المصروف والتصفية', () => {
  const c = sample(); activate(c);
  C.applyTransition(c, 'prelim', { docNo: 'p', docDate: '2026-05-01' });
  const d = C.contractDeadlines(c, R, '2026-05-02');
  assert.strictEqual(d.find(x => x.kind === 'maintenance').due, '2027-05-01');
  assert.strictEqual(d.find(x => x.kind === 'finalAccept').due, '2027-05-31');
  C.applyTransition(c, 'final', { docNo: 'f', docDate: '2027-05-10' });
  assert.ok(!C.checkTransition(c, 'closed', {}, R).ok);
  c.actualSpent = 1000000; c.settlement = 'مصفّى';
  assert.ok(C.checkTransition(c, 'closed', {}, R).ok);
  C.applyTransition(c, 'closed', {}); assert.ok(C.isLocked(c));
  assert.strictEqual(C.contractDeadlines(c, R, '2027-06-01').length, 0);
});

t('نفاذ خطاب حسن التنفيذ: التوقيع + المدة + الصيانة', () => {
  const c = sample(); activate(c);
  const q = C.perfRequiredExpiry(c, R, '2026-02-10');
  assert.strictEqual(q.date, '2027-06-10'); assert.strictEqual(q.months, 12);   // + 30 يوماً للقبول النهائي (م34، والوثيقة مقترحة تلقائياً لعقد 2025)
  c.guarantees[0].expiryDate = '2027-01-15';
  assert.ok(C.contractDeadlines(c, R, '2026-02-10').find(d => d.kind === 'perfCover' && d.due === '2027-01-15'));
  assert.ok(C.validateGuarantee(c, c.guarantees[0], R).warnings.some(w => /2027\/06\/10/.test(w)));
  assert.ok(C.legalFacts(c, R, '2026-02-10').some(f => f.t === 'نفاذ خطاب حسن التنفيذ' && f.lv === 'warn'));
  c.guarantees[0].expiryDate = '2027-06-30';
  assert.ok(!C.contractDeadlines(c, R, '2026-02-10').some(d => d.kind === 'perfCover'));
});

t('المناقصة: المراحل والتأمينات الأولية ونفاذية العطاء', () => {
  const c = C.newTender(); Object.assign(c, { title: 'مدرسة (مثال)', framework: '2025', tender: { no: '3/2026', announceDate: '2026-03-01', closeDate: '2026-03-22', validityDays: 90, estimate: 1000000000, bondAmount: 20000000 } });
  assert.strictEqual(c.status, 'tender');
  assert.strictEqual(C.tenderInfo(c).validityEnd, '2026-06-20'); assert.strictEqual(C.tenderInfo(c).bondPct, 2);
  c.bids = [{ id: 'b1', company: 'الف (مثال)', amount: 950000000, bondAmount: 20000000, bondExpiry: '2026-07-18', rank: 1 },
            { id: 'b2', company: 'باء (مثال)', amount: 990000000, bondAmount: 5000000, bondExpiry: '2026-05-01', rank: 4 }];
  assert.deepStrictEqual(C.bidBondIssues(c, c.bids[0], R), []);
  const iss = C.bidBondIssues(c, c.bids[1], R); assert.strictEqual(iss.length, 3);   // النسبة 0.5٪، أقل من المطلوب، نفاذ أقصر
  let d = C.contractDeadlines(c, R, '2026-03-10');
  assert.ok(d.find(x => x.kind === 'tenderClose' && x.due === '2026-03-22'));
  assert.ok(d.find(x => x.kind === 'bidValidity' && x.due === '2026-06-20'));
  assert.ok(d.find(x => x.kind === 'bidBond' && x.subjectId === 'b2'));
  assert.ok(!C.checkTransition(c, 'evaluation', { openDate: '2026-03-20' }, R).ok);   // قبل الغلق
  C.applyTransition(c, 'evaluation', { openDate: '2026-03-22' });
  C.applyTransition(c, 'review', { docNo: '5', docDate: '2026-04-01', winner: 'الف (مثال)' });
  assert.strictEqual(c.tender.winner, 'الف (مثال)');
  // قرار اللجنة المركزية للمصادقة على الإحالة: إلزامي بتاريخه والشركة والمبلغ والمدة، ولا يسبق محضر التحليل
  assert.ok(!C.checkTransition(c, 'pending', { docNo: '9', docDate: '2026-04-10' }, R).ok);
  assert.ok(C.checkTransition(c, 'pending', { docDate: '2026-03-30', winner: 'الف (مثال)', amount: 950000000, duration: 200 }, R).block.some(x => /أقدم من محضر لجنة التحليل/.test(x)));
  assert.ok(C.checkTransition(c, 'pending', { docDate: '2026-04-10', winner: 'جيم (مثال)', amount: 950000000, duration: 200 }, R).warn.some(x => /تختلف عن توصية/.test(x)));
  const CD = { docNo: '9', docDate: '2026-04-10', winner: 'الف (مثال)', amount: 950000000, duration: 200 };
  assert.ok(C.checkTransition(c, 'pending', CD, R).ok);
  C.applyTransition(c, 'pending', CD);
  assert.deepStrictEqual([c.award.approvalDate, c.award.approvedTo, c.award.approvedAmount, c.amount, c.duration, c.supplierName], ['2026-04-10', 'الف (مثال)', 950000000, '950000000', '200', 'الف (مثال)']);
  let J = C.journey(c, '2026-04-12'); assert.strictEqual(J.steps[3].state, 'done'); assert.strictEqual(J.steps[3].label, 'قرار اللجنة المركزية'); assert.strictEqual(J.steps[4].state, 'on');
  { const x = JSON.parse(JSON.stringify(c)); x.award.approvalDate = ''; x.contractNo = '1'; x.signDate = '2026-04-20';
    assert.ok(C.checkTransition(x, 'active', { docDate: '2026-04-21' }, R).block.some(b => /دون قرار اللجنة المركزية/.test(b))); }
  { const x = JSON.parse(JSON.stringify(c)), w398 = y => C.checkTransition(y, 'active', { docDate: '2026-12-01' }, R).warn.some(b => /398\/2026/.test(b));
    x.award.date = '2026-11-01'; assert.ok(!w398(x), 'إحالة دون المليار: لا تنبيه'); x.award.approvedAmount = 2000000000; assert.ok(w398(x), 'تنبيه تدقيق الديوان');
    x.award.auditDate = '2026-10-25'; assert.ok(!w398(x));
    x.award.auditDate = ''; x.award.date = '2026-09-01'; assert.ok(!w398(x), 'إحالة قبل التعميم'); }
  d = C.contractDeadlines(c, R, '2026-04-12');
  const al = d.find(x => x.kind === 'awardLetter'); assert.strictEqual(al.due, '2026-04-20');   // 7 أيام عمل
  assert.ok(d.find(x => x.kind === 'bidReturn' && x.subjectId === 'b2'));   // خارج الثلاثة الأوائل: تُعاد بعد المصادقة
  c.award.warnDate = '2026-04-25'; assert.strictEqual(C.contractDeadlines(c, R, '2026-04-26').find(x => x.kind === 'signWarn').due, '2026-05-10');
  assert.ok(C.legalFacts(c, R, '2026-04-12').some(f => f.topic === 'tender' && f.lv === 'warn'));
  assert.ok(!C.checkTransition(c, 'cancelled', { reason: 'x', docNo: '1', docDate: '2026-04-12' }, R).ok);   // نوع الإلغاء ومبرر واضح مطلوبان
  assert.ok(C.checkTransition(c, 'cancelled', { cancelKind: 'other', reason: 'x', docNo: '1', docDate: '2026-04-12' }, R).block.some(b => /المبرر|مبرر/.test(b)));
  assert.ok(C.checkTransition(c, 'cancelled', { cancelKind: 'other', reason: 'انتفاء الحاجة إلى المشروع بقرار المحافظ', docNo: '1', docDate: '2026-04-12' }, R).ok);
  assert.ok(C.checkTransition(c, 'cancelled', { cancelKind: 'nokol', reason: 'امتنع المرشح عن التوقيع بعد إنذاره', docNo: '1', docDate: '2026-04-12' }, R).warn.some(w => /النكول/.test(w)));
  { const x = JSON.parse(JSON.stringify(c)); C.applyTransition(x, 'cancelled', { cancelKind: 'other', reason: 'انتفاء الحاجة إلى المشروع', docNo: '1', docDate: '2026-04-12' }, 'u');
    const Jx = C.journey(x, '2026-04-13'); assert.strictEqual(Jx.sideLabel, 'ملغاة قبل توقيع العقد');
    const b = Jx.branches.find(y => y.after === 4); assert.ok(b && b.items[0].note === 'انتفاء الحاجة إلى المشروع' && /قبل توقيع العقد/.test(b.items[0].label)); }
});

t('بين التنفيذ والاستلام الأولي: سحب العمل للمرة الأولى والثانية وإلغاؤه، والإنهاء بالتراضي أو من طرف واحد', () => {
  const c = { id: 'w1', status: 'active', framework: '2025', amount: 1000, duration: 100, penaltyPct: 10, startDate: '2026-01-01', history: [] };
  assert.ok(C.allowedTransitions(c).includes('withdrawn'));   // السحب مباشرة من «نافذ» دون المرور بالتلكؤ
  assert.ok(C.allowedTransitions({ status: 'stopped' }).includes('withdrawn'));
  C.applyTransition(c, 'withdrawn', { docNo: '5', docDate: '2026-03-01', case: 'bribe' }, 'u');
  assert.strictEqual(C.withdrawCount(c), 1); assert.ok(C.allowedTransitions(c).includes('active'));
  let J = C.journey(c, '2026-03-02'); assert.strictEqual(J.sideLabel, 'مسحوب العمل (المرة الأولى)');
  let ck = C.checkTransition(c, 'active', { approval: 'اللجنة المركزية', docNo: '9', docDate: '2026-03-10' }, R);
  assert.ok(ck.ok && ck.warn.some(w => /للمرة الأولى/.test(w)));
  assert.ok(C.checkTransition(c, 'active', { approval: 'ل', docNo: '9', docDate: '2026-02-10' }, R).block.some(b => /أقدم من قرار السحب/.test(b)));
  C.applyTransition(c, 'active', { approval: 'اللجنة المركزية', docNo: '9', docDate: '2026-03-10' }, 'u');
  assert.strictEqual(C.liveWithdrawal(c), null);   // الغرامات تعود بعد إلغاء السحب
  ck = C.checkTransition(c, 'withdrawn', { docNo: '6', docDate: '2026-04-01', case: 'bribe' }, R); assert.ok(ck.warn.some(w => /للمرة الثانية/.test(w)));
  C.applyTransition(c, 'withdrawn', { docNo: '6', docDate: '2026-04-01', case: 'bribe' }, 'u');
  J = C.journey(c, '2026-04-02'); assert.strictEqual(J.sideLabel, 'مسحوب العمل (المرة الثانية)');
  const br = J.branches.find(b => b.after === 6); assert.deepStrictEqual(br.items.map(i => i.k), ['withdrawn', 'unwithdraw', 'withdrawn']);
  assert.ok(/الثانية/.test(br.items[2].label));
  ck = C.checkTransition(c, 'active', { approval: 'المجلس الوزاري', docNo: '10', docDate: '2026-04-10' }, R); assert.ok(ck.ok && ck.warn.some(w => /المجلس الوزاري/.test(w)));
  C.applyTransition(c, 'active', { approval: 'المجلس الوزاري', docNo: '10', docDate: '2026-04-10' }, 'u');
  C.applyTransition(c, 'withdrawn', { docNo: '7', docDate: '2026-05-01' }, 'u');
  assert.ok(!C.checkTransition(c, 'active', { approval: 'x', docNo: '11', docDate: '2026-05-10' }, R).ok);   // لا إلغاء ثالث
  assert.strictEqual(C.liveWithdrawal(c).data.docNo, '7');
  // الإنهاء
  const e = { id: 'w2', status: 'active', history: [] };
  assert.ok(C.checkTransition(e, 'terminated', { termType: 'mutual', docNo: '1', docDate: '2026-05-01' }, R).ok);
  assert.ok(C.checkTransition(e, 'terminated', { termType: 'unilateral', docNo: '1', docDate: '2026-05-01' }, R).block.some(b => /الطرف/.test(b)));
  assert.ok(C.checkTransition(e, 'terminated', { termType: 'unilateral', termBy: 'supplier', docNo: '1', docDate: '2026-05-01' }, R).block.some(b => /مبرر/.test(b)));
  C.applyTransition(e, 'terminated', { termType: 'unilateral', termBy: 'supplier', reason: 'عجز المتعاقد', docNo: '1', docDate: '2026-05-01' }, 'u');
  J = C.journey(e, '2026-05-02'); assert.strictEqual(J.sideLabel, 'منهى: من طرف واحد (بطلب أحد الطرفين)');
  assert.ok(/بطلب المتعاقد/.test(J.branches[0].items[0].note) && J.branches[0].after === 6);
  assert.ok(C.allowedTransitions({ status: 'lagging' }).includes('terminated'));
});

t('التصنيف ومؤشر الصحة', () => {
  assert.strictEqual(C.bucket({ state: 'missed', due: '2026-01-01' }, '2026-01-05'), 'overdue');
  assert.strictEqual(C.bucket({ state: 'scheduled', due: '2026-01-08' }, '2026-01-05'), 'week');
  assert.strictEqual(C.bucket({ state: 'scheduled', due: '2026-02-20' }, '2026-01-05'), 'upcoming');
  assert.strictEqual(C.bucket({ state: 'met', due: '2026-01-01' }, '2026-01-05'), 'done');
  const c = sample(); activate(c);
  assert.strictEqual(C.health(c, R, '2026-02-10').level, 'green');
  assert.strictEqual(C.health(c, R, '2026-07-01').level !== 'green', true);   // تجاوز المدة
});

t('الملخص للنظام الموحد', () => {
  const c = sample(); activate(c);
  const s = C.linkSummary(c, R, '2026-02-10');
  assert.strictEqual(s.fileNo, '125'); assert.strictEqual(s.statusLabel, 'نافذ'); assert.strictEqual(s.nextGuarantee.expiry, '2027-06-30');
});

t('أساس المباشرة: الحالات الأربع حسب بنود العقد', () => {
  const k = { status: 'active', duration: 100, signDate: '2026-01-10', amendments: [], history: [] };
  assert.strictEqual(Object.keys(C.START_BASES).length, 4);
  assert.strictEqual(C.startOf(Object.assign({}, k, { startBasis: 'sign' })), '2026-01-10');
  assert.strictEqual(C.startOf(Object.assign({}, k, { startBasis: 'ratify', ratifyDate: '2026-01-20' })), '2026-01-20');
  const site = Object.assign({}, k, { startBasis: 'site', startDate: '2026-01-01' });
  assert.strictEqual(C.startOf(site), '');                          // الموقع لم يُسلَّم: المدة لم تبدأ رغم التاريخ اليدوي القديم
  assert.strictEqual(C.startWaiting(site), 'تسليم الموقع'); assert.strictEqual(C.completionDate(site, '2026-03-01'), '');
  assert.ok(C.validateContract(Object.assign({ title: 'x', fileNo: '1' }, site)).warnings.some(w => w.includes('لم تبدأ مدة العقد')));
  assert.ok(C.health(site, null, '2026-03-01').reasons.some(r => r.includes('بانتظار تسليم الموقع')));
  site.siteDate = '2026-02-01'; assert.strictEqual(C.completionDate(site, '2026-03-01'), '2026-05-11');
  C.syncStart(site); assert.strictEqual(site.startDate, '2026-02-01');
  const eng = Object.assign({}, k, { startBasis: 'engineer', engineerDate: '2026-02-05' });
  assert.strictEqual(C.contractDeadlines(eng, null, '2026-03-01').find(d => d.kind === 'end').start, '2026-02-05');
  assert.strictEqual(C.startOf(Object.assign({}, k, { startDate: '2026-01-15' })), '2026-01-15');   // دون أساس: المكتوب يدوياً
});
t('عقد الإشراف والاستشارة والخدمات بلا صيانة ولا قبول نهائي', () => {
  assert.deepStrictEqual(Object.values(C.CONTRACT_TYPES), ['عقد مقاولة (أشغال)', 'عقد تجهيز', 'عقد إشراف', 'عقد استشارة', 'عقد خدمات']);
  const base = { status: 'prelim', prelimDate: '2026-01-01', framework: '2014', amendments: [], history: [], guarantees: [] };
  const kinds = t => C.contractDeadlines(Object.assign({ type: t }, base), null, '2026-02-01').map(d => d.kind);
  assert.ok(kinds('works').includes('maintenance'));
  for (const t of ['supervision', 'consult', 'services']) assert.ok(!kinds(t).includes('maintenance') && !kinds(t).includes('finalAccept'), t);
});
t('مراجعة المستورد بأساس المباشرة', () => {
  const c = { legacy: true, status: 'pending', signDate: '2024-01-08', history: [] };
  C.reviewLegacy(c, 'active', { startBasis: 'site', siteDate: '2024-02-03', startDate: '2024-09-09' }, 'u');
  assert.strictEqual(c.startDate, '2024-02-03'); assert.strictEqual(c.startBasis, 'site');
});

t('خط سير العقد يبدأ بالإدراج: كتاب الجهة مطلوب قبل الإعلان، ثم الإعلان وبقية المراحل حتى الإغلاق', () => {
  const c = Object.assign(C.newListing(), { title: 'مدرسة (مثال)', framework: '2025' });
  assert.strictEqual(c.status, 'listed'); assert.deepStrictEqual(C.allowedTransitions(c).sort(), ['cancelled', 'tender']);
  let k = C.checkTransition(c, 'tender', { docDate: '2026-03-01' }, R);
  assert.ok(!k.ok && k.block.some(b => /كتاب الإدراج/.test(b)), 'بلا كتاب إدراج لا إعلان');
  c.listing = { source: 'other', sourceOther: '', docNo: '55', docDate: '2026-02-20' };
  assert.ok(C.checkTransition(c, 'tender', { docDate: '2026-03-01' }, R).block.some(b => /جهة الإدراج/.test(b)), 'جهة أخرى بلا اسم');
  c.listing.sourceOther = 'مجلس المحافظة (مثال)'; assert.strictEqual(C.listingSource(c), 'مجلس المحافظة (مثال)');
  assert.ok(C.checkTransition(c, 'tender', { docDate: '2026-02-10' }, R).block.some(b => /أقدم من كتاب الإدراج/.test(b)));
  c.listing = { source: 'planning', docNo: '1234', docDate: '2026-02-20' };
  k = C.checkTransition(c, 'tender', { docDate: '2026-03-01', docNo: '9/2026' }, R); assert.ok(k.ok, k.block.join());
  let J = C.journey(c, '2026-03-01'); assert.deepStrictEqual(J.steps.slice(0, 2).map(x => x.state), ['on', 'todo']); assert.ok(/قسم التخطيط العام · كتاب 1234/.test(J.steps[0].ref));
  C.applyTransition(c, 'tender', { docDate: '2026-03-01', docNo: '9/2026' }, 'u');
  assert.strictEqual(c.tender.announceDate, '2026-03-01'); assert.strictEqual(c.tender.no, '9/2026');
  J = C.journey(c, '2026-03-11'); assert.deepStrictEqual(J.steps.slice(0, 3).map(x => x.state), ['done', 'on', 'todo']); assert.strictEqual(J.since, '2026-02-20'); assert.strictEqual(J.days, 19);
  assert.strictEqual(C.contractDeadlines(c, R, '2026-03-11').filter(d => d.kind === 'perfExpiry').length, 0, 'لا مهل تنفيذ قبل الإحالة');
  // إلغاء الإدراج: العلامة على مرحلة الإدراج، دون تنبيه التأمينات الأولية
  const d = Object.assign(C.newListing(), { listing: { source: 'ministry', docNo: '7', docDate: '2026-01-05' } });
  assert.ok(!C.checkTransition(d, 'cancelled', { reason: 'حذف من الخطة', docNo: '8', docDate: '2026-02-01' }, R).warn.some(w => /التأمينات الأولية/.test(w)));
  C.applyTransition(d, 'cancelled', { reason: 'حذف من الخطة', docNo: '8', docDate: '2026-02-01' }, 'u');
  J = C.journey(d, '2026-02-02'); assert.strictEqual(J.side, 'cancelled'); assert.strictEqual(J.steps[0].state, 'on');
  // عقد قائم أُدخل مباشرة: المراحل السابقة بلا تواريخ «غير مسجّلة»، والتوقيع هو الحالية
  J = C.journey(sample(), '2026-01-10'); assert.strictEqual(J.steps[0].state, 'skip'); assert.strictEqual(J.steps[4].state, 'done'); assert.strictEqual(J.steps[5].state, 'on');
});

t('تسلسل العقد لا يتكرر في السنة، وينبه على التسلسل الناقص قبله', () => {
  const L = [{ id: 'a', contractNo: '10/2026', title: 'أ (مثال)' }, { id: 'b', contractNo: '11/2026', title: 'ب (مثال)' }, { id: 'c', contractNo: '11/2025' }, { id: 'd', contractNo: '3', signDate: '2026-02-01' }];
  let m = C.seqMessages(L, { id: 'x', contractNo: '11/2026' }); assert.strictEqual(m.errors.length, 1); assert.ok(/مستعمل في: ب \(مثال\)/.test(m.errors[0]) && /12\/2026/.test(m.errors[0]));
  m = C.seqMessages(L, { id: 'b', contractNo: '11/2026' }); assert.strictEqual(m.errors.length, 0, 'العقد نفسه لا يُعد تكراراً');
  m = C.seqMessages(L, { id: 'x', contractNo: '11/2024' }); assert.strictEqual(m.errors.length + m.warnings.length, 0, 'سنة أخرى');
  m = C.seqMessages(L, { id: 'x', contractNo: '١٤/٢٠٢٦' }); assert.strictEqual(m.errors.length, 0); assert.ok(/آخر مسجل 11، والناقص 12، 13/.test(m.warnings[0]));
  m = C.seqMessages(L, { id: 'x', contractNo: '2026/3' }); assert.strictEqual(m.errors.length, 1, 'سنة/تسلسل ورقم مجرد بسنة التوقيع');
  m = C.seqMessages(L, { id: 'x', contractNo: '12/2026' }); assert.strictEqual(m.errors.length + m.warnings.length, 0);
  assert.strictEqual(C.seqCheck(L, { id: 'x', signDate: '2026-05-01' }).next, 12);
  assert.strictEqual(C.seqCheck(L, { id: 'x', signDate: '2027-05-01' }).next, 1);
  assert.ok(/ليس بصيغة/.test(C.seqMessages(L, { id: 'x', contractNo: 'ع/12' }).warnings[0]));
});

console.log('\nنجحت ' + n + ' اختبارات');
