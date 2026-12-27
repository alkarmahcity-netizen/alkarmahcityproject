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
    if(k==='wa'){b.disabled=true;const r=await D.tg.wa(b.dataset.m==='1');msg=r&&r.ok?(r.via==='none'?'<span class="er">لم يُعثر على واتساب في هذه الحاسبة — النص منسوخ: افتح واتساب والصق (Ctrl+V)</span>':'✅ نُسخ الموقف وفُتح واتساب'+(r.via==='web'?' ويب':'')+' — اختر المجموعة أو الشخص، وإن لم يظهر النص اضغط Ctrl+V، ثم إرسال'):'<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='mph'){const i=dlg.querySelector('#waMph');const r=await D.tg.mgrPhone(i.value);msg=r&&r.ok?(i.value.trim()?'✅ حُفظ رقم المدير — «موقف المدير» يُفتح الآن على محادثته مباشرة':'حُذف رقم المدير'):'<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='rc'){b.disabled=true;const r=await D.tg.recent();msg=r&&r.ok?(r.n?`✅ أُضيف ${r.n} إشعار من أوامر آخر 7 أيام — اضغط «📲 إرسال» بجانب كل اسم`:'لا أسماء لها هواتف في أوامر آخر 7 أيام (تحقق أن الأسماء مطابقة لقائمة المهندسين وأن لها أرقاماً)'):'<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='qs'){b.disabled=true;const r=await D.tg.qsend(b.dataset.id);msg=r&&r.ok?'✅ فُتحت محادثة '+esc(b.dataset.n)+' في واتساب والنص جاهز — اضغط إرسال (وإن لم يظهر النص: Ctrl+V)':'<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='qd'){await D.tg.qdrop(b.dataset.id);draw();return;}
    if(k==='del'){if(!confirm('حذف رمز البوت من هذه الحاسبة؟ تتوقف الإشعارات.'))return;await D.tg.token('');msg='تم حذف الرمز';draw();return;}
    if(k==='mgr'||k==='grp'){const r=await D.tg.link(k);if(r&&r.ok){linkInfo=r;msg='';try{window.open(r.url,'_blank');}catch(_){}}else msg='<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='un'){if(!confirm('إيقاف الإشعارات عن «'+b.dataset.n+'»؟'))return;await D.tg.unlink(b.dataset.id);draw();return;}
    if(k==='test'){b.disabled=true;msg='⏳ جارٍ الإرسال…';draw();const r=await D.tg.test();msg=r&&r.error?'<span class="er">'+esc(r.error)+'</span>':`✅ أُرسل الموقف اليومي إلى ${r.sent} محادثة`+(r.failed&&r.failed.length?' — <span class="er">تعذّر: '+esc(r.failed.join('، '))+'</span>':'');draw();return;}
    if(k==='pv'){const t=await D.tg.preview(b.dataset.m==='1');const pre=dlg.querySelector('#tgPv');pre.hidden=false;pre.innerHTML=t.replace(/<(?!\/?b>)[^>]*>/g,'');return;}});
  dlg.addEventListener('change',async e=>{if(e.target.id==='pplOn'){await D.tg.ppl(e.target.checked);msg=e.target.checked?'✅ فُعّل — تُرصد الأوامر الإدارية والاستلام وأوامر التغيير والمدد من الآن (لا يُرسل شيء عن ما سبق)':'أُوقف إشعار الأشخاص';draw();return;}if(e.target.id==='waOn'){await D.tg.waOn(e.target.checked);msg=e.target.checked?'✅ سيذكّرك البرنامج في وقت الموقف اليومي وعند توقف أي مشروع':'أُوقف التذكير';draw();return;}if(e.target.id==='tgHr'){await D.tg.hour(e.target.value);msg='✅ حُفظ وقت الإرسال';draw();}});
  D.tg.on(s=>{if(s&&!s.linking)linkInfo=null;if(!dlg.hidden)draw(s);});return dlg;}
async function draw(s0){const s=s0||await D.tg.state();if(!s){dlg.innerHTML='<div class="tgb"><p>🔒 للمدير فقط.</p><button class="btn" data-t="x">إغلاق</button></div>';return;}
  const R=s.recips||[],hrs=Array.from({length:24},(_,h)=>`<option value="${h}"${h===s.hour?' selected':''}>${String(h).padStart(2,'0')}:00</option>`).join('');
  const ic=r=>r.kind==='gchat'?'💬':'✈';
  dlg.innerHTML=`<div class="tgb"><div class="row" style="justify-content:space-between"><h3>🔔 الإشعارات — واتساب و Google Chat</h3><button class="btn sm" data-t="x">✕</button></div>
   <p class="mu">يرسل البرنامج من <b>هذه الحاسبة فقط</b>: الموقف اليومي، وتوقف أي مشروع لحظة حدوثه، ووصول تقارير المقيمين الشهرية. المبالغ تصل للمدير فقط؛ المساحات الأخرى (القسم واللجان) تستلم الأعداد والنسب والأسماء.</p>
   <h4>👤 إشعار الأشخاص على أرقامهم (واتساب)</h4>
   <label class="row" style="gap:6px"><input type="checkbox" id="pplOn"${s.ppl?' checked':''}> عند إدخال أمر إداري فيه اسم مهندس له هاتف ← يُشعَر هو؛ وعند صدور الاستلام أو أمر تغيير أو سلفة أو مدة أو إطلاق التأمينات ← يُشعَر المهندس المقيم للمشروع</label>
   <p class="mu">الهواتف من «قائمة المشرفين / الكادر الهندسي» في البرنامج. يُجهَّز كل إشعار هنا، وزر «📲 إرسال» يفتح محادثة الشخص في واتساب والنص مكتوب.</p>
   ${(s.queue||[]).length?`<div class="wq">${s.queue.map(q=>`<div class="rc"><span><b>${esc(q.name)}</b> <small>${esc(q.phone)}</small><br><small>${esc(q.text.split('\n')[1]||'')}</small></span><span style="display:flex;gap:4px"><button class="btn pri sm" data-t="qs" data-id="${esc(q.id)}" data-n="${esc(q.name)}">📲 إرسال</button><button class="btn sm" data-t="qd" data-id="${esc(q.id)}">حذف</button></span></div>`).join('')}</div>`:(s.ppl?'<p class="mu">لا إشعارات بانتظار الإرسال.</p>':'')}
   <div class="row"><button class="btn sm" data-t="rc">📌 إشعار أسماء الأوامر الإدارية لآخر 7 أيام</button></div>
   <h4>📲 الموقف إلى مجموعة واتساب (مجاني — الإرسال بضغطة منك)</h4>
   <p class="mu">ينسخ البرنامج الموقف ويفتح واتساب على هذه الحاسبة؛ تختار مجموعة القسم أو اللجنة وتضغط إرسال. الإرسال التلقائي الكامل لواتساب يحتاج حساب أعمال مدفوعاً من Meta.</p>
   <div class="row"><button class="btn pri" data-t="wa" data-m="0">📲 موقف اللجان إلى واتساب (دون مبالغ)</button><button class="btn" data-t="wa" data-m="1">📲 موقف المدير (مع المبالغ)${s.mgrPhone?' → '+esc(s.mgrPhone):''}</button></div>
   <div class="row" style="margin-top:6px"><span>رقم هاتف المدير (واتساب):</span><input id="waMph" inputmode="tel" dir="ltr" style="max-width:170px" placeholder="07XXXXXXXXX" value="${esc(s.mgrPhone||'')}"><button class="btn sm" data-t="mph">حفظ الرقم</button></div>
   <label class="row" style="margin-top:6px;gap:6px"><input type="checkbox" id="waOn"${s.wa?' checked':''}> ذكّرني على هذه الحاسبة في وقت الموقف اليومي وعند توقف أي مشروع${s.lastWa?` <span class="mu">· آخر إرسال إلى واتساب: ${esc(s.lastWa)}</span>`:''}</label>
   <h4>١. ربط مساحة Google Chat (حساب القسم)</h4>
   <p class="mu">في Google Chat: افتح المساحة ← اسم المساحة ← <b>التطبيقات والعمليات المتكاملة</b> ← <b>Webhooks</b> ← إضافة (الاسم: برنامج الشؤون الهندسية) ← انسخ الرابط والصقه هنا. لكل لجنة مساحتها ورابطها.</p>
   <div class="row"><input id="gcN" placeholder="اسم المساحة (مثلاً: لجنة السلف)" style="flex:1;min-width:160px"><select id="gcR"><option value="grp">قسم / لجنة — دون مبالغ</option><option value="mgr">مدير القسم — كامل</option></select></div>
   <div class="row" style="margin-top:6px"><input type="password" id="gcU" autocomplete="off" spellcheck="false" placeholder="رابط Webhook: https://chat.googleapis.com/v1/spaces/…"><button class="btn pri" data-t="gc">ربط المساحة</button></div>
   <p class="mu">الرابط يُحفظ مشفّراً على هذه الحاسبة ولا يُعرض بعد الحفظ — من يملكه يستطيع الكتابة في المساحة.</p>
   <h4>٢. المستلمون (${R.length})</h4>${R.map(r=>`<div class="rc"><span>${ic(r)} ${r.role==='mgr'?'مدير القسم':'قسم / لجنة'}: <b>${esc(r.title)}</b> <small>${r.role==='mgr'?'كامل مع المبالغ':'دون مبالغ'}${r.kind!=='gchat'&&!s.has?' · متوقف (لا رمز بوت)':''}</small></span><button class="btn sm" data-t="un" data-id="${esc(r.id)}" data-n="${esc(r.title)}">إيقاف</button></div>`).join('')||'<p class="mu">لا مستلمين بعد.</p>'}
   <h4>٣. وقت الموقف اليومي</h4><div class="row"><select id="tgHr">${hrs}</select><span class="mu">آخر إرسال: ${esc(s.last||'—')} · يُرسل عند تشغيل البرنامج بعد هذا الوقت إن فاته.</span></div>
   ${s.err?`<p class="er">آخر خطأ: ${esc(s.err)}</p>`:''}
   <div class="row" style="margin-top:12px"><button class="btn" data-t="pv" data-m="0">معاينة رسالة اللجان</button><button class="btn" data-t="pv" data-m="1">معاينة رسالة المدير</button><button class="btn pri" data-t="test"${R.length?'':' disabled'}>إرسال الموقف الآن</button></div>
   <pre id="tgPv" hidden></pre><p class="mu">${msg}</p>
   <details style="margin-top:10px"><summary class="mu">✈ تليغرام (محجوب حالياً في العراق — يبقى للاستعمال إن رُفع الحجب)</summary>
   <h4>رمز البوت ${s.has?`<span class="ok">● محفوظ${s.bot?' — @'+esc(s.bot):''}</span>`:'<span class="er">● غير مُدخل</span>'}</h4>
   <div class="row"><input type="password" id="tgTok" autocomplete="off" spellcheck="false" placeholder="${s.has?'لتغييره الصق الرمز الجديد':'الصق رمز البوت من BotFather'}"><button class="btn pri" data-t="save">حفظ</button>${s.has?'<button class="btn" data-t="del">حذف</button>':''}</div>
   <p class="mu">الرمز من @BotFather ← /mybots ← Engdep_bot ← API Token. يُحفظ مشفّراً على هذه الحاسبة ولا يُعرض بعد الحفظ ولا يُزامَن.</p>
   <div class="row"><button class="btn" data-t="mgr"${s.has?'':' disabled'}>+ ربط المدير (محادثة خاصة)</button><button class="btn" data-t="grp"${s.has?'':' disabled'}>+ ربط مجموعة القسم أو لجنة</button></div>
   ${linkInfo?`<div class="lnk">⏳ بانتظار الربط (${linkInfo.mins} دقائق)… فُتح تليغرام على الرابط: <code>${esc(linkInfo.url)}</code><br>${/startgroup/.test(linkInfo.url)?'اختر المجموعة ثم أضف البوت (أو أرسل في المجموعة: <code>/start@'+esc(s.bot||'Engdep_bot')+' '+esc(linkInfo.code)+'</code>).':'اضغط «Start» في محادثة البوت (أو أرسل له: <code>/start '+esc(linkInfo.code)+'</code>).'}</div>`:''}
   </details></div>`;}
document.addEventListener('click',e=>{if(!e.target.closest('[data-tgopen]'))return;box().hidden=false;msg='';draw();});
window.TgUI={open(){box().hidden=false;msg='';draw();}};
try{D.onFin&&D.onFin(()=>{if(dlg&&!dlg.hidden)draw();});}catch(_){}
/* تذكير داخل البرنامج (إضافة لإشعار ويندوز) */
D.tg.onRemind&&D.tg.onRemind(x=>{let t=document.getElementById('waToast');if(!t){t=document.createElement('div');t.id='waToast';document.body.appendChild(t);
  t.addEventListener('click',async e=>{const b=e.target.closest('[data-w]');if(!b)return;if(b.dataset.w==='open'){t.hidden=true;window.TgUI&&TgUI.open();return;}if(b.dataset.w==='go'){const r=await D.tg.wa(false);t.querySelector('span').textContent=r&&r.ok?'✅ نُسخ وفُتح واتساب — اختر المجموعة ثم إرسال':'تعذّر';setTimeout(()=>{t.hidden=true;},6000);}else t.hidden=true;});}
  if(x&&(x.kind==='people'||x.kind==='open')){t.innerHTML=`<span>📲 ${x.n?x.n+' ':''}إشعار للأشخاص بانتظار الإرسال إلى واتساب</span><button class="btn pri sm" data-w="open">عرض</button><button class="btn sm" data-w="x">لاحقاً</button>`;t.hidden=false;if(x.kind==='open')window.TgUI&&TgUI.open();return;}
  t.innerHTML=`<span>${x&&x.kind==='stop'?'⛔ توقف مشروع — أرسل الموقف إلى واتساب':'📋 الموقف اليومي جاهز للإرسال إلى واتساب'}</span><button class="btn pri sm" data-w="go">📲 إرسال</button><button class="btn sm" data-w="x">لاحقاً</button>`;t.hidden=false;});
})();
