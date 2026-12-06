'use strict';
// دور لجنتي الفتح والتحليل في الواجهة (متصفح، حفظ في localStorage): الرمز، نافذة اللجنة، المسودة، التسليم، الاعتماد، الحسابات
// node tests/test-committee-ui.js [مجلد-لقطات]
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
  const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
  const click = async sel => { await page.click(sel); await page.waitForTimeout(80); };
  const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-v1')).records.find(r => r.id === 'cmt1'));
  await page.goto(URL_);
  await page.evaluate(() => {
    const t = new Date(); t.setDate(t.getDate() - 1); const d = t.toISOString().slice(0, 10);
    localStorage.setItem('anbar-contracts-v1', JSON.stringify({ parties: [{ id: 'p1', role: 'supplier', name: 'شركة سرية (مثال)' }], records: [
      { id: 'cmt1', fileNo: '90', title: 'تأهيل شارع (مثال)', status: 'tender', framework: '2025', type: 'works', tender: { no: '31/2026', announceDate: '2026-11-01', closeDate: d, estimate: 1000000, bondAmount: 20000, validityDays: 90 }, listing: { duration: 180 }, bids: [], updated: 1 },
      { id: 'cmt2', fileNo: '91', title: 'عقد آخر لا تراه اللجنة (مثال)', status: 'active', amount: 5, supplierId: 'p1', updated: 1 }] }));
  });
  await page.reload(); await page.waitForTimeout(150);
  assert.ok(await page.isHidden('#login'), 'لا شاشة دخول دون حسابات');

  // القسم يُصدر رمز لجنة الفتح
  await click('nav [data-view=contracts]'); await page.click('tr:has-text("تأهيل شارع (مثال)")'); await page.waitForTimeout(80);
  if (!await page.locator('#cmteCard').count()) await click('.tabs [data-act=tab][data-tab=tender]');
  assert.ok(await page.isVisible('#cmteCard h2 >> text=لجنتا الفتح والتحليل'));
  assert.ok(await page.isVisible('#cmteCard >> text=أضف حسابات الموظفين'), 'تنبيه كلمات المرور');
  await page.fill('[data-cmk=openMin] [data-cm=orderNo]', '112'); await page.fill('[data-cmk=openMin] [data-cm=members]', 'م. أ (مثال) / رئيس اللجنة\nم. ب (مثال) / عضو');
  await click('[data-act=cmIssue][data-k=openMin]');
  const code1 = (await rec()).cmte.openMin.code;
  assert.ok(/^\d{6}$/.test(code1) && await page.isVisible('#cmteCard .cmcode >> text=' + code1), 'صدر الرمز');
  assert.strictEqual((await rec()).doc.forms.committees.no, '112', 'أمر التشكيل يُكمل بيانات اللجان');
  await shot('c1-section-card');

  // لجنة الفتح تدخل برمزها
  await click('#swUser');
  assert.ok(await page.isVisible('#login .lseg >> text=لجنة فتح العطاءات'));
  await click('#login [data-lr=openMin]');
  await page.fill('#lgCode', '123456'); await page.fill('#lgName', 'م. ب (مثال)'); await click('#lgGo');
  assert.ok(await page.isVisible('#lgMsg >> text=الرمز غير صحيح'), 'رمز خاطئ');
  await page.fill('#lgCode', code1); await click('#lgGo');
  assert.ok(await page.isHidden('#login') && await page.isVisible('h1 >> text=المناقصات المحالة إلى لجنة فتح العطاءات'), 'نافذة اللجنة');
  assert.ok(await page.isHidden('#nav') && await page.isHidden('#systems'), 'لا تنقل ولا أنظمة');
  assert.strictEqual(await page.locator('.cmrow').count(), 1, 'مناقصتها فقط');
  assert.ok(!(await page.content()).includes('عقد آخر لا تراه اللجنة'), 'لا ترى العقود الأخرى');
  assert.ok(await page.isVisible('#user >> text=لجنة فتح العطاءات · م. ب (مثال)'));
  await shot('c2-committee-home');
  // لا يُنفَّذ فعل خارج المحضر ولو وُضع زره في الصفحة
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'delC'; b.id = 'evil'; document.body.appendChild(b); });
  await page.click('#evil'); await page.waitForTimeout(60);
  assert.ok((await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-v1')).records.length)) === 2, 'الأفعال الأخرى ممنوعة');
  await page.evaluate(() => { document.querySelector('#nav [data-view=settings]').click(); });
  await page.waitForTimeout(60); assert.ok(await page.isVisible('h1 >> text=المناقصات المحالة'), 'التنقل ممنوع');

  // إدخال العطاءات مسودةً
  await click('[data-act=cmOpen]');
  assert.ok(await page.isVisible('[data-act=cmHome] >> text=رجوع إلى مناقصاتي') && !(await page.locator('[data-act=minIssue]').count()), 'شاشة المحضر للجنة');
  assert.strictEqual(await page.inputValue('[data-mf=orderNo]'), '112', 'أمر التشكيل من الرمز');
  await click('[data-act=minAdd]'); await page.fill('[data-mb="0.company"]', 'شركة (مثال) الأولى'); await page.fill('[data-mb="0.amount"]', '950000');
  await click('[data-act=minAdd]'); await page.fill('[data-mb="1.company"]', 'شركة (مثال) الثانية'); await page.fill('[data-mb="1.amount"]', '990000');
  assert.ok(!(await page.locator('.sugg:not([hidden]) >> text=شركة سرية').count()), 'لا اقتراح لأسماء الشركات من بقية الملفات');
  await click('[data-act=minSave]');
  let R = await rec();
  assert.ok(R.cmte.openMin.draft.bids.length === 2 && R.bids.length === 0 && R.cmte.openMin.status === 'active', 'المسودة لا تمس ملف المناقصة');
  await click('[data-act=cmHome]'); await click('[data-act=cmOpen]');
  assert.strictEqual(await page.inputValue('[data-mb="1.company"]'), 'شركة (مثال) الثانية', 'المسودة تُستعاد');
  await shot('c3-committee-minute');
  await click('[data-act=cmSubmit]');
  R = await rec(); assert.ok(R.cmte.openMin.status === 'submitted' && R.cmte.openMin.by === 'م. ب (مثال)', 'سُلِّم المحضر');
  assert.ok(!(await page.locator('[data-act=minSave]').count()) && await page.isVisible('.msg.ok >> text=سُلِّم المحضر'), 'لا تعديل بعد التسليم');

  // القسم يعتمد المحضر
  await click('#swUser'); await click('#login [data-lr=staff]'); await click('#lgGo');
  assert.ok(await page.isVisible('#nav') && await page.isVisible('#swUser >> text=تبديل المستخدم'));
  await click('nav [data-view=contracts]'); await page.click('tr:has-text("تأهيل شارع (مثال)")'); await page.waitForTimeout(80);
  if (!await page.locator('#cmteCard').count()) await click('.tabs [data-act=tab][data-tab=tender]');
  assert.ok(await page.isVisible('#cmteCard .cmst >> text=سلّمت المحضر'));
  await click('[data-act=cmPreview][data-k=openMin]'); assert.ok(await page.isVisible('.msg.ok >> text=معاينة ما سلّمته'), 'معاينة');
  await click('[data-act=minBack]');
  await click('[data-act=cmApprove][data-k=openMin]');
  R = await rec(); assert.ok(R.bids.length === 2 && R.cmte.openMin.status === 'approved' && R.doc.forms.openMin.orderNo === '112', 'اعتُمدت العطاءات في ملف المناقصة');
  assert.ok(await page.isVisible('#bidsCard >> text=شركة (مثال) الأولى'));

  // لجنة التحليل: ترتيب وتوصية بالمرشح الأول
  await click('[data-act=cmIssue][data-k=analysis]'); const code2 = (await rec()).cmte.analysis.code;
  await click('#swUser'); await click('#login [data-lr=analysis]'); await page.fill('#lgCode', code1); await page.fill('#lgName', 'م. ج (مثال)'); await click('#lgGo');
  assert.ok(await page.isVisible('#lgMsg >> text=الرمز غير صحيح') || await page.isVisible('#lgMsg >> text=ليس لـ'), 'رمز الفتح لا يفتح التحليل');
  await page.fill('#lgCode', code2); await click('#lgGo'); await click('[data-act=cmOpen]');
  assert.strictEqual(await page.locator('[data-mb$=".rank"]').count(), 2, 'التحليل على العطاءات المعتمدة');
  assert.ok(!(await page.locator('[data-act=minAdd]').count()), 'لجنة التحليل لا تضيف عطاءات');
  await click('[data-act=minRank]'); await click('[data-act=cmSubmit]');
  R = await rec(); assert.ok(R.cmte.analysis.status === 'submitted' && !R.tender.winner, 'سلّمت لجنة التحليل');
  await click('#swUser'); await click('#login [data-lr=staff]'); await click('#lgGo');
  await click('nav [data-view=contracts]'); await page.click('tr:has-text("تأهيل شارع (مثال)")'); await page.waitForTimeout(80);
  if (!await page.locator('#cmteCard').count()) await click('.tabs [data-act=tab][data-tab=tender]');
  await click('[data-act=cmApprove][data-k=analysis]');
  R = await rec(); assert.strictEqual(R.tender.winner, 'شركة (مثال) الأولى', 'المرشح الأول بعد الاعتماد');

  // حسابات الموظفين: بعد أول حساب يُطلب الدخول
  await click('nav [data-view=settings]');
  assert.ok(await page.isVisible('#usersCard >> text=لا حسابات بعد'));
  await page.fill('#uName', 'سيف (مثال)'); await page.fill('#uPw', '123'); await page.fill('#uPw2', '123'); await click('[data-act=uAdd]');
  assert.ok(await page.isVisible('#umsg >> text=6 أحرف'));
  await page.fill('#uPw', 'secret-1'); await page.fill('#uPw2', 'secret-1'); await click('[data-act=uAdd]'); await page.waitForTimeout(300);
  assert.ok(await page.isVisible('#usersCard td >> text=سيف (مثال)') && await page.isVisible('#user >> text=سيف (مثال)'), 'أول حساب مسؤول ومُسجَّل الدخول');
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-settings-v1')).users[0]);
  assert.ok(st.hash && st.salt && !JSON.stringify(st).includes('secret-1') && st.admin, 'كلمة المرور مخزنة مشفرة');
  await page.reload(); await page.waitForTimeout(200);
  assert.ok(await page.isVisible('#login') && (await page.locator('#main').innerHTML()) === '', 'شاشة الدخول عند التشغيل ولا بيانات خلفها');
  await shot('c4-login');
  await page.fill('#lgPw', 'wrong-pw'); await click('#lgGo'); await page.waitForTimeout(300);
  assert.ok(await page.isVisible('#lgMsg >> text=كلمة المرور غير صحيحة'));
  await page.fill('#lgPw', 'secret-1'); await click('#lgGo'); await page.waitForTimeout(300);
  assert.ok(await page.isHidden('#login') && await page.isVisible('#user >> text=سيف (مثال)'), 'الدخول بكلمة المرور');
  const au = await page.evaluate(() => JSON.parse(localStorage.getItem('anbar-contracts-audit-v1') || '[]').map(a => a.who || '').filter(Boolean));
  assert.ok(au.includes('لجنة: م. ب (مثال)'), 'اسم العضو في سجل التدقيق');

  await browser.close();
  assert.deepStrictEqual(errors, [], 'أخطاء في الصفحة: ' + errors.join(' | '));
  console.log('✓ اللجان: الرمز، نافذة اللجنة المقيدة، المسودة، التسليم، الاعتماد، التحليل، حسابات الموظفين');
})().catch(e => { console.error(e); process.exit(1); });
