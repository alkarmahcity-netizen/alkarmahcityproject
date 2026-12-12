'use strict';
/* الحضور والدوام: «ورقة الواجب الرسمي / الإجازة» بعد قرار مدير القسم — شريط بعرض A4 وارتفاع 10 سم للحفظ الورقي بتوقيع المنتسب ورئيس اللجنة ومدير القسم.
   تُبنى في العملية الرئيسية من سجل الطلب وقراره وتُطبع بنافذة مخفية (main.js: at:slip) */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DMY = d => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const dayName = d => WD[new Date(d + 'T00:00:00').getDay()] || '';
const localDay = t => { const x = new Date(t); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const nDays = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5) + 1;
const late = r => !!(r && r.type === 'd' && r.at && localDay(r.at) >= r.from);

/* com: سجل اللجنة من attendance.all()، rid: رقم الطلب */
function slipHtml(com, rid, opt) {
  opt = opt || {}; const r = (com.reqs || {})[rid], d = (com.dec || {})[rid];
  if (!r || r.del || !d) return '';
  const e = (com.staff || []).find(x => x.id === r.emp) || {}, duty = r.type === 'd', to = r.to && r.to !== r.from ? r.to : '';
  const when = dayName(r.from) + ' ' + DMY(r.from) + (to ? ' الى ' + dayName(to) + ' ' + DMY(to) + ' (' + nDays(r.from, to) + ' أيام)' : '');
  const title = duty ? 'ورقة واجب رسمي' : 'ورقة إجازة' + (r.kind ? ' ' + esc(r.kind) : '');
  const row = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title}</title><style>
@page{size:210mm 100mm;margin:0}
*{box-sizing:border-box}html,body{margin:0}
body{font:11.5px/1.45 Tahoma,Arial,sans-serif;color:#000;direction:rtl}
.s{width:210mm;height:100mm;padding:5mm 8mm 4mm;border-bottom:1px dashed #888;display:flex;flex-direction:column;overflow:hidden}
.h{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1.5px solid #000;padding-bottom:3px;margin-bottom:5px}
.h .c{text-align:center}.h h1{margin:0;font-size:16px}.h .d{font-size:10px;text-align:left}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:2.5px 6px;text-align:right;vertical-align:top}
th{width:30mm;background:#eee;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-weight:700;white-space:nowrap}
.ok{font-weight:700}.lt{font-size:10.5px;font-weight:700}
.g{display:flex;justify-content:space-between;margin-top:auto;padding-top:4px;text-align:center;font-size:11px}.g div{width:32%}
.g i{display:block;font-style:normal;margin-top:9mm;border-top:1px dotted #000;padding-top:1px;font-size:10px}
.f{font-size:9.5px;color:#333;text-align:center;margin-top:2px}
</style></head><body><div class="s">
<div class="h"><div><b>محافظة الأنبار</b><br>قسم الشؤون الهندسية</div><div class="c"><h1>${title}</h1><div>${esc(com.name || '')}</div></div><div class="d">رقم الطلب: ${esc(rid)}<br>تاريخ الطباعة: ${DMY(localDay(opt.now || Date.now()))}</div></div>
<table>
${row('المنتسب', esc(e.name || '—') + (e.title ? ' — ' + esc(e.title) : ''))}
${row(duty ? 'تاريخ الواجب' : 'مدة الإجازة', when)}
${duty ? row('الواجب', esc(r.reason) + (r.place ? ' — <b>المكان:</b> ' + esc(r.place) : '')) : r.reason ? row('ملاحظة', esc(r.reason)) : ''}
${row('تاريخ تقديم الطلب', r.at ? DMY(localDay(r.at)) + (late(r) ? ' <span class="lt">(لم يُقدَّم مسبقاً — قُدِّم في يوم الواجب أو بعده)</span>' : duty ? ' (قُدِّم مسبقاً)' : '') : '—')}
${row('قرار مدير القسم', `<span class="ok">${d.ok ? 'تمت الموافقة' : 'لم تتم الموافقة'}</span>${d.at ? ' بتاريخ ' + DMY(localDay(d.at)) : ''}${d.note ? ' — ' + esc(d.note) : ''}`)}
</table>
<div class="g"><div>المنتسب<i>الاسم والتوقيع</i></div><div>رئيس اللجنة<i>الاسم والتوقيع</i></div><div>مدير قسم الشؤون الهندسية<i>التوقيع</i></div></div>
<div class="f">تُحفظ هذه الورقة في إضبارة اللجنة — صادرة من نظام الحضور والدوام</div>
</div></body></html>`;
}
module.exports = { slipHtml, late, localDay };
