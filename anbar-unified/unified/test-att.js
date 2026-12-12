'use strict';
/* اختبار منطق الحضور والدوام (attendance.js): المدير ← حسابات اللجان، اللجنة ← المنتسبون والحضور والطلبات، المدير ← القرار، ودمج يوم اللجنة من حاسبتين */
const assert = require('assert');
const A = require('./attendance');
const mem = () => { let t = null; return { read: () => t, write: x => { t = x; }, get: () => t }; };
const m1 = mem(), st = A.createStore(m1);
const L = st.list(); assert.strictEqual(L.length, 17); assert.ok(L.some(c => c.name === 'لجنة متابعة حديثة')); assert.ok(L.every(c => /^c\d\d$/.test(c.id)), 'fixed ids');
const m2 = mem(), st2 = A.createStore(m2); assert.deepStrictEqual(st2.list().map(c => c.id), L.map(c => c.id), 'same default ids on every PC');
const id = L[0].id;
assert.ok(st.setCom(id, { user: 'ab', pw: '123456' }).error); assert.ok(st.setCom(id, { user: 'hadith1', pw: '123' }).error);
assert.ok(st.setCom(id, { user: 'hadith1', pw: 'secret1' }).ok); assert.ok(st.setCom(L[1].id, { user: 'HADITH1', pw: 'secret2' }).error, 'dup user');
assert.ok(!m1.get().includes('secret1'), 'no clear password');
assert.strictEqual(st.login('hadith1', 'bad'), null); assert.strictEqual(st.login('HADITH1', 'secret1'), id);
st.setStaff(id, [{ id: 'e1', name: 'منتسب أ', title: 'مهندس' }, { id: 'e2', name: 'منتسب ب' }, { id: 'e3', name: 'منتسب ج' }, { name: '' }]);
assert.strictEqual(st.one(id).staff.length, 3);
const D0 = '2026-12-10';
assert.ok(st.setDay(id, D0, { e1: 'p', e2: 'a' }).ok);
assert.ok(st.request(id, { type: 'd', emp: 'e3', from: D0 }).error, 'duty needs reason');
const rq = st.request(id, { type: 'd', emp: 'e3', from: D0, reason: 'كشف موقعي', place: 'حديثة' }); assert.ok(rq.ok);
const lv = st.request(id, { type: 'l', emp: 'e2', from: '2026-12-11', to: '2026-12-13', kind: 'اعتيادية' }); assert.ok(lv.ok);
let c = st.one(id); assert.strictEqual(c.days['2026-12-12'].e2.s, 'l'); assert.strictEqual(c.days[D0].e3.s, 'd');
st.setDay(id, '2026-12-12', { e2: 'p' }); assert.strictEqual(st.one(id).days['2026-12-12'].e2.s, 'l', 'request day not overwritten');
assert.ok(st.decide(id, rq.id, true, 'موافق', 'مدير القسم').ok); assert.ok(st.decide(id, lv.id, false, 'لا', 'مدير القسم').ok);
c = st.one(id); assert.strictEqual(c.dec[rq.id].ok, true); assert.strictEqual(c.dec[lv.id].ok, false);
assert.ok(st.cancel(id, rq.id).error, 'decided request cannot be cancelled');
const r3 = st.request(id, { type: 'l', emp: 'e1', from: '2026-12-20', to: '2026-12-21' }); assert.ok(st.cancel(id, r3.id).ok);
c = st.one(id); assert.ok(!c.days['2026-12-20'] || !c.days['2026-12-20'].e1, 'cancelled leave clears days'); assert.ok(c.reqs[r3.id].del);
// دمج يوم من حاسبتين للجنة نفسها (كل حاسبة سجّلت منتسباً مختلفاً)
const a = { id: 'day:c01:' + D0, t: 'day', m: { e1: { s: 'p', at: 100 }, e2: { s: 'a', at: 100 } }, updated: 100 };
const b = { id: 'day:c01:' + D0, t: 'day', m: { e2: { s: 'p', at: 200 }, e3: { s: 'p', at: 150 } }, updated: 200 };
const m = A.mergeDay(a, b); assert.deepStrictEqual(Object.keys(m.m).sort(), ['e1', 'e2', 'e3']); assert.strictEqual(m.m.e2.s, 'p'); assert.ok(m.updated > 200, 'merged copy goes back to the other PC');
assert.strictEqual(A.mergeDay(m, b), null, 'nothing new → no change');
// واجب مسبق متعدد الأيام + حساب التقرير الأسبوعي/الشهري (app/atrep.js)
{
  const dm = st.request(id, { type: 'd', emp: 'e1', from: '2026-12-14', to: '2026-12-15', reason: 'إشراف على فحص', place: 'الرمادي' }); assert.ok(dm.ok);
  let c2 = st.one(id); assert.ok(c2.days['2026-12-14'].e1.s === 'd' && c2.days['2026-12-15'].e1.s === 'd' && c2.days['2026-12-14'].e1.rq === dm.id, 'multi-day duty marks each day');
  st.decide(id, dm.id, true, '', 'مدير');
  global.window = {}; global.document = { createElement: () => ({}), head: { appendChild() {} } }; require('./app/atrep.js'); const R = global.window.AtRep;
  c2 = st.one(id);
  assert.ok(/معتمد/.test(R.status(c2, '2026-12-14', 'e1').label), 'approved duty labelled on the day');
  assert.deepStrictEqual(R.period('w', '2026-12-16'), { from: '2026-12-12', to: '2026-12-18', label: R.period('w', '2026-12-16').label }, 'week Sat..Fri');
  const pm = R.period('m', '2026-02-10'); assert.ok(pm.from === '2026-02-01' && pm.to === '2026-02-28', 'month bounds');
  const k = R.empStats(c2, 'e1', '2026-12-01', '2026-12-31'); assert.strictEqual(k.d, 2, 'two approved duty days'); assert.strictEqual(k.p, 1); assert.strictEqual(Object.keys(k.rq).length, 1);
  const k2 = R.empStats(c2, 'e2', '2026-12-01', '2026-12-31'); assert.ok(k2.ln === 3 && k2.l === 0 && k2.a === 1, 'rejected leave shown apart, not counted as leave');
  const late = Object.assign({}, c2.reqs[dm.id], { at: Date.parse('2026-12-14T09:00:00') }); assert.ok(R.late(late), 'same-day duty request = not in advance');
  const early = Object.assign({}, c2.reqs[dm.id], { at: Date.parse('2026-12-13T09:00:00') }); assert.ok(!R.late(early), 'day-before request = in advance');
  const h = R.periodTable([c2], '2026-12-01', '2026-12-31'); assert.ok(/إشراف على فحص/.test(h) && /الرمادي/.test(h) && /منتسب أ/.test(h), 'report lists duty details');
  delete global.window; delete global.document;
}
// حذف لجنة
assert.ok(st.setCom(id, { del: true }).ok); assert.ok(!st.list().some(x => x.id === id)); assert.strictEqual(st.login('hadith1', 'secret1'), null);
console.log('test-att: OK');
