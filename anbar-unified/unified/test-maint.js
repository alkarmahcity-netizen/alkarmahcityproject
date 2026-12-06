// اختبار تنبيه الصيانة والاستلام النهائي في الموقف العام (2.20.0):
//  • منجز بلا استلام أولي: الصيانة 360 يوماً من «تاريخ الإنجاز الفعلي» — يظهر المتبقي، أو التجاوز، أو طلب إدخال التاريخ.
//  • صدر استلام أولي (نظام الاستلام): المتبقي للاستلام النهائي حتى نهاية الصيانة في المحضر.
//  • صدر استلام نهائي: لا تنبيه.  • غير منجز وبلا استلام: لا شيء.
//  • يظهر في جدول الموقف، وفي مؤشر «الصيانة والاستلام النهائي»، وفي التصفية، وفي بطاقة المشروع، وفي إنذارات مركز القيادة.
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const T = path.join(os.tmpdir(), 'uni-maint'); fs.rmSync(T, { recursive: true, force: true });
const mk = n => { const d = path.join(T, n); fs.mkdirSync(d, { recursive: true }); return d; }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const day = k => { const t = new Date(); const u = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) + k * 864e5; return new Date(u).toISOString().slice(0, 10); };
(async () => {
  const RG = mk('r');
  const ac = (type, mEnd, status) => ({ ac: { records: [{ type, typeLabel: type === 'pac' ? 'محضر الاستلام الأولي' : 'الاستلام النهائي', serial: type.toUpperCase() + '-1', status: status || 'active', statusLabel: '', mEnd }], at: new Date().toISOString() } });
  fs.writeFileSync(path.join(RG, 'registry.json'), JSON.stringify({ projects: [
    { fileNo: '801', name: 'مدرسة منجزة قبل 100 يوم', contractor: 'شركة أ', status: 'منجز', actualEnd: day(-100), actualPct: 100 },
    { fileNo: '802', name: 'طريق منجز قبل 350 يوماً', contractor: 'شركة ب', status: 'منجز', actualEnd: day(-350), actualPct: 100 },
    { fileNo: '803', name: 'جسر منجز قبل 400 يوم', contractor: 'شركة ج', status: 'منجز', actualEnd: day(-400), actualPct: 100 },
    { fileNo: '804', name: 'مستوصف منجز بلا تاريخ', contractor: 'شركة د', status: 'منجز', actualPct: 100 },
    { fileNo: '805', name: 'مجمع صدر له استلام أولي', contractor: 'شركة هـ', status: 'منجز', actualEnd: day(-20), actualPct: 100 },
    { fileNo: '806', name: 'ملعب صدر له استلام نهائي', contractor: 'شركة و', status: 'منجز', actualEnd: day(-500), actualPct: 100 },
    { fileNo: '807', name: 'مشروع مستمر', contractor: 'شركة ز', status: 'مستمر', actualPct: 40 }],
    links: { '805': ac('pac', day(45)), '806': ac('fac', day(-200), 'closed') }, source: 'test', updated: '2026-12-01' }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: mk('d'), ANBAR_REG_DIR: RG, UNI_AC_PORT: '48453', UNI_NO_INTRO: '1', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1' } });
  const pg = await app.firstWindow(); await pg.waitForLoadState('domcontentloaded'); await sleep(1500);
  await pg.evaluate(() => window.desktop.go('sit')); await sleep(1500);
  const M = await pg.evaluate(() => { const S = AnbarReg.state(), o = {}; S.projects.forEach(p => { o[p.fileNo] = window.SitMaint(p, S.links[p.fileNo] || {}); }); return o; });
  ok('801 منجز قبل 100 يوم: «الصيانة: متبقٍّ 260 يوماً من 360»', M['801'] && M['801'].days === 260 && /متبقٍّ 260 يوماً من 360/.test(M['801'].txt) && M['801'].sev === 'ok', JSON.stringify(M['801']));
  ok('802 منجز قبل 350 يوماً: 10 أيام متبقية، تنبيه (خلال 30 يوماً)', M['802'] && M['802'].days === 10 && M['802'].sev === 'warn', JSON.stringify(M['802']));
  ok('803 منجز قبل 400 يوم: «انتهت الصيانة منذ 40 يوماً — لم يصدر استلام أولي»', M['803'] && M['803'].days === -40 && /منذ 40 يوماً/.test(M['803'].txt) && M['803'].sev === 'bad', JSON.stringify(M['803']));
  ok('804 منجز بلا تاريخ: يطلب إدخال تاريخ الإنجاز الفعلي', M['804'] && M['804'].days == null && /أدخل «تاريخ الإنجاز الفعلي»/.test(M['804'].txt), JSON.stringify(M['804']));
  ok('805 بعد الاستلام الأولي: «متبقٍّ 45 يوماً للاستلام النهائي» من نهاية الصيانة في المحضر (لا من تاريخ الإنجاز)', M['805'] && M['805'].k === 'pac' && M['805'].days === 45 && /45 يوماً للاستلام النهائي/.test(M['805'].txt) && M['805'].end === day(45), JSON.stringify(M['805']));
  ok('806 صدر الاستلام النهائي: لا تنبيه', M['806'] && M['806'].k === 'fin', JSON.stringify(M['806']));
  ok('807 مستمر بلا استلام: لا شيء', M['807'] === null, JSON.stringify(M['807']));
  const tbl = await pg.evaluate(() => { const o = {}; document.querySelectorAll('tr[data-fn]').forEach(tr => { const c = tr.querySelector('.chip.mt'); o[tr.dataset.fn] = c ? c.textContent.trim() : ''; }); return o; });
  ok('جدول الموقف: شارة الصيانة على المنجزة وعلى ما بعد الاستلام الأولي، ولا شارة للنهائي والمستمر', /260 يوماً/.test(tbl['801']) && /45 يوماً للاستلام النهائي/.test(tbl['805']) && /منذ 40 يوماً/.test(tbl['803']) && tbl['806'] === '' && tbl['807'] === '', JSON.stringify(tbl));
  const kpi = await pg.evaluate(() => { const k = document.querySelector('[data-kfx="mt"]'); return k ? k.textContent.replace(/\s+/g, ' ') : ''; });
  ok('مؤشر «الصيانة والاستلام النهائي»: 5 مشاريع — 4 منجزة في الصيانة و1 بعد الاستلام الأولي — 1 تجاوزت', /الصيانة والاستلام النهائي\s*5/.test(kpi) && /4 منجز في الصيانة/.test(kpi) && /1 بعد الاستلام الأولي/.test(kpi) && /1 تجاوزت الموعد/.test(kpi), kpi);
  await pg.evaluate(() => document.querySelector('[data-kfx="mt"]').click()); await sleep(500);
  const f1 = await pg.evaluate(() => [...document.querySelectorAll('tr[data-fn]')].map(t => t.dataset.fn).sort().join(','));
  ok('الضغط على المؤشر يصفّي الجدول على المشاريع الخمسة', f1 === '801,802,803,804,805', f1);
  await pg.evaluate(() => { const fx = document.getElementById('fx'); fx.value = 'mtw'; fx.dispatchEvent(new Event('change', { bubbles: true })); window.SitRender && window.SitRender(); }); await sleep(500);
  const f2 = await pg.evaluate(() => [...document.querySelectorAll('tr[data-fn]')].map(t => t.dataset.fn).sort().join(','));
  ok('تصفية «تجاوزت الموعد أو خلال 30 يوماً»: 802 و803 و804', f2 === '802,803,804', f2);
  await pg.evaluate(() => { const fx = document.getElementById('fx'); fx.value = ''; window.SitRender && window.SitRender(); });
  const dr = async fn => { await pg.evaluate(f => window.SitOpen(f), fn); await sleep(400); return pg.evaluate(() => document.getElementById('drawer').textContent.replace(/\s+/g, ' ')); };
  const d5 = await dr('805'), d1 = await dr('801');
  const dmy = s => { const [y, m, d] = s.split('-'); return `${+d}/${+m}/${y}`; };
  ok('بطاقة المشروع بعد الاستلام الأولي: «الاستلام النهائي — متبقٍّ 45 يوماً» ونهاية الصيانة d/m/y من المحضر', /الاستلام النهائي\s*متبقٍّ 45 يوماً للاستلام النهائي/.test(d5) && d5.includes(dmy(day(45))) && /من محضر الاستلام الأولي/.test(d5), d5.slice(d5.indexOf('الاستلام النهائي') - 10, d5.indexOf('الاستلام النهائي') + 140));
  ok('بطاقة المشروع المنجز: «الصيانة (360 يوماً) — متبقٍّ 260» ونهايتها من تاريخ الإنجاز الفعلي', /الصيانة \(360 يوماً\)\s*الصيانة: متبقٍّ 260 يوماً/.test(d1) && d1.includes(dmy(day(260))) && /من تاريخ الإنجاز الفعلي/.test(d1), d1.slice(d1.indexOf('الصيانة (360'), d1.indexOf('الصيانة (360') + 140));
  await pg.evaluate(() => window.desktop.go('cc')); await sleep(1800);
  const cc = await pg.evaluate(() => (document.getElementById('ccA') || {}).textContent || '');
  ok('مركز القيادة: إنذار تجاوز الصيانة دون استلام نهائي، وتنبيه ما ينتهي خلال 30 يوماً', /1 مشروعاً تجاوز موعد انتهاء الصيانة/.test(cc) && /الصيانة: 1 مشروعاً تنتهي صيانته خلال 30 يوماً/.test(cc), cc.replace(/\s+/g, ' ').slice(0, 500));
  await app.close();
  R.forEach(r => console.log(r[0], r[1], r[0] === 'FAIL' ? '\n     ' + r[2] : ''));
  const f = R.filter(r => r[0] === 'FAIL').length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
