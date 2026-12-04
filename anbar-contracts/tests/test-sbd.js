'use strict';
/* الوثائق القياسية قلب النظام: الاقتراح، بيانات العقد المربوطة بالملف، مهل الشروط العامة، التعارض مع التعليمات، تقييم المستشارين، ملء النماذج، النص الكامل */
const assert = require('assert');
const C = require('../app/core'), Sbd = require('../app/sbd'), Std = require('../app/standards');
let n = 0; const t = (name, f) => { f(); n++; console.log('✓ ' + name); };
const base = o => Object.assign(C.newContract(), { fileNo: 'م-1', title: 'تأهيل طريق (مثال)', amount: 3000000000, duration: 300, framework: '2025', status: 'active',
  award: { notifyDate: '2026-03-01' }, signDate: '2026-03-15', startDate: '2026-03-20' }, o);

t('النص الكامل للوثائق السبع محمّل وبالعربية', () => {
  const ids = Object.keys(Sbd.DOCS);
  assert.deepStrictEqual(Object.keys(Std.DOCS).sort(), ids.slice().sort());
  assert.ok(Std.DOCS.works_public.gcc.length > 150 && Std.DOCS.goods.scc.length > 40 && Std.DOCS.services.forms.length >= 10);
  const db = JSON.stringify(Std.DOCS.design_build.timeline.map(x => x.what));
  assert.ok(!/[A-Za-z]{4,}/.test(db), 'توقيتات التصميم والتنفيذ معربة');
});
t('اقتراح الوثيقة من صيغة العقد وقيمته، وترحيل «وثيقة الشروط» القديمة', () => {
  assert.strictEqual(Sbd.suggest({ type: 'works', amount: 3e9 }), 'works_small');
  assert.strictEqual(Sbd.suggest({ type: 'works', amount: 7e9 }), 'works_medium');
  assert.strictEqual(Sbd.suggest({ type: 'works', amount: 2e10 }), 'works_public');
  assert.strictEqual(Sbd.suggest({ type: 'works', tender: { estimate: 4e9 } }), 'works_small');
  assert.strictEqual(Sbd.suggest({ type: 'works', designBuild: true }), 'design_build');
  assert.strictEqual(Sbd.suggest({ type: 'supply' }), 'goods');
  assert.strictEqual(Sbd.suggest({ type: 'services' }), 'services');
  assert.strictEqual(Sbd.suggest({ type: 'supervision' }), 'consult_eval');
  assert.strictEqual(Sbd.docOf({ conditions: 'sbd_small' }), 'works_small');
  assert.strictEqual(Sbd.docOf({ conditions: 'civil' }), '');
  assert.ok(Sbd.sizeNote({ type: 'works', amount: 6e9 }, 'works_small').includes('تتجاوز'));
});
t('بيانات العقد: قيمة الوثيقة افتراضاً، والمربوط يكتب في حقل الملف', () => {
  const c = base({ sbd: 'works_small' });
  assert.strictEqual(Sbd.valueOf(c, 'works_small', 'retentionPct'), 10);
  assert.strictEqual(Sbd.valueOf(c, 'works_small', 'interimCert'), 30);
  assert.strictEqual(Sbd.valueOf(c, 'works_public', 'interimCert'), 28);
  Sbd.setValue(c, 'works_small', 'defects', '24'); assert.strictEqual(c.maintenanceMonths, '24');
  Sbd.setValue(c, 'works_small', 'validity', '120'); assert.strictEqual(c.tender.validityDays, '120');
  Sbd.setValue(c, 'works_small', 'programDays', '21'); assert.strictEqual(c.sbdData.programDays, '21');
  Sbd.setValue(c, 'works_small', 'programDays', ''); assert.ok(!('programDays' in c.sbdData));
});
t('مهل الوثيقة: من الإحالة والمباشرة، وأيام العمل، والأحداث المسجلة، والتحقق', () => {
  const c = base({ sbd: 'works_small' }), T = '2026-03-25';
  const L = C.contractDeadlines(c, null, T).filter(d => d.kind === 'sbd'), by = k => L.find(d => d.sbdKey === k);
  assert.strictEqual(by('program').due, '2026-04-17');                       // 28 يوماً من المباشرة
  assert.strictEqual(by('perfSubmit').due, C.addWorkDays('2026-03-01', 14));  // 14 يوم عمل من التبلغ
  assert.ok(by('perfSubmit').ref.includes('ITB 1.33'));
  assert.strictEqual(by('noCommence').state, 'met');                          // المباشرة تمت
  assert.ok(!by('advance'), 'لا دفعة مقدمة ما لم تحددها الشروط الخاصة');
  assert.ok(!by('toCert'), 'لا مهلة دون طلب الاستلام');
  c.sbdData = { advancePct: 10 }; c.sbdEv = { toRequest: '2026-03-24' }; c.sbdDone = { program: '2026-03-30' };
  const L2 = C.contractDeadlines(c, null, T).filter(d => d.kind === 'sbd'), b2 = k => L2.find(d => d.sbdKey === k);
  assert.strictEqual(b2('advance').due, '2026-04-12');                         // 42 يوماً من الإحالة
  assert.strictEqual(b2('toCert').due, '2026-04-23');                          // 30 يوماً (الصغيرة)
  assert.strictEqual(b2('program').state, 'met');
  assert.ok(!C.contractDeadlines(base({ conditions: 'civil' }), null, T).some(d => d.kind === 'sbd'), 'لا مهل دون وثيقة');
});
t('ما بعد الاستلام: كشف الإكمال والاستلام النهائي وإعادة الضمان', () => {
  const c = base({ sbd: 'works_public', status: 'prelim', prelimDate: '2026-06-01', maintenanceMonths: 12 });
  const L = C.contractDeadlines(c, null, '2026-06-10').filter(d => d.kind === 'sbd'), by = k => L.find(d => d.sbdKey === k);
  assert.strictEqual(by('complStmt').due, '2026-08-24');   // 84 يوماً
  assert.strictEqual(by('perfCert').due, '2027-06-29');    // 28 يوماً بعد نهاية الصيانة
  const f = base({ sbd: 'works_public', status: 'final', prelimDate: '2026-06-01', finalDate: '2027-06-20' });
  const F = C.contractDeadlines(f, null, '2027-06-21').filter(d => d.kind === 'sbd');
  assert.strictEqual(F.find(d => d.sbdKey === 'perfReturn').due, '2027-07-18');
  assert.strictEqual(F.find(d => d.sbdKey === 'ret2').due, '2027-07-11');
});
t('السلع والخدمات: الدفعة المقدمة 30 يوماً من التوقيع، والمباشرة بالخدمة 30 يوماً', () => {
  const g = base({ type: 'supply', sbd: 'goods' }), G = C.contractDeadlines(g, null, '2026-03-20').filter(d => d.kind === 'sbd');
  assert.strictEqual(G.find(d => d.sbdKey === 'advance').due, '2026-04-14');
  const s = base({ type: 'services', sbd: 'services', startDate: '' }), SV = C.contractDeadlines(s, null, '2026-03-20').filter(d => d.kind === 'sbd');
  assert.strictEqual(SV.find(d => d.sbdKey === 'commence').due, '2026-04-14');
});
t('نفاذ الضمانات حسب الوثيقة: حسن الأداء حتى شهادة الأداء، وضمان العطاء +28 يوماً', () => {
  const c = base({ sbd: 'works_small', duration: 100, startDate: '2026-03-20' }), plain = base({ conditions: 'civil', duration: 100 });
  const P = C.perfRequiredExpiry(c), Q = C.perfRequiredExpiry(plain);
  assert.strictEqual(C.diffDays(Q.date, P.date), 28); assert.ok(P.how.includes('الوثيقة القياسية'));
  const tn = Object.assign(C.newTender(), { sbd: 'works_small', tender: { closeDate: '2026-04-01', validityDays: 90 } });
  const I = C.tenderInfo(tn); assert.strictEqual(I.validityEnd, '2026-06-30'); assert.strictEqual(I.bondEnd, '2026-07-28');
  const iss = C.bidBondIssues(tn, { bondExpiry: '2026-07-01' }); assert.ok(iss.some(x => x.includes('28 يوماً بعد نفاذية العطاء')));
  assert.strictEqual(C.bidBondIssues(tn, { bondExpiry: '2026-07-28' }).length, 0);
});
t('التعارض: التعليمات مقدمة (التوقيع، الصرف، القبول النهائي، النزاعات)، والأحكام تذكر الوثيقة', () => {
  const c = base({ sbd: 'works_small' }), X = Sbd.conflicts(c, C.RULES_DEFAULT, '2025');
  assert.ok(X.find(x => x.t === 'مهلة توقيع العقد').ins.includes('30'));
  assert.ok(X.find(x => x.t === 'صرف السلف المرحلية').ins.includes('40 يوم عمل'));
  assert.ok(X.some(x => x.t === 'فض النزاعات' && x.ref.includes('5838')));
  const F = C.legalFacts(c, null, '2026-03-25').filter(f => f.topic === 'sbd');
  assert.ok(F[0].t.includes('الأشغال الصغيرة') && F[0].x.includes('أولوية وثائق العقد') && F[0].x.includes('تُقدَّم التعليمات'));
  assert.ok(F.some(f => f.t.includes('ما تقدّمه التعليمات')));
  const none = C.legalFacts(base({ conditions: '' }), null, '2026-03-25').find(f => f.topic === 'sbd');
  assert.strictEqual(none.lv, 'warn'); assert.ok(none.x.includes('الأشغال الصغيرة'));
});
t('تقييم المستشارين: أقل سعر 100 درجة مالية، والمجموع الموزون، واستبعاد من لم يتأهل فنياً', () => {
  const R = Sbd.qcbs([{ name: 'أ', tech: 85, price: 100 }, { name: 'ب', tech: 90, price: 125 }, { name: 'ج', tech: 60, price: 50 }], 80, 20, 70);
  assert.strictEqual(R.low, 100);
  assert.strictEqual(R.rows[0].fin, 100); assert.strictEqual(R.rows[1].fin, 80);
  assert.strictEqual(R.rows[0].total, 88); assert.strictEqual(R.rows[1].total, 88);
  assert.ok(!R.rows[2].pass && R.rows[2].total === 0);
});
t('ملء نماذج الوثيقة من بيانات العقد', () => {
  const c = base({ sbd: 'works_small', contractor: 'شركة (مثال)', award: { notifyDate: '2026-03-01', tenderNo: '41/2026' } });
  const f = Std.DOCS.works_small.forms.find(x => /اتفاقية العقد/.test(x.name));
  const R = Sbd.fillText(f.text, c, { today: '2026/03/25', tenderNo: '41/2026' });
  assert.ok(R.filled >= 3, 'ملأ ' + R.filled);
  assert.ok(R.text.includes('تأهيل طريق (مثال)') && R.text.includes('محافظة الأنبار'));
  assert.ok(!/ادخل اسم جهة التعاقد/.test(R.text));
});
t('النموذج في المخاطبات: الترويسة إلى حقول الكتاب، والمتن دون تكرار', () => {
  const c = base({ sbd: 'works_small' }), f = Std.DOCS.works_small.forms.find(x => /إشعار/.test(x.name));
  const L = Sbd.asLetter(Sbd.fillText(f.text, c, { today: '2026/03/25' }).text, f.name);
  assert.strictEqual(L.subject, 'أحالة اشغال تأهيل طريق (مثال)');
  assert.strictEqual(L.to, '');
  assert.ok(L.body.startsWith('يسرنا ان نعلمكم'), L.body.slice(0, 40));
});
t('بقية النماذج «نموذج وثيقة» بترويسة القسم: العنوان من اسم النموذج والمتن دون تكراره', () => {
  assert.ok(Sbd.isLetterForm('إشعار بالإحالة') && Sbd.isLetterForm('نموذج الاعلان / كتاب الدعوة') && Sbd.isLetterForm('نموذج خطاب الأحالة'));
  assert.ok(!Sbd.isLetterForm('العقد (اتفاقية العقد)') && !Sbd.isLetterForm('2. ضمان حسن الاداء'));
  const g = Std.DOCS.goods.forms.find(x => /صيغة العقد/.test(x.name)), D = Sbd.asDocForm(g.text, g.name);
  assert.strictEqual(D.title, 'صيغة العقد');
  assert.ok(!/^(نموذج استرشادي|1\. صيغة العقد)/.test(D.body), D.body.slice(0, 40));
  const w = Std.DOCS.works_small.forms.find(x => /اتفاقية العقد/.test(x.name)), W = Sbd.asDocForm(w.text, w.name);
  assert.strictEqual(W.title, 'العقد (اتفاقية العقد)'); assert.ok(!/^العقد\n/.test(W.body));
});
t('نماذج الضمانات: لا يُكتب مبلغ العقد في موضع مبلغ الضمان، ولا تبقى أقواس المصدر', () => {
  const c = base({ sbd: 'goods', amount: 900000000 }), f = Std.DOCS.goods.forms.find(x => /ضمان حسن/.test(x.name));
  const D = Sbd.asDocForm(Sbd.fillText(f.text, c, { form: f.name }).text, f.name);
  assert.ok(!D.body.includes('900,000,000'), 'مبلغ العقد في الضمان');
  assert.ok(!/^\s*[\[\]]/m.test(D.body) && !/يملأ المصرف/.test(D.body));
});
console.log('\nsbd: ' + n + ' passed');
