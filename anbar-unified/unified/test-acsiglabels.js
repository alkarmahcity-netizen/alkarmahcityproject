// 2.20.6: خانات المصادقة في محاضر نظام الاستلام الخمسة (acaddon.js): «تأييد ممثل لجنة المتابعة» و«مصادقة الجهة المستفيدة من المشروع (الاسم والتوقيع والختم)»
// العنوان المطبوع فقط، قبل القياس فيُقسَّم المحضر إلى صفحات بالنص الجديد؛ خانات الإدخال كما هي.
// الاستعمال: UNI_TEST_AC_PAGES=<مجلد صفحات الاستلام المستخرجة> node test-acsiglabels.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PG = process.env.UNI_TEST_AC_PAGES; if (!PG || !fs.existsSync(path.join(PG, 'preliminary.html'))) { console.log('SKIP: UNI_TEST_AC_PAGES not set'); process.exit(0); }
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]); const ADD = fs.readFileSync(path.join(__dirname, 'acaddon.js'), 'utf8');
(async () => { const br = await chromium.launch();
  for (const f of ['preliminary', 'final', 'partial', 'partial_final', 'reality']) { if (!fs.existsSync(path.join(PG, f + '.html'))) continue;
    const run = async (inject, early) => { const pg = await br.newPage({ viewport: { width: 1100, height: 1400 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
      await pg.route(/^https?:/, r => r.fulfill({ status: 404, body: '' })); await pg.goto('file://' + path.join(PG, f + '.html')); await pg.waitForTimeout(1200);
      const fill = () => pg.evaluate(() => { const set = (id, v) => { const e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } };
        set('pName', 'مشروع (مثال)'); set('followRep', 'ممثل (مثال)'); set('benefRep', 'مدير (مثال)'); try { render(); } catch (_) {} });
      if (inject && early) await pg.evaluate(ADD); await fill(); if (inject && !early) await pg.evaluate(ADD); await pg.waitForTimeout(500);
      const o = await pg.evaluate(() => ({ appr: [...document.querySelectorAll('.sheet .appr b')].map(b => b.textContent.replace(/\s+/g, ' ').trim()), sheets: document.querySelectorAll('.sheet').length,
        labels: [...document.querySelectorAll('label')].map(l => l.textContent.trim()).filter(t => /المتابعة|المستفيدة/.test(t)) }));
      await pg.close(); return Object.assign(o, { errs }); };
    const a = await run(false), b = await run(true, true), c = await run(true, false);
    ok(f + ': المطبوع «تأييد ممثل لجنة المتابعة»', b.appr.includes('تأييد ممثل لجنة المتابعة') && !b.appr.includes('ممثل لجنة المتابعة'), JSON.stringify(b.appr));
    ok(f + ': المطبوع «مصادقة الجهة المستفيدة من المشروع (الاسم والتوقيع والختم)»', b.appr.includes('مصادقة الجهة المستفيدة من المشروع (الاسم والتوقيع والختم)'), JSON.stringify(b.appr));
    ok(f + ': بقية الخانات كما هي، وخانات الإدخال بأسمائها', JSON.stringify(b.appr.filter(t => !/المتابعة|المستفيدة/.test(t))) === JSON.stringify(a.appr.filter(t => !/المتابعة|المستفيدة/.test(t))) && JSON.stringify(b.labels) === JSON.stringify(a.labels), JSON.stringify([a.labels, b.labels]));
    ok(f + ': الحقن بعد الرسم يعطي النتيجة نفسها', JSON.stringify(c.appr) === JSON.stringify(b.appr) && c.sheets === b.sheets, JSON.stringify([c.appr, c.sheets, b.sheets]));
    ok(f + ': عدد الصفحات ' + a.sheets + ' ← ' + b.sheets + '، بلا أخطاء', b.sheets >= 1 && b.sheets <= a.sheets + 1 && !b.errs.length && !c.errs.length, JSON.stringify(b.errs.concat(c.errs)).slice(0, 300));
  }
  await br.close();
  R.forEach(x => console.log(x[0], x[1], x[0] === 'FAIL' ? '— ' + String(x[2]).slice(0, 300) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
