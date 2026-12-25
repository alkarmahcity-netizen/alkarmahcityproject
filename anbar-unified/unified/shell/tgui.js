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
    if(k==='del'){if(!confirm('حذف رمز البوت من هذه الحاسبة؟ تتوقف الإشعارات.'))return;await D.tg.token('');msg='تم حذف الرمز';draw();return;}
    if(k==='mgr'||k==='grp'){const r=await D.tg.link(k);if(r&&r.ok){linkInfo=r;msg='';try{window.open(r.url,'_blank');}catch(_){}}else msg='<span class="er">'+esc(r&&r.error||'تعذّر')+'</span>';draw();return;}
    if(k==='un'){if(!confirm('إيقاف الإشعارات عن «'+b.dataset.n+'»؟'))return;await D.tg.unlink(b.dataset.id);draw();return;}
    if(k==='test'){b.disabled=true;msg='⏳ جارٍ الإرسال…';draw();const r=await D.tg.test();msg=r&&r.error?'<span class="er">'+esc(r.error)+'</span>':`✅ أُرسل الموقف اليومي إلى ${r.sent} محادثة`+(r.failed&&r.failed.length?' — <span class="er">تعذّر: '+esc(r.failed.join('، '))+'</span>':'');draw();return;}
    if(k==='pv'){const t=await D.tg.preview(b.dataset.m==='1');const pre=dlg.querySelector('#tgPv');pre.hidden=false;pre.innerHTML=t.replace(/<(?!\/?b>)[^>]*>/g,'');return;}});
  dlg.addEventListener('change',async e=>{if(e.target.id==='tgHr'){await D.tg.hour(e.target.value);msg='✅ حُفظ وقت الإرسال';draw();}});
  D.tg.on(s=>{if(s&&!s.linking)linkInfo=null;if(!dlg.hidden)draw(s);});return dlg;}
async function draw(s0){const s=s0||await D.tg.state();if(!s){dlg.innerHTML='<div class="tgb"><p>🔒 للمدير فقط.</p><button class="btn" data-t="x">إغلاق</button></div>';return;}
  const R=s.recips||[],hrs=Array.from({length:24},(_,h)=>`<option value="${h}"${h===s.hour?' selected':''}>${String(h).padStart(2,'0')}:00</option>`).join('');
  dlg.innerHTML=`<div class="tgb"><div class="row" style="justify-content:space-between"><h3>✈ إشعارات تليغرام</h3><button class="btn sm" data-t="x">✕</button></div>
   <p class="mu">يرسل البرنامج من <b>هذه الحاسبة فقط</b>: الموقف اليومي، وتوقف أي مشروع لحظة حدوثه، ووصول تقارير المقيمين الشهرية. المبالغ تصل للمدير فقط؛ المجموعات واللجان تستلم الأعداد والنسب والأسماء. البوت لا ينفّذ أي أوامر.</p>
   <h4>١. رمز البوت ${s.has?`<span class="ok">● محفوظ${s.bot?' — @'+esc(s.bot):''}</span>`:'<span class="er">● غير مُدخل</span>'}</h4>
   <div class="row"><input type="password" id="tgTok" autocomplete="off" spellcheck="false" placeholder="${s.has?'لتغييره الصق الرمز الجديد':'الصق رمز البوت من BotFather'}"><button class="btn pri" data-t="save">حفظ</button>${s.has?'<button class="btn" data-t="del">حذف</button>':''}</div>
   <p class="mu">الرمز من @BotFather ← /mybots ← Engdep_bot ← API Token. يُحفظ مشفّراً على هذه الحاسبة ولا يُعرض بعد الحفظ ولا يُزامَن.</p>
   <h4>٢. المستلمون (${R.length})</h4>${R.map(r=>`<div class="rc"><span>${r.role==='mgr'?'👤 مدير القسم':'👥 مجموعة / لجنة'}: <b>${esc(r.title)}</b> <small>${r.role==='mgr'?'كامل مع المبالغ':'دون مبالغ'}</small></span><button class="btn sm" data-t="un" data-id="${esc(r.id)}" data-n="${esc(r.title)}">إيقاف</button></div>`).join('')||'<p class="mu">لا مستلمين بعد.</p>'}
   <div class="row"><button class="btn" data-t="mgr"${s.has?'':' disabled'}>+ ربط المدير (محادثة خاصة)</button><button class="btn" data-t="grp"${s.has?'':' disabled'}>+ ربط مجموعة القسم أو لجنة</button></div>
   ${linkInfo?`<div class="lnk">⏳ بانتظار الربط (${linkInfo.mins} دقائق)… فُتح تليغرام على الرابط: <code>${esc(linkInfo.url)}</code><br>${/startgroup/.test(linkInfo.url)?'اختر المجموعة ثم أضف البوت (أو أرسل في المجموعة: <code>/start@'+esc(s.bot||'Engdep_bot')+' '+esc(linkInfo.code)+'</code>).':'اضغط «Start» في محادثة البوت (أو أرسل له: <code>/start '+esc(linkInfo.code)+'</code>).'}</div>`:''}
   <h4>٣. وقت الموقف اليومي</h4><div class="row"><select id="tgHr">${hrs}</select><span class="mu">آخر إرسال: ${esc(s.last||'—')} · يُرسل عند تشغيل البرنامج بعد هذا الوقت إن فاته.</span></div>
   ${s.err?`<p class="er">آخر خطأ: ${esc(s.err)}</p>`:''}
   <div class="row" style="margin-top:12px"><button class="btn" data-t="pv" data-m="0">معاينة رسالة المجموعة</button><button class="btn" data-t="pv" data-m="1">معاينة رسالة المدير</button><button class="btn pri" data-t="test"${s.has&&R.length?'':' disabled'}>إرسال الموقف الآن</button></div>
   <pre id="tgPv" hidden></pre><p class="mu">${msg}</p></div>`;}
document.addEventListener('click',e=>{if(!e.target.closest('[data-tgopen]'))return;box().hidden=false;msg='';draw();});
try{D.onFin&&D.onFin(()=>{if(dlg&&!dlg.hidden)draw();});}catch(_){}
})();
