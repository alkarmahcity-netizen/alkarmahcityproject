'use strict';
// اختبار الواجهة في متصفح (Playwright + Chromium) دون Electron: الصفحة تحفظ في localStorage
// node tests/test-ui.js [مجلد-لقطات-الشاشة]
const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');
const URL_ = 'file://' + path.join(__dirname, '..', 'app', 'index.html');
const shots = process.argv[2] || '';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(URL_);
  const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png'), fullPage: false }); };
  const click = async sel => { await page.click(sel); await page.waitForTimeout(60); };

  // البداية فارغة ثم الأمثلة
  assert.ok(await page.isVisible('text=لا توجد عقود بعد'));
  await click('[data-act=demo]');
  assert.strictEqual(await page.locator('.col.overdue .dl').count() > 0, true, 'مهل فائتة في الأمثلة');
  assert.ok(await page.isVisible('.col.week .dl'), 'مهلة هذا الأسبوع (انتهاء الضمان بعد 12 يوماً لا، الإنذار نعم)');
  await click('.col.overdue [data-act=why]');
  assert.ok(await page.isVisible('.why'));
  await shot('1-deadlines');

  // قائمة العقود والبحث
  await click('nav [data-view=contracts]');
  assert.strictEqual(await page.locator('tbody tr.click').count(), 5);
  await page.fill('#q', 'الفلوجة');
  assert.strictEqual(await page.locator('tbody tr.click').count(), 1);
  await page.fill('#q', '');
  await shot('2-contracts');

  // عقد جديد: التحقق ثم النفاذ
  await click('[data-act=newC]');
  await click('[data-act=saveC]');
  assert.ok(await page.isVisible('.msg.err >> text=اسم المشروع / موضوع العقد مطلوب'));
  assert.strictEqual(await page.locator('#cform [data-k=fileNo]').count(), 0, 'لا حقل لرقم الاضبارة (يُكمَل من النظام الموحد)');
  assert.ok(await page.isVisible('.phase-wait >> text=تبدأ بعد توقيع العقد'), 'قبل التوقيع: بيانات التنفيذ لم تبدأ');
  assert.strictEqual(await page.locator('#cform [data-k=startBasis]').count(), 0);
  await page.selectOption('[data-k=supplierId]', { index: 1 });
  await page.fill('[data-k=title]', 'مشروع اختبار');
  await page.fill('[data-k=penaltyPct]', '30');
  await click('[data-act=saveC]');
  assert.ok(await page.isVisible('.msg.err >> text=خارج الحدود'));
  await page.fill('[data-k=penaltyPct]', '10');
  await page.selectOption('[data-k=framework]', '2025');
  await page.fill('[data-k="award.date"]', '2026-11-01');
  await click('[data-act=saveC]');
  assert.ok(await page.isVisible('.msg.err >> text=لا إحالة قبل قرار اللجنة المركزية'), 'قرار اللجنة المركزية إلزامي قبل الإحالة');
  await page.fill('[data-k="award.approvalDate"]', '2026-11-02');
  await click('[data-act=saveC]');
  assert.ok(await page.isVisible('.msg.err >> text=تاريخ كتاب الإحالة أقدم من قرار اللجنة المركزية'));
  await page.fill('[data-k="award.approvalDate"]', '2026-10-28');
  await page.fill('[data-k="award.notifyDate"]', '2026-11-02');
  await page.fill('[data-k=amount]', '1000000');
  await page.fill('[data-k=duration]', '90');
  await click('[data-act=saveC]');
  assert.ok(await page.isVisible('.chtop >> text=مشروع اختبار'));
  // محاولة النفاذ قبل الشروط: الزر معطّل
  await click('[data-act=trans][data-to=active]');
  assert.ok(await page.isVisible('#dlg >> text=رقم العقد مطلوب قبل النفاذ'));
  assert.ok(await page.isDisabled('[data-act=doTrans]'));
  await click('#dlg [data-act=close]');
  assert.ok(/التسلسل التالي لسنة/.test(await page.textContent('#seqHint')), 'التسلسل التالي مقترح');
  await page.fill('[data-k=contractNo]', '99/2026');
  await page.fill('[data-k=signDate]', '2026-11-20');
  await page.fill('[data-k=contractNo]', '12/2026');   // مستعمل في عقد الأمثلة
  assert.ok(/مستعمل في/.test(await page.textContent('#seqHint')));
  await click('[data-act=saveC]'); assert.ok(await page.isVisible('#cmsg .msg.err >> text=/تسلسل العقد 12 لسنة 2026 مستعمل/'), 'التكرار يمنع الحفظ');
  await shot('05b-contract-seq');
  await click('#seqHint [data-act=seqUse]'); assert.strictEqual(await page.inputValue('[data-k=contractNo]'), '13/2026', 'التالي المتاح');
  await page.fill('[data-k=contractNo]', '99/2026');
  assert.ok(/غير مستعمل: آخر مسجل 12/.test(await page.textContent('#seqHint')), 'فحص التسلسل حياً: ' + await page.textContent('#seqHint'));
  await click('[data-act=saveC]');
  // الضمان
  await click('[data-act=tab][data-tab=guar]');
  await click('[data-act=gForm]');
  await page.selectOption('#gform [data-k=form]', 'cash');
  await page.fill('#gform [data-k=amount]', '50000');
  await page.fill('#gform [data-k=issueDate]', '2026-11-19');
  await page.fill('#gform [data-k=expiryDate]', '2027-11-19');
  await click('[data-act=gSave]');
  assert.ok(await page.isVisible('#gmsg >> text=/والمطلوب حتى/'));   // نفاذ حسن التنفيذ: التوقيع + المدة + سنة
  await page.fill('#gform [data-k=expiryDate]', '2028-03-01');
  await click('[data-act=gSave]');
  assert.strictEqual(await page.locator('#main tbody tr').count(), 1);
  // إطلاق حسن التنفيذ ممنوع قبل القبول النهائي
  await click('[data-act=mvForm]');
  await page.selectOption('#mvform [data-k=type]', 'release');
  await click('[data-act=mvSave]');
  assert.ok(await page.isVisible('#mvmsg >> text=/بعد القبول النهائي/'));
  await click('#dlg [data-act=close]');
  // النفاذ
  await click('[data-act=trans][data-to=active]');
  await page.fill('#tform [data-k=docDate]', '2026-11-25');
  await click('[data-act=doTrans]');
  // قرار مجلس الوزراء 398/2026: لا تنبيه لتدقيق ديوان الرقابة المالية في إحالة لا تزيد على مليار دينار
  if (await page.isVisible('#dlg [data-act=doTrans]')) { assert.ok(!(await page.isVisible('#tmsg >> text=/398\/2026/'))); await click('[data-act=doTrans]'); }
  assert.ok(await page.isVisible('.chtop .chip >> text=نافذ'));
  // ملحق أمر تغيير يتجاوز 30٪ يُمنع
  await click('[data-act=tab][data-tab=amend]');
  await click('[data-act=aForm]');
  await page.fill('#aform [data-k=date]', '2026-12-01');
  await page.fill('#aform [data-k=amountDelta]', '400000');
  await click('[data-act=aSave]');
  assert.ok(await page.isVisible('#amsg >> text=تتجاوز 30'));
  await page.fill('#aform [data-k=amountDelta]', '100000');
  await click('[data-act=aSave]');
  await click('[data-act=aSign]');
  await click('[data-act=aSignDo]');
  assert.ok(await page.isVisible('#main td >> text=موقّع (مقفل)'));
  // خطاب الملحق: من صف الملحق إلى تبويب العقد، ورقة بتوقيع الطرفين، والعودة إلى العقد من القائمة
  await click('[data-act=aDoc]'); await page.waitForTimeout(150);
  assert.strictEqual(await page.inputValue('#docAmSel') !== '', true);
  { const t = await page.textContent('#docPrev'); assert.ok(/ملحق رقم \(١\) لعقد مشروع/.test(t), 'عنوان الملحق'); assert.ok(t.includes('الطرف الثاني') && t.includes('الطرف الأول') && t.includes('اتفق الطرفان'));
    assert.ok(await page.isVisible('#docPrev .cd-sign26')); }
  await shot('3b-amend-letter');
  await page.selectOption('#docAmSel', ''); await page.waitForTimeout(100);
  assert.ok(!/ملحق رقم \(/.test(await page.textContent('#docPrev')), 'العقد نفسه');
  await click('[data-act=tab][data-tab=amend]');
  await click('[data-act=tab][data-tab=info]');
  assert.ok(await page.isVisible('.calc >> text=1,100,000 د.ع'));
  // المهل: ضمان الملحق والأرشفة
  await click('[data-act=tab][data-tab=dl]');
  assert.ok(await page.isVisible('#main td >> text=ضمان الملحق رقم 1'));
  assert.ok(await page.isVisible('#main td >> text=أرشفة العقد على المنصة'));
  await shot('3-deadlines-tab');
  await click('[data-act=tab][data-tab=lt]'); await page.waitForTimeout(60);
  assert.ok(await page.isVisible('#ltList >> text=لا كتب لهذا العقد'));
  await click('[data-act=ltNew][data-t=letter]');
  const call = await page.evaluate(() => window.__ltCalls[0].newFor);
  assert.ok(call.ctId && call.body.includes('العقد المرقم (99/2026) في 2026/11/20') && call.subject === 'مشروع اختبار', JSON.stringify(call));
  // نموذج العقد: معاينة A4 مقسّمة، ونقص البيانات، والحفظ في سجل الشركة، وWord، وكتاب الإحالة
  await click('[data-act=tab][data-tab=doc]'); await page.waitForTimeout(150);
  assert.ok(await page.locator('.cd-page').count() >= 3, 'صفحات العقد');
  // الافتراضي: نص نموذج عقود ٢٠٢٦ بالترويسة الجديدة (الرقم والتاريخ في مربع الترويسة)، والتواقيع مع البند الأخير، والطرف الأول يساراً
  { assert.ok(await page.isVisible('.cd-title3 >> text=عقد تنفيذ مشروع (مشروع اختبار)')); assert.ok(await page.isVisible('.cd-page.md .mdh td >> text=( ٩٩ - ٢٠٢٦ )'));
    assert.strictEqual(await page.locator('.cd-page.md').count(), await page.locator('.cd-page').count());
    const hs = await page.evaluate(() => [...document.querySelectorAll('#docPrev .cd-h')].map(h => h.textContent.trim())); assert.strictEqual(hs.length, 13);
    assert.ok(await page.evaluate(() => { const s = document.querySelector('.cd-sign26'), b = s && s.closest('.cd-body'); return !!b && [...b.querySelectorAll('.cd-h')].some(h => h.textContent.includes('نفاذية العقد')); }), 'التواقيع مع البند الأخير (الترويسة الجديدة)');
    const side = await page.evaluate(() => { const c = [...document.querySelectorAll('.cd-sign26 .cols > div')].map(d => ({ t: d.firstElementChild.textContent.trim(), x: d.getBoundingClientRect().left })); return c; });
    assert.ok(side[0].t === 'الطرف الثاني' && side[side.length - 1].t === 'الطرف الأول' && side[side.length - 1].x < side[0].x, 'الطرف الأول يساراً والثاني يميناً: ' + JSON.stringify(side));
    assert.ok(!/وهب|مصطفى نازك|مدير قسم العقود|مدير شعبة التعاقدات/.test(await page.textContent('#docPrev')));
    await page.evaluate(() => { const s = document.querySelector('.cd-sign26'); s.closest('.cd-page').scrollIntoView({ block: 'start' }); }); await shot('4f-contract-2026-letterhead');
    assert.ok(/PT Bold Heading/.test(await page.evaluate(() => getComputedStyle(document.querySelector('.cd-sign26 h3')).fontFamily)), 'التواقيع بخط PT Bold Heading افتراضياً');
    // تنسيق الطباعة: خط العنوان والبنود والتواقيع وحجمها، وتنزيل التواقيع وتصعيدها بالأزرار
    const top0 = await page.evaluate(() => { const e = document.querySelector('.cd-sign26'), h = e.querySelector('h3'), p = e.previousElementSibling; return h.getBoundingClientRect().top - p.getBoundingClientRect().bottom; });
    await page.click('[data-act=signMove][data-d="5"]'); await page.click('[data-act=signMove][data-d="5"]'); await page.waitForTimeout(400);
    assert.strictEqual(await page.inputValue('[data-k="doc.fmt.signShift"]'), '10');
    const top1 = await page.evaluate(() => { const e = document.querySelector('.cd-sign26'), h = e.querySelector('h3'), p = e.previousElementSibling; return h.getBoundingClientRect().top - p.getBoundingClientRect().bottom; });
    assert.ok(top1 - top0 > 25, 'تنزيل التواقيع ١٠ مم (المعاينة مصغّرة): ' + top0 + ' → ' + top1);
    await page.fill('[data-k="doc.fmt.titleFont"]', 'Amiri'); await page.fill('[data-k="doc.fmt.titleSize"]', '20'); await page.fill('[data-k="doc.fmt.bodyFont"]', 'Tahoma'); await page.fill('[data-k="doc.fmt.signSize"]', '14');
    await page.dispatchEvent('[data-k="doc.fmt.signSize"]', 'change'); await page.waitForTimeout(600);
    const st = await page.evaluate(() => { const cs = s => getComputedStyle(document.querySelector(s)); return { tf: cs('.cd-title3 .t').fontFamily, ts: cs('.cd-title3 .t').fontSize, bf: cs('#docPrev .cd-h').fontFamily, ss: cs('.cd-sign26 h3').fontSize }; });
    assert.ok(/Amiri/.test(st.tf) && Math.abs(parseFloat(st.ts) - 20 * 96 / 72) < 0.6 && /Tahoma/.test(st.bf) && Math.abs(parseFloat(st.ss) - 14 * 96 / 72) < 0.6, 'تنسيق الخطوط: ' + JSON.stringify(st));
    await page.click('[data-act=signMove][data-d="-5"]'); await page.waitForTimeout(300);
    await page.evaluate(() => { const s = document.querySelector('.cd-sign26'); s.closest('.cd-page').scrollIntoView({ block: 'start' }); }); await shot('4g-contract-format');
    for (const k of ['titleFont', 'titleSize', 'bodyFont', 'signSize', 'signShift']) await page.fill('[data-k="doc.fmt.' + k + '"]', '');
    await page.dispatchEvent('[data-k="doc.fmt.signShift"]', 'change'); await page.waitForTimeout(300);
    await page.selectOption('[data-k="doc.style"]', 'm26'); await page.waitForTimeout(400); }
  // نموذج عقود ٢٠٢٦ بإطار دون ترويسة: ١٣ بنداً، والتواقيع مع البند الأخير
  { assert.ok(await page.isVisible('.cd-title26 >> text=المرقم ( ٩٩ - ٢٠٢٦ )'));
    const hs = await page.evaluate(() => [...document.querySelectorAll('#docPrev .cd-h')].map(h => h.textContent.trim()));
    assert.strictEqual(hs.length, 13); assert.strictEqual(hs[12], 'البند الثالث عشر: نفاذية العقد.');
    assert.strictEqual(await page.locator('.cd-page.p26').count(), await page.locator('.cd-page').count());
    assert.ok(await page.evaluate(() => { const s = document.querySelector('.cd-sign26'), b = s && s.closest('.cd-body'); return !!b && [...b.querySelectorAll('.cd-h')].some(h => h.textContent.includes('نفاذية العقد')); }), 'التواقيع مع البند الأخير في صفحة واحدة');
    assert.ok(await page.isVisible('.cd-sign26 .cl >> text=/وتم التوقيع في ديوان محافظة الانبار بتاريخ/'));
    assert.ok(!/وهب|مصطفى نازك|مدير قسم العقود|مدير شعبة التعاقدات/.test(await page.textContent('#docPrev')), 'لا أسماء لقسم العقود في العقد');
    const n26 = await page.locator('.cd-page').count(); assert.ok(await page.isVisible('.cd-foot >> text=الصفحة ' + n26 + ' من ' + n26));
    await page.evaluate(() => document.querySelector('#docPrev').scrollIntoView({ block: 'start' })); await shot('4e-contract-2026');
    await page.selectOption('[data-k="doc.style"]', 'ct'); await page.waitForTimeout(400); }
  // نموذج الترويسة الرسمية: ترويسة قسم العقود في كل صفحة، العنوان والرقم وتاريخ الإبرام، ١٤ بنداً
  assert.ok(await page.isVisible('.cd-title2 >> text=المرقم ( ٩٩ / ٢٠٢٦ )'));
  assert.ok(await page.isVisible('.cd-title2 >> text=عقد (مشروع اختبار)'));
  assert.ok(await page.isVisible('#docPrev >> text=البند الرابع عشر:- نفاذية العقد.'));
  assert.strictEqual(await page.locator('.cd-page.lh .lht').count(), await page.locator('.cd-page').count());
  assert.ok(await page.isVisible('.cd-page .cd-meta >> text=العـــدد :'));
  assert.ok(!(await page.isVisible('#docPrev >> text=مدير قسم العقود')), 'لا تواقيع لقسم العقود افتراضاً');
  assert.ok(await page.isVisible('#docMiss >> text=رقم البطاقة الموحدة'));
  const pages = await page.locator('.cd-page').count();
  assert.ok(await page.isVisible('.cd-foot >> text=الصفحة 1 من ' + pages));
  const over = await page.evaluate(() => [...document.querySelectorAll('.cd-body')].filter(b => b.scrollHeight > b.clientHeight + 1).length);
  assert.strictEqual(over, 0, 'لا صفحة تفيض');
  {
    await page.fill('[data-k="p.unifiedId"]', '7788'); await page.waitForTimeout(350);
    assert.ok(await page.isVisible('#docPrev >> text=رقم البطاقة الموحدة / ٧٧٨٨'));
    await page.dispatchEvent('[data-k="p.unifiedId"]', 'change'); await page.waitForTimeout(100);
    const reg = await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-v1')).parties.map(p => (p.reg || {}).unifiedId).filter(Boolean));
    assert.deepStrictEqual(reg, ['7788'], 'تُحفظ في سجل الشركة');
  }
  await page.evaluate(() => document.querySelector('[data-act=docWord]').click()); await page.waitForTimeout(100);
  const sv = await page.evaluate(() => window.__saved);
  assert.ok(sv && /\.docx$/.test(sv[0].name) && sv[0].size > 20000, JSON.stringify(sv));
  // تحرير البنود: حذف بند وفقرة، تعديل نص، إضافة بند من نماذج الديوان، ثم الاستعادة
  {
    const heads = () => page.evaluate(() => [...document.querySelectorAll('#docPrev .cd-h')].map(h => h.textContent.trim()));
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-v1')).records.find(r => r.contractNo === '99/2026').doc.cl);
    assert.strictEqual((await heads()).length, 14);
    await page.click('#clEd [data-key=g9] .clh input'); await page.waitForTimeout(250);   // القوة القاهرة
    let H = await heads(); assert.strictEqual(H.length, 13); assert.ok(H[8].startsWith('البند التاسع') && H[8].includes('تسوية المنازعات'), H[8]);
    assert.ok(await page.isVisible('#clEd [data-key=g9] >> text=محذوف'));
    await page.click('#clEd [data-key=g5] .clt'); await page.click('#clEd [data-cl="g5:2"]'); await page.waitForTimeout(250);   // تعديل خطاب الضمان
    assert.ok(!(await page.textContent('#docPrev')).includes('بتعديل خطاب الضمان'));
    await page.click('#clEd [data-key=g2] .clt'); assert.ok(await page.isVisible('#clEd [data-key=g5] [data-cl="g5:3"]'), 'يبقى البند مفتوحاً بعد الحفظ');
    await page.click('#clEd [data-act=clTxt][data-k="g2:1"]'); await page.fill('#clT', 'يلتزم الطرف الثاني بالتنفيذ (نص معدّل للاختبار).'); await page.click('#clOk'); await page.waitForTimeout(250);
    assert.ok(await page.isVisible('#docPrev >> text=يلتزم الطرف الثاني بالتنفيذ (نص معدّل للاختبار).'));
    await page.click('#clEd [data-act=clAdd]'); await page.selectOption('#clLib', { label: 'التحميلات الإدارية.' });
    assert.ok((await page.inputValue('#clIt')).includes('الضابط رقم (١٦)'));
    await page.fill('#clTi', 'بند مضاف للاختبار.'); await page.click('#clOk'); await page.waitForTimeout(250);
    H = await heads(); assert.strictEqual(H.length, 14); assert.ok(H[12].includes('بند مضاف للاختبار') && H[13].startsWith('البند الرابع عشر') && H[13].includes('نفاذية'), H.join(' | '));
    await page.click('#clEd [data-act=clMore][data-k=g14]'); await page.fill('#clT', 'فقرة مضافة للاختبار.'); await page.click('#clOk'); await page.waitForTimeout(250);
    assert.ok(await page.isVisible('#docPrev >> text=فقرة مضافة للاختبار.'));
    assert.ok((await page.textContent('#docPrev')).includes('وفقا لشروط الدفع المبينة في البند الرابع اعلاه'));
    assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-v1')).records.find(r => r.contractNo === '99/2026').doc.style), 'ct', 'التحرير يثبّت نمطه');
    const cl = await stored(); assert.ok(cl.off.includes('g9') && cl.off.includes('g5:2') && cl.add.length === 1 && cl.more.g14.length === 1 && cl.txt['g2:1'], JSON.stringify(cl));
    const over2 = await page.evaluate(() => [...document.querySelectorAll('.cd-body')].filter(b => b.scrollHeight > b.clientHeight + 1).length);
    assert.strictEqual(over2, 0);
    await page.evaluate(() => document.querySelector('#clEd').scrollIntoView({ block: 'start' })); await shot('4c-clauses');
    await page.click('[data-act=clReset]'); await page.waitForTimeout(250);
    assert.strictEqual((await heads()).length, 14); assert.strictEqual(await stored(), undefined);
    await page.selectOption('[data-k="doc.style"]', 'classic'); await page.waitForTimeout(400);
    assert.ok(await page.isVisible('.cd-title >> text=عقد تنفيذ عمل رقم ( ٩٩ ) لسنة ٢٠٢٦')); assert.strictEqual((await heads()).length, 11);
    assert.strictEqual(await page.locator('.cd-page.lh').count(), 0);
    // النموذج الجديد: إطار وترويسة بالشعار ومربع العدد والتاريخ، وتذييل بتوقيعي الطرفين، والبنود نفسها
    await page.selectOption('[data-k="doc.style"]', 'modern'); await page.waitForTimeout(400);
    assert.strictEqual((await heads()).length, 14); assert.ok(await page.isVisible('.cd-title3 >> text=عقد مشروع (مشروع اختبار)'));
    assert.strictEqual(await page.locator('.cd-page.md .mdh').count(), await page.locator('.cd-page').count());
    assert.ok(await page.isVisible('.cd-page.md .mt >> text=( ٩٩ - ٢٠٢٦ )'));
    assert.ok(await page.isVisible('.cd-page.md .cd-foot >> text=الصفحة 1 من') && !(await page.textContent('.cd-page.md .cd-foot')).includes('توقيع'), 'التذييل: رقم الصفحة فقط');
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.cd-page.md .mdh img')].every(i => i.complete && i.naturalWidth > 0)) && await page.locator('.cd-page.md .mdh .org img').count() > 0 && await page.locator('.cd-page.md .mdh img.bs').count() > 0, 'الجهة والبسملة بخط الثلث');
    await page.evaluate(() => document.querySelector('#docPrev').scrollIntoView({ block: 'start' })); await shot('4d-contract-modern');
    // تحرير البنود يبقى عند التنقل بين الترويسة الرسمية والنموذج الجديد
    await page.click('#clEd [data-key=g9] .clh input'); await page.waitForTimeout(250); assert.strictEqual((await heads()).length, 13);
    await page.selectOption('[data-k="doc.style"]', 'ct'); await page.waitForTimeout(400); assert.strictEqual((await heads()).length, 13, 'بلا تأكيد ولا إلغاء');
    await click('#clEd [data-act=clReset]'); await page.waitForTimeout(300);
    await page.selectOption('[data-k="doc.style"]', ''); await page.waitForTimeout(400); assert.strictEqual((await heads()).length, 13, 'العام: نموذج ٢٠٢٦');
    await page.selectOption('[data-k="doc.style"]', 'ct'); await page.waitForTimeout(400); assert.strictEqual((await heads()).length, 14);
  }
  await page.evaluate(() => document.querySelector('[data-act=docRef]').click());
  await page.fill('#lfform [data-k=committeeNo]', '6990'); await click('[data-act=ltFormDo]');
  const ref = await page.evaluate(() => window.__ltCalls[window.__ltCalls.length - 1].newFor);
  assert.ok(ref.subject === 'إحالة' && /^شركة \(/.test(ref.to) && ref.sign.title === 'محافظ الانبار' && ref.body.includes('المرقم ٦٩٩٠') && ref.cc.length > 5, JSON.stringify(ref));
  await click('[data-act=tab][data-tab=lt]'); await page.waitForTimeout(60);
  await click('[data-act=ltForm][data-k=tender]'); await page.fill('#lfform [data-k=tenderNo]', '32'); await click('[data-act=ltFormDo]');
  const td = await page.evaluate(() => window.__ltCalls[window.__ltCalls.length - 1].newFor);
  assert.ok(td.noTo && td.subject.startsWith('إعلان مناقصة عامة رقم (٣٢)') && td.tables[0].rows[0].length === 6, JSON.stringify(td).slice(0, 300));
  await click('[data-act=ltForm][data-k=terminate]'); await click('[data-act=ltFormDo]');
  const ter = await page.evaluate(() => window.__ltCalls[window.__ltCalls.length - 1].newFor);
  assert.ok(ter.type === 'order' && ter.body.includes('الفسخ الرضائي'), JSON.stringify(ter));
  await click('[data-act=tab][data-tab=doc]'); await page.waitForTimeout(150);
  await shot('4b-contract-doc');
  await click('[data-act=tab][data-tab=life]');
  assert.ok(await page.isVisible('svg.tl'));
  await shot('4-timeline');

  // عقد متلكئ من الأمثلة: الملف والسجل
  await click('nav [data-view=contracts]');
  await page.click('tbody tr.click >> text=مثال-102'); await page.waitForTimeout(60);
  await click('[data-act=tab][data-tab=hist]');
  assert.ok(await page.isVisible('#main td >> text=محضر 14'));
  await click('[data-act=tab][data-tab=info]');
  await shot('5-contract');

  // المحفظة والأطراف والإعدادات
  await click('nav [data-view=guarantees]');
  assert.ok(await page.locator('#main tbody tr.click').count() >= 3);
  await shot('6-guarantees');
  await click('nav [data-view=parties]');
  assert.ok(await page.isVisible('text=مصرف الرافدين'));
  // تأشير شركة مدرجة في القائمة السوداء: يظهر التنبيه عند تسجيل عطائها لاحقاً
  await click('#main tr:has-text("شركة الفرات للمقاولات (مثال)") [data-act=pForm]');
  await page.selectOption('#pform [data-k=blacklisted]', '1'); await click('[data-act=pSave]');
  await click('nav [data-view=settings]');
  await page.fill('[data-k="guaranteeExpiry.before"]', '45');
  await page.fill('#hol', '2026-12-25\nخطأ');
  await click('[data-act=sSave]');
  assert.ok(await page.isVisible('#smsg >> text=تواريخ عطل غير صحيحة'));
  await page.fill('#hol', '2026-12-25');
  await click('[data-act=sSave]');
  await page.waitForTimeout(100);
  assert.ok(await page.isVisible('#audit >> text=توقيع ملحق'));
  await shot('7-settings');

  // المناقصة: من الإعلان إلى المصادقة، والتأمينات الأولية، ونماذج المراحل
  await click('nav [data-view=contracts]');
  await page.fill('#q', 'مركز صحي');
  await click('tbody tr.click');
  await click('[data-act=tab][data-tab=tender]');
  assert.ok(await page.isVisible('.journey .js.on >> text=الفتح والتحليل'));
  assert.strictEqual(await page.locator('#main tbody tr').count(), 3);
  assert.ok(await page.isVisible('#main td >> text=/خارج 1–3٪/'));
  await click('[data-act=tab][data-tab=dl]');
  assert.ok(await page.isVisible('#main >> text=/انتهاء نفاذية العطاءات/'));
  await click('[data-act=trans][data-to=review]');
  await page.fill('#tform [data-k=docNo]', 'محضر تحليل 9');
  await page.fill('#tform [data-k=docDate]', '2026-12-01');
  await page.fill('#tform [data-k=winner]', 'شركة الفرات للمقاولات (مثال)');
  await click('[data-act=doTrans]');
  assert.ok(await page.isVisible('#tmsg >> text=/مؤشرة مدرجة في القائمة السوداء.*قبل رفع التوصية بالإحالة عليها/'), 'تنبيه القائمة السوداء عند رفع التوصية');
  await click('[data-act=doTrans]');
  await click('[data-act=tab][data-tab=lt]');
  assert.ok(await page.isVisible('.fst.on >> text=اللجنة المركزية للمصادقة على الإحالة'));
  await click('[data-act=ltForm][data-k=analysis]');
  assert.ok(await page.isVisible('#minIn [data-mf=recommendation]'), 'محضر التحليل يُفتح في شاشة اللجنة');
  await click('[data-act=minBack]'); await click('[data-act=tab][data-tab=lt]');
  await click('[data-act=ltForm][data-k=centralMin]'); await click('[data-act=ltFormDo]');
  { const m = await page.evaluate(() => window.__ltCalls[window.__ltCalls.length - 1].newFor);
    assert.ok(m.type === 'memo' && m.body.includes('م / محضر اجتماع') && m.body.includes('اجتمعت اللجنة المركزية للمصادقة على الإحالة') && m.body.includes('شركة الفرات للمقاولات (مثال)'), m.body); }
  // قرار اللجنة المركزية: الانتقال إلى «بانتظار التوقيع» يطلب تاريخه والمبلغ والمدة، ويُملأ من توصية التحليل
  await click('[data-act=tab][data-tab=tender]');
  assert.ok(await page.isVisible('.journey .js.on >> text=قرار اللجنة المركزية'));
  await click('[data-act=trans][data-to=pending]');
  assert.strictEqual(await page.inputValue('#tform [data-k=winner]'), 'شركة الفرات للمقاولات (مثال)');
  await page.fill('#tform [data-k=docDate]', '2026-11-20'); await click('[data-act=doTrans]');
  assert.ok(await page.isVisible('#tmsg >> text=/أقدم من محضر لجنة التحليل/'));
  await page.fill('#tform [data-k=docDate]', '2026-12-02'); await page.fill('#tform [data-k=duration]', '300'); await shot('8a-central-decision'); await click('[data-act=doTrans]');
  if (await page.isVisible('#tmsg .msg')) await click('[data-act=doTrans]');
  assert.ok(await page.isVisible('.journey .js.done >> text=قرار اللجنة المركزية'));
  assert.ok(await page.isVisible('.journey .js.on >> text=الإحالة'));
  await shot('8-tender');
  // بين الإحالة والتوقيع: إلغاء المناقصة قبل التوقيع بمبرر يُكتب يدوياً، ثم أمر الإلغاء للطباعة
  await click('.chtop [data-act=trans][data-to=cancelled]');
  assert.ok(await page.isVisible('#dlg h3 >> text=إلغاء المناقصة قبل التوقيع'));
  await page.selectOption('#tform [data-k=cancelKind]', 'other'); await page.fill('#tform [data-k=reason]', 'قصير');
  await page.fill('#tform [data-k=docNo]', '77'); await click('[data-act=doTrans]');
  assert.ok(await page.isVisible('#tmsg >> text=/عشرة أحرف/'));
  await page.fill('#tform [data-k=reason]', 'انتفاء الحاجة إلى المشروع (مثال)'); await click('[data-act=doTrans]');
  if (await page.isVisible('#dlg [data-act=doTrans]')) await click('[data-act=doTrans]');
  assert.ok(await page.isVisible('.journey .chip >> text=ملغاة قبل توقيع العقد'));
  assert.ok(await page.isVisible('.journey .jbr >> text=انتفاء الحاجة إلى المشروع (مثال)'));
  await click('.journey .jbr [data-act=ltForm][data-k=cancelSign]');
  assert.strictEqual(await page.inputValue('#lfform [data-k=reason]'), 'انتفاء الحاجة إلى المشروع (مثال)');
  await click('[data-act=ltFormDo]');
  { const cs = await page.evaluate(() => window.__ltCalls[window.__ltCalls.length - 1].newFor);
    assert.ok(cs.type === 'order' && cs.subject === 'إلغاء مناقصة قبل توقيع العقد' && cs.body.includes('انتفاء الحاجة إلى المشروع (مثال)'), JSON.stringify(cs).slice(0, 300)); }
  await click('[data-act=tab][data-tab=lt]'); await page.waitForTimeout(60);
  assert.ok(await page.isVisible('.fst.on >> text=أمر إلغاء المناقصة قبل توقيع العقد'));
  await shot('8b-cancel-before-sign');
  await page.fill('#q', '').catch(() => {});

  // الإدراج: الملف يبدأ بكتاب الإدراج (جهة مكتوبة يدوياً)، ثم الإعلان — وخط السير أعلى الملف
  await click('nav [data-view=contracts]');
  await click('[data-act=newT]');
  assert.ok(await page.isVisible('.journey .js.on >> text=الإدراج'));
  assert.ok(await page.isVisible('#tdform h2 >> text=الإدراج'));
  // بطاقة «الخطوة التالية»: الناقص مطلوب/مستحسن، والكتاب الذي يُطبع، وزر الانتقال
  assert.ok(await page.isVisible('.guide >> text=الإعلان عن المناقصة'));
  assert.ok(await page.isVisible('.guide .gchip.req >> text=رقم كتاب الإدراج'));
  assert.ok(await page.isVisible('.guide .gchip.rec >> text=الكلفة التخمينية'));
  assert.ok(await page.locator('.guide [data-act=ltForm][data-k=tender]').count() === 1, 'كتاب الإعلان للطباعة');
  assert.ok(await page.isVisible('#tdform label.need.req [data-k="listing.docNo"]'), 'الحقل الناقص مُبرز في مكانه');
  assert.ok(await page.isVisible('#tdform label.need.req >> text=مطلوب للخطوة التالية'));
  await click('.guide .gchip >> text=رقم كتاب الإدراج');
  assert.ok(await page.evaluate(() => document.activeElement && document.activeElement.dataset.k === 'listing.docNo'), 'النقر ينقل إلى الحقل');
  assert.ok(await page.evaluate(() => document.querySelectorAll('#tdform details.sec[open]').length === 3 && !document.querySelector('#tdform details.sec[data-sec=an]').open), 'قسم الفتح والتحليل مطوي في مرحلة الإدراج');
  // أسلوب التعاقد (م6 وم7 من تعليمات 1/2025): تغيير الأسلوب يعرض نصه ومبرراته وحقوله، ويُحفظ
  await page.selectOption('#mtSel', 'direct_inv');
  assert.ok(await page.isVisible('#mtBody >> text=م6/ثالثاً'));
  assert.ok(await page.isVisible('#mtBody [data-k="procure.invited"]'));
  await page.selectOption('#mtBody [data-k="procure.reason"]', 'd'); await page.fill('#mtBody [data-k="procure.invited"]', '2');
  await click('[data-act=saveT]');
  assert.ok(await page.isVisible('#mtBody >> text=/الدعوة المباشرة إلى ما لا يقل/'), 'تنبيه عدد المدعوين');
  await page.selectOption('#mtSel', 'open'); await click('[data-act=saveT]');
  await shot('13-guide-listed');
  await click('[data-act=trans][data-to=tender]');
  await page.fill('#tform [data-k=docDate]', '2026-12-01');
  assert.ok(await page.isVisible('#dlg >> text=/كتاب الإدراج وتاريخه مطلوبان/'));
  await click('#dlg [data-act=close]');
  assert.ok(await page.isHidden('#lsOther'));
  await page.selectOption('#lsSrc', 'other');
  assert.ok(await page.isVisible('#lsOther'));
  await page.fill('[data-k="listing.sourceOther"]', 'مجلس محافظة الأنبار (مثال)');
  await page.fill('[data-k="listing.docNo"]', '4410');
  await page.fill('[data-k="listing.docDate"]', '2026-11-25');
  await page.fill('#tdform [data-k=funding]', 'تنمية الأقاليم 2026 (مثال)');
  assert.ok(await page.isVisible('label:has([data-k="listing.duration"]) >> text=مدة التنفيذ'), 'مدة التنفيذ في الإدراج');
  await page.fill('[data-k="listing.duration"]', '180');
  await click('[data-act=saveT]');
  assert.strictEqual(await page.inputValue('[data-k="listing.duration"]'), '180', 'المدة محفوظة بعد الحفظ');
  assert.ok(await page.isVisible('.journey .js.on >> text=/مجلس محافظة الأنبار \\(مثال\\) · كتاب 4410/'));
  await click('[data-act=trans][data-to=tender]');
  await page.fill('#tform [data-k=docDate]', '2026-12-01');
  await page.fill('#tform [data-k=docNo]', '31/2026');
  await click('[data-act=doTrans]');
  assert.ok(await page.isVisible('.journey .js.done >> text=الإدراج'));
  assert.ok(await page.isVisible('.journey .js.on >> text=الإعلان'));
  assert.strictEqual(await page.inputValue('[data-k="tender.no"]'), '31/2026');
  assert.ok(await page.isVisible('.guide >> text=فتح العطاءات وتحليلها'));
  assert.ok(await page.locator('.guide [data-act=ltForm][data-k=openMin]').count() === 1, 'محضر الفتح للطباعة');
  await shot('9-journey');
  // ما يتوفر في المشروع (☑) والقضاء والناحية والإحداثيات
  await page.locator('#tdform details.sec > summary').first().click(); await page.waitForTimeout(60);
  await click('label.chk:has([data-k="listing.has.boq"])');
  await click('label.chk:has([data-k="listing.has.drawings"])');
  assert.ok(await page.locator('#distSel option', { hasText: 'الحبانية' }).count() === 1 && await page.locator('#distSel option', { hasText: 'النخيب' }).count() === 0 && await page.locator('#distSel option').count() === 14 && await page.locator('#distSel option', { hasText: 'الرمانة' }).count() === 1 && await page.locator('#distSel option', { hasText: 'العامرية' }).count() === 1);
  await page.selectOption('#distSel', '__o');
  assert.ok(await page.isVisible('[data-k="listing.district"]'), 'أخرى: حقل للكتابة');
  await page.selectOption('#distSel', 'الكرمة');
  assert.ok(await page.isHidden('[data-k="listing.district"]'));
  await page.fill('[data-k="listing.subdistrict"]', 'ناحية (مثال)');
  await page.fill('[data-k="listing.coords"]', 'شمال الطريق');
  await click('[data-act=saveT]');
  assert.ok(await page.isVisible('#tmsg .msg.err >> text=الإحداثيات غير مقروءة'));
  await page.fill('[data-k="listing.coords"]', '33.40, 43.90');
  await click('[data-act=saveT]');
  { const L = await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-v1')).records.find(r => r.listing && r.listing.district === 'الكرمة').listing);
    assert.ok(L.has.boq && L.has.drawings && L.has.district && L.has.subdistrict && L.has.coords && L.coords === '33.40, 43.90', JSON.stringify(L)); }
  assert.ok(await page.isVisible('.hasbox .secst.full >> text=5 من 5'));
  assert.ok(await page.isVisible('.hasbox [data-act=mapOpen]'));
  // ما يُكتب ولم يُحفظ لا يضيع عند إعادة رسم الصفحة (تبديل تبويب، تحديث من حاسبة أخرى، إعادة التشغيل)
  await page.fill('[data-k="listing.subject"]', 'ملاحظة لم تُحفظ (مثال)');
  await page.selectOption('#distSel', '__o'); await page.fill('[data-k="listing.district"]', 'قضاء آخر (مثال)');
  await page.waitForTimeout(30);
  assert.ok(await page.isVisible('#tdform .draftbar >> text=تعديلات لم تُحفظ بعد'), 'تنبيه المسودة');
  await page.locator('#tdform .draftbar').scrollIntoViewIfNeeded(); await shot('14-draft');
  await page.locator('.tabs [data-act=tab]:not([data-tab=tender])').first().click(); await page.waitForTimeout(40); await click('.tabs [data-act=tab][data-tab=tender]');
  assert.strictEqual(await page.inputValue('[data-k="listing.subject"]'), 'ملاحظة لم تُحفظ (مثال)', 'المسودة بعد تبديل التبويب');
  assert.ok(await page.isVisible('[data-k="listing.district"]') && await page.inputValue('#distSel') === '__o', 'القضاء «أخرى» يُعاد مع حقله');
  await page.reload(); await page.waitForTimeout(150);
  await page.evaluate(() => { window.__cid = JSON.parse(localStorage.getItem('anbar-contracts-v1')).records.find(r => r.listing && r.listing.district === 'الكرمة').id; });
  await click('nav [data-view=contracts]'); await page.evaluate(() => document.querySelector('[data-act=openC][data-id="' + window.__cid + '"]').click()); await page.waitForTimeout(60);
  if (!await page.locator('#tdform').count()) await click('.tabs [data-act=tab][data-tab=tender]');
  assert.strictEqual(await page.inputValue('[data-k="listing.subject"]'), 'ملاحظة لم تُحفظ (مثال)', 'المسودة بعد إعادة التشغيل');
  await click('[data-act=saveT]');
  assert.ok(await page.isHidden('#tdform .draftbar'), 'الحفظ يزيل تنبيه المسودة');
  assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-v1')).records.find(r => r.id === window.__cid).listing.district), 'قضاء آخر (مثال)');
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('anbar-contracts-drafts-v1')), '{}');
  // قرارات اللجان بصيغة PDF: رفع، فتح، حذف
  assert.ok(await page.isVisible('#filesCard .frow[data-fk=openMin] >> text=لم يُرفع'));
  await page.evaluate(() => { window.__pdfPick = { id: 'aaaaaaaa-1111-2222-3333-444444444444', name: 'محضر فتح العطاءات.pdf', size: 245760, date: '2026-12-05' }; });
  await click('#filesCard [data-act=fileUp][data-f=openMin]');
  assert.ok(await page.isVisible('#filesCard .frow.on[data-fk=openMin] >> text=محضر فتح العطاءات.pdf'));
  await page.evaluate(() => { window.__pdfPick = { id: 'bbbbbbbb-1111-2222-3333-444444444444', name: 'قرار التحليل.pdf', size: 1000, date: '2026-12-05' }; });
  await click('#filesCard [data-act=fileUp][data-f=analysis]');
  await click('#filesCard [data-act=fileOpen][data-f=openMin]');
  assert.deepStrictEqual(await page.evaluate(() => window.__opened), ['aaaaaaaa-1111-2222-3333-444444444444']);
  await click('#filesCard [data-act=fileDel][data-f=analysis]');
  assert.ok(await page.isVisible('#filesCard .frow[data-fk=analysis] >> text=لم يُرفع'));
  await shot('15-listing-has-files');
  // البحث المتقارب: «فراة» يقترح «شركة الفرات للمقاولات (مثال)»، وEnter يختار
  await click('[data-act=bidForm]');
  await page.locator('#bform [data-k=company]').pressSequentially('فراة', { delay: 20 });
  assert.ok(await page.isVisible('#bform .sugg .si >> text=شركة الفرات للمقاولات (مثال)'), 'اقتراح متقارب');
  await shot('14-fuzzy-company');
  await page.keyboard.press('Enter');
  assert.strictEqual(await page.inputValue('#bform [data-k=company]'), 'شركة الفرات للمقاولات (مثال)');
  await page.fill('#bform [data-k=amount]', '1000000');
  await click('[data-act=bidSave]');
  assert.ok(await page.isVisible('#bmsg >> text=/مؤشرة مدرجة في القائمة السوداء/'), 'تنبيه القائمة السوداء عند العطاء');
  await click('[data-act=bidSave]');
  assert.ok(await page.isVisible('#bidsCard td >> text=شركة الفرات للمقاولات (مثال)'));
  assert.ok(await page.isVisible('#bidsCard td:has-text("شركة الفرات للمقاولات (مثال)") .chip >> text=قائمة سوداء'), 'شارة القائمة السوداء في جدول العطاءات');
  // «هل تقصد؟»: اسم يشبه شركة مسجلة ولا يطابقها
  await click('[data-act=bidForm]');
  await page.fill('#bform [data-k=company]', 'شركه البادية للانشاءات');
  await click('[data-act=bidSave]');
  assert.ok(await page.isVisible('#bmsg >> text=يشبه شركة مسجلة'));
  await click('#bmsg [data-act=coUse]');
  assert.strictEqual(await page.inputValue('#bform [data-k=company]'), 'شركة البادية للإنشاءات (مثال)');
  await click('[data-act=close]');
  // شاشة اللجنة: محضر الفتح تملؤه اللجنة على الحاسبة (معاينة حية وطباعة)، ثم محضر التحليل والترتيب
  await click('.guide [data-act=ltForm][data-k=openMin]'); await page.waitForSelector('#minIn');
  assert.strictEqual(await page.inputValue('[data-mb="0.company"]'), 'شركة الفرات للمقاولات (مثال)', 'العطاء المسجل يظهر في المحضر');
  await page.fill('[data-mf=openDate]', '2026-12-20');
  await page.fill('[data-mf=members]', 'أحمد (مثال) / مهندس أقدم\nسعد (مثال) / محاسب\nعلي (مثال) / قانوني');
  await click('[data-act=minAdd]');
  await page.fill('[data-mb="1.company"]', 'شركة النخيل (مثال)'); await page.fill('[data-mb="1.amount"]', '950000'); await page.fill('[data-mb="1.rep"]', 'مخول (مثال)');
  await page.uncheck('[data-mb="1.sealed"]'); await page.waitForTimeout(300);
  { const t = await page.textContent('#minPrev'); assert.ok(t.includes('محضر لجنة فتح العطاءات') && t.includes('شركة النخيل (مثال)') && t.includes('٩٥٠,٠٠٠') && t.includes('الظرف غير مختوم') && t.includes('أحمد (مثال)'), 'معاينة حية'); }
  await shot('17-committee-open');
  await click('[data-act=minSave]');
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-v1')).records.find(x => (x.bids || []).length === 2));
    assert.ok(r && r.tender.openDate === '2026-12-20' && r.bids[1].rep === 'مخول (مثال)' && r.bids[1].sealed === false && r.doc.forms.openMin.members.includes('أحمد'), 'حُفظ في ملف المناقصة'); }
  await click('[data-act=minBack]');
  assert.ok(await page.isVisible('#bidsCard td >> text=شركة النخيل (مثال)'));
  await click('#filesCard [data-act=minOpen][data-f=analysis]'); await page.waitForSelector('#minIn');
  await page.fill('[data-mf=meetDate]', '2026-12-22');
  await page.fill('[data-mb="0.corrAmount"]', '990000');
  await page.uncheck('[data-mb="1.qFin"]');
  await click('[data-act=minRank]');
  assert.strictEqual(await page.inputValue('[data-mb="0.rank"]'), '1'); assert.ok(await page.isChecked('[data-mb="1.excluded"]'), 'غير المستوفي يُستبعد');
  await page.waitForTimeout(300);
  { const t = await page.textContent('#minPrev'); assert.ok(t.includes('لم يستوفِ الكفاءة المالية') && t.includes('توصي اللجنة بإحالة المناقصة على شركة (شركة الفرات للمقاولات (مثال)) بمبلغ (٩٩٠,٠٠٠)'), 'التوصية بالمبلغ المدقق'); }
  await shot('18-committee-analysis');
  await click('[data-act=minSave]');
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-v1')).records.find(x => (x.bids || []).length === 2));
    assert.ok(r.tender.analysisDate === '2026-12-22' && r.tender.winner === 'شركة الفرات للمقاولات (مثال)' && r.bids[0].corrAmount === 990000 && r.bids[1].excluded === true && r.bids[1].qFin === false, JSON.stringify(r.tender)); }
  await click('[data-act=minBack]');
  await click('[data-act=tab][data-tab=info]'); await click('[data-act=delC]');   // حذف ملف الإدراج التجريبي (يُسمح بحذف الملف قبل التوقيع)

  // الوثيقة القياسية: قلب العقد — الاختيار والبيانات والمهل والشروط والنماذج والتعارض
  await click('nav [data-view=contracts]');
  await page.fill('#q', 'الرمادي');
  await click('tbody tr.click');
  // بعد التوقيع: خلاصة ما قبل التوقيع وقرارات اللجان تظهر في «البيانات» حتى الإغلاق
  assert.ok(await page.isVisible('.phase >> text=بيانات العقد حتى التوقيع') && await page.isVisible('.phase.two >> text=بيانات ما بعد توقيع العقد'));
  assert.ok(await page.evaluate(() => { const a = document.querySelector('.phase'), p = document.querySelector('details.presign'), b = document.querySelector('.phase.two'), st = document.querySelector('#cform [data-k=startBasis]');
    return !!(a.compareDocumentPosition(p) & 4) && !!(p.compareDocumentPosition(b) & 4) && !!(b.compareDocumentPosition(st) & 4); }), 'الترتيب: أولاً (الإدراج والمناقصة واللجان) ثم ثانياً (المباشرة)');
  assert.ok(await page.isVisible('details.presign >> text=الإدراج والمناقصة واللجان'));
  assert.strictEqual(await page.locator('details.presign .frow').count(), 3);
  assert.strictEqual(await page.locator('details.presign [data-act=fileUp]').count(), 3, 'يُرفع القرار من هنا أيضاً للعقد الموقّع');
  await shot('16-presign');
  await click('[data-act=tab][data-tab=sbd]');
  assert.ok(await page.isVisible('.sbdh .ttl >> text=/الأشغال الصغيرة/'), 'المقترح لقيمة 2.5 مليار: الأشغال الصغيرة');
  assert.ok(await page.isVisible('.prec li >> text=اتفاقية العقد'));
  await page.fill('#sbdform [data-k=programDays]', '21');
  await click('[data-act=sbdSave]');
  await click('[data-act=sbdPart][data-p=dl]');
  assert.ok(await page.isVisible('#sbdevform td >> text=تقديم منهاج العمل الزمني المفصل'));
  assert.ok(await page.isVisible('#sbdevform td >> text=21 يوماً'));
  await shot('11-sbd-deadlines');
  await click('[data-act=sbdPart][data-p=gcc]');
  await page.fill('#sbdQ', 'ضمان حسن'); await page.waitForTimeout(120);
  assert.ok(await page.locator('.sbdp .art').count() >= 1);
  await page.fill('#sbdQ', ''); await page.waitForTimeout(80);
  await click('[data-act=sbdPart][data-p=forms]');
  assert.ok(await page.locator('[data-act=sbdForm]').count() >= 5);
  await click('[data-act=sbdPart][data-p=notes]');
  assert.ok(await page.isVisible('h3 >> text=ما تقدّمه التعليمات على الوثيقة'));
  await shot('11-sbd-notes');
  await click('[data-act=sbdPart][data-p=data]');
  await shot('11-sbd');
  await click('[data-act=tab][data-tab=law]');
  assert.ok(await page.isVisible('.ft >> text=الوثيقة القياسية: الأشغال الصغيرة'));
  await click('[data-act=tab][data-tab=dl]');
  assert.ok(await page.locator('#main td', { hasText: 'تقديم منهاج العمل الزمني المفصل' }).count() === 1);
  assert.ok(await page.locator('#main td', { hasText: 'الوثيقة القياسية (الأشغال الصغيرة)' }).count() >= 3);
  // مكتبة الوثائق في المرجع القانوني
  await click('nav [data-view=law]');
  await page.selectOption('#lawSrc', 'sbdLib'); await page.waitForTimeout(80);
  await click('[data-act=sbdLib][data-id=goods]');
  assert.ok(await page.isVisible('.sbdh .ttl >> text=/تجهيز السلع/'));
  await click('[data-act=sbdPart][data-p=tl]');
  assert.ok(await page.locator('.sbdp tbody tr').count() > 30);
  await shot('12-sbd-library');
  await page.selectOption('#lawSrc', ''); await page.waitForTimeout(60);
  await click('nav [data-view=contracts]'); await page.fill('#q', '').catch(() => {});

  // الحفظ يبقى بعد إعادة التحميل
  await page.reload();
  await click('nav [data-view=contracts]');
  assert.strictEqual(await page.locator('tbody tr.click').count(), 6);
  // تقرير Excel للعقود المعروضة، وتقرير الشركات من الأطراف
  await click('[data-act=xlsxReport]');
  await click('nav [data-view=parties]'); await click('[data-act=xlsxCo]');
  { const sv = await page.evaluate(() => window.__saved || []);
    assert.ok(sv.length === 2 && /^تقرير العقود والشركات .*\.xlsx$/.test(sv[0].name) && /^تقرير الشركات/.test(sv[1].name) && sv[0].size > 20000, JSON.stringify(sv)); }
  await click('nav [data-view=contracts]');
  await click('nav [data-view=settings]');
  assert.strictEqual(await page.inputValue('[data-k="guaranteeExpiry.before"]'), '45');
  await click('[data-act=undemo]');
  await click('nav [data-view=contracts]');
  assert.strictEqual(await page.locator('tbody tr.click').count(), 1);

  // استيراد سجل العقود (ملف تجريبي): المعاينة، الحفظ، المراجعة، ملف الشركة، الدمج
  const { readXlsx } = require('../xlsx-read');
  const fx = path.join(__dirname, 'fixtures', 'سجل-تجريبي-2024.xlsx');
  await page.evaluate(f => { window.__xlsxFiles = f; }, [{ fileName: path.basename(fx), sheets: readXlsx(require('fs').readFileSync(fx)).sheets }]);
  await click('[data-act=importXlsx]');
  assert.ok(await page.isVisible('#dlg >> text=معاينة قبل الحفظ'));
  assert.strictEqual(await page.inputValue('[data-iy="0"]'), '2024');
  await shot('8-import-preview');
  await click('[data-act=impDo]');
  assert.strictEqual(await page.locator('tbody tr.click').count(), 4, 'المستوردة غير المراجعة');
  await click('nav [data-view=deadlines]');
  assert.ok(await page.isVisible('.kpi.click >> text=تنتظر المراجعة'));
  await click('.kpi.click');
  await page.click('tbody tr.click >> text=تبليط طريق تجريبي أ'); await page.waitForTimeout(60);
  assert.ok(await page.isVisible('.card.legacy >> text=سجل مستورد من سجل العقود لسنة 2024'));
  assert.strictEqual(await page.inputValue('[data-k=signDate]'), '2024-01-08');
  await shot('9-legacy-contract');
  await click('[data-act=review]');
  await click('[data-act=reviewDo]');
  assert.ok(await page.isVisible('#rvmsg >> text=تاريخ المباشرة مطلوب'));
  await page.fill('#rvform [data-k=startDate]', '2024-02-01');
  await click('[data-act=reviewDo]');
  assert.ok(await page.isVisible('.chtop .chip >> text=نافذ'));
  // أساس المباشرة: تسليم الموقع — المباشرة تُقفل وتنتظر التاريخ، ثم تُحسب منه
  await page.selectOption('#cform [data-k=startBasis]', 'site'); await page.waitForTimeout(60);
  assert.ok(await page.isDisabled('#cform [data-k=startDate]'));
  assert.ok(await page.isVisible('#cform .startHint >> text=بانتظار تسليم الموقع'));
  await page.fill('#cform [data-k=siteDate]', '2024-03-01'); await page.dispatchEvent('#cform [data-k=siteDate]', 'change');
  assert.strictEqual(await page.inputValue('#cform [data-k=startDate]'), '2024-03-01');
  await click('[data-act=saveC]');
  assert.strictEqual(await page.inputValue('#cform [data-k=startDate]'), '2024-03-01');
  assert.strictEqual(await page.inputValue('#cform [data-k=startBasis]'), 'site');
  await shot('9b-start-basis');
  // استيراد ملف التخطيط (نسب الإنجاز): معاينة، ثم الحفظ، وبطاقة الموقف في ملف العقد
  await page.evaluate(() => { const S = v => ({ t: 's', v }), N = v => ({ t: 'n', v });
    window.__xlsxFiles = [{ fileName: 'نسب الانجاز (مثال).xlsx', sheets: [{ name: 'Projects', rows: [
      ['حالة المشروع', 'رقم العقد', 'تاريخ العقد', 'اسم المشروع', 'اسم الشركة', 'نسبة الانجار الفني ', 'نسبة الإنجاز المخطط(%)', 'نسبة الانجار المالي ', 'مدة التوقف (يوم)'].map(S),
      [S('مستمر'), N(1), { t: 'd', v: '2024-01-08' }, S('تبليط طريق تجريبي أ'), S('شركة أفق التجربة'), N(0.6), N(0.82), N(0.5)]] }] }]; });
  await click('.chtop [data-act=back]');
  await click('[data-act=planImp]');
  assert.ok(await page.isVisible('#dlg h3 >> text=استيراد ملف التخطيط'));
  assert.ok(await page.isVisible('#planT >> text=تبليط طريق تجريبي أ'));
  assert.ok(await page.isVisible('#planT >> text=انحراف 22٪'));
  await shot('9c-plan-import');
  await click('[data-act=planImpDo]');
  await click('[data-act=clearF]');
  await page.click('tbody tr.click >> text=تبليط طريق تجريبي أ'); await page.waitForTimeout(60);
  assert.ok(await page.isVisible('.planc >> text=موقف الإنجاز (ملف التخطيط)'));
  assert.ok(await page.isVisible('.planc >> text=60٪') && await page.isVisible('.planc >> text=82٪'));
  await page.locator('.planc').scrollIntoViewIfNeeded(); await shot('9c-plan-card');
  // استيراد ملف المالية (الموقف الشامل بحقول النظام الموحد): معاينة، ثم بطاقة الموقف المالي
  await page.evaluate(() => { const S = v => ({ t: 's', v }), N = v => ({ t: 'n', v });
    window.__xlsxFiles = [{ fileName: 'الموقف الشامل (مثال).xlsx', sheets: [{ name: 'الموقف الشامل', rows: [
      ['اسم المشروع', 'اسم الشركة', 'رقم العقد', 'مبلغ العقد', 'نسبة الانجاز المالي', 'مجموع المصروف الكلي', 'السلف المرفوعة', 'السلف المصروفة'].map(S),
      [S('تبليط طريق تجريبي أ'), S('شركة أفق التجربة'), N(1), N(1000000), N(0.5), N(500000), N(650000), N(500000)]] }] }]; });
  await click('.chtop [data-act=back]');
  await click('[data-act=finImp]');
  assert.ok(await page.isVisible('#dlg h3 >> text=استيراد ملف المالية'));
  assert.ok(await page.isVisible('#finT >> text=تبليط طريق تجريبي أ') && await page.isVisible('#finT >> text=650,000') && await page.isVisible('#finT >> text=500,000'), 'معاينة المالية');
  await shot('9d-fin-import');
  await click('[data-act=finImpDo]');
  if (await page.isVisible('[data-act=clearF]')) await click('[data-act=clearF]');
  await page.click('tbody tr.click >> text=تبليط طريق تجريبي أ'); await page.waitForTimeout(60);
  assert.ok(await page.isVisible('.finc >> text=الموقف المالي (ملف المالية)') && await page.isVisible('.finc >> text=650,000') && await page.isVisible('.finc >> text=50٪'), 'بطاقة الموقف المالي');
  // بين التنفيذ والاستلام الأولي: سحب العمل للمرة الأولى، إلغاؤه، ثم سحب للمرة الثانية — فرع ظاهر في خط السير
  assert.ok(await page.isVisible('.chtop [data-act=trans][data-to=withdrawn] >> text=سحب العمل (المرة الأولى)'));
  await click('.chtop [data-act=trans][data-to=withdrawn]');
  await page.fill('#tform [data-k=docNo]', '55'); await page.fill('#tform [data-k=docDate]', '2024-06-01'); await page.selectOption('#tform [data-k=case]', 'bribe');
  await click('[data-act=doTrans]'); if (await page.isVisible('#dlg [data-act=doTrans]')) await click('[data-act=doTrans]');
  // أمر سحب العمل يُفتح للطباعة مباشرة بعد الانتقال، بصيغة القسم المعتمدة
  assert.ok(await page.isVisible('#dlg h3 >> text=أمر سحب العمل') && await page.isVisible('#dlg .msg.ok >> text=سُجّل سحب العمل'), 'أمر السحب يُفتح تلقائياً');
  assert.strictEqual(await page.inputValue('#lfform [data-k=style]'), 'dept');
  await page.fill('#lfform [data-k=warnNo]', '29087'); await page.fill('#lfform [data-k=warnDate]', '2024-05-17');
  await shot('9e-withdraw-auto');
  await click('[data-act=ltFormDo]');
  { const w = await page.evaluate(() => window.__ltCalls[window.__ltCalls.length - 1].newFor);
    assert.ok(w.type === 'order' && w.body.includes('بالنظر لإخلال شركة') && w.body.includes('٢٩٠٨٧ في ٢٠٢٤/٥/١٧') && w.body.includes('ينفذ أمرنا هذا'), JSON.stringify(w).slice(0, 300)); }
  assert.ok(await page.isVisible('.journey .chip >> text=مسحوب العمل (المرة الأولى)'));
  assert.ok(await page.isVisible('.journey .jbr >> text=بين التنفيذ والاستلام الأولي'));
  await click('.journey .jbr [data-act=ltForm][data-k=withdraw]');
  await page.selectOption('#lfform [data-k=style]', 'detailed');
  assert.strictEqual(await page.inputValue('#lfform [data-k=case]'), 'bribe'); assert.strictEqual(await page.inputValue('#lfform [data-k=nth]'), 'الأولى');
  await click('[data-act=ltFormDo]');
  { const w = await page.evaluate(() => window.__ltCalls[window.__ltCalls.length - 1].newFor);
    assert.ok(w.type === 'order' && w.subject === 'سحب عمل' && w.body.includes('الرشوة') && w.body.includes('سحب العمل للمرة الأولى'), JSON.stringify(w).slice(0, 300)); }
  await click('.chtop [data-act=trans][data-to=active]');
  assert.strictEqual(await page.inputValue('#tform [data-k=approval]'), 'اللجنة المركزية للمصادقة على الإحالة');
  await page.fill('#tform [data-k=docNo]', '60'); await page.fill('#tform [data-k=docDate]', '2024-06-20');
  await click('[data-act=doTrans]'); if (await page.isVisible('#dlg [data-act=doTrans]')) await click('[data-act=doTrans]');
  assert.ok(await page.isVisible('#dlg h3 >> text=أمر إلغاء سحب العمل'), 'أمر الإلغاء يُفتح تلقائياً');
  await click('[data-act=ltFormDo]');
  { const u = await page.evaluate(() => window.__ltCalls[window.__ltCalls.length - 1].newFor);
    assert.ok(u.body.includes('أولاً: إلغاء الأمر الإداري المرقم ٥٥') && u.body.includes('سابعاً:'), JSON.stringify(u).slice(0, 300)); }
  assert.ok(await page.isVisible('.chtop [data-act=trans][data-to=withdrawn] >> text=سحب العمل (المرة الثانية)'));
  assert.ok(await page.isVisible('.journey .jbr >> text=إلغاء سحب العمل (المرة الأولى)'));
  await click('.chtop [data-act=trans][data-to=terminated]');
  await page.selectOption('#tform [data-k=termType]', 'mutual'); await page.fill('#tform [data-k=docNo]', '70'); await page.fill('#tform [data-k=docDate]', '2024-07-01');
  await click('[data-act=doTrans]'); if (await page.isVisible('#dlg [data-act=doTrans]')) await click('[data-act=doTrans]');
  assert.ok(await page.isVisible('.journey .chip >> text=منهى: بالتراضي (رضائي)'));
  await click('.journey .jbr [data-act=ltForm][data-k=termination]');
  assert.strictEqual(await page.inputValue('#lfform [data-k=termType]'), 'mutual');
  await click('[data-act=ltFormDo]');
  { const t = await page.evaluate(() => window.__ltCalls[window.__ltCalls.length - 1].newFor); assert.ok(t.subject === 'إنهاء عقد' && t.body.includes('رضائياً'), JSON.stringify(t).slice(0, 300)); }
  await shot('9c-journey-branches');
  await click('nav [data-view=parties]');
  await page.fill('#pq', 'التجربة');
  assert.strictEqual(await page.locator('#main tbody tr').count(), 3);
  assert.ok(await page.isVisible('#main >> text=يُكتب أيضاً: افق التجربة'));
  await shot('10-parties');
  await page.locator('tr:has-text("شركة نهر التجربة") [data-act=pMerge]').click(); await page.waitForTimeout(60);
  await page.locator('#dlg [data-act=pMergePick]').first().click();
  await click('[data-act=pMergeDo]');
  assert.strictEqual(await page.locator('#main tbody tr').count(), 2);
  await page.locator('tr:has-text("نهر التجربة +") [data-act=coContracts]').click(); await page.waitForTimeout(60);
  assert.strictEqual(await page.locator('tbody tr.click').count(), 2);
  assert.strictEqual(await page.locator('#typf option').count(), 2);   // كل الصيغ + المقاولة
  await page.selectOption('#typf', 'works'); assert.strictEqual(await page.locator('tbody tr.click').count(), 2);
  await page.selectOption('#yrf', '2024');
  assert.ok(await page.isVisible('.sumline >> text=2 عقداً'));

  // لوحة الشركات وملف الشركة، ورأس ملف العقد (بطاقة الهوية العريضة)
  await click('nav [data-view=companies]');
  assert.ok(await page.isVisible('h1:has-text("لوحة الشركات")'));
  const nCo = await page.locator('.ctab tbody tr.click').count(); assert.ok(nCo >= 2, 'شركات في اللوحة: ' + nCo);
  assert.ok(await page.isVisible('.cside [data-act=coFile]'), 'اللوحة الجانبية للشركة المختارة');
  const second = await page.locator('.ctab tbody tr.click').nth(1).locator('b').first().innerText();
  await page.locator('.ctab tbody tr.click').nth(1).click(); await page.waitForTimeout(80);
  assert.ok(await page.isVisible('.cside .cnm >> text=' + second), 'اختيار شركة يغيّر اللوحة الجانبية');
  await page.fill('#coq', second.slice(0, 6)); await page.waitForTimeout(80);
  assert.ok(await page.locator('.ctab tbody tr.click').count() >= 1 && await page.locator('.ctab tbody tr.click').count() < nCo, 'البحث');
  assert.strictEqual(await page.evaluate(() => document.activeElement.id), 'coq', 'البحث يبقي المؤشر في الحقل');
  await page.fill('#coq', ''); await page.waitForTimeout(80);
  await click('.cchip[data-f=issue]'); assert.ok(await page.locator('.ctab tbody tr.click').count() <= nCo); await click('.cchip[data-f=all]');
  await page.locator('.ctab tbody tr.click:has-text("' + second + '")').first().click(); await page.waitForTimeout(80);
  await click('.cside [data-act=coFile]');
  assert.ok(await page.isVisible('h1:has-text("ملف الشركة")') && await page.isVisible('.cohero .ht >> text=' + second));
  assert.ok(await page.isVisible('nav [data-view=companies].on'));
  await click('.cfile tr[data-act=coOpenC]');
  assert.ok(await page.isVisible('.chero .cno >> text=رقم العقد'), 'رقم العقد أولاً في الرأس');
  assert.ok(await page.isVisible('.chero .hs >> text=مبلغ العقد الحالي') && await page.isVisible('.chero .hs >> text=الإنجاز الفعلي'));
  assert.ok(await page.isVisible('.chtop [data-act=back] >> text=ملف الشركة'));
  await click('.chtop [data-act=back]'); assert.ok(await page.isVisible('h1:has-text("ملف الشركة")'), 'الرجوع إلى ملف الشركة');
  await click('.cfile tr[data-act=coOpenC]'); await click('.chero [data-act=coOfC]');
  assert.ok(await page.isVisible('.cohero .ht >> text=' + second), 'من رأس العقد إلى ملف شركته');
  await shot('10-company');
  // المظهر (الثيمات) والتذييل الزجاجي وصفحة النسخ الاحتياطي
  assert.ok(await page.isVisible('#foot >> text=نظام قسم العقود'), 'التذييل');
  assert.ok(await page.isVisible('#fBk >> text=آخر نسخة احتياطية'));
  await click('nav [data-view=settings]');
  assert.strictEqual(await page.locator('#themes .thm').count(), 5);
  assert.strictEqual(await page.getAttribute('html', 'data-theme'), 'olive', 'الزيتوني هو الافتراضي');
  await click('#themes [data-t=olive]');
  assert.strictEqual(await page.getAttribute('html', 'data-theme'), 'olive');
  assert.strictEqual(await page.evaluate(() => getComputedStyle(document.querySelector('header.top')).backgroundColor), 'rgb(61, 74, 42)');
  await page.reload(); await page.waitForTimeout(150);
  assert.strictEqual(await page.getAttribute('html', 'data-theme'), 'olive', 'المظهر يبقى بعد إعادة التشغيل');
  await click('nav [data-view=settings]'); await click('#themes [data-t=navy]');
  await page.reload(); await page.waitForTimeout(150);
  assert.strictEqual(await page.getAttribute('html', 'data-theme'), 'navy', 'اختيار المستخدم يبقى (الترحيل مرة واحدة)');
  await click('nav [data-view=settings]');
  await page.locator('label:has(#introOn)').click(); await page.waitForTimeout(60);
  assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-prefs-v1')).introOff), true);
  await click('#fBk');
  assert.ok(await page.isVisible('h1:has-text("النسخ الاحتياطي")'));
  assert.ok(await page.isVisible('nav [data-view=backup].on'));
  await shot('9-backup');

  await browser.close();
  assert.deepStrictEqual(errors, [], 'أخطاء في الصفحة: ' + errors.join(' | '));
  console.log('✓ الواجهة: المهل، القائمة، النفاذ، الضمان، الملحق، المحفظة، الإعدادات، الحفظ');
})().catch(e => { console.error(e); process.exit(1); });
