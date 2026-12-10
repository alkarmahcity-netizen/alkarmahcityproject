// اختبارات محرك الحساب: node test-engine.js
'use strict';
const assert = require('assert');
const S = require('./app/schedule.js');
const fs = require('fs');
const karma = JSON.parse(fs.readFileSync(__dirname + '/samples/karma-landscape.psj', 'utf8'));
const clone = o => JSON.parse(JSON.stringify(o));
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✔', name); };

t('مثال الكرمة يطابق الجدول الأصلي (PDF)', () => {
  const r = S.compute(karma);
  assert.strictEqual(r.sumItems, 5438265000);
  assert.strictEqual(r.contract.formula, '360 + 43 (أ.ت 1) + 85 (أ.ت 2) = 488 يوماً');
  assert.strictEqual(S.fmtDate(r.contract.end), '15/12/2026');
  assert.strictEqual(S.fmtDate(r.contract.endOrig), '09/08/2026');
  assert.strictEqual(r.plannedStatus.toFixed(1), '81.1');
  const want = '0.1 1.7 4.4 4.1 5.7 6.3 6.1 9.7 8.9 5.8 1.2 0.5 0.0 1.5 20.9 21.9 1.1';
  assert.strictEqual(r.months.map(m => m.pct.toFixed(1)).join(' '), want);
  const g = r.rows.filter(x => x.group).map(x => [x.code, (x.weight * 100).toFixed(2), S.fmtDate(x.start), S.fmtDate(x.end), x.dur].join('|'));
  assert.deepStrictEqual(g.slice(0, 3), ['1|0.00|14/08/2025|12/09/2025|30', '2|12.23|29/08/2025|10/01/2026|135', '3|1.17|13/09/2025|01/12/2025|80']);
  assert.strictEqual(g[5], '6|3.91|21/01/2026|01/12/2026|315');
});

t('التوقف القاطع: تمدد الفقرة العابرة وترحيل اللاحقة', () => {
  const p = { startDate: '2026-01-01', duration: 100, tasks: [
    { level: 0, name: 'g' },
    { level: 1, name: 'a', start: '2026-01-01', dur: 20, amount: 100 },   // تعبر التوقف
    { level: 1, name: 'b', start: '2026-02-01', dur: 10, amount: 100 },   // بعد التوقف
    { level: 1, name: 'c', start: '2026-01-12', dur: 5, amount: 0 }       // تبدأ داخل التوقف
  ], stops: [{ from: '2026-01-10', to: '2026-01-19', shift: true, reason: 'x' }] };
  const r = S.compute(p);
  const [_, a, b, c] = r.rows;
  assert.strictEqual(S.fmtDate(a.end), '30/01/2026');       // 20 يوم عمل + 10 توقف
  assert.strictEqual(a.stretched, 10);
  assert.strictEqual(S.fmtDate(b.start), '11/02/2026');     // رُحّلت 10 أيام
  assert.ok(b.shifted);
  assert.strictEqual(S.fmtDate(c.start), '22/01/2026');     // 12/1 + 10 = 22/1
  assert.strictEqual(r.contract.stopDays, 10);
  assert.strictEqual(r.contract.formula, '100 + 10 (توقف) = 110 يوماً');
  assert.strictEqual(S.fmtDate(r.contract.end), '21/04/2026');
  // لا تقدم أثناء التوقف
  assert.strictEqual(r.plannedAt(S.toDay('2026-01-09')).toFixed(4), r.plannedAt(S.toDay('2026-01-19')).toFixed(4));
  assert.strictEqual(r.plannedAt(S.toDay('2026-02-20')).toFixed(1), '100.0');
});

t('التوقف قاطع دائماً ويُزحف ما بعده (حتى لو حمل الملف علامة قديمة shift:false)، والشريط مقطوع', () => {
  const p = { startDate: '2026-01-01', duration: 100, tasks: [
    { level: 0, name: 'b', start: '2026-02-01', dur: 10, amount: 1 },
    { level: 0, name: 'c', start: '2026-01-12', dur: 5, amount: 1 },
    { level: 0, name: 'a', start: '2026-01-05', dur: 10, amount: 1 }
  ], stops: [{ from: '2026-01-10', to: '2026-01-19', shift: false, reason: 'x' }] };
  const r = S.compute(p);
  assert.strictEqual(S.fmtDate(r.rows[0].start), '11/02/2026');
  assert.strictEqual(S.fmtDate(r.rows[1].start), '22/01/2026');
  const a = r.rows[2];
  assert.strictEqual(S.fmtDate(a.end), '24/01/2026');   // 5 أيام قبل التوقف + 5 بعده
  assert.deepStrictEqual(S.segments(a.start, a.end, r.stops.merged).map(x => x.map(S.fmtDate)), [['05/01/2026', '09/01/2026'], ['20/01/2026', '24/01/2026']]);
});

t('توقفات متداخلة تُدمج ولا تُحسب مرتين', () => {
  const st = S.normStops([{ from: '2026-01-10', to: '2026-01-20', reason: 'a' }, { from: '2026-01-15', to: '2026-01-25', reason: 'b' }]);
  assert.strictEqual(st.merged.length, 1);
  assert.strictEqual(S.workDays(S.toDay('2026-01-01'), S.toDay('2026-01-31'), st.merged), 31 - 16);
});

t('المدد الإضافية تغيّر الانتهاء والصيغة، ويوم المباشرة ضمن المدة اختياري', () => {
  const p = clone(karma); p.countStartDay = true;
  assert.strictEqual(S.fmtDate(S.compute(p).contract.end), '14/12/2026');
  p.extensions.push({ label: 'م.إ 1', days: 30 });
  const r = S.compute(p);
  assert.ok(r.contract.formula.endsWith('+ 30 (م.إ 1) = 518 يوماً'));
});

t('الترقيم الآلي للمستويات', () => {
  const s = S.structure([{ level: 0 }, { level: 1 }, { level: 2 }, { level: 2 }, { level: 1 }, { level: 0 }, { level: 3 }]);
  assert.deepStrictEqual(s.map(x => x.code), ['1', '1.1', '1.1.1', '1.1.2', '1.2', '2', '2.1']);
});

t('أساس الأوزان مبلغ العقد', () => {
  const p = clone(karma); p.weightBase = 'contract';
  const r = S.compute(p);
  assert.ok(Math.abs(r.totalWeight - 5438265000 / 5335585000) < 1e-9);
  assert.ok(r.warnings.some(w => /مجموع أوزان/.test(w.msg)));
});
t('ربط الفقرات FS/SS/FF/SF مع التأخير والمسار الحرج', () => {
  const p = { startDate: '2026-01-01', duration: 100, tasks: [
    { id: 1, level: 0, name: 'A', start: '2026-01-01', dur: 10, amount: 1 },
    { id: 2, level: 0, name: 'B', start: '2020-01-01', dur: 5, amount: 1, preds: [{ id: 1, type: 'FS', lag: 0 }] },
    { id: 3, level: 0, name: 'C', start: '2026-01-01', dur: 4, amount: 1, preds: [{ id: 1, type: 'SS', lag: 3 }] },
    { id: 4, level: 0, name: 'D', start: '2026-01-01', dur: 6, amount: 1, preds: [{ id: 2, type: 'FF', lag: 2 }] },
    { id: 5, level: 0, name: 'E', start: '2026-01-01', dur: 3, amount: 1, preds: [{ id: 1, type: 'FS', lag: -2 }, { id: 3, type: 'FS', lag: 0 }] },
    { id: 6, level: 0, name: 'M', start: '2026-01-01', dur: 0, preds: [{ id: 4, type: 'FS' }] }
  ] };
  const r = S.compute(p); const f = i => [S.fmtDate(r.rows[i].start), S.fmtDate(r.rows[i].end)].join('-');
  assert.strictEqual(f(1), '11/01/2026-15/01/2026');      // FS: بعد نهاية A
  assert.strictEqual(f(2), '04/01/2026-07/01/2026');      // SS+3
  assert.strictEqual(f(3), '12/01/2026-17/01/2026');      // FF+2: تنتهي بعد نهاية B بيومين
  assert.strictEqual(f(4), '09/01/2026-11/01/2026');      // الأكبر بين (A FS-2) و (C FS)
  assert.strictEqual(f(5), '18/01/2026-18/01/2026');      // حدث رئيسي بعد D
  assert.ok(r.rows[1].driven && !r.rows[0].driven);
  assert.deepStrictEqual(r.rows.map(x => x.critical), [true, true, false, true, false, true]);
  assert.strictEqual(r.rows[2].float, 8);   // E بلا لاحقة فتنزاح حتى نهاية المشروع
});

t('الربط مع التوقف: العلاقة بأيام العمل والتوقف يقطع', () => {
  const p = { startDate: '2026-01-01', duration: 100, tasks: [
    { id: 1, level: 0, name: 'A', start: '2026-01-01', dur: 10, amount: 1 },
    { id: 2, level: 0, name: 'B', dur: 5, amount: 1, preds: [{ id: 1, type: 'FS', lag: 2 }] }
  ], stops: [{ from: '2026-01-05', to: '2026-01-14', reason: 'x' }] };
  const r = S.compute(p);
  assert.strictEqual(S.fmtDate(r.rows[0].end), '20/01/2026');
  assert.strictEqual(S.fmtDate(r.rows[1].start), '23/01/2026');
});

t('الحلقة الدائرية لا توقف البرنامج وتظهر تنبيهاً', () => {
  const p = { tasks: [
    { id: 1, level: 0, name: 'A', start: '2026-01-01', dur: 3, preds: [{ id: 2 }] },
    { id: 2, level: 0, name: 'B', start: '2026-01-01', dur: 3, preds: [{ id: 1 }] }] };
  const r = S.compute(p);
  assert.ok(r.warnings.some(w => /حلقة/.test(w.msg)));
  assert.ok(r.rows.every(x => x.start != null));
});

t('كتابة وقراءة نص الفقرات السابقة', () => {
  const ids = { '2.1': 7, '3.2': 9, '4': 11 };
  const r = S.parsePreds('2.1، 3.2ss+5 ; 4FF-3, 9.9, ٢.١', c => ids[c] ?? null);
  assert.deepStrictEqual(r.preds, [{ id: 7, type: 'FS', lag: 0 }, { id: 9, type: 'SS', lag: 5 }, { id: 11, type: 'FF', lag: -3 }]);
  assert.deepStrictEqual(r.bad, ['9.9']);
  const codes = { 7: '2.1', 9: '3.2', 11: '4' };
  assert.strictEqual(S.formatPreds(r.preds, id => codes[id]), '2.1، 3.2SS+5، 4FF-3');
});
t('تقسيم الزمن بالأيام والأسابيع والأشهر والأرباع', () => {
  const a = S.toDay('2025-08-14'), b = S.toDay('2025-09-10');
  const w = S.periods(a, b, 'week');
  assert.strictEqual(S.fmtDate(w[0].start), '09/08/2025');           // السبت
  assert.ok(w.every(p => p.days === 7));
  assert.strictEqual(S.periods(a, b, 'day').length, 28);
  assert.deepStrictEqual(S.periods(a, b, 'month').map(p => p.label), ['آب', 'أيلول']);
  assert.deepStrictEqual(S.periods(S.toDay('2025-08-14'), S.toDay('2026-02-01'), 'quarter').map(p => p.label + ' ' + p.top), ['ربع 3 2025', 'ربع 4 2025', 'ربع 1 2026']);
  // مجموع النسب الأسبوعية = النسب الشهرية
  const r = S.compute(karma);
  const ws = r.periods(r.projStart, r.projEnd, 'week');
  assert.strictEqual(ws[ws.length - 1].cum.toFixed(3), '100.000');
  assert.strictEqual(ws.reduce((x, p) => x + p.pct, 0).toFixed(3), '100.000');
  const ms = r.periods(r.projStart, r.projEnd, 'month');
  assert.deepStrictEqual(ms.map(m => m.pct.toFixed(1)), r.months.map(m => m.pct.toFixed(1)));
});
t('قيود التواريخ: لا تبدأ قبل / لا تنتهي قبل / تبدأ في / تنتهي في / لا تبدأ بعد / لا تنتهي بعد', () => {
  const base = () => ({ startDate: '2026-01-01', duration: 100, tasks: [
    { id: 1, level: 0, name: 'A', start: '2026-01-01', dur: 10, amount: 1 },
    { id: 2, level: 0, name: 'B', start: '2026-01-01', dur: 5, amount: 1, preds: [{ id: 1 }] },
    { id: 3, level: 0, name: 'C', start: '2026-01-01', dur: 30, amount: 1 }
  ] });
  const run = (i, cons, extra) => { const p = base(); p.tasks[i].cons = cons; Object.assign(p, extra || {}); return S.compute(p); };
  const f = (r, i) => S.fmtDate(r.rows[i].start) + '-' + S.fmtDate(r.rows[i].end);
  // لا تبدأ قبل: تؤخر الفقرة المرتبطة ولا تقدّمها
  assert.strictEqual(f(run(1, { type: 'SNET', date: '2026-01-20' }), 1), '20/01/2026-24/01/2026');
  assert.strictEqual(f(run(1, { type: 'SNET', date: '2026-01-05' }), 1), '11/01/2026-15/01/2026');
  // غير مرتبطة: التاريخ المدخل أقدم من القيد ← تُدفع للقيد
  assert.strictEqual(f(run(0, { type: 'SNET', date: '2026-02-01' }), 0), '01/02/2026-10/02/2026');
  assert.strictEqual(f(run(1, { type: 'FNET', date: '2026-01-31' }), 1), '27/01/2026-31/01/2026');
  assert.strictEqual(f(run(1, { type: 'MSO', date: '2026-01-08' }), 1), '08/01/2026-12/01/2026');   // تبدأ في: تتجاوز العلاقة
  assert.strictEqual(f(run(1, { type: 'MFO', date: '2026-02-10' }), 1), '06/02/2026-10/02/2026');
  // لا تنتهي بعد: لا تحرك الفقرة، وتُنقص الفائض (سالب عند المخالفة)
  const r1 = run(1, { type: 'FNLT', date: '2026-01-13' });
  assert.strictEqual(f(r1, 1), '11/01/2026-15/01/2026');
  assert.ok(r1.rows[1].consBroken && r1.rows[1].float === -2 && r1.rows[0].float === -2);
  assert.ok(r1.warnings.some(w => /لا يمكن الوفاء/.test(w.msg)));
  const r2 = run(1, { type: 'SNLT', date: '2026-01-25' });
  assert.ok(!r2.rows[1].consBroken && r2.rows[1].float === 14);   // آخر بداية 25/1 مقابل 11/1
  // قيد داخل فترة توقف: البداية لأول يوم عمل بعدها
  const p = base(); p.tasks[2].cons = { type: 'SNET', date: '2026-03-05' }; p.stops = [{ from: '2026-03-01', to: '2026-03-10', reason: 'x' }];
  assert.strictEqual(S.fmtDate(S.compute(p).rows[2].start), '11/03/2026');
});

t('الفائض حتى انتهاء العقد', () => {
  const p = { startDate: '2026-01-01', duration: 20, floatTo: 'contract', tasks: [
    { id: 1, level: 0, name: 'A', start: '2026-01-01', dur: 10, amount: 1 },
    { id: 2, level: 0, name: 'B', start: '2026-01-01', dur: 15, amount: 1, preds: [{ id: 1 }] }] };
  const r = S.compute(p);   // انتهاء العقد 21/01، والفقرة B تنتهي 25/01
  assert.strictEqual(r.rows[1].float, -4);
  p.floatTo = 'project'; assert.strictEqual(S.compute(p).rows[1].float, 0);
});

t('كتابة وقراءة نص القيد', () => {
  assert.deepStrictEqual(S.parseCons('لا تبدأ قبل 01/03/2026'), { type: 'SNET', date: '2026-03-01' });
  assert.deepStrictEqual(S.parseCons('لا تنتهي بعد 2026-12-15'), { type: 'FNLT', date: '2026-12-15' });
  assert.deepStrictEqual(S.parseCons('mso 5/1/2026'), { type: 'MSO', date: '2026-01-05' });
  assert.strictEqual(S.parseCons(''), null);
  assert.strictEqual(S.parseCons('قبل 01/03/2026'), undefined);
  assert.strictEqual(S.consText({ type: 'MFO', date: '2026-02-10' }), 'تنتهي في 10/02/2026');
});
t('التوقف بلا سبب لا يُعتمد ويظهر تنبيه', () => {
  const p = { startDate: '2026-01-01', duration: 100, tasks: [{ id: 1, level: 0, name: 'A', start: '2026-01-01', dur: 20, amount: 1 }],
    stops: [{ from: '2026-01-05', to: '2026-01-09', reason: '  ' }] };
  let r = S.compute(p);
  assert.strictEqual(S.fmtDate(r.rows[0].end), '20/01/2026');
  assert.strictEqual(r.contract.stopDays, 0);
  assert.ok(r.warnings.some(w => w.stop === 0 && /اذكر سبب التوقف/.test(w.msg)));
  p.stops[0].reason = 'عدم توفر التخصيص';
  r = S.compute(p);
  assert.strictEqual(S.fmtDate(r.rows[0].end), '25/01/2026');
  assert.ok(!r.warnings.some(w => w.stop != null));
});

t('تقويم العمل: أيام الأسبوع والعطل تُستبعد من مدد الفقرات ولا تغيّر مدة العقد', () => {
  // الجمعة عطلة (العراق)، وعطلة رسمية 6/1/2026
  const cal = { on: true, work: [1, 1, 1, 1, 1, 0, 1], holidays: [{ date: '2026-01-06', name: 'عيد الجيش' }] };
  const p = { startDate: '2026-01-01', duration: 100, calendar: cal, tasks: [
    { id: 1, level: 0, name: 'A', start: '2026-01-01', dur: 10, amount: 1 },          // الخميس 1/1
    { id: 2, level: 0, name: 'B', start: '2026-01-01', dur: 3, amount: 1, preds: [{ id: 1 }] },
    { id: 3, level: 0, name: 'C', start: '2026-01-02', dur: 1, amount: 1 }] };        // الجمعة ← السبت
  const r = S.compute(p);
  // 10 أيام عمل: 1،3،4،5،7،8،10،11،12،13 (تُستبعد الجمعتان 2 و9 والعطلة 6)
  assert.strictEqual(S.fmtDate(r.rows[0].end), '13/01/2026');
  assert.strictEqual(r.rows[0].dur, 13); assert.strictEqual(r.rows[0].stretched, 0); assert.strictEqual(r.rows[0].offDays, 3);
  assert.strictEqual(S.fmtDate(r.rows[1].start), '14/01/2026');   // الأربعاء
  assert.strictEqual(S.fmtDate(r.rows[1].end), '17/01/2026');     // يتخطى الجمعة 16
  assert.strictEqual(S.fmtDate(r.rows[2].start), '03/01/2026');
  assert.strictEqual(S.fmtDate(r.contract.end), S.fmtDate(S.toDay('2026-01-01') + 100));
  assert.strictEqual(r.cal.work(S.toDay('2026-01-01'), S.toDay('2026-01-10')), 7);
  // التوزيع على أيام العمل فقط: 13/1 = 100% للفقرة A
  assert.ok(Math.abs(r.plannedAt(S.toDay('2026-01-13')) - 200 / 3) < 1e-9);   // A و C كاملتان
  assert.ok(Math.abs(r.plannedAt(S.toDay('2026-01-02')) - (100 / 3) / 10) < 1e-9);   // الجمعة 2/1: يوم عمل واحد من 10 للفقرة A
  // التقويم المعطّل لا يغيّر شيئاً
  p.calendar.on = false;
  assert.strictEqual(S.fmtDate(S.compute(p).rows[0].end), '10/01/2026');
});
t('فحص التسلسل الذكي: لا ملاحظات على جدول الكرمة السليم، وتنبيه عند تقديم الدفن على الحفريات مع إصلاح', () => {
  const L = require('./app/logic.js');
  assert.deepStrictEqual(L.check(S.compute(karma), karma, 'ar'), []);
  assert.deepStrictEqual(L.catsOf('أنبوب سقي 2 انج بولي اثيلين'), ['irrig']);
  assert.deepStrictEqual(L.catsOf('شجرة البيزيا لبخ ارتفاع 3 م'), ['plant']);
  assert.deepStrictEqual(L.catsOf('Excavation for foundations'), ['exc']);
  const p = clone(karma);
  const i21 = p.tasks.findIndex(t => /^الحفريات/.test(t.name)), i22 = p.tasks.findIndex(t => /^الدفن/.test(t.name));
  p.tasks[i22].start = '2025-08-20';
  let iss = L.check(S.compute(p), p, 'ar');
  assert.strictEqual(iss.length, 1);
  assert.ok(/خطأ تسلسل: الفقرة 2.2 «الدفن.*قبل بدء: الحفريات — الفقرة 2.1 .*، الأنابيب والمجاري — الفقرة 3.1/.test(iss[0].msg), iss[0].msg);
  const i31 = p.tasks.findIndex(t => /^مد أنبوب UPVC/.test(t.name));
  assert.deepStrictEqual(iss[0].fix, { kind: 'link', from: p.tasks[i31].id, to: p.tasks[i22].id, type: 'SS', lag: 15 });
  assert.ok(/Sequence: 2.2 .*before: excavation — 2.1/.test(L.check(S.compute(p), p, 'en')[0].msg));
  // تطبيق الإصلاح يزيل التنبيه
  p.tasks[i22].preds = [{ id: iss[0].fix.from, type: 'SS', lag: 15 }];
  assert.deepStrictEqual(L.check(S.compute(p), p, 'ar'), []);
  // التجاهل
  p.tasks[i22].preds = []; p.ignoreChecks = [iss[0].key];
  assert.deepStrictEqual(L.check(S.compute(p), p, 'ar'), []);
});

t('فحص بنية العلاقات: تأخير سالب وعلاقة زائدة', () => {
  const L = require('./app/logic.js');
  const p = { startDate: '2026-01-01', duration: 100, tasks: [
    { id: 1, level: 0, name: 'A', start: '2026-01-01', dur: 10, amount: 1 },
    { id: 2, level: 0, name: 'B', start: '2026-01-01', dur: 10, amount: 1, preds: [{ id: 1 }] },
    { id: 3, level: 0, name: 'C', start: '2026-01-01', dur: 10, amount: 1, preds: [{ id: 2 }, { id: 1 }] },
    { id: 4, level: 0, name: 'D', start: '2026-01-01', dur: 10, amount: 1, preds: [{ id: 3, type: 'FS', lag: -3 }] }] };
  const iss = L.check(S.compute(p), p, 'ar');
  assert.ok(iss.some(x => x.key === 'redundant:1>3' && x.fix.kind === 'unlink'));
  assert.ok(iss.some(x => x.key === 'lead:3>4' && /تأخير سالب/.test(x.msg)));
});

t('استيراد جدول الكميات: عنوان على سطرين، أبواب، تكملة الوصف، أرقام عربية، تجاهل المجموع والخلاصة', () => {
  const B = require('./app/boq.js');
  const rows = [
    ['جدول الكميات - مشروع اكساء طريق'], [],
    ['ت', 'وصف الفقرة', 'الوحدة', 'الكمية', 'سعر الوحدة', '', 'المبلغ', ''],
    ['', '', '', '', 'رقماً', 'كتابةً', 'دينار', 'فلس'],
    ['1', '2', '3', '4', '5', '6', '7', '8'],
    ['', 'الباب الأول'], ['', 'الأعمال الترابية'],
    ['1', 'حفريات بالتربة لمختلف الأعماق مع نقل النواتج الى المقالع المعتمدة حسب توجيهات المهندس المقيم', 'م3', '1,500', '4000', 'اربعة آلاف', '6000000', ''],
    ['', 'وتشمل الفقرة التسوية والحدل'],
    ['2', 'دفن بالتراب النظيف بطبقات', 'م3', '٢٠٠٠', '٣٫٥', '', ''],
    ['', 'المجموع', '', '', '', '', '13000000'],
    ['', 'الباب الثاني - أعمال الإسفلت'],
    ['3', 'طبقة سب بيس', 'م2', 5000, 8000, '', 40000000],
    ['', 'المنقول', '', '', '', '', 100000000]
  ];
  const r = B.parse([{ name: 'BOQ', rows }, { name: 'الخلاصة', rows: [['ت', 'الوصف', 'المبلغ'], ['1', 'الباب الاول', 13000000]] }]);
  assert.deepStrictEqual(r.items.map(x => [x.level, x.heading ? 'H' : x.unit, x.qty, x.amount]),
    [[0, 'H', undefined, undefined], [1, 'م3', 1500, 6000000], [1, 'م3', 2000, 7000], [0, 'H', undefined, undefined], [1, 'م2', 5000, 40000000]]);
  assert.strictEqual(r.items[0].name, 'الباب الأول — الأعمال الترابية');
  assert.ok(/المقيم وتشمل الفقرة التسوية والحدل$/.test(r.items[1].name));
  assert.deepStrictEqual(r.skipped, ['الخلاصة']);
  assert.strictEqual(r.total, 46007000);
  const en = B.parse([{ name: 'Bill 1', rows: [['Item', 'Description', 'Unit', 'Qty', 'Unit Price', 'Total Price'], ['A', 'General'], ['A.1', 'Mobilization', 'LS', 1, '', 25000], ['A.2', 'Site office', 'month', 12, 1500, ''], ['', 'Sub-total', '', '', '', 43000]] }]);
  assert.deepStrictEqual(en.items.map(x => [x.name, x.amount]), [['General', undefined], ['Mobilization', 25000], ['Site office', 18000]]);
});

t('الجدول السريع الذكي: تسلسل هندسي وعلاقات SS/FF ويُنجز ضمن النسبة المطلوبة من مدة العقد', () => {
  const L = require('./app/logic.js'), A = require('./app/auto.js');
  const p = clone(karma); p.tasks.forEach(x => { delete x.preds; delete x.cons; }); p.stops = []; p.extensions = [];
  for (const [ov, ratio] of [['low', 0.85], ['mid', 0.9], ['high', 1]]) {
    const q = clone(p), r = A.plan(q, S, L, { ratio, overlap: ov }); q.tasks = r.tasks;
    const R = S.compute(q);
    assert.deepStrictEqual(L.check(R, q, 'ar').filter(x => x.sev === 'warn'), [], ov);
    const end = Math.max(...R.leaves.filter(x => !/استلام/.test(x.t.name)).map(x => x.end));
    assert.ok(Math.abs((end - R.contract.start + 1) - Math.round(360 * ratio)) <= 4, ov + ' ' + (end - R.contract.start + 1));
    assert.ok(R.links.some(l => l.type === 'FF') && R.links.some(l => l.type === 'SS'));
  }
  const road = { startDate: '2027-01-01', duration: 200, tasks: ['تخطيط الطريق بالصبغ', 'اسفلت رابط', 'حفريات', 'كربستون', 'طبقة سب بيس', 'دفن', 'تحريك الآليات والمباشرة'].map((n, i) => ({ id: i + 1, level: 0, name: n, amount: [1, 30, 5, 6, 27, 3, 0][i] * 1e6 })) };
  road.tasks = A.plan(road, S, L, {}).tasks;
  const R = S.compute(road), at = n => R.rows.find(x => x.t.name === n);
  const order = ['تحريك الآليات والمباشرة', 'حفريات', 'دفن', 'طبقة سب بيس', 'كربستون', 'اسفلت رابط', 'تخطيط الطريق بالصبغ'].map(n => at(n).start);
  assert.deepStrictEqual(order.slice().sort((a, b) => a - b), order);
  assert.ok(at('دفن').end >= at('حفريات').end && at('اسفلت رابط').end >= at('طبقة سب بيس').end);
});
t('تسليم الموقع للمقاول (site handover) ليس استلام المشروع', () => {
  const L = require('./app/logic.js');
  assert.deepStrictEqual(L.catsOf('Mobilization and site handover'), []);
  assert.deepStrictEqual(L.catsOf('Final handover'), ['handover']);
  const p = { startDate: '2026-02-01', duration: 200, tasks: ['Mobilization and site handover', 'Excavation', 'Backfilling', 'Final handover'].map((n, i) => ({ id: i + 1, level: 0, name: n, amount: [5, 30, 20, 0][i] * 1e6 })) };
  p.tasks = require('./app/auto.js').plan(p, S, L, {}).tasks;
  const R = S.compute(p), at = n => R.rows.find(x => x.t.name === n);
  assert.ok(at('Mobilization and site handover').start <= at('Excavation').start);
  assert.ok(at('Final handover').start >= Math.max(at('Excavation').end, at('Backfilling').end));
});
t('المستخدمون: إنشاء المدير، الدخول، الصلاحيات، تغيير كلمة السر والاسترجاع', () => {
  const os = require('os'), fs = require('fs'), path = require('path');
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-auth-')), 'users.json');
  const { Auth } = require('./auth.js'); let a = Auth(f);
  assert.deepStrictEqual(a.state(), { hasUsers: false, user: null });
  assert.ok(a.setup({ u: 'a b', pass: '1234' }).error);
  assert.ok(a.setup({ u: 'admin', pass: '12' }).error);
  const s1 = a.setup({ u: 'Admin', name: 'مدير', pass: 'secret1' });
  assert.strictEqual(s1.user.role, 'admin'); assert.match(s1.recovery, /^[0-9A-F]{6}-[0-9A-F]{6}-[0-9A-F]{6}$/);
  assert.ok(a.setup({ u: 'x', pass: 'xxxx' }).error);
  const raw = fs.readFileSync(f, 'utf8'); assert.ok(!raw.includes('secret1'));
  assert.ok(a.save({ u: 'ali', name: 'علي', role: 'edit', pass: 'pass1' }).user);
  assert.ok(a.save({ u: 'view1', role: 'view', pass: 'pass2' }).user);
  assert.ok(a.save({ u: 'ALI', role: 'edit', pass: 'pass3' }).error);          // اسم مكرر
  assert.ok(a.save({ orig: 'admin', u: 'admin', role: 'edit' }).error);          // آخر مدير
  assert.ok(a.remove('admin').error);
  assert.strictEqual(a.list().users.length, 3);
  a = Auth(f);                                                                    // تشغيل جديد
  assert.strictEqual(a.state().user, null); assert.ok(a.list().error);
  assert.ok(a.login({ u: 'ali', pass: 'bad' }).error);
  assert.strictEqual(a.login({ u: 'ALI', pass: 'pass1' }).user.name, 'علي');
  assert.ok(a.can('edit') && !a.can('admin')); assert.ok(a.save({ u: 'z', role: 'edit', pass: 'zzzz' }).error);
  assert.ok(a.password({ old: 'x', pass: 'newpass' }).error);
  assert.ok(a.password({ old: 'pass1', pass: 'newpass' }).ok);
  a.logout(); assert.ok(a.login({ u: 'ali', pass: 'pass1' }).error); assert.ok(a.login({ u: 'ali', pass: 'newpass' }).user);
  a.logout(); a.login({ u: 'view1', pass: 'pass2' }); assert.ok(!a.can('edit') && a.can('view'));
  a.logout(); a.login({ u: 'admin', pass: 'secret1' });
  assert.ok(a.save({ orig: 'view1', u: 'view1', role: 'view', active: false }).user);
  a.logout(); assert.match(a.login({ u: 'view1', pass: 'pass2' }).error, /موقوف/);
  for (let i = 0; i < 5; i++) a.login({ u: 'ali', pass: 'wrong' });
  assert.match(a.login({ u: 'ali', pass: 'newpass' }).error, /30/);               // قفل مؤقت بعد 5 محاولات
  assert.ok(a.recover({ code: 'AAAAAA-BBBBBB-CCCCCC', u: 'admin', pass: 'reset1' }).error);
  assert.ok(a.recover({ code: s1.recovery, u: 'ali', pass: 'reset1' }).error);
  const rc = a.recover({ code: s1.recovery.toLowerCase(), u: 'admin', pass: 'reset1' });
  assert.ok(rc.ok && rc.recovery !== s1.recovery);
  assert.ok(a.recover({ code: s1.recovery, u: 'admin', pass: 'again1' }).error);  // الرمز القديم لا يعمل مرة ثانية
  assert.ok(a.login({ u: 'admin', pass: 'reset1' }).user);
});
(async () => {
  // استيراد جدول كميات من Word: جدولان (فاصل صفحة) بعناوين مكررة وخلايا مدمجة ثم سطر مجموع
  const buf = await require('./tools/mk-sample-docx.js')();
  const sh = await require('./docx.js').readDocxTables(buf);
  const r = require('./app/boq.js').parse(sh);
  const it = r.items.filter(x => !x.heading), hd = r.items.filter(x => x.heading);
  assert.strictEqual(sh.length, 1);
  assert.deepStrictEqual(hd.map(x => x.name), ['الباب الأول — الأعمال الترابية', 'الباب الثاني — أعمال الطرق']);
  assert.strictEqual(it.length, 6); assert.strictEqual(r.total, 149e6);
  assert.deepStrictEqual(it.map(x => x.unit), ['م3', 'م3', 'م2', 'م2', 'م.ط', 'م.ط']);
  assert.strictEqual(it[3].qty, 5000); assert.strictEqual(it[3].rate, 12000);
  assert.ok(it.every(x => x.level === 1));
  await assert.rejects(require('./docx.js').readDocxTables(Buffer.from('not a zip')));
  n++; console.log('✔', 'استيراد جدول الكميات من ملف Word');
  console.log(`\n${n} اختبارات ناجحة`);
})().catch(e => { console.error(e); process.exit(1); });
