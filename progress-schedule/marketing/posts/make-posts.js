// يصمم صور المنشورات من صور الشاشة (marketing/shots) ← marketing/posts/out/*.png
// node marketing/posts/make-posts.js   (يحتاج playwright)
// الفكرة: كل منشور «لوحة هندسية» — ورق رسم بشبكة، إطار وجدول عنوان، وتأشيرة صفراء تشير إلى الميزة.
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const HERE = __dirname, SHOTS = path.join(HERE, '..', 'shots'), OUT = path.join(HERE, 'out');
const ICON = path.join(HERE, '..', '..', 'build', 'icon.png');
const url = p => 'file://' + p;

/* crop: مستطيل من صورة الشاشة (بكسل الصورة الأصلية). mark: موضع التأشيرة داخل المستطيل + نصها */
const POSTS = [
  { id: '01-launch', head: 'من جدول الكميات\nإلى تقرير جاهز للتوقيع', sub: 'جدول تقدم عمل كامل بالعربي، بدقائق — بدون تعقيد البريمافيرا.',
    shot: 'report', crop: [912, 384, 1944, 744], mark: { x: 0.78, y: 0.31, r: 75, t: 'مدة العقد مع التمديدات محسوبة' },
    chips: ['Gantt ومسار حرج', 'التوقفات والمدد الإضافية', 'منحني S', 'PDF و Excel'] },
  { id: '02-import', head: 'جدول الكميات عندك؟\nالبرنامج يقرأه كما هو', sub: 'من Excel أو Word: الأقسام والفقرات والكميات والمبالغ، بلا إعادة كتابة.',
    shot: 'boq', crop: [1090, 200, 1790, 600], mark: { x: 0.83, y: 0.51, r: 85, t: 'كل قسم يصير مجموعة' }, fixed: true,
    after: ['افتح جدول الكميات من Excel أو Word', 'راجع الفقرات والمبالغ', 'اضغط «جدول سريع ذكي» فيُقترح الجدول'] },
  { id: '03-quick', head: 'قائمة فقرات…\nوزرّ واحد', sub: 'الجدول السريع يقترح التسلسل والمدد والعلاقات من أسماء الفقرات ومبالغها.',
    shot: 'quick-result', crop: [390, 100, 1770, 600], mark: { x: 0.128, y: 0.67, r: 70, t: 'العلاقات مربوطة تلقائياً' }, fixed: true,
    chain: ['التحضيرات', 'الحفر', 'الدفن', 'المجاري', 'طبقات الطريق', 'الإسفلت', 'الأرصفة', 'الزراعة', 'الفحص', 'الاستلام'] },
  { id: '04-stops', head: 'توقّف المشروع؟\nلا تُعِد الجدول', sub: 'أضف التوقف مع سببه، فتنقطع الفقرات وتزحف وحدها. التوقف بلا سبب لا يُعتمد.',
    shot: 'stop-gantt', crop: [0, 0, 1500, 1120], mark: { x: 0.57, y: 0.41, r: 80, t: 'الفقرات زحفت بعد التوقف' } },
  { id: '05-ext', head: 'المدد الإضافية\nتُحسب على مدة العقد', sub: 'أوامر الغيار وتمديدات المدة، مع رقم الكتاب والسبب — وتظهر في التقرير.',
    shot: 'ext', crop: [1100, 0, 1780, 600], equation: true, fixed: true },
  { id: '06-curve', head: 'منحني S\nتخطيطي وفعلي', sub: 'أدخل نسبة إنجاز كل فقرة، والبرنامج يحسب النسبة الكلية بالأوزان ويرسم المنحني.',
    shot: 'curve', crop: [912, 264, 1944, 1080], mark: { x: 0.43, y: 0.42, r: 70, t: 'تاريخ الموقف: مخطط 57.5% — فعلي 54.4%' } },
  { id: '07-checks', head: 'الإسفلت قبل الأساس؟\nالبرنامج ينبّهك', sub: 'يقرأ أسماء الفقرات ويكشف خطأ التسلسل، ويقترح التصحيح بضغطة.',
    shot: 'checks', crop: [0, 0, 1300, 1000], mark: { x: 0.52, y: 0.39, r: 60, t: 'إصلاح بضغطة' } },
  { id: '08-report', head: 'تقرير A3 أو A4\nجاهز للتوقيع', sub: 'الجدول والمخطط الزمني والنسب الشهرية والتراكمية والتواقيع — PDF، أو Excel مرسوم بنفس الشكل.',
    shot: 'report', crop: [24, 912, 1512, 624], mark: { x: 0.35, y: 0.89, r: 70, t: 'النسب الشهرية والتراكمية' } },
  { id: '09-offline', head: 'بدون إنترنت\nWindows 7 وما بعده', sub: 'ملف المشروع واحد، تنقله بالفلاش أو الإيميل. ولكل مستخدم كلمة سر وصلاحية.',
    shot: 'login', crop: [0, 0, 792, 722], narrow: true,
    roles: [['مدير', 'كل شيء، وإدارة المستخدمين'], ['مهندس', 'إدخال وتعديل وحفظ وتصدير'], ['اطلاع فقط', 'عرض وطباعة بلا تعديل']] },
  { id: '10-bilingual', head: 'عربي و English', sub: 'الواجهة والتقرير وملف Excel باللغتين، و25 عملة، والعطل الرسمية حسب البلد.',
    shot: 'english', crop: [700, 0, 2180, 900], mark: { x: 0.967, y: 0.04, r: 55, t: 'زر واحد لتغيير اللغة' }, fixed: true,
    chips: ['العربية', 'English', '25 عملة', 'العطل الرسمية حسب البلد'] },
  { id: '11-trial', head: 'دعوة لشركات المقاولات', sub: 'نسخ تجريبية كاملة مجاناً، مقابل رأيكم وملاحظاتكم.',
    shot: 'main', crop: [900, 200, 1980, 1100],
    steps: ['نرسل لكم البرنامج', 'نساعدكم بإعداد أول جدول على مشروع حقيقي', 'دعم مباشر على واتساب'] },
];

const css = `
@font-face{font-family:Kufi;font-weight:700;src:url(fonts/noto-kufi-arabic-arabic-700-normal.woff2)}
@font-face{font-family:Kufi;font-weight:800;src:url(fonts/noto-kufi-arabic-arabic-800-normal.woff2)}
@font-face{font-family:Kufi;font-weight:700;src:url(fonts/noto-kufi-arabic-latin-700-normal.woff2);unicode-range:U+0000-00FF}
@font-face{font-family:Kufi;font-weight:800;src:url(fonts/noto-kufi-arabic-latin-800-normal.woff2);unicode-range:U+0000-00FF}
@font-face{font-family:Plex;font-weight:400;src:url(fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2)}
@font-face{font-family:Plex;font-weight:600;src:url(fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2)}
@font-face{font-family:Plex;font-weight:400;src:url(fonts/ibm-plex-sans-arabic-latin-400-normal.woff2);unicode-range:U+0000-00FF}
@font-face{font-family:Plex;font-weight:600;src:url(fonts/ibm-plex-sans-arabic-latin-600-normal.woff2);unicode-range:U+0000-00FF}
:root{--film:#E8EEF3;--grid:#D2DCE5;--grid2:#BFCCD8;--ink:#14324F;--blue:#2E75B6;--helmet:#F2B705;--red:#C0392B;--green:#2F9E44;--mute:#5B6F82}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:var(--W);height:var(--H)}
body{direction:rtl;font-family:Plex;color:var(--ink);background:var(--film);
  background-image:linear-gradient(var(--grid2) 1px,transparent 1px),linear-gradient(90deg,var(--grid2) 1px,transparent 1px),
  linear-gradient(var(--grid) 1px,transparent 1px),linear-gradient(90deg,var(--grid) 1px,transparent 1px);
  background-size:120px 120px,120px 120px,24px 24px,24px 24px;background-position:-1px -1px}
.sheet{position:absolute;inset:36px;border:3px solid var(--ink);display:flex;flex-direction:column}
.sheet::after{content:'';position:absolute;inset:6px;border:1px solid var(--ink);pointer-events:none;opacity:.55}
.body{flex:1;padding:58px 56px 30px;display:flex;flex-direction:column;gap:30px;min-height:0}
h1{font-family:Kufi;font-weight:800;font-size:76px;line-height:1.28;letter-spacing:0;white-space:pre-line;color:var(--ink)}
.sub{font-size:31px;line-height:1.6;max-width:880px;color:#2B4258}
.fig{position:relative;border:2px solid var(--ink);background:#fff;overflow:hidden;flex:1 1 auto;min-height:280px}
.fig img{position:absolute;max-width:none}
.fig.faded::after{content:'';position:absolute;inset:0;background:linear-gradient(rgba(232,238,243,.15),rgba(232,238,243,.92) 75%)}
.cap{font-size:20px;color:var(--mute);margin-top:-18px}
.mark{position:absolute;border:7px solid var(--helmet);border-radius:50%;box-shadow:0 0 0 3px var(--ink)}
.tag{position:absolute;background:var(--ink);color:#fff;font-family:Kufi;font-weight:700;font-size:25px;padding:8px 20px 12px;white-space:nowrap;border-inline-end:8px solid var(--helmet)}
.lead{position:absolute;height:3px;background:var(--ink);transform-origin:0 50%}
.chips{display:flex;flex-wrap:wrap;gap:12px}
.chips span{font-family:Kufi;font-weight:700;font-size:25px;padding:6px 18px 10px;border:2px solid var(--ink);background:#fff}
.eq{display:flex;align-items:baseline;gap:18px;font-family:Kufi;font-weight:800;direction:ltr;justify-content:flex-end}
.eq b{font-size:92px;color:var(--ink)} .eq i{font-style:normal;font-size:60px;color:var(--mute)}
.eq b.v{color:var(--blue)} .eq b.t{color:#fff;background:var(--ink);padding:0 22px 8px;border-bottom:10px solid var(--helmet)}
.eql{display:flex;gap:18px;direction:ltr;justify-content:flex-end;font-size:22px;color:var(--mute);margin-top:-24px}
.chain-t{font-size:22px;color:var(--mute);margin-top:auto;margin-bottom:-14px}
.chain{display:flex;flex-wrap:wrap;gap:10px 8px;align-items:center}
.chain span{font-family:Kufi;font-weight:700;font-size:30px;padding:8px 18px 12px;background:var(--ink);color:#fff}
.chain span:first-child,.chain span:last-child{background:var(--helmet);color:var(--ink)}
.chain i{font-style:normal;font-size:26px;color:var(--ink);font-weight:600}
.roles{display:grid;gap:14px}
.roles div{display:flex;gap:18px;align-items:baseline;border-inline-start:8px solid var(--helmet);background:#fff;padding:12px 22px 14px;border-top:1px solid var(--grid2);border-bottom:1px solid var(--grid2)}
.roles b{font-family:Kufi;font-weight:800;font-size:30px;min-width:170px}
.roles span{font-size:26px;color:#2B4258}
.row{display:flex;gap:36px;align-items:center;flex:1}
.steps{counter-reset:s;display:grid;gap:18px}
.steps div{counter-increment:s;display:flex;gap:22px;align-items:center;font-size:34px;font-weight:600}
.steps div::before{content:counter(s);font-family:Kufi;font-weight:800;font-size:34px;width:62px;height:62px;flex:none;display:grid;place-items:center;background:var(--ink);color:var(--helmet);border-radius:50%;padding-bottom:6px}
.tb{display:grid;grid-template-columns:auto 1fr auto;border-top:3px solid var(--ink);background:rgba(255,255,255,.72);flex:none}
.tb>div{padding:16px 26px 18px;display:flex;flex-direction:column;justify-content:center}
.tb>div+div{border-inline-start:2px solid var(--ink)}
.tb .brand{flex-direction:row;align-items:center;gap:16px}
.tb .brand img{width:62px;height:62px}
.tb .en{font-family:Plex;font-weight:600;font-size:22px;direction:ltr;line-height:1.25;text-align:left}
.tb small{font-size:17px;color:var(--mute);display:block;line-height:1.3}
.tb .cta{font-family:Kufi;font-weight:800;font-size:30px;line-height:1.35}
.tb .no{text-align:center;min-width:150px}
.tb .no b{font-family:Kufi;font-weight:800;font-size:34px;direction:ltr;display:block;line-height:1.2}
`;

function figure(p, W) {
  const [x, y, w, h] = p.crop, k = W / w, H = Math.round(h * k);
  const src = path.join(SHOTS, p.shot + '.png');
  let m = '';
  if (p.mark) {
    const cx = p.mark.x * W, cy = p.mark.y * H, r = p.mark.r;
    m = `<div class="mark" style="left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px"></div>`;
  }
  return { H, html: `<div class="fig${p.faded ? ' faded' : ''}" style="width:${W}px;${p.narrow || p.fixed ? `height:${H}px;flex:none` : ''}"><img src="${url(src)}" style="width:${Math.round(2880 * k)}px;left:${-x * k}px;top:${-y * k}px;${p.narrow ? `width:${Math.round(792 * k)}px` : ''}">${m}</div>` };
}

function page(p, i, n, fmt) {
  const W = fmt.w, Hh = fmt.h, inner = W - 72 - 112;
  const story = fmt.h > 1500;
  const f = figure(p, p.narrow ? 420 : inner);
  let extra = '';
  if (p.chips) extra += p.fixed ? `<div class="chips" style="margin-top:auto">${p.chips.map(c => `<span>${c}</span>`).join('')}</div>` : '';
  if (p.chips && !p.fixed) extra += `<div class="chips">${p.chips.map(c => `<span>${c}</span>`).join('')}</div>`;
  if (p.after) extra += `<div class="steps" style="margin-top:auto">${p.after.map(x => `<div>${x}</div>`).join('')}</div>`;
  if (p.chain) extra += `<div class="chain-t">التسلسل الذي يقترحه البرنامج</div><div class="chain">${p.chain.map(x => `<span>${x}</span>`).join('<i>←</i>')}</div>`;
  if (p.equation) extra += `<div class="eq"><b>300</b><i>+</i><b class="v">30</b><i>+</i><b class="v">21</b><i>=</i><b class="t">351</b></div><div class="eql"><span>مدة العقد الأصلية + أمر الغيار 1 + التمديد 1 = المدة الكلية (يوماً)</span></div>`;
  let figHtml = f.html;
  if (p.roles) figHtml = `<div class="row">${f.html}<div class="roles" style="flex:1">${p.roles.map(r => `<div><b>${r[0]}</b><span>${r[1]}</span></div>`).join('')}</div></div>`;
  if (p.steps) figHtml = `<div class="steps">${p.steps.map(s => `<div>${s}</div>`).join('')}</div>` + f.html;
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>:root{--W:${W}px;--H:${Hh}px}${css}${story ? 'h1{font-size:92px}.sub{font-size:36px}.body{gap:44px;padding-top:90px}' : ''}</style></head><body>
<div class="sheet"><div class="body">
<h1>${p.head}</h1><p class="sub">${p.sub}</p>
${figHtml}
${p.mark ? '<div id="tagSlot"></div>' : ''}
${extra}
</div>
<div class="tb">
 <div class="brand"><img src="${url(ICON)}"><div class="en">Engineering Hand Tools<br>Tracking &amp; Progress Schedule<small style="direction:rtl;text-align:right">برنامج جداول تقدم العمل</small></div></div>
 <div><span class="cta">جرّبه مجاناً</span><small>رابط التحميل ورقم التواصل في المنشور</small></div>
 <div class="no"><small>لوحة</small><b>${String(i).padStart(2, '0')}/${String(n).padStart(2, '0')}</b></div>
</div></div>
${p.mark ? `<div class="tag" id="tag">${p.mark.t}</div><div class="lead" id="lead"></div>` : ''}
</body></html>`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const formats = [{ k: '', w: 1080, h: 1350 }];
  const jobs = POSTS.map((p, i) => ({ p, i: i + 1, fmt: formats[0], name: p.id }));
  jobs.push({ p: POSTS[0], i: 1, fmt: { w: 1080, h: 1920 }, name: '01-launch-story' });
  for (const j of jobs) {
    const pg = await b.newPage({ viewport: { width: j.fmt.w, height: j.fmt.h }, deviceScaleFactor: 1 });
    const f = path.join(HERE, '_tmp.html');
    fs.writeFileSync(f, page(j.p, j.i, POSTS.length, j.fmt));
    await pg.goto(url(f)); await pg.evaluate(() => document.fonts.ready);
    // التأشيرة: البطاقة تحت الدائرة أو فوقها، وخط يصل بينهما
    await pg.evaluate(() => {
      const m = document.querySelector('.mark'), tag = document.getElementById('tag'), lead = document.getElementById('lead');
      if (!m || !tag) return;
      const r = m.getBoundingClientRect(), fig = document.querySelector('.fig').getBoundingClientRect(), t = tag.getBoundingClientRect();
      const cx = r.left + r.width / 2, below = r.bottom + 70 + t.height < Math.max(fig.bottom - 10, document.querySelector('.tb').getBoundingClientRect().top - 200) || r.top - 70 - t.height < fig.top;
      let left = Math.min(Math.max(cx - t.width / 2, fig.left + 16), fig.right - t.width - 16);
      const top = below ? r.bottom + 60 : r.top - 60 - t.height;
      tag.style.left = left + 'px'; tag.style.top = top + 'px';
      const x1 = cx, y1 = below ? r.bottom : r.top, x2 = Math.min(Math.max(cx, left + 20), left + t.width - 20), y2 = below ? top : top + t.height;
      const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
      Object.assign(lead.style, { left: x1 + 'px', top: y1 + 'px', width: len + 'px', transform: `rotate(${ang}rad)` });
    });
    const over = await pg.evaluate(() => { const b = document.querySelector('.body'); return b.scrollHeight - b.clientHeight; });
    if (over > 2) console.warn('⚠ overflow', j.name, over);
    await pg.screenshot({ path: path.join(OUT, j.name + '.png') });
    await pg.close(); fs.unlinkSync(f);
    console.log('🖼', j.name);
  }
  await b.close();
})();
