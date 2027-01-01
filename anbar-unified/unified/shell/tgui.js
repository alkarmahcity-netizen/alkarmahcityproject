/* 2.38.0 نافذة «✈ إشعارات تليغرام» داخل خريطة الترابط — للمدير فقط. الرمز يُكتب هنا ويذهب مباشرة إلى البرنامج الرئيسي مشفّراً،
   ولا يُعرض بعد حفظه. الربط برابط ورمز لمرة واحدة (10 دقائق). */
(function(){
const D=window.desktop||{};if(!D.tg)return;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dlg=null,linkInfo=null,msg='';
function box(){if(dlg)return dlg;dlg=document.createElement('div');dlg.id='tgDlg';dlg.hidden=true;document.body.appendChild(dlg);
  dlg.addEventListener('click',async e=>{if(e.target===dlg){dlg.hidden=true;return;}const b=e.target.closest('[data-t]');if(!b)return;const k=b.dataset.t;
    if(k==='x'){dlg.hidden=true;return;}
    if(k==='save'){const i=dlg.querySelector('#tgTok'),v=i.value;i.value='';b.disabled=true;msg='⏳ جارٍ التحقق من الرمز…';draw();const r=await D.tg.token(v);msg=r&&r.ok?(v?'✅ تم حفظ الرمز — البوت: @'+esc(r.bot):'تم حذف الرمز'):'<span class="er">'+esc(r&&r.error||'تعذّر الحفظ')+'</span>';draw();return;}
    if(k==='gc'){const n=dlg.querySelector('#gcN'),u=dlg.querySelector('#gcU'),r=dlg.querySelector('#gcR');if(!u.value.trim()){msg='<span class="er">الصق رابط Webhook للمساحة</span>';draw();return;}
      b.disabled=true;msg='⏳ جارٍ إرسال رسالة تأكيد إلى المساحة…';draw();const x=await D.tg.gchat(n.value,u.value,r.value);msg=x&&x.ok?'✅ رُبطت المساحة — تفقّد رسالة التأكيد فيها':'<span class="er">'+esc(x&&x.error||'تعذّر')+'</span>';draw();return;}
    if(k==='wa'){b.disabled=true;const r=await D.tg.wa(b.dataset.m==='1');msg=r&&r.ok&&r.via==='inapp'?'✅ نُسخ الموقف وفُتحت نافذة واتساب داخل البرنامج — اختر المجموعة والصق (Ctrl+V) ثم إرسال':r&&r.ok?(r.via==='none'?'<span class="er">لم يُعثر على واتساب في هذه الحاسبة — النص منسوخ: افتح واتساب والصق (Ctrl+V)</span>':'✅ نُسخ الموقف وفُتح واتساب'+(r.via==='web'?' ويب':'')+' — اختر المجموعة أو الشخص، وإن لم يظهر النص اضغط Ctrl+V، ثم إرسال'):'<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='mph'){const i=dlg.querySelector('#waMph');const r=await D.tg.mgrPhone(i.value);msg=r&&r.ok?(i.value.trim()?'✅ حُفظ رقم المدير — «موقف المدير» يُفتح الآن على محادثته مباشرة':'حُذف رقم المدير'):'<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='rc'){b.disabled=true;const r=await D.tg.recent();msg=r&&r.ok?(r.n?`✅ أُضيف ${r.n} إشعار من أوامر آخر 7 أيام — اضغط «📲 إرسال» بجانب كل اسم`:'لا أسماء لها هواتف في أوامر آخر 7 أيام (تحقق أن الأسماء مطابقة لقائمة المهندسين وأن لها أرقاماً)'):'<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='wl'){await D.tg.waLogin();msg='📱 فُتحت نافذة واتساب: في الهاتف ← واتساب ← الأجهزة المرتبطة ← ربط جهاز ← امسح رمز QR الظاهر. يبقى الربط محفوظاً على هذه الحاسبة.';draw();return;}
    if(k==='wo'){if(!confirm('فصل واتساب عن هذا البرنامج؟ سيُطلب مسح رمز QR من جديد.'))return;await D.tg.waLogout();msg='تم فصل واتساب عن البرنامج';draw();return;}
    if(k==='qs'){b.disabled=true;const r=await D.tg.qsend(b.dataset.id);msg=r&&r.ok?'✅ فُتحت محادثة '+esc(b.dataset.n)+(r.via==='inapp'?' في نافذة واتساب داخل البرنامج':' في واتساب')+' والنص جاهز — اضغط إرسال (وإن لم يظهر النص: Ctrl+V)':'<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='qd'){await D.tg.qdrop(b.dataset.id);draw();return;}
    if(k==='del'){if(!confirm('حذف رمز البوت من هذه الحاسبة؟ تتوقف الإشعارات.'))return;await D.tg.token('');msg='تم حذف الرمز';draw();return;}
    if(k==='mgr'||k==='grp'){const r=await D.tg.link(k);if(r&&r.ok){linkInfo=r;msg='';try{window.open(r.url,'_blank');}catch(_){}}else msg='<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='un'){if(!confirm('إيقاف الإشعارات عن «'+b.dataset.n+'»؟'))return;await D.tg.unlink(b.dataset.id);draw();return;}
    if(k==='test'){b.disabled=true;msg='⏳ جارٍ الإرسال…';draw();const r=await D.tg.test();msg=r&&r.error?'<span class="er">'+esc(r.error)+'</span>':`✅ أُرسل الموقف اليومي إلى ${r.sent} محادثة`+(r.failed&&r.failed.length?' — <span class="er">تعذّر: '+esc(r.failed.join('، '))+'</span>':'');draw();return;}
    if(k==='pv'){const t=await D.tg.preview(b.dataset.m==='1');const pre=dlg.querySelector('#tgPv');pre.hidden=false;pre.innerHTML=t.replace(/<(?!\/?b>)[^>]*>/g,'');return;}});
  dlg.addEventListener('change',async e=>{if(e.target.id==='waIn'){await D.tg.waIn(e.target.checked);msg=e.target.checked?'✅ سيُفتح واتساب داخل البرنامج — اضغط «📱 ربط واتساب (QR)» أول مرة':'سيُفتح تطبيق واتساب المثبّت على الحاسبة';draw();return;}if(e.target.id==='pplOn'){await D.tg.ppl(e.target.checked);msg=e.target.checked?'✅ فُعّل — تُرصد الأوامر الإدارية والاستلام وأوامر التغيير والمدد من الآن (لا يُرسل شيء عن ما سبق)':'أُوقف إشعار الأشخاص';draw();return;}if(e.target.id==='waOn'){await D.tg.waOn(e.target.checked);msg=e.target.checked?'✅ سيذكّرك البرنامج في وقت الموقف اليومي وعند توقف أي مشروع':'أُوقف التذكير';draw();return;}if(e.target.id==='tgHr'){await D.tg.hour(e.target.value);msg='✅ حُفظ وقت الإرسال';draw();}});
  D.tg.on(s=>{if(s&&!s.linking)linkInfo=null;if(!dlg.hidden)draw(s);});return dlg;}
async function draw(s0){const s=s0||await D.tg.state();if(!s){dlg.innerHTML='<div class="tgb"><p>🔒 للمدير فقط.</p><button class="btn" data-t="x">إغلاق</button></div>';return;}
  const R=s.recips||[],hrs=Array.from({length:24},(_,h)=>`<option value="${h}"${h===s.hour?' selected':''}>${String(h).padStart(2,'0')}:00</option>`).join('');
  const ic=r=>r.kind==='gchat'?'💬':'✈';
  dlg.innerHTML=`<div class="tgb"><div class="row" style="justify-content:space-between"><h3>🔔 الإشعارات — واتساب</h3><button class="btn sm" data-t="x">✕</button></div>
   <p class="mu">يُجهّز البرنامج على <b>هذه الحاسبة</b> إشعارات واتساب: الموقف اليومي، وتوقف أي مشروع، وأسماء الأوامر الإدارية والسلف. المبالغ في رسالة المدير فقط.</p>
   <h4>👤 إشعار الأشخاص على أرقامهم (واتساب)</h4>
   <label class="row" style="gap:6px"><input type="checkbox" id="pplOn"${s.ppl?' checked':''}> عند إدخال أمر إداري فيه اسم مهندس له هاتف ← يُشعَر هو؛ وعند صدور الاستلام أو أمر تغيير أو سلفة أو مدة أو إطلاق التأمينات ← يُشعَر المهندس المقيم للمشروع</label>
   <p class="mu">الهواتف من «قائمة المشرفين / الكادر الهندسي» في البرنامج. يُجهَّز كل إشعار هنا، وزر «📲 إرسال» يفتح محادثة الشخص في واتساب والنص مكتوب.</p>
   ${(s.queue||[]).length?`<div class="wq">${s.queue.map(q=>`<div class="rc"><span><b>${esc(q.name)}</b> <small>${esc(q.phone)}</small><br><small>${esc(q.text.split('\n')[1]||'')}</small></span><span style="display:flex;gap:4px"><button class="btn pri sm" data-t="qs" data-id="${esc(q.id)}" data-n="${esc(q.name)}">📲 إرسال</button><button class="btn sm" data-t="qd" data-id="${esc(q.id)}">حذف</button></span></div>`).join('')}</div>`:(s.ppl?'<p class="mu">لا إشعارات بانتظار الإرسال.</p>':'')}
   <div class="row"><button class="btn sm" data-t="rc">📌 إشعار أسماء الأوامر الإدارية لآخر 7 أيام</button></div>
   <div class="wain"><label class="row" style="gap:6px"><input type="checkbox" id="waIn"${s.waIn?' checked':''}> <b>فتح واتساب داخل البرنامج</b> (واتساب ويب — يُربط مرة واحدة بمسح رمز QR من الهاتف؛ لا يحتاج تثبيت واتساب على الحاسبة)</label>
   <div class="row" style="margin-top:6px"><button class="btn sm" data-t="wl">📱 ربط واتساب (QR) / فتح النافذة</button><button class="btn sm" data-t="wo">فصل الربط</button></div>
   <p class="mu">النافذة تُفتح عند الإرسال فقط وتُغلق بعده فلا تُبطئ البرنامج. الإرسال يبقى بضغطة منك على زر الإرسال في واتساب.</p></div>
   <h4>📲 الموقف إلى مجموعة واتساب (مجاني — الإرسال بضغطة منك)</h4>
   <p class="mu">ينسخ البرنامج الموقف ويفتح واتساب على هذه الحاسبة؛ تختار مجموعة القسم أو اللجنة وتضغط إرسال. الإرسال التلقائي الكامل لواتساب يحتاج حساب أعمال مدفوعاً من Meta.</p>
   <div class="row"><button class="btn pri" data-t="wa" data-m="0">📲 موقف اللجان إلى واتساب (دون مبالغ)</button><button class="btn" data-t="wa" data-m="1">📲 موقف المدير (مع المبالغ)${s.mgrPhone?' → '+esc(s.mgrPhone):''}</button></div>
   <div class="row" style="margin-top:6px"><span>رقم هاتف المدير (واتساب):</span><input id="waMph" inputmode="tel" dir="ltr" style="max-width:170px" placeholder="07XXXXXXXXX" value="${esc(s.mgrPhone||'')}"><button class="btn sm" data-t="mph">حفظ الرقم</button></div>
   <label class="row" style="margin-top:6px;gap:6px"><input type="checkbox" id="waOn"${s.wa?' checked':''}> ذكّرني على هذه الحاسبة في وقت الموقف اليومي وعند توقف أي مشروع${s.lastWa?` <span class="mu">· آخر إرسال إلى واتساب: ${esc(s.lastWa)}</span>`:''}</label>
   <h4>⏰ وقت الموقف اليومي</h4><div class="row"><select id="tgHr">${hrs}</select><span class="mu">يظهر التذكير بإرسال الموقف إلى واتساب بعد هذا الوقت (أو عند تشغيل البرنامج إن فاته).</span></div>
   ${s.err?`<p class="er">آخر خطأ: ${esc(s.err)}</p>`:''}
   <div class="row" style="margin-top:12px"><button class="btn" data-t="pv" data-m="0">معاينة رسالة اللجان</button><button class="btn" data-t="pv" data-m="1">معاينة رسالة المدير</button></div>
   <pre id="tgPv" hidden></pre><p class="mu">${msg}</p>
   ${R.length?`<details style="margin-top:10px"><summary class="mu">مستلمون من إعدادات سابقة (${R.length}) — يمكن إيقافهم</summary>${R.map(r=>`<div class="rc"><span>${ic(r)} <b>${esc(r.title)}</b></span><button class="btn sm" data-t="un" data-id="${esc(r.id)}" data-n="${esc(r.title)}">إيقاف</button></div>`).join('')}</details>`:''}
   </div>`;}
document.addEventListener('click',e=>{if(!e.target.closest('[data-tgopen]'))return;box().hidden=false;msg='';draw();});
window.TgUI={open(){box().hidden=false;msg='';draw();}};
try{D.onFin&&D.onFin(()=>{if(dlg&&!dlg.hidden)draw();});}catch(_){}
/* تذكير داخل البرنامج (إضافة لإشعار ويندوز) */
D.tg.onRemind&&D.tg.onRemind(x=>{let t=document.getElementById('waToast');if(!t){t=document.createElement('div');t.id='waToast';document.body.appendChild(t);
  t.addEventListener('click',async e=>{const b=e.target.closest('[data-w]');if(!b)return;if(b.dataset.w==='open'){t.hidden=true;window.TgUI&&TgUI.open();return;}if(b.dataset.w==='go'){b.disabled=true;let r=null;try{r=await D.tg.wa(false);}catch(err){r={error:err.message};}b.disabled=false;t.querySelector('span').textContent=r&&r.ok?(r.via==='none'?'لم يُعثر على واتساب — النص منسوخ: افتح واتساب والصق (Ctrl+V)':'✅ نُسخ الموقف وفُتح واتساب — اختر المجموعة، والصق (Ctrl+V) إن لم يظهر النص، ثم إرسال'):'تعذّر: '+((r&&r.error)||'خطأ غير معروف');setTimeout(()=>{t.hidden=true;},r&&r.ok?9000:12000);}else t.hidden=true;});}
  if(x&&x.kind==='sent'){t.hidden=true;return;}
  if(x&&(x.kind==='people'||x.kind==='open')){t.innerHTML=`<span>📲 ${x.n?x.n+' ':''}إشعار للأشخاص بانتظار الإرسال إلى واتساب</span><button class="btn pri sm" data-w="open">عرض</button><button class="btn sm" data-w="x">لاحقاً</button>`;t.hidden=false;if(x.kind==='open')window.TgUI&&TgUI.open();return;}
  t.innerHTML=`<span>${x&&x.kind==='stop'?'⛔ توقف مشروع — أرسل الموقف إلى واتساب':'📋 الموقف اليومي جاهز للإرسال إلى واتساب'}</span><button class="btn pri sm" data-w="go">📲 إرسال</button><button class="btn sm" data-w="x">لاحقاً</button>`;t.hidden=false;});
})();
