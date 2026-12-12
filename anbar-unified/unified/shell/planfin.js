/* 2.20.11: «💰 تغذية مالية (Excel)» في مشاريع التخطيط.
   - يُقرأ ملف الموقف المالي (أي ورقة فيها «اسم المشروع» وعمود مبالغ): مبلغ العقد / الكلفة الكلية، مبلغ العقد بعد التغيير (أوامر الغيار)،
     الكلفة المصادقة، المصروف (الكلي / التراكمي)، السلف المرفوعة والمصروفة. خلايا #REF! والنصوص والأصفار تُهمَل.
   - يُطابَق كل صف مع مكوّنات ملف التخطيط مباشرة (الخطة والمنافذ وإعادة الاستقرار) — لا عبر الموقف العام — فتصل الأرقام إلى المشاريع
     غير الموجودة في الموقف: رقم العقد، ثم تشابه اسم المشروع والشركة، ومطابقة المبلغ تقوّي الربط. كل صف لمكوّن واحد فقط.
   - معاينة قبل الحفظ؛ يُعتمد الرقم الأكبر عند العرض والتصدير (planlink: finMerge). لا يمس الموقف العام ولا ملف التخطيط المحفوظ ولا السلف وعدّادها. */
(function(){
'use strict';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const T=s=>String(s==null?'':s).replace(/[ً-ْـ]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
  .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).toLowerCase().replace(/[^ء-ي0-9a-z]+/g,' ').trim();
const STOP=new Set(['مشروع','شركه','للمقاولات','المقاولات','العامه','المحدوده','والتجاره','التجاره','العراقيه','في','من','الى','على','مع','و','لصالح','ضمن','محافظه','الانبار','قضاء','ناحيه']);
const toks=s=>new Set(T(s).split(' ').map(w=>w.length>4?w.replace(/^ال/,''):w).filter(w=>w.length>1&&!STOP.has(w)));
const jac=(A,B)=>{if(!A.size||!B.size)return 0;let n=0;A.forEach(x=>{if(B.has(x))n++;});return n/(A.size+B.size-n);};
const flat=s=>T(s).replace(/\s+/g,'');
const coOnly=s=>String(s==null?'':s).split('/')[0];
/* اسم الشركة بلا الألفاظ العامة (شركة، للمقاولات العامة المحدودة، للتجارة…): «شركة أ للمقاولات العامة» لا تشبه «شركة ب للمقاولات العامة» */
const CO_GEN=/^(و?(لل|ال|ل)?(شركه|شركات|مقاولات|تجاره|تجاريه|عامه|محدوده|هندسيه|انشاءات|انشائيه|استثمار|استثمارات|وكالات|خدمات|عامه|ذ|م|والتجاره|والمقاولات))$/;
const coKey=s=>T(coOnly(s)).split(' ').filter(w=>w&&!CO_GEN.test(w)).join('');
function dice(a,b){if(!a||!b)return 0;if(a===b)return 1;const g=s=>{const m=new Map();for(let i=0;i<s.length-1;i++){const t=s.substr(i,2);m.set(t,(m.get(t)||0)+1);}return m;},A=g(a),B=g(b);let x=0;A.forEach((v,k)=>{x+=Math.min(v,B.get(k)||0);});return 2*x/Math.max(1,a.length+b.length-2);}
const n1=v=>(String(v==null?'':v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/\d+/)||[''])[0].replace(/^0+/,'');
/* مبلغ: رقم، أو نص «1،396،670،000» / «650.000.000» / «1,200,000» */
const amt=v=>{if(typeof v==='number')return isFinite(v)&&v>0?v:null;let t=String(v==null?'':v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[،,٬\s]/g,'').replace(/٫/g,'.');
  if(/^\d{1,3}(\.\d{3}){2,}$/.test(t))t=t.replace(/\./g,'');if(!/^\d+(\.\d+)?$/.test(t))return null;const n=+t;return n>0?n:null;};
const money=v=>v==null||v===''?'—':Math.round(+v).toLocaleString('en-US');
const LAB={contract:'مبلغ العقد',contractAfter:'بعد أوامر التغيير',approved:'الكلفة المصادقة',spent:'المصروف',advRaised:'السلف المرفوعة',advPaid:'السلف المصروفة'};
const HEAD=[['fileNo',/^رقم الاضبار|^الاضبار/],['name',/^اسم المشروع|^المشروع$/],['co',/^اسم الشركه|^الشركه|^اسم المقاول|^المقاول|الشركه المنفذه/],['cno',/^رقم العقد/],
  ['contractAfter',/^مبلغ العقد بعد|^الكلفه بعد (التغيير|اوامر)|^مبلغ العقد المعدل/],['contract',/^مبلغ العقد|^الكلفه الكليه|^كلفه العقد|^قيمه العقد/],['approved',/^الكلفه المصادقه/],
  ['spent',/^مجموع المصروف الكلي|^المصروف الكلي$|^المصروف التراكمي|^المصروف$|^مجموع المصروف$/],['advRaised',/^(مجموع )?السلف المرفوعه/],['advPaid',/^(مجموع )?السلف المصروفه/]];
const VK=Object.keys(LAB);

function parse(sheets){const items=[],used=[];
  (sheets||[]).forEach(sh=>{const R=sh.rows||[];let hi=-1,M=null;
    for(let i=0;i<Math.min(R.length,25);i++){const r=R[i]||[],m={};for(let j=0;j<r.length;j++){const t=T(r[j]);if(!t)continue;for(const [k,re] of HEAD)if(m[k]==null&&re.test(t)){m[k]=j;break;}}
      if(m.name!=null&&VK.some(k=>m[k]!=null)){hi=i;M=m;break;}}
    if(hi<0)return;used.push(sh.name||'ورقة');
    for(let i=hi+1;i<R.length;i++){const r=R[i]||[],g=k=>M[k]==null?'':r[M[k]];const nm=String(g('name')==null?'':g('name')).replace(/\s+/g,' ').trim();
      if(!nm||nm.length<6||/^(ال)?مجموع|^الاجمالي|^المجموع|^يجب عدم حذف|^الشركات$/.test(T(nm)))continue;
      const v={};VK.forEach(k=>{if(M[k]!=null){const a=amt(g(k));if(a!=null)v[k]=a;}});if(!Object.keys(v).length)continue;
      items.push({sheet:sh.name,row:i+1,name:nm,co:String(g('co')==null?'':g('co')).trim(),cno:String(g('cno')==null?'':g('cno')).trim(),v});}});
  /* الصف نفسه في أكثر من ورقة (مثل «جميع المشاريع» و«نسبة الإنجاز صفر») أو مكرر: صف واحد بأكبر المبالغ */
  const by=new Map(),out=[];items.forEach(it=>{const k=flat(it.name)+'|'+coKey(it.co);const o=by.get(k);if(!o){by.set(k,it);out.push(it);return;}VK.forEach(f=>{if(it.v[f]!=null&&!(o.v[f]>=it.v[f]))o.v[f]=it.v[f];});});
  return {items:out,sheets:used,dup:items.length-out.length};}

/* المطابقة مع مكوّنات ملف التخطيط (كل صف لمكوّن واحد وكل مكوّن لصف واحد):
   1) الاسم نفسه حرفياً (بعد توحيد الهمزات والمسافات) — سريع؛ إن تكرر الاسم يُفضَّل المطابق بالشركة أو المبلغ.
   2) الباقي بالتشابه: رقم العقد، أو الاسم والشركة، أو الاسم والمبلغ (الأقوى أولاً). */
const big=s=>{const m=new Map();for(let i=0;i<s.length-1;i++){const t=s.substr(i,2);m.set(t,(m.get(t)||0)+1);}return m;};
const diceM=(a,A,b,B)=>{if(!a||!b)return 0;if(a===b)return 1;let x=0;const [S,L]=A.size<B.size?[A,B]:[B,A];S.forEach((v,k)=>{x+=Math.min(v,L.get(k)||0);});return 2*x/Math.max(1,a.length+b.length-2);};
const coSim=(a,b)=>!a||!b?0:a===b||a.includes(b)&&b.length>=4||b.includes(a)&&a.length>=4?1:dice(a,b);
function match(items,comps){const C=comps.map(c=>({c,nt:toks(c.name),fl:flat(c.name),fc:coKey(c.company),cn:n1(c.contractNo),am:[c.contract,c.contractAfter].map(amt).filter(Boolean)}));
  const X=items.map((it,ii)=>({it,ii,nt:toks(it.name),fl:flat(it.name),fc:coKey(it.co),cn:n1(it.cno),am:[it.v.contract,it.v.contractAfter].filter(Boolean)}));
  const ui=new Set(),uc=new Set(),out=[];const take=(x,y,how,ns)=>{ui.add(x.ii);uc.add(y.c.key);out.push({it:x.it,c:y.c,how,ns});};
  const moEq=(x,y)=>x.am.some(a=>y.am.some(b=>Math.abs(a-b)<1));
  /* 1) الاسم نفسه */
  const byFl=new Map();C.forEach(y=>{if(y.fl)(byFl.get(y.fl)||byFl.set(y.fl,[]).get(y.fl)).push(y);});
  X.forEach(x=>{const L=(byFl.get(x.fl)||[]).filter(y=>!uc.has(y.c.key));if(!L.length)return;
    const sc=y=>coSim(x.fc,y.fc)+(moEq(x,y)?1:0)+(x.cn&&x.cn===y.cn?1:0);L.sort((a,b)=>sc(b)-sc(a));
    if(L.length>1&&sc(L[0])===sc(L[1]))return;   /* اسم مكرر بلا ما يميّزه: يُترك للمرحلة الثانية */
    if(x.fc&&L[0].fc&&coSim(x.fc,L[0].fc)<0.5&&!moEq(x,L[0]))return;take(x,L[0],'اسم المشروع',1);});
  /* 2) التشابه للباقي: الكلمات النادرة فقط تجمع المرشحين (السرعة) */
  const R=C.filter(y=>!uc.has(y.c.key));const inv=new Map();R.forEach(y=>y.nt.forEach(t=>(inv.get(t)||inv.set(t,[]).get(t)).push(y)));
  const BG=new Map();const bg=s=>BG.get(s)||(BG.set(s,big(s)),BG.get(s));const cand=[];
  X.filter(x=>!ui.has(x.ii)).forEach(x=>{const cnt=new Map();x.nt.forEach(t=>{const L=inv.get(t)||[];if(L.length>250)return;L.forEach(y=>cnt.set(y,(cnt.get(y)||0)+1));});
    if(x.cn)R.forEach(y=>{if(y.cn===x.cn)cnt.set(y,(cnt.get(y)||0)+2);});
    cnt.forEach((n,y)=>{if(n<2&&!(x.cn&&x.cn===y.cn))return;const j=jac(x.nt,y.nt);const ns=Math.max(j,Math.abs(x.fl.length-y.fl.length)<60&&j>=0.25?diceM(x.fl,bg(x.fl),y.fl,bg(y.fl)):0);if(ns<0.45)return;
      const cs=coSim(x.fc,y.fc),mo=moEq(x,y),ce=!!(x.cn&&y.cn&&x.cn===y.cn),coClash=x.fc&&y.fc&&cs<0.5;   /* شركتان مختلفتان: لا يكفي تشابه الاسم */
      const ok=(!coClash&&(ns>=0.9||(ns>=0.85&&j>=0.6)))||(ns>=0.7&&cs>=0.75)||(mo&&ns>=0.5&&(cs>=0.6||!x.fc||!y.fc))||(ce&&(ns>=0.6||cs>=0.75));if(!ok)return;
      cand.push({s:ns+0.6*cs+(mo?0.5:0)+(ce?0.5:0),x,y,ns,how:ce?'رقم العقد':mo?'الاسم والمبلغ':cs>=0.75?'الاسم والشركة':'تشابه الاسم'});});});
  cand.sort((a,b)=>b.s-a.s);cand.forEach(k=>{if(ui.has(k.x.ii)||uc.has(k.y.c.key))return;take(k.x,k.y,k.how,k.ns);});
  return {m:out,unmatched:items.filter((_,i)=>!ui.has(i))};}

function dlg(file,P,R){const PL=window.PlanLink,mm=PL.matchAll()||{byComp:{}},view=PL.view(),vb=new Map(((view&&view.comps)||[]).map(c=>[c.key,c]));
  const rows=R.m.map(x=>{const cur=vb.get(x.c.key)||x.c,ch=[];VK.forEach(k=>{const fv=x.it.v[k];if(fv==null)return;const cv=+(String(cur[k]==null?'':cur[k]).replace(/[^\d.]/g,''))||0;ch.push({k,cv,fv,up:fv>cv+0.5});});
    return {x,ch,up:ch.some(c=>c.up),sit:!!mm.byComp[x.c.key]};});
  const up=rows.filter(r=>r.up),out=rows.filter(r=>!r.sit),outUp=up.filter(r=>!r.sit);
  const ov=document.createElement('div');ov.className='ov';ov.id='plFinOv';
  ov.innerHTML=`<div class="dlg" style="max-width:1040px;width:96vw;max-height:90vh;overflow:auto"><h3>💰 تغذية مالية لملف التخطيط</h3>
   <p>الملف: <b>${esc(file.name)}</b> — الأوراق: ${esc(P.sheets.join('، '))} — ${P.items.length} صفاً بمبالغ.</p>
   <p>طابق <b>${rows.length}</b> مكوّناً في ملف التخطيط، منها <b>${out.length}</b> خارج الموقف العام. تتحدّث أرقام <b>${up.length}</b> مكوّناً (${outUp.length} منها خارج الموقف) لأن رقم الموقف المالي أكبر${R.unmatched.length?`، و${R.unmatched.length} صفاً في ملف المالية بلا مكوّن مقابل`:''}.</p>
   <div style="max-height:50vh;overflow:auto"><table class="tbl"><thead><tr><th>المكوّن (ملف التخطيط)</th><th>صف المالية</th><th>المطابقة</th><th>في الموقف العام</th><th>التحديث (الحالي ← المالية)</th></tr></thead><tbody>
   ${up.slice(0,400).map(r=>`<tr><td>${esc(r.x.c.name)}<div class="co">${esc(r.x.c.company||'')}</div></td><td>${esc(r.x.it.name)}<div class="co">${esc(r.x.it.sheet)} صف ${r.x.it.row}</div></td><td>${esc(r.x.how)}</td><td>${r.sit?'نعم':'<b>لا</b>'}</td><td style="font-size:12.5px">${r.ch.filter(c=>c.up).map(c=>`${LAB[c.k]}: ${money(c.cv||null)} ← <b>${money(c.fv)}</b>`).join('<br>')}</td></tr>`).join('')||'<tr><td colspan="5">لا تحديث: أرقام ملف التخطيط مساوية أو أكبر.</td></tr>'}</tbody></table></div>
   ${R.unmatched.length?`<details><summary>صفوف ملف المالية بلا مكوّن مقابل (${R.unmatched.length})</summary><p class="co">${R.unmatched.slice(0,300).map(it=>esc(it.name)).join(' · ')}</p></details>`:''}
   <p class="co">يُعتمد الرقم الأكبر دائماً: لا يُنزَل رقم موجود في ملف التخطيط أو الموقف العام. تظهر الأرقام في الشجرة واللوحة وتصدير Excel، وتُكتب في «⬇ تصدير ملف التخطيط المحدَّث» و«📋 موقف الخطة التشغيلية» (بالأصفر مع مصدرها). الموقف العام وملف التخطيط المحفوظ لا يتغيران. الحفظ يحل محل تغذية مالية سابقة.</p>
   <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-pf="no">إلغاء</button>${R0()?'<button class="btn" data-pf="clr">إزالة التغذية المالية السابقة</button>':''}<button class="btn pri" data-pf="ok"${rows.length?'':' disabled'}>حفظ التغذية المالية (${rows.length} مكوّناً)</button></div></div>`;
  document.body.appendChild(ov);
  return new Promise(res=>ov.addEventListener('click',async e=>{const b=e.target.closest('[data-pf]');if(!b)return;ov.remove();
    if(b.dataset.pf==='clr'){res(await save(null));return;}if(b.dataset.pf!=='ok')return res(null);
    const by={};rows.forEach(r=>{by[r.x.c.key]={nm:r.x.c.name,v:r.x.it.v,r:r.x.it.sheet+' '+r.x.it.row,how:r.x.how};});
    res(await save({src:file.name,at:new Date().toISOString().slice(0,10),by},{n:rows.length,up:up.length,out:outUp.length}));}));}
const R0=()=>{try{const d=window.PlanLink.data();return !!(d&&d.fin);}catch(_){return false;}};
async function save(fin,st){const r=await window.desktop.plan.finSet(fin);if(!r||r.error){alert((r&&r.error)||'تعذّر الحفظ');return null;}
  await window.PlanLink.load();window.PlanLink.render();try{window.SitRender&&window.SitRender();}catch(_){}
  if(window.flash)window.flash(fin?`حُفظت التغذية المالية: ${st.n} مكوّناً، تحدّثت أرقام ${st.up} (منها ${st.out} خارج الموقف العام)`:'أُزيلت التغذية المالية');return r;}
async function run(){const PL=window.PlanLink;if(!PL||!PL.model()){alert('استورد ملف التخطيط أولاً');return;}
  const inp=document.createElement('input');inp.type='file';inp.accept='.xlsx,.xlsm,.csv';const file=await new Promise(r=>{inp.onchange=()=>r(inp.files&&inp.files[0]);inp.click();});if(!file)return;
  return importFile(file);}
async function importFile(file){const PL=window.PlanLink;let P;try{P=parse(await AnbarReg.readSheets(file));}catch(e){alert('تعذّرت قراءة الملف: '+(e.message||e));return null;}
  if(!P.items.length){alert('لم يُعثر في الملف على ورقة فيها «اسم المشروع» وعمود مبالغ (مبلغ العقد، مبلغ العقد بعد التغيير، الكلفة المصادقة، المصروف، السلف المرفوعة أو المصروفة).');return null;}
  return dlg(file,P,match(P.items,PL.model().comps));}
const b=document.getElementById('plFin');if(b)b.onclick=run;
window.PlanFin={parse,match,importFile,run};
})();
