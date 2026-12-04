'use strict';
// اختبار التخزين: الحفظ الذري، الرجوع إلى .bak عند التلف، سجل التدقيق، النسخ اليومية
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const createStore = require('../store.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-store-'));
const s = createStore(dir);

let L = s.load(); assert.deepStrictEqual(L.data.records, []); assert.strictEqual(L.settings, null);
s.saveData({ records: [{ id: 'a', updated: 1, title: 'عقد' }], parties: [] });
s.saveData({ records: [{ id: 'a', updated: 2, title: 'عقد ٢' }], parties: [] });
assert.strictEqual(s.load().data.records[0].title, 'عقد ٢');
assert.throws(() => s.saveData({ records: [{ id: 'x' }, { id: 'x' }], parties: [] }));
fs.writeFileSync(s.file('Contracts-Data.json'), '{تالف');
L = s.load(); assert.ok(L.recovered); assert.strictEqual(L.data.records[0].title, 'عقد');
s.saveSettings({ weekend: [5, 6] }); assert.deepStrictEqual(s.load().settings.weekend, [5, 6]);
s.audit({ user: 'u', action: 'حفظ' }); s.audit({ user: 'u', action: 'حذف' });
assert.strictEqual(s.readAudit()[0].action, 'حذف');
s.saveData({ records: [{ id: 'a', updated: 3 }], parties: [] });
assert.ok(s.backup('2026-12-04') >= 1);
for (let i = 1; i <= 35; i++) fs.writeFileSync(path.join(dir, 'backups', 'Contracts-Data_2025-01-' + String(i).padStart(2, '0') + '.json'), '{}');
s.backup('2026-12-04');
const left = fs.readdirSync(path.join(dir, 'backups')).filter(x => x.startsWith('Contracts-Data_'));
assert.strictEqual(left.length, 30); assert.ok(left.includes('Contracts-Data_2026-12-04.json'));
fs.rmSync(dir, { recursive: true, force: true });
console.log('✓ التخزين: الحفظ الذري والاسترجاع والتدقيق والنسخ اليومية');
