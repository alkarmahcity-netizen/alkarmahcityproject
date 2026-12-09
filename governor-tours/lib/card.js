'use strict';
// «بطاقة التوجيه»: صورة رسمية بشعار المحافظة تُرسل عبر واتساب مع نص الرسالة كتعليق.
// تُبنى كصفحة HTML ثم تُصوَّر بمتصفح واتساب نفسه (لا يحتاج مكتبات إضافية).

const fs = require('fs');
const path = require('path');

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (d) => (d ? String(d).slice(0, 10).replace(/-/g, '/') : '');

let assets = null;
function loadAssets() {
  if (assets) return assets;
  const b64 = (p) => { try { return fs.readFileSync(p).toString('base64'); } catch { return ''; } };
  let fontDir = '';
  try { fontDir = path.join(path.dirname(require.resolve('@fontsource/cairo/package.json')), 'files'); } catch {}
  const font = (n) => (fontDir ? b64(path.join(fontDir, n)) : '');
  assets = {
    logo: b64(path.join(__dirname, '..', 'public', 'logo.png')),
    ar4: font('cairo-arabic-400-normal.woff2'), ar7: font('cairo-arabic-700-normal.woff2'),
    la4: font('cairo-latin-400-normal.woff2'), la7: font('cairo-latin-700-normal.woff2'),
  };
  return assets;
}

/**
 * card: { org, source, entity, date, items: [{ ref, name, phone, requestType, directive, deadline, notes }] }
 */
function cardHTML(card) {
  const a = loadAssets();
  const ff = (w, ar, la) => (ar ? `@font-face{font-family:C;font-weight:${w};src:url(data:font/woff2;base64,${ar}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E;}` : '') +
    (la ? `@font-face{font-family:C;font-weight:${w};src:url(data:font/woff2;base64,${la}) format('woff2');unicode-range:U+0000-00FF,U+2000-206F;}` : '');
  const one = card.items.length === 1;
  const row = (k, v, cls = '') => (v ? `<div class="f ${cls}"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>` : '');
  const items = card.items.map((it, i) => `
    <div class="item">
      ${one ? '' : `<div class="ih"><span class="no">${i + 1}</span>${it.ref ? `<span class="ref">#${esc(it.ref)}</span>` : ''}</div>`}
      ${row('الاسم', it.name)}${row('الهاتف', it.phone, 'ltr')}${row('نوع الطلب', it.requestType)}
      ${row('التوجيه', it.directive, 'dir')}${row('الموعد النهائي', fmt(it.deadline))}${row('ملاحظات', it.notes)}
    </div>`).join('');
  const ref1 = one && card.items[0].ref;
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
${ff(400, a.ar4, a.la4)}${ff(700, a.ar7, a.la7)}
*{box-sizing:border-box}html,body{margin:0;background:#e9edf2}
body{font-family:C,'Segoe UI',Tahoma,sans-serif;color:#14243a;padding:18px;width:720px}
.card{background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 10px 30px -12px #0004;border:1px solid #d9e0e8}
.hd{background:#112a46;color:#fff;display:flex;align-items:center;gap:18px;padding:20px 26px;border-bottom:5px solid #c0912f}
.hd .lg{width:92px;height:92px;border-radius:50%;background:#fff;display:grid;place-items:center;flex:none;border:3px solid #c0912f}
.hd img{width:80px;height:80px;object-fit:contain}
.hd .t1{font-size:27px;font-weight:700;line-height:1.25}.hd .t2{font-size:17px;color:#d8c08c;margin-top:2px}
.ttl{display:flex;justify-content:space-between;align-items:center;padding:18px 26px 6px}
.ttl h1{margin:0;font-size:30px;color:#112a46}.ttl .d{color:#5a6b80;font-size:17px;direction:ltr}
.meta{padding:2px 26px 12px;font-size:18px;color:#334b66;line-height:1.7}
.meta b{color:#112a46}
.body{padding:4px 22px 14px}
.item{border:1px solid #e2e8ef;border-radius:12px;padding:10px 16px;margin:8px 0;background:#fafbfd}
.ih{display:flex;align-items:center;gap:10px;margin-bottom:4px}
.no{width:30px;height:30px;border-radius:50%;background:#112a46;color:#fff;display:grid;place-items:center;font-weight:700;font-size:16px}
.f{display:flex;gap:12px;padding:5px 0;border-bottom:1px dashed #e4e9ef;font-size:19px;line-height:1.55}.f:last-child{border-bottom:0}
.k{flex:none;width:118px;color:#6a7b90}.v{font-weight:700}.ltr .v{direction:ltr;unicode-bidi:isolate}
.dir .v{color:#0d5b2b}
.ref{direction:ltr;font-family:Consolas,monospace;font-weight:700;background:#fff7e6;border:1px solid #e6c98a;color:#7a560f;border-radius:8px;padding:1px 10px;font-size:18px}
.code{margin:6px 22px 0;display:flex;align-items:center;justify-content:space-between;background:#fff7e6;border:2px dashed #c0912f;border-radius:12px;padding:10px 18px}
.code .l{font-size:18px;color:#7a560f}.code .c{direction:ltr;font:700 34px Consolas,monospace;color:#112a46;letter-spacing:2px}
.reply{margin:12px 22px 0;display:flex;gap:10px;flex-wrap:wrap;font-size:17px}
.reply span{border-radius:20px;padding:4px 14px;font-weight:700}
.r1{background:#e3f4e7;color:#1f7a37}.r2{background:#fdf3d4;color:#8a6a00}.r3{background:#fbe3e3;color:#b42323}
.ft{margin-top:14px;padding:12px 26px;background:#f3f6f9;color:#5a6b80;font-size:16px;display:flex;justify-content:space-between}
</style></head><body><div class="card">
  <div class="hd"><div class="lg">${a.logo ? `<img src="data:image/png;base64,${a.logo}">` : ''}</div>
    <div><div class="t1">محافظة الأنبار</div><div class="t2">مكتب السيد المحافظ</div></div></div>
  <div class="ttl"><h1>بطاقة توجيه</h1><span class="d">${esc(fmt(card.date))}</span></div>
  <div class="meta"><div><b>المصدر:</b> ${esc(card.source)}</div><div><b>إلى:</b> ${esc(card.entity)}</div></div>
  <div class="body">${items}</div>
  ${ref1 ? `<div class="code"><span class="l">رمز المتابعة</span><span class="c">#${esc(ref1)}</span></div>` : ''}
  ${card.replyHint ? `<div class="reply"><span style="padding-inline:0;color:#334b66">للرد${one ? '' : ' (اكتب رمز الحالة ثم الرقم)'}:</span><span class="r1">1 منجز</span><span class="r2">2 مستمر</span><span class="r3">3 لم يُتخذ إجراء</span></div>` : ''}
  <div class="ft"><span>يرجى اتخاذ الإجراء اللازم وإعلامنا بالنتيجة</span><span>${esc(card.org || '')}</span></div>
</div></body></html>`;
}

/** يصوّر البطاقة بمتصفح puppeteer قائم ويعيد JPEG بصيغة base64 */
async function renderCard(browser, html) {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 756, height: 600, deviceScaleFactor: 1.5 });
    await page.setContent(html, { waitUntil: 'load', timeout: 20e3 });
    try { await page.evaluate(() => document.fonts.ready); } catch {}
    const el = await page.$('.card');
    return await el.screenshot({ type: 'jpeg', quality: 88, encoding: 'base64' });
  } finally {
    try { await page.close(); } catch {}
  }
}

module.exports = { cardHTML, renderCard };
