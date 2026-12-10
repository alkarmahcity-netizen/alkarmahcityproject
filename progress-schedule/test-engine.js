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
  ], stops: [{ from: '2026-01-10', to: '2026-01-19', shift: true }] };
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
  ], stops: [{ from: '2026-01-10', to: '2026-01-19', shift: false }] };
  const r = S.compute(p);
  assert.strictEqual(S.fmtDate(r.rows[0].start), '11/02/2026');
  assert.strictEqual(S.fmtDate(r.rows[1].start), '22/01/2026');
  const a = r.rows[2];
  assert.strictEqual(S.fmtDate(a.end), '24/01/2026');   // 5 أيام قبل التوقف + 5 بعده
  assert.deepStrictEqual(S.segments(a.start, a.end, r.stops.merged).map(x => x.map(S.fmtDate)), [['05/01/2026', '09/01/2026'], ['20/01/2026', '24/01/2026']]);
});

t('توقفات متداخلة تُدمج ولا تُحسب مرتين', () => {
  const st = S.normStops([{ from: '2026-01-10', to: '2026-01-20' }, { from: '2026-01-15', to: '2026-01-25' }]);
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
console.log(`\n${n} اختبارات ناجحة`);
