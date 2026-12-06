// كتابا التوقف والاستئناف (برنامج المدد) بصيغة القسم الثابتة: تتغير التواريخ والأرقام واسم المشروع والشركة فقط
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const R = []; const ok = (n, c, d = '') => R.push([c ? 'PASS' : 'FAIL', n, d]);
const AR = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
(async () => { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'dord-')); const mk = n => { const d = path.join(T, n); fs.mkdirSync(d); return d; };
  const DD = mk('d'); fs.writeFileSync(path.join(DD, 'auth.json'), JSON.stringify({ du: null }));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', __dirname], env: { ...process.env, UNI_MULTI: mk('u'), UNI_DATA_DIR: DD, ANBAR_REG_DIR: mk('r'), UNI_AC_PORT: '48618', UNI_NO_JSONSCAN: '1', UNI_NO_LINKREFRESH: '1', UNI_NO_INTRO: '1' } });
  const pg = await app.firstWindow(); await sleep(1500); await pg.evaluate(() => window.desktop.go('du')); await sleep(3500);
  const V = c => app.evaluate(async (_, c) => global.__uni.views.du.webContents.executeJavaScript(c), c);
  const body = (p, cases, cc) => V(`(async()=>{Object.assign(S.p,${JSON.stringify(p)});S.cases=${JSON.stringify(cases)}.map(x=>Object.assign(newCase(x.type),x));S.cc=${cc};S.sel={t:'case'};S.mems=[{name:'أ',role:'عضواً'},{name:'ب',role:'رئيس اللجنة'}];setView('proj');$('printSel').value='o';upd();await new Promise(r=>setTimeout(r,900));
    const o=document.querySelector('#out .page.po');return o?{sub:o.querySelector('.osub').textContent.replace(/\\s+/g,' ').trim(),op:o.querySelector('.op').textContent.replace(/\\s+/g,' ').trim()}:null;})()`);
  const FINE = AR('وبخصوص التأخير الحاصل بصرف المستحقات المالية بالإمكان تقديم طلب اعفاء من الغرامات التأخيرية بعد انجاز المشروع بالكامل وقبل صدور شهادة الاستلام الاولي استناداً الى قراري مجلس الوزراء رقم (7) لسنة 2016 و (109) لسنة 2017 او بموجب التعليمات الصادرة عن وزارة التخطيط / دائرة العقود الحكومية العامة بموجب كتابها بالعدد (4/7/33814) في 2025/9/9 ونحملكم المسؤولية القانونية عن صحة الأوراق والوثائق المقدمة.');
  const s = await body({ name: 'مشروع تجريبي', contractor: 'المشارق', coSuffix: 'للمقاولات', regime: '2014' }, [{ id: 's1', type: 'stop', cause: 'pay', adv: '1', reNo: '10', reDate: '2026-06-24', memoDate: '2026-09-14', eff: '2026-06-24' }], 0);
  ok('stop (unpaid dues): subject «توقف عمل ناتج عن عدم صرف المستحقات المالية»', s && s.sub === 'م/ توقف عمل ناتج عن عدم صرف المستحقات المالية', s && s.sub);
  const S1 = AR('كتابكم المرقم (10) في 2026/6/24 والمتضمن طلب توقف عمل للمشروع أعلاه والمحال بعهدة شركة (المشارق) للمقاولات.. وبناءً على ما جاء بمطالعة لجنة المدد الإضافية بتاريخ 2026/9/14 نود اعلامكم بانه قد تم تأشير توقف العمل اعتباراً من تاريخ 2026/6/24 بسبب تأخر صرف المستحقات المالية للسلفة رقم (1) على ان لا تترتب اي التزامات مالية لصالح الشركة، ونحيطكم علماً ان توقف العمل يتم وفقاً للضوابط رقم (6) /أولاً من تعليمات تنفيذ العقود رقم (2) لسنة 2014 والضوابط الملحقة، ') + FINE;
  ok('stop letter = the department wording word for word', s && s.op === S1, s && s.op);
  const r = await body({ name: 'مشروع تجريبي 2', contractor: 'شريان الاعمار والبناء', coSuffix: 'للمقاولات', regime: '2014' }, [{ id: 's2', type: 'stop', cause: 'pay', adv: '2', reNo: '9', reDate: '2026-09-01', memoDate: '2026-09-10', eff: '2026-09-01' }, { id: 'r1', type: 'resume', link: 's2', reNo: '15', reDate: '2026-10-18', memoDate: '2026-10-25', eff: '2026-10-18' }], 1);
  const R1 = AR('كتابكم المرقم (15) في 2026/10/18 والمتضمن استئناف عمل للمشروع أعلاه والمحال بعهدة شركة (شريان الاعمار والبناء) للمقاولات.. وبناءً على ما جاء بمطالعة لجنة المدد الإضافية بتاريخ 2026/10/25 نود اعلامكم بانه قد تم تأشير استئناف العمل في المشروع اعتباراً من تاريخ 2026/10/18، ') + FINE;
  ok('resume letter (after an unpaid-dues stop) = the department wording word for word', r && r.sub === 'م/ استئناف عمل' && r.op === R1, r && r.op);
  const w = await body({ name: 'مشروع 3', contractor: 'شركة س', coSuffix: 'للمقاولات', regime: '2014' }, [{ id: 's3', type: 'stop', cause: 'weather', reNo: '3', reDate: '2026-01-05', memoDate: '2026-01-10', eff: '2026-01-05' }], 0);
  ok('a stop for another reason (weather): same fixed wording, without the unpaid-dues paragraph', w && /على ان لا تترتب اي التزامات مالية لصالح الشركة، ونحيطكم علماً ان توقف العمل يتم وفقاً للضوابط رقم/.test(w.op) && !/وبخصوص التأخير الحاصل/.test(w.op), w && w.op);

  /* تعديل المتن مباشرة في المعاينة */
  const ed = JSON.parse(await V(`(async()=>{const W=()=>new Promise(r=>setTimeout(r,500));const b=document.getElementById('op2Box');if(!b)return JSON.stringify({err:'no box'});
    b.focus();const sel=getSelection();sel.selectAllChildren(b);sel.collapseToEnd();document.execCommand('insertText',false,' نص أضافه القسم يدوياً.');b.dispatchEvent(new Event('input',{bubbles:true}));b.blur();await W();
    const d=S.cases[S.cc],a={saved:d.body,shown:document.getElementById('op2Box').innerText,custom:document.getElementById('op2Box').classList.contains('custom'),fld:(document.querySelector('[data-op2body]')||{}).value||''};
    d.eff='2026-02-01';upd();await W();a.afterDate=document.getElementById('op2Box').innerText;
    const rb=[...document.querySelectorAll('button')].find(x=>/استرجاع النص التلقائي \\(صيغة القسم\\)/.test(x.textContent));a.rbEnabled=!!rb&&!rb.disabled;if(rb)rb.click();await W();
    a.reset=document.getElementById('op2Box').innerText;a.bodyAfterReset=S.cases[S.cc].body||'';return JSON.stringify(a);})()`));
  ok('the letter body can be edited directly in the preview; the edit is saved with the case and shown in the form field', /نص أضافه القسم يدوياً\./.test(ed.saved || '') && /نص أضافه القسم يدوياً/.test(ed.shown || '') && ed.custom && /نص أضافه القسم يدوياً/.test(ed.fld), JSON.stringify(ed).slice(0, 300));
  ok('the edited text is kept when a date field changes afterwards', /نص أضافه القسم يدوياً/.test(ed.afterDate || ''), (ed.afterDate || '').slice(-80));
  ok('«↺ استرجاع النص التلقائي» returns to the department wording (with the new date)', ed.rbEnabled && !ed.bodyAfterReset && !/نص أضافه القسم/.test(ed.reset || '') && /٢٠٢٦\/٢\/١/.test(ed.reset || ''), JSON.stringify({rb:ed.rbEnabled,b:ed.bodyAfterReset.slice(0,40),r:(ed.reset||'').match(/اعتباراً من تاريخ .{0,15}/)}));
  const e = await app.evaluate(() => (global.__uniErrors || []).slice()); ok('no JavaScript errors', e.length === 0, e.join(' | ').slice(0, 300));
  await app.close(); R.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + String(x[2]).slice(0, 400) : '')); console.log(`${R.filter(x => x[0] === 'PASS').length}/${R.length}`); process.exit(R.every(x => x[0] === 'PASS') ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
