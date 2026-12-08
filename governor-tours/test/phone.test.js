'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { normalizeIraqPhone, displayPhone } = require('../lib/phone');

test('توحيد أرقام الهواتف العراقية', () => {
  assert.strictEqual(normalizeIraqPhone('7814894116'), '9647814894116');
  assert.strictEqual(normalizeIraqPhone('07814894116'), '9647814894116');
  assert.strictEqual(normalizeIraqPhone('+964 781 489 4116'), '9647814894116');
  assert.strictEqual(normalizeIraqPhone('009647814894116'), '9647814894116');
  assert.strictEqual(normalizeIraqPhone('٠٧٨١٤٨٩٤١١٦'), '9647814894116');
  assert.strictEqual(normalizeIraqPhone('123'), '');
  assert.strictEqual(normalizeIraqPhone(''), '');
  assert.strictEqual(displayPhone('7814894116'), '07814894116');
  assert.strictEqual(displayPhone(7740751908), '07740751908');
});
