// توحيد أرقام الهواتف العراقية إلى الصيغة الدولية 9647XXXXXXXXX
// ملف مشترك: يعمل في الخادم (Node) وداخل تطبيق الهاتف (المتصفح)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GT_phone = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

function toLatinDigits(s) {
  return String(s ?? '').replace(/[٠-٩۰-۹]/g, (d) => AR_DIGITS[d]);
}

/**
 * يعيد الرقم بالصيغة الدولية دون + (مثل 9647814894116) أو '' إن لم يكن صالحاً.
 * يقبل: 7814894116 ، 07814894116 ، +9647814894116 ، 009647814894116 ، 0781 489 4116
 */
function normalizeIraqPhone(input) {
  let d = toLatinDigits(input).replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('964')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  // الهواتف المحمولة العراقية: 10 أرقام تبدأ بـ 7
  if (/^7\d{9}$/.test(d)) return '964' + d;
  // رقم دولي آخر طويل بما يكفي: نتركه كما هو
  if (d.length >= 11 && d.length <= 15 && !/^7/.test(d)) return d;
  return '';
}

/** الصيغة المحلية للعرض: 07814894116 */
function displayPhone(input) {
  const n = normalizeIraqPhone(input);
  if (n.startsWith('964')) return '0' + n.slice(3);
  return n || toLatinDigits(input).trim();
}

  return { normalizeIraqPhone, displayPhone, toLatinDigits };
});
