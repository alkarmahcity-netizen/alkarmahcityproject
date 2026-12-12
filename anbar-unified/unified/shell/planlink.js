/* 📐 مشاريع التخطيط: ملف لجنة تحديث الخطة (Excel) داخل البرنامج.
   - شجرة: المشروع التخطيطي (ترميزه ووزارته وكلفته التخمينية) وتحته مكوّناته؛ المكوّن المرتبط بموقف لجاننا يحمل رقم اضبارته.
   - لوحة معلومات خاصة بالتخطيط.
   - نوع التمويل والجهة المستفيدة (الدائرة) من ملف التخطيط يُعتمدان في «الموقف العام» وتقاريره (PlanLink.apply).
   - «⬇ تصدير ملف التخطيط المحدَّث»: نسخة من الملف الأصلي تُحدَّث فيها مكوّناتنا فقط من بيانات اللجان (لا تُمس خلايا المعادلات). */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/,/g,''));return isFinite(n)?n:0;};
const has=v=>v!==''&&v!=null&&!(typeof v==='number'&&isNaN(v));
const codeOf=p=>{const c=String(p&&p.code||'');return /\d/.test(c)?c.split('-').map(x=>x.trim()||'·').join('-'):'';};
const money=v=>Math.round(num(v)).toLocaleString('en-US');
const compact=v=>{v=num(v);const a=Math.abs(v);return a>=1e9?(v/1e9).toFixed(2)+' مليار':a>=1e6?(v/1e6).toFixed(1)+' مليون':money(v);};
const finVis=()=>{try{return !window.desktop||!window.desktop.finState||window.desktop.finState().visible;}catch(_){return true;}};
const T=s=>String(s==null?'':s).replace(/[ً-ْـ]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
  .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).toLowerCase().replace(/[^ء-ي0-9a-z]+/g,' ').trim();
const STOP=new Set(['مشروع','شركه','للمقاولات','المقاولات','العامه','المحدوده','والتجاره','التجاره','في','من','الى','مع','و','قضاء','ناحيه','محافظه','الانبار']);
const toks=s=>new Set(T(s).split(' ').map(w=>w.replace(/^ال(?=..)/,'')).filter(w=>w.length>1&&!STOP.has(w)&&!STOP.has('ال'+w)));
const jac=(A,B)=>{if(!A.size||!B.size)return 0;let n=0;A.forEach(x=>{if(B.has(x))n++;});return n/(A.size+B.size-n);};
const dig=s=>String(s==null?'':s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g,'').replace(/^0+/,'');
let R=null,M=null,mKey='',ui={q:'',plan:'',st:'',dist:'',min:'',src:'',ours:false,open:new Set(),limit:150};
const stK=s=>{s=String(s||'');if(/منجز/.test(s)&&!/غير منجز/.test(s))return 'ok';if(/متوقف|توقف|سحب/.test(s))return 'bad';if(/متلك/.test(s))return 'warn2';if(/فسخ/.test(s))return 'cut';if(/مكون (مقسم|مدمج)/.test(s))return 'split';if(/مستمر|قيد|متاخر|متأخر|ضمن/.test(s))return 'blue';return 'none';};
const STL={ok:'منجز',blue:'مستمر',warn2:'متلكئ',bad:'متوقف',cut:'فسخ عقد',split:'مكوّن مقسّم / مدمج',none:'غير محدد'};
const STC={ok:'#2f8a45',blue:'#2563a8',warn2:'#c2570c',bad:'#c0392b',cut:'#7a2e2e',split:'#8a6d1f',none:'#8a968f'};

const dmy=v=>(window.DMY?window.DMY(v):String(v||''));
async function load(){if(!window.desktop||!window.desktop.plan)return null;try{R=await window.desktop.plan.get();}catch(_){R=null;}M=null;
  /* توحيد التمويل بأسماء الموقف العام (ملفات التخطيط المستوردة قبل التوحيد أيضاً) */
  try{const fc=window.AnbarReg&&AnbarReg.fundCanon;const m=R&&R.model;if(fc&&m){(m.comps||[]).forEach(c=>{if(c.fund)c.fund=fc(c.fund);});(m.projects||[]).forEach(p=>{if(p.plan)p.plan=fc(p.plan);});}}catch(_){}
  return R;}
const model=()=>R&&R.model;
/* «حيّ مع الموقف العام»: المكوّن المرتبط باضبارة في الموقف تُعرض قيمه (النسب، الحالة، المبالغ، التواريخ، المدد، الإحداثيات…) من الموقف العام،
   وتتحدث تلقائياً عند تحديث الموقف. ملف التخطيط المحفوظ لا يتغير — ويُكتب فيه فقط عند «⬇ تصدير ملف التخطيط المحدَّث». */
let V=null,vKey='';
function liveSig(){if(!window.AnbarReg)return '';const S=AnbarReg.state();let h=0;const add=t=>{t=String(t==null?'':t);for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;};
  (S.projects||[]).forEach(p=>{add(p.fileNo);add(p.actualPct);add(p.planPct);add(p.status);add(p.total);add(p.orig);add(p.changeCost);add(p.start);add(p.dur);add(p.extra);add(p.contractor);add(p.contractNo);add(p.lat);add(p.lng);add(p.district);add(p.resident);});
  Object.entries(S.links||{}).forEach(([k,L])=>{add(k);add(L&&L.co&&L.co.orders);});return [R&&R.updated,(S.projects||[]).length,h].join('|');}
function view(){const m=model();if(!m||!window.AnbarReg)return m;const sig=liveSig();if(V&&vKey===sig&&V._src===m)return V;
  const S=AnbarReg.state(),byFn=new Map((S.projects||[]).map(p=>[String(p.fileNo),p])),U=new Map();updates().forEach(u=>U.set(u.key,u));
  const comps=m.comps.map(c=>{const u=U.get(c.key);if(!u)return c;const p=byFn.get(String(u.fn))||{},o=Object.assign({},c,u.set);
    if(num(p.orig)>0)o.contract=num(p.orig);if(num(p.total)>0)o.contractAfter=num(p.total);if(num(p.changeCost)>0)o.coSumH=num(p.changeCost);
    {const fv=finOf(c);if(fv)FIN_K.forEach(k=>{if(+fv[k]>0&&+fv[k]>(has(o[k])?num(o[k]):0)+0.5)o[k]=+fv[k];});}
    o._live=Object.keys(u.set).filter(k=>k!=='updated'&&String(u.set[k])!==String(c[k]==null?'':c[k]));o._fn=u.fn;return o;});
  V=Object.assign({},m,{comps,_src:m});vKey=sig;return V;}

/* مطابقة المكوّنات بموقف اللجان: رقم العقد مع الشركة أو الاسم، ثم الاسم والشركة */
/* تطابق قوي (قاعدة القسم): اسم المشروع متطابق بنسبة 90% فأكثر + اسم الشركة متشابه + رقم العقد نفسه ← يُعتمد الربط
   ويغلب أي تطابق أضعف (التعادل بين مكوّنين، أو مكوّن مرتبط باضبارة أخرى بتطابق أضعف). رقم العقد يُقارن بالرقم الأول («65/2026» = «65») */
const n1=v=>(String(v==null?'':v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/\d+/)||[''])[0].replace(/^0+/,'');
const flat=s=>T(s).replace(/\s+/g,'');
function dice(a,b){if(!a||!b)return 0;if(a===b)return 1;const g=s=>{const m=new Map();for(let i=0;i<s.length-1;i++){const t=s.substr(i,2);m.set(t,(m.get(t)||0)+1);}return m;},A=g(a),B=g(b);let x=0;A.forEach((v,k)=>{x+=Math.min(v,B.get(k)||0);});return 2*x/Math.max(1,a.length+b.length-2);}
function matchAll(){
  const m=model();if(!m||!window.AnbarReg)return null;const S=AnbarReg.state();const key=[R.updated,S.projects.length,S.projects.map(p=>p.fileNo).join(',').length].join('|');
  if(M&&mKey===key)return M;
  const C=m.comps.map(c=>({c,nt:toks(c.name),ct:toks(c.company),cn:dig(c.contractNo)})),byC=new Map(),inv=new Map();
  C.forEach(x=>{if(x.cn)(byC.get(x.cn)||byC.set(x.cn,[]).get(x.cn)).push(x);x.nt.forEach(t=>(inv.get(t)||inv.set(t,[]).get(t)).push(x));});
  const byN1=new Map();C.forEach(x=>{const k=n1(x.c.contractNo);if(k)(byN1.get(k)||byN1.set(k,[]).get(k)).push(x);});
  const byFn={},byComp={},why={};
  S.projects.forEach(p=>{const fn=String(p.fileNo),nt=toks(p.name),ct=toks(p.contractor),cn=dig(p.contractNo);const cand=[];
    {const k=n1(p.contractNo);if(k){const pn=flat(p.name),pc=flat(p.contractor);(byN1.get(k)||[]).forEach(x=>{const ns=dice(pn,flat(x.c.name)),cs=dice(pc,flat(x.c.company));
      if(ns>=0.9&&(cs>=0.6||jac(ct,x.ct)>=0.5))cand.push({x,s:10+ns+cs,strong:1,how:'تطابق اسم المشروع '+Math.round(ns*100)+'% والشركة ورقم العقد'});});}}
    if(!cand.some(c=>c.strong)&&cn)(byC.get(cn)||[]).forEach(x=>{const cs=jac(ct,x.ct),ns=jac(nt,x.nt);if(cs>=0.3||ns>=0.4)cand.push({x,s:3+cs+ns,how:'رقم العقد'+(cs>=0.3?' والشركة':' واسم المشروع')});});
    if(!cand.length&&nt.size){/* بلا رقم عقد مطابق */const seen=new Map();nt.forEach(t=>(inv.get(t)||[]).forEach(x=>seen.set(x,(seen.get(x)||0)+1)));
      seen.forEach((c,x)=>{if(c<2&&nt.size>2)return;const ns=jac(nt,x.nt),cs=jac(ct,x.ct);if(T(p.name)===T(x.c.name))cand.push({x,s:2.5+cs,how:'اسم المشروع'});else if(ns>=0.6&&(cs>=0.3||!ct.size||!x.ct.size))cand.push({x,s:1+ns+cs*0.5,how:'تشابه اسم المشروع'+(cs>=0.3?' والشركة':'')});});}
    cand.sort((a,b)=>b.s-a.s);if(!cand.length){why[fn]={k:'none'};return;}
    if(cand[1]&&cand[1].x!==cand[0].x&&cand[0].s-cand[1].s<0.05&&!(cand[0].strong&&!cand[1].strong)){why[fn]={k:'tie',a:cand[0].x.c,b:cand[1].x.c};return;}
    const k=cand[0].x.c.key;if(byComp[k]&&byComp[k].s>=cand[0].s){why[fn]={k:'taken',a:cand[0].x.c,by:byComp[k].fn};return;}if(byComp[k]){const o=byComp[k].fn;delete byFn[o];why[o]={k:'taken',a:cand[0].x.c,by:fn};}
    byFn[fn]={c:cand[0].x.c,how:cand[0].how,s:cand[0].s};byComp[k]={fn,s:cand[0].s};});
  M={byFn,byComp,why,C};mKey=key;return M;}
window.__plTest={setModel:m=>{R={model:m,updated:Date.now(),file:'test'};M=null;}};
const projOf=key=>{const m=model();return m&&m.projects.find(p=>p.key===key);};

/* نوع التمويل والجهة المستفيدة من ملف التخطيط في الموقف العام (نسخة للعرض والتقارير؛ سجل الموقف نفسه لا يُغيَّر) */
const AC=new Map();let acKey='';
function apply(p){
  if(!p||!model())return p;const mm=matchAll();if(!mm)return p;if(acKey!==mKey){AC.clear();acKey=mKey;}
  const k=String(p.fileNo),hit=mm.byFn[k];if(!hit)return p;const c=AC.get(k);if(c&&c.src===p)return c.v;
  const pr=projOf(hit.c.proj)||{};
  const v=Object.assign({},p,{_approvedPl:has(hit.c.approved)?num(hit.c.approved):has(pr.approved)?num(pr.approved):null,fund:hit.c.fund||p.fund,sector:hit.c.directorate||p.sector,ministry:hit.c.ministry||pr.ministry||'',_orig:{fund:p.fund,sector:p.sector},_plan:{c:hit.c,p:pr,how:hit.how}});
  AC.set(k,{src:p,v});return v;}

/* قسم بطاقة المشروع في الموقف العام */
function section(p){
  if(!p||!p._plan)return '';const c=p._plan.c,pr=p._plan.p,d=(l,v)=>v===''||v==null?'':`<div><small>${l}</small><b>${v}</b></div>`;const FV=finVis();
  return `<h5>📐 في خطة المحافظة (ملف لجنة تحديث الخطة)</h5><div class="hint">مطابق للمكوّن «${esc(c.name)}» <span class="co">(${esc(p._plan.how)} — الورقة «${esc(c.sheet)}»، الصف ${c.row})</span></div>
    <div class="dg">${d('المشروع التخطيطي',esc(pr.name||'—'))}${d('الترميز',esc(codeOf(pr)))}${d('نوع التمويل (ملف التخطيط)',esc(c.fund))}${d('الجهة المستفيدة (الدائرة)',esc(c.directorate||'—'))}${d('الوزارة',esc(c.ministry||pr.ministry||''))}
    ${d('في موقف اللجنة',`التمويل: ${esc(p._orig.fund||'—')} — الجهة: ${esc(p._orig.sector||'—')}`)}${FV&&has(pr.cost)?d('الكلفة التخمينية للمشروع',money(pr.cost)):''}${FV&&has(c.approved)?d('الكلفة المصادقة (المكوّن)',money(c.approved)):''}${FV&&has(pr.approved)?d('الكلفة المصادقة (المشروع التخطيطي)',money(pr.approved)):''}${FV&&has(c.spent)?d('مجموع المصروف (التخطيط)',money(c.spent)):''}${has(c.actPct)?d('الإنجاز الفني (التخطيط)',num(c.actPct)+'%'):''}${c.status?d('الحالة في ملف التخطيط',esc(c.status)):''}</div>`;}

/* ---------- الصفحة ---------- */
function filtered(){const m=view(),mm=matchAll()||{byComp:{}};const q=T(ui.q);
  return m.projects.map(p=>{const comps=p.comps.map(k=>m.comps.find(c=>c.key===k)).filter(Boolean).filter(c=>(!ui.st||stK(c.status)===ui.st)&&(!ui.dist||String(c.district||'').trim()===ui.dist)&&(!ui.ours||mm.byComp[c.key])&&(!ui.plan||(c.fund||p.plan)===ui.plan)&&(!ui.min||(c.ministry||p.ministry)===ui.min)&&(!q||T([c.name,c.company,c.contractNo,c.resident,c.directorate,mm.byComp[c.key]?mm.byComp[c.key].fn:''].join(' ')).includes(q)||T(p.name+' '+p.code).includes(q)));
    return {p,comps};}).filter(x=>x.comps.length||(!ui.st&&!ui.dist&&!ui.ours&&!q&&(!ui.plan||x.p.plan===ui.plan)&&(!ui.min||x.p.ministry===ui.min)&&!x.p.comps.length));}
function kpis(){const m=view(),mm=matchAll()||{byComp:{},byFn:{}},FV=finVis();
  const real=m.projects.filter(p=>!p.virtual),cost=real.reduce((s,p)=>s+num(p.cost),0),spent=m.comps.reduce((s,c)=>s+num(c.spent),0);
  const ours=Object.keys(mm.byComp).length,S=window.AnbarReg?AnbarReg.state():{projects:[]},regN=S.projects.length,regM=Object.keys(mm.byFn).length;
  const cnt={};m.comps.forEach(c=>{const k=stK(c.status);cnt[k]=(cnt[k]||0)+1;});
  const k=(l,v,s,cl)=>`<div class="kpi" style="${cl?'--kc:'+cl:''}"><span>${l}</span><b>${v}</b>${s?`<small>${s}</small>`:''}</div>`;
  const kf=(l,v,s,cl)=>FV?k(l,v,s,cl):`<div class="kpi finhid" data-finshow="1" title="مبلغ مالي محجوب — اضغط لإظهاره بكلمة سر المدير"><span>${l}</span><b>🔒 ••••••</b><small>محجوب — اضغط وأدخل كلمة سر المدير</small></div>`;
  const split=m.comps.filter(c=>stK(c.status)==='split').length;
  return k('المشاريع التخطيطية',real.length,`${m.projects.filter(p=>p.virtual).length?'+ '+m.projects.filter(p=>p.virtual).length+' مجموعة منافذ / إعادة استقرار — ':''}${split?split+' مكوّن مقسّم أو مدمج':''}`)
    +k('المكوّنات (العقود)',m.comps.length,Object.keys(STL).filter(x=>cnt[x]).map(x=>`<span style="color:${STC[x]}">${STL[x]} ${cnt[x]}</span>`).join(' · '))
    +k('مكوّنات لجاننا',ours,`${regM} من ${regN} مشروعاً في الموقف مرتبط بملف التخطيط${regN>regM?` — <a href="#" data-plgaps="1" style="color:#b33;font-weight:700">${regN-regM} غير مرتبط: لماذا؟</a>`:''}`,'#2563a8')
    +kf('الكلفة التخمينية (المشاريع التخطيطية)',`<span title="${money(cost)}">${compact(cost)}</span>`,money(cost)+' دينار','#b08a2e')
    +(()=>{const ap=real.reduce((s,p)=>s+num(p.approved),0);return ap>0?kf('الكلفة المصادقة (المشاريع التخطيطية)',`<span title="${money(ap)}">${compact(ap)}</span>`,money(ap)+' دينار','#7c3aed'):'';})()
    +kf('مجموع المصروف (المكوّنات)',`<span title="${money(spent)}">${compact(spent)}</span>`,cost?((spent/cost*100).toFixed(1)+'% من الكلفة التخمينية'):'','#2f8a45');}
function bars(title,map,color){const e=Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,10),mx=Math.max(1,...e.map(x=>x[1]));
  return `<div class="card"><h4>${title}</h4>${e.map(([l,n])=>`<div class="hbr"><span title="${esc(l)}">${esc(l||'غير محدد')}</span><i style="width:${Math.max(2,n/mx*100)}%;background:${typeof color==='function'?color(l):color}"></i><b>${n}</b></div>`).join('')}</div>`;}
function charts(){const m=view(),by=f=>{const o={};m.comps.forEach(c=>{const k=f(c);o[k]=(o[k]||0)+1;});return o;};
  return bars('المكوّنات حسب نوع التمويل',by(c=>c.fund||'غير محدد'),'#b08a2e')+bars('حسب الحالة',by(c=>STL[stK(c.status)]),l=>STC[Object.keys(STL).find(k=>STL[k]===l)]||'#888')+bars('حسب القضاء',by(c=>String(c.district||'').trim()||'غير محدد'),'#2563a8')+bars('حسب الجهة المستفيدة (الدائرة)',by(c=>c.directorate||'غير محدد'),'#0f766e');}
function opts(id,vals,all,cur){const s=$(id);if(!s)return;s.innerHTML=`<option value="">${all}</option>`+vals.map(v=>`<option${v===cur?' selected':''}>${esc(v)}</option>`).join('');}
/* فترات التوقف (سجل التوقفات في الموقف) لمشروع مرتبط: خانة في الجدول، ومدة التوقف تُكتب في الإكسل المصدَّر */
function stopP(fn){if(!fn||!window.AnbarReg||!window.AnbarStops)return null;const p=AnbarReg.find(fn);return p&&AnbarStops.list(p).length?p:null;}
function stopTd(fn){const p=stopP(fn);if(!p)return '<td></td>';const o=AnbarStops.open(p),t=AnbarStops.total(p);
  return `<td class="n" title="${esc(AnbarStops.text(p))}">${o?`<span class="chip" style="background:#b4231822;color:#b42318">⏸ متوقف</span><div class="co">منذ ${esc(AnbarStops.dmy(o.from))}</div>`:''}<b>${t}</b> يوماً</td>`;}
function tree(){const L=filtered(),mm=matchAll()||{byComp:{}},FV=finVis();const shown=L.slice(0,ui.limit);
  const comp=c=>{const o=mm.byComp[c.key];return `<tr class="plc${o?' ours':''}"><td class="pk">${o?`<button class="btn sm" data-plopen="${esc(o.fn)}" title="فتح في الموقف العام">اضبارة ${esc(o.fn)}</button>`:''}</td>
    <td><div class="pn">${esc(c.name)}</div>${c._live&&c._live.length?`<span class="chip" style="background:#2563a822;color:#2563a8;font-size:11px" title="محدَّث من الموقف العام (اضبارة ${esc(c._fn)}): ${esc(c._live.join('، '))}">↻ من الموقف</span>`:''}<div class="co">${esc(c.company||'')}${c.contractNo?' — عقد '+esc(c.contractNo):''}${c.contractDate?' / '+esc(dmy(c.contractDate)):''}${c.resident?' — المقيم: '+esc(c.resident):''}</div></td>
    <td>${esc(c.fund||'')}</td><td>${esc(c.directorate||'')}</td><td>${esc(String(c.district||'').trim())}</td><td><span class="chip" style="background:${STC[stK(c.status)]}22;color:${STC[stK(c.status)]}">${esc(c.status||'—')}</span></td>
    <td class="n">${has(c.actPct)?num(c.actPct)+'%':''}</td><td class="n">${FV&&has(c.contractAfter||c.contract)?money(c.contractAfter||c.contract):FV?'':'🔒'}</td><td class="n">${FV&&has(c.approved)?money(c.approved):FV||!has(c.approved)?'':'🔒'}</td><td class="n">${FV&&has(c.spent)?money(c.spent):FV?'':'🔒'}</td>${stopTd(o&&o.fn)}</tr>`;};
  return `<div class="tw"><table class="pltab"><thead><tr><th></th><th>المشروع التخطيطي / المكوّن</th><th>التمويل</th><th>الجهة المستفيدة</th><th>القضاء</th><th>الحالة</th><th>الإنجاز الفني</th><th>مبلغ العقد / الكلفة</th><th>الكلفة المصادقة</th><th>المصروف</th><th>مدة التوقف</th></tr></thead><tbody>
    ${shown.map(({p,comps})=>{const op=ui.open.has(p.key)||!!ui.q||ui.ours;const nOurs=p.comps.filter(k=>mm.byComp[k]).length;
      return `<tr class="plp" data-plk="${esc(p.key)}"><td class="pk">${comps.length?(op?'▾':'▸'):''}</td><td colspan="2"><b>${esc(p.name)}</b><div class="co">${codeOf(p)?'الترميز '+esc(codeOf(p))+' — ':''}${esc(p.ministry||'')}${p.plan?' — '+esc(p.plan):''} — ${p.comps.length} مكوّن${nOurs?` — <b style="color:#2563a8">${nOurs} من لجاننا</b>`:''}</div></td>
        <td colspan="3"></td><td class="n">${has(p.actPct)?num(p.actPct)+'%':''}</td><td class="n">${FV&&has(p.cost)?'<span title="الكلفة التخمينية">'+money(p.cost)+'</span>':''}</td><td class="n">${FV&&has(p.approved)?'<b title="الكلفة المصادقة للمشروع التخطيطي">'+money(p.approved)+'</b>':FV||!has(p.approved)?'':'🔒'}</td><td class="n">${FV&&has(p.spent)?money(p.spent):''}</td><td></td></tr>${op?comps.map(comp).join(''):''}`;}).join('')}</tbody></table></div>
    ${L.length>shown.length?`<div style="text-align:center;margin:8px"><button class="btn" data-plmore="1">عرض المزيد (${L.length-shown.length})</button></div>`:''}`;}
/* قسم «المنافذ وإعادة الاستقرار»: صفوف الورقة + مشاريع الموقف بهذا التمويل — كل مشروع مرة واحدة */
function s2Rows(){const m=view(),mm=matchAll()||{byComp:{},byFn:{},why:{}};if(!m)return [];const S=AnbarReg.state(),OV=window.SitOv||(p=>p),q=T(ui.q);const out=[];
  m.comps.filter(c=>c.kind==='s2').forEach(c=>{const o=mm.byComp[c.key];out.push({src:o?'both':'file',c,fn:o?o.fn:'',p:o?OV(S.projects.find(x=>String(x.fileNo)===String(o.fn))||null):null});});
  S.projects.forEach(p0=>{const fn=String(p0.fileNo);if(mm.byFn[fn])return;const f=(window.AnbarReg&&AnbarReg.fundCanon?AnbarReg.fundCanon(p0.fund||''):p0.fund)||p0.fund;if(!isS2Fund(f))return;
    const w=mm.why[fn]||{k:'none'};out.push({src:w.k==='none'?'sit':'held',w,fn,p:OV(p0),c:null});});
  const ORD={held:0,sit:1,both:2,file:3};out.sort((a,b)=>ORD[a.src]-ORD[b.src]);   // ما يحتاج انتباهاً أولاً
  /* 2.20.9: فلاتر قسم المنافذ وإعادة الاستقرار كما في الخطة: التمويل، الحالة، القضاء، مكوّنات لجاننا، والمصدر */
  return out.filter(r=>{const x=r.c||{},p=r.p||{};const t=T([x.name,x.company,x.contractNo,p.name,p.contractor,p.contractNo,r.fn,x.district,p.district].join(' '));
    return (!q||t.includes(q))&&(!ui.plan||s2Fund(r)===ui.plan)&&(!ui.st||stK(s2St(r))===ui.st)&&(!ui.dist||s2Dist(r)===ui.dist)&&(!ui.ours||r.fn)&&(!ui.src||r.src===ui.src);});}
const fcan=f=>{try{return (window.AnbarReg&&AnbarReg.fundCanon?AnbarReg.fundCanon(f||''):f)||f||'';}catch(_){return f||'';}},s2Fund=r=>fcan((r.c&&r.c.fund)||s2Label(r.p&&r.p.fund)),s2St=r=>(r.p&&r.p.status)||(r.c&&r.c.status)||'',s2Dist=r=>String((r.c&&r.c.district)||(r.p&&r.p.district)||'').trim();
const S2SRC={both:'ملف + موقف',file:'الملف فقط',sit:'الموقف فقط',held:'للتأكيد'};
function s2View(){const L=s2Rows(),FV=finVis(),n={both:0,file:0,sit:0,held:0};L.forEach(r=>n[r.src]++);
  const SRC={both:['ملف + موقف','#2563a8','مرتبط: يُملأ ما ينقصه من الموقف والاستلام والمدد'],file:['الملف فقط','#8a968f','غير موجود في الموقف العام'],sit:['الموقف فقط','#c2570c','يُضاف صفاً جديداً في «موقف الخطة التشغيلية»'],held:['للتأكيد','#b42318','يشبه مكوّناً آخر في الملف — لا يُضاف تلقائياً']};
  const pc=v=>has(v)?Math.round(num(v)*10)/10+'%':'—';
  const k=(l,v,s,cl)=>`<div class="kpi" style="${cl?'--kc:'+cl:''}"><span>${l}</span><b>${v}</b>${s?`<small>${s}</small>`:''}</div>`;
  return `<div class="kpis" style="margin:6px 0">${k('المنافذ وإعادة الاستقرار',L.length,'كل مشروع مرة واحدة')}${k('ملف + موقف',n.both,'مرتبطة','#2563a8')}${k('الملف فقط',n.file,'','#8a968f')}${k('الموقف فقط',n.sit,'تُضاف عند التصدير','#c2570c')}${n.held?k('للتأكيد',n.held,'لا تُضاف تلقائياً','#b42318'):''}</div>
  <div class="tw"><table class="pltab"><thead><tr><th>المصدر</th><th>الاضبارة</th><th>المشروع والشركة</th><th>التمويل</th><th>القضاء</th><th>الحالة</th><th>المخطط / الفعلي</th><th>مبلغ العقد</th><th>مدة التوقف</th></tr></thead><tbody>
  ${L.slice(0,ui.limit).map(r=>{const c=r.c||{},p=r.p||{},sc=SRC[r.src],st=p.status||c.status||'';
    return `<tr class="plc${r.fn?' ours':''}"><td><span class="chip" style="background:${sc[1]}22;color:${sc[1]}" title="${esc(sc[2])}">${sc[0]}</span>${r.src==='held'&&r.w&&r.w.a?`<div class="co">يشبه: ${esc(r.w.a.name||'')}</div>`:''}</td>
      <td class="pk">${r.fn?`<button class="btn sm" data-plopen="${esc(r.fn)}" title="فتح في الموقف العام">اضبارة ${esc(r.fn)}</button>`:''}</td>
      <td><div class="pn">${esc(c.name||p.name||'')}</div><div class="co">${esc(c.company||p.contractor||'')}${(c.contractNo||p.contractNo)?' — عقد '+esc(c.contractNo||p.contractNo):''}</div></td>
      <td>${esc(c.fund||s2Label(p.fund))}</td><td>${esc(String(c.district||p.district||'').trim())}</td><td><span class="chip" style="background:${STC[stK(st)]}22;color:${STC[stK(st)]}">${esc(st||'—')}</span></td>
      <td class="n">${pc(has(p.planPct)?p.planPct:c.planPct)} / ${pc(has(p.actualPct)?p.actualPct:c.actPct)}</td><td class="n">${FV?(has(c.contractAfter||c.contract)?money(c.contractAfter||c.contract):has(p.total||p.orig)?money(p.total||p.orig):''):'🔒'}</td>${stopTd(r.fn)}</tr>`;}).join('')}
  </tbody></table></div>${L.length>ui.limit?`<div style="text-align:center;margin:8px"><button class="btn" data-plmore="1">عرض المزيد (${L.length-ui.limit})</button></div>`:''}`;}
function body(){return ui.sec==='s2'?s2View():tree();}
function render(){
  const pg=$('pg-pl');if(!pg||pg.hidden)return;const m=view();
  $('plState').innerHTML=!window.desktop||!window.desktop.plan?'غير متاح في هذه النسخة':m?`${m.clean?'«الملف المنظَّم»: ':'الملف: '}<b>${esc(R.file)}</b> — استُورد ${esc(dmy(String(R.importedAt||'').slice(0,10)))}${R.by?' بواسطة '+esc(R.by):''} — ${m.projects.length} مشروعاً تخطيطياً، ${m.comps.length} مكوّناً${(()=>{const mm=matchAll();const n=mm?Object.keys(mm.byComp).length:0;return n?` — <b style="color:#2563a8">${n} مكوّناً مرتبطاً بالموقف العام تُعرض قيمه من الموقف وتتحدث معه</b>`:'';})()}${R.hasSource?'':' — <span style="color:#b42318">الملف الأصلي ليس على هذه الحاسبة: سيُطلب عند التصدير</span>'}`:'لم يُستورد ملف التخطيط بعد. اضغط «📥 استيراد ملف التخطيط».';
  $('plExp').disabled=!m;if($('plOp'))$('plOp').disabled=!m;if($('plXl'))$('plXl').disabled=!m;
  if(!m){$('plKpis').innerHTML='';$('plCharts').innerHTML='';$('plTree').innerHTML='';return;}
  $('plKpis').innerHTML=kpis();$('plCharts').innerHTML=charts();
  const S2=ui.sec==='s2',srt=a=>[...new Set(a.filter(Boolean))].sort((x,y)=>x.localeCompare(y,'ar')),vals=f=>srt(m.comps.map(f));
  if(S2){const all=(()=>{const k={q:ui.q,plan:ui.plan,st:ui.st,dist:ui.dist,ours:ui.ours,src:ui.src};Object.assign(ui,{q:'',plan:'',st:'',dist:'',ours:false,src:''});try{return s2Rows();}finally{Object.assign(ui,k);}})();
    opts('plPlan',srt(all.map(s2Fund)),'كل أنواع التمويل',ui.plan);opts('plDist',srt(all.map(s2Dist)),'كل الأقضية',ui.dist);}
  else{opts('plPlan',vals(c=>c.fund),'كل أنواع التمويل',ui.plan);opts('plDist',vals(c=>String(c.district||'').trim()),'كل الأقضية',ui.dist);opts('plMin',vals(c=>c.ministry),'كل الوزارات',ui.min);}
  if($('plMin'))$('plMin').hidden=S2;if($('plSrc')){$('plSrc').hidden=!S2;$('plSrc').innerHTML='<option value="">كل المصادر</option>'+Object.keys(S2SRC).map(k=>`<option value="${k}"${ui.src===k?' selected':''}>${S2SRC[k]}</option>`).join('');}
  if($('plXl'))$('plXl').disabled=!m;
  $('plTree').innerHTML=body();try{document.querySelectorAll('[data-plsec]').forEach(b=>b.classList.toggle('pri',b.dataset.plsec===(ui.sec||'main')));}catch(_){}}
async function doImport(){const r=await window.desktop.plan.import();if(!r)return;if(r.error){alert(r.error);return;}await load();render();
  const mm=matchAll();if(window.flash)window.flash(`استُورد ${r.clean?'«الملف المنظَّم»':'ملف التخطيط'}: ${r.projects} مشروعاً تخطيطياً، ${r.comps} مكوّناً — ${mm?Object.keys(mm.byFn).length:0} مشروعاً من الموقف ارتبط به${r.clean&&!r.hasOriginal?' (لتصدير ملف التخطيط الأصلي محدَّثاً سيُطلب منك الملف الأصلي مرة واحدة)':''}`);try{window.SitRender&&window.SitRender();}catch(_){}}
/* 2.20.5: السلف المرفوعة والمصروفة في ملف التخطيط (الخطة، والمنافذ وإعادة الاستقرار) تُغذّى أيضاً من ملف الحسابات (المالية) المستورد:
   يُكتب الأكبر من (الموقف العام، ملف الحسابات)، ولا يُكتب إن كان الرقم الموجود في ملف التخطيط أكبر أو مساوياً (السلف تتراكم: الأكبر هو الأحدث غالباً).
   لا يغيّر الموقف العام ولا نظام السلف ولا عدّاد محاضرها — يخص ملف التخطيط المُصدَّر فقط. */
function advBest(p,c,k){if(!p)return null;let m={};try{m=(window.AnbarReg&&AnbarReg.getMeta(String(p.fileNo)))||{};}catch(_){}
  const fk=k==='advRaised'?'finRaised':'finPaid',fin=m[fk]!=null&&m[fk]!==''&&+m.finV>=2&&num(m[fk])>0?num(m[fk]):null,sit=num(p[k])>0?num(p[k]):null,cur=c&&has(c[k])&&num(c[k])>0?num(c[k]):null;
  const L=[[sit,'الموقف العام'],[fin,'ملف الحسابات'+(m.finSrc?' «'+m.finSrc+'»':'')]].filter(x=>x[0]!=null);if(!L.length)return null;
  const best=L.reduce((a,b)=>b[0]>a[0]?b:a);if(cur!=null&&cur>=best[0])return null;return best;}
window.PlanAdvBest=advBest;
/* 2.20.11: «💰 تغذية مالية (Excel)» — أرقام ملف الموقف المالي لكل مكوّن (R.fin.by[مفتاح المكوّن]) ومنها مكوّنات خارج الموقف العام.
   يُعتمد الرقم الأكبر: لا يُكتب رقم المالية إن كان رقم ملف التخطيط أو الموقف العام أكبر أو مساوياً. يتحقق من اسم المكوّن (ملف تخطيط أُعيد استيراده). */
const FIN_K=['contract','contractAfter','approved','spent','advRaised','advPaid'];
function finOf(c){const F=R&&R.fin;if(!F||!F.by||!c)return null;const x=F.by[c.key];if(!x||!x.v)return null;if(x.nm&&flat(x.nm)!==flat(c.name)&&dice(flat(x.nm),flat(c.name))<0.85)return null;return x.v;}
function finMerge(list){const m=model();if(!m||!R||!R.fin)return list;const by=new Map(list.map(u=>[u.key,u])),lab='الموقف المالي'+(R.fin.src?' «'+R.fin.src+'»':'');
  m.comps.forEach(c=>{const v=finOf(c);if(!v)return;let u=by.get(c.key);const add=!u;if(add)u={sheet:c.sheet,row:c.row,key:c.key,fn:'',label:`${c.name} (من الموقف المالي)`,set:{},src:{}};
    FIN_K.forEach(k=>{const fv=+v[k];if(!(fv>0))return;const cur=Math.max(has(c[k])&&isFinite(num(c[k]))?num(c[k]):0,typeof u.set[k]==='number'?u.set[k]:0);if(fv<=cur+0.5)return;
      u.set[k]=fv;(u.src=u.src||{})[k]=lab;(u.force=u.force||[]).push(k);});
    if(add&&Object.keys(u.set).length){list.push(u);by.set(c.key,u);}});
  return list;}
/* حقول التحديث لكل مكوّن من مشاريعنا (من الموقف العام وملخصات الأنظمة) */
const stMain={ok:'منجز',bad:'متوقف',warn2:'متلكئ',blue:'مستمر'},stS2={ok:'العمل منجز',bad:'متوقف',warn2:'متلكئ',blue:'مستمر'};
function updates(){const m=model(),mm=matchAll();if(!m||!mm)return [];const S=AnbarReg.state(),today=new Date().toISOString().slice(0,10);
  const out=[];Object.entries(mm.byFn).forEach(([fn,h])=>{const p=S.projects.find(x=>String(x.fileNo)===fn);if(!p)return;const L=S.links[fn]||{},c=h.c,set={};
    const put=(k,v)=>{if(v===''||v==null||(typeof v==='number'&&!isFinite(v)))return;set[k]=v;};
    const nn=v=>has(v)?num(v):null,iso=v=>{const t=String(v||'').trim();let x=t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);if(x)return `${x[1]}-${String(x[2]).padStart(2,'0')}-${String(x[3]).padStart(2,'0')}`;x=t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);return x?`${x[3]}-${String(x[2]).padStart(2,'0')}-${String(x[1]).padStart(2,'0')}`:'';};
    const k=(()=>{const s=String(p.status||'');if(/منجز/.test(s)&&!/غير منجز/.test(s))return 'ok';if(/متوقف|توقف|سحب/.test(s))return 'bad';if(/متلك/.test(s))return 'warn2';return s?'blue':'';})();
    put('contractNo',String(p.contractNo||'').trim());put('start',iso(p.start));
    {const rs=String(p.resident||'').trim();if(rs.split(/\s+/).length>=2&&!/مديري|دائر|قسم|بلدي|طرق|جسور|الانبار|محافظ|وزار|شعب|هيئ|شرك/.test(rs))put('resident',rs);}
    {const ph=String(p.phone||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g,'');if(/^0?7\d{9}$/.test(ph))put('phone',ph.replace(/^0/,''));}put('company',String(p.contractor||'').trim());
    put('dur',num(p.dur)>0?num(p.dur):null);put('approved',num(p.approvedCost)>0?num(p.approvedCost):null);{const b=advBest(p,c,'advRaised');if(b)put('advRaised',b[0]);}{const b=advBest(p,c,'advPaid');if(b)put('advPaid',b[0]);}put('ext',num(p.extra)>0?num(p.extra):null);put('planPct',nn(p.planPct));put('actPct',nn(p.actualPct));put('district',String(p.district||'').trim());
    if(k)put('status',(c.kind==='s2'?stS2:stMain)[k]);
    const la=num(p.lat),ln=num(p.lng);if(la>29&&la<38&&ln>38&&ln<49){if(c.kind==='s2'){put('lat',la);put('lng',ln);}else put('coords',`N${la} E${ln}`);}
    if(L.co&&has(L.co.orders))put('coCount',num(L.co.orders));
    if(c.kind==='s2'&&has(p.total))put('contractAfter',num(p.total));
    {const sp=stopP(fn);if(sp)put('stopDays',AnbarStops.total(sp));}
    if(c.kind==='main')put('updated',today);
    out.push({sheet:c.sheet,row:c.row,key:c.key,fn,label:`${c.name} (اضبارة ${fn})`,set});});
  return finMerge(out);}
/* ===== «موقف الخطة التشغيلية»: مصادر النواقص — الموقف العام، ثم شهادات الاستلام، ثم نظام المدد؛ ومشاريع المنافذ وإعادة الاستقرار من الموقف غير الموجودة في الملف ===== */
const isS2Fund=f=>/منافذ|استقرار/.test(String(f||''));
const s2Label=f=>/استقرار/.test(String(f||''))?'اعادة استقرار':'منافذ حدودية';
const AC_T={pac:'الاستلام الأولي',pap:'الاستلام الأولي الجزئي',fac:'الاستلام النهائي',fpa:'الاستلام النهائي الجزئي',rac:'الاستلام (واقع حال)'};
function acIndex(recs,P){const by={};const add=(fn,r)=>{(by[fn]=by[fn]||[]).push(r);};
  (recs||[]).forEach(r=>{let fn=String(r.fileNo||'').trim();if(!fn||!P.some(p=>String(p.fileNo)===fn)){const cn=n1(r.cNo),nm=flat(r.pName);const c=P.filter(p=>cn&&n1(p.contractNo)===cn&&dice(flat(p.name),nm)>=0.8);fn=c.length===1?String(c[0].fileNo):'';}if(fn)add(fn,r);});
  const rank={fac:4,fpa:3,pac:2,pap:1};Object.values(by).forEach(L=>L.sort((a,b)=>(rank[b.t]||0)-(rank[a.t]||0)));return by;}
function opData(acRecs){const m=model(),mm=matchAll();if(!m||!mm)return null;const S=AnbarReg.state(),today=new Date().toISOString().slice(0,10),OV=window.SitOv||(p=>p);
  const P=S.projects.map(p=>OV(p)),byFnP={};P.forEach(p=>{byFnP[String(p.fileNo)]=p;});const AC=acIndex(acRecs,P);
  const iso=v=>{const t=String(v||'').trim();let x=t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);if(x)return `${x[1]}-${String(x[2]).padStart(2,'0')}-${String(x[3]).padStart(2,'0')}`;x=t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);return x?`${x[3]}-${String(x[2]).padStart(2,'0')}-${String(x[1]).padStart(2,'0')}`:'';};
  const nn=v=>has(v)&&isFinite(num(v))?num(v):null,pos=v=>{const x=nn(v);return x!=null&&x>0?x:null;};
  const kOf=s=>{s=String(s||'');if(/منجز/.test(s)&&!/غير منجز/.test(s))return 'ok';if(/متوقف|توقف|سحب/.test(s))return 'bad';if(/متلك/.test(s))return 'warn2';return s?'blue':'';};
  /* حقول مكوّن (أو صف جديد) من المصادر: لا يُكتب حقل مرتين — الأول يغلب */
  function fields(p,L,kind,c){const set={},src={};const put=(k,v,sr)=>{if(v===''||v==null||(typeof v==='number'&&!isFinite(v))||k in set)return;set[k]=v;src[k]=sr;};
    const SIT='الموقف العام';
    if(p){put('contractNo',String(p.contractNo||'').trim(),SIT);put('start',iso(p.start),SIT);put('end',iso(p.actualEnd)||iso(p.planEnd),SIT);
      {const rs=String(p.resident||'').trim();if(rs.split(/\s+/).length>=2&&!/مديري|دائر|قسم|بلدي|طرق|جسور|الانبار|محافظ|وزار|شعب|هيئ|شرك/.test(rs))put('resident',rs,SIT);}
      {const ph=String(p.phone||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g,'');if(/^0?7\d{9}$/.test(ph))put('phone',ph.replace(/^0/,''),SIT);}
      put('company',String(p.contractor||'').trim(),SIT);put('dur',pos(p.dur),SIT);put('approved',pos(p.approvedCost),SIT);{const b=advBest(p,c,'advRaised');if(b)put('advRaised',b[0],b[1]);}{const b=advBest(p,c,'advPaid');if(b)put('advPaid',b[0],b[1]);}
      put('ext',pos(p.extra),SIT);put('planPct',nn(p.planPct),SIT);put('actPct',nn(p.actualPct),SIT);put('district',String(p.district||'').trim(),SIT);put('contract',pos(p.orig),SIT);put('directorate',String(p.sector||'').trim(),SIT);
      const la=num(p.lat),ln=num(p.lng);if(la>29&&la<38&&ln>38&&ln<49){if(kind==='s2'){put('lat',la,SIT);put('lng',ln,SIT);}else put('coords',`N${la} E${ln}`,SIT);}
      if(kind==='s2'&&has(p.total))put('contractAfter',num(p.total),SIT);
      if(L&&L.co&&has(L.co.orders))put('coCount',num(L.co.orders),'أوامر التغيير');
      {const sp=stopP(String(p.fileNo));if(sp)put('stopDays',AnbarStops.total(sp),'سجل التوقفات');}}
    /* شهادات الاستلام: النهائي قبل الأولي */
    const A=(p&&AC[String(p.fileNo)])||[];A.forEach(r=>{const sr='شهادة '+(AC_T[r.t]||'الاستلام')+(r.serial?' '+r.serial:'');
      put('contractNo',String(r.cNo||'').trim(),sr);put('contractDate',iso(r.cDate),sr);put('start',iso(r.d2)||iso(r.d1),sr);put('end',iso(r.d4)||iso(r.doneProjDate),sr);
      {const rs=String(r.resEng||'').replace(/^م\.\s*/,'').trim();if(rs.split(/\s+/).length>=2)put('resident',rs,sr);}
      {const ph=String(r.phone||'').replace(/\D/g,'');if(/^0?7\d{9}$/.test(ph))put('phone',ph.replace(/^0/,''),sr);}
      put('company',String(r.contractor||'').trim(),sr);put('dur',pos(r.dur),sr);put('contract',pos(r.cost1),sr);if(kind==='s2')put('contractAfter',pos(r.cost2),sr);put('directorate',String(r.beneficiary||'').trim(),sr);
      const la=num(r.lat),ln=num(r.lng);if(la>29&&la<38&&ln>38&&ln<49){if(kind==='s2'){put('lat',la,sr);put('lng',ln,sr);}else put('coords',`N${la} E${ln}`,sr);}});
    /* نظام المدد: المدد الإضافية المصادقة */
    if(L&&L.du&&pos(L.du.ext))put('ext',pos(L.du.ext),'المدد والتوقف');
    /* الحالة (تُكتب دائماً): من الموقف؛ وشهادة استلام أولي أو نهائي صادرة = منجز */
    let k=kOf(p&&p.status);const done=A.find(r=>/^(pac|fac)$/.test(r.t)&&(r.outNo||r.outDate||r.d5));if(done&&k!=='ok'){k='ok';src.status='شهادة '+AC_T[done.t];}else if(k)src.status=SIT;
    if(k){set.status=(kind==='s2'?stS2:stMain)[k];if(kind==='main'){set.status2=set.status;src.status2=src.status;}}
    if(kind==='main'){set.updated=today;src.updated='تاريخ التصدير';}
    return {set,src};}
  const updates=[];Object.entries(mm.byFn).forEach(([fn,h])=>{const p=byFnP[fn];if(!p)return;const c=h.c,f=fields(p,S.links[fn]||{},c.kind,c);updates.push({sheet:c.sheet,row:c.row,key:c.key,fn,label:`${c.name} (اضبارة ${fn})`,set:f.set,src:f.src});});finMerge(updates);
  /* مشاريع المنافذ وإعادة الاستقرار في الموقف وليست في الملف (لا تُضاف المشكوك فيها: تشبه مكوّنين أو مكوّناً مربوطاً بغيرها) */
  const s2Sheet=Object.keys(m.sheets).find(n=>m.sheets[n].kind==='s2');const appends=[],held=[];
  if(s2Sheet)P.forEach(p=>{const fn=String(p.fileNo);if(mm.byFn[fn]||!isS2Fund((window.AnbarReg&&AnbarReg.fundCanon?AnbarReg.fundCanon(p.fund||''):p.fund)||p.fund))return;
    const w=mm.why[fn]||{k:'none'};if(w.k!=='none'){held.push({p,w});return;}
    const f=fields(p,S.links[fn]||{},'s2');Object.assign(f.set,{fund:s2Label(p.fund),name:String(p.name||'').trim(),notes:'أُضيف من الموقف العام — اضبارة '+fn});
    appends.push({sheet:s2Sheet,fn,label:`${p.name} (اضبارة ${fn})`,set:f.set,src:f.src});});
  return {updates,appends,held,acN:(acRecs||[]).length,acLinked:Object.keys(AC).length};}
async function doOpExport(){let ac=[];try{ac=window.desktop.acRecs?await window.desktop.acRecs():[];}catch(_){}
  const d=opData(ac);if(!d){alert('استورد ملف التخطيط أولاً');return;}
  if(!confirm(`📋 موقف الخطة التشغيلية\n\n• ${d.updates.length} مكوّناً مرتبطاً بالموقف: تُملأ خاناته الفارغة من الموقف العام وشهادات الاستلام (${d.acLinked} مشروعاً له شهادة) ونظام المدد.\n• نسب الإنجاز والحالة تُكتب دائماً.\n• القيمة الموجودة المختلفة لا تُستبدل: تُسجَّل في ورقة «فروقات للتدقيق».\n• ${d.appends.length} مشروع منافذ / إعادة استقرار في الموقف وليس في الملف: يُضاف صفاً جديداً${d.held.length?`\n• ${d.held.length} مشروعاً مشكوكاً في ربطه لا يُضاف (راجعه في قسم «المنافذ وإعادة الاستقرار»)`:''}.\n\nملف التخطيط الأصلي لا يتغير — يُحفظ ملف جديد. متابعة؟`))return;
  let o={op:'op',appends:d.appends,dash:false},r=await window.desktop.plan.export(d.updates,o);
  if(!r)return;if(r.error){alert(r.error);return;}
  if(window.flash)window.flash(`حُفظ «موقف الخطة التشغيلية»: ${r.changed} خلية، ${r.added} مشروع جديد، ${r.diffs} فرق للتدقيق`);
  try{if(window.desktop.showFile&&confirm(`حُفظ الملف:\n${r.file}\n\n${r.changed} خلية مُلئت أو حُدّثت (بالأصفر)، و${r.added} مشروع أُضيف من الموقف، و${r.diffs} فرقاً في ورقة «فروقات للتدقيق».\n\nفتح مكان الملف؟`))window.desktop.showFile(r.file);}catch(_){}}
/* مشاريع الموقف غير المرتبطة بملف التخطيط: السبب وأقرب مكوّن، وتوزيعها حسب نوع التمويل في الموقف */
function gaps(){const mm=matchAll();if(!mm)return null;const S=AnbarReg.state();
  const L=S.projects.filter(p=>!mm.byFn[String(p.fileNo)]).map(p=>{const fn=String(p.fileNo),w=mm.why[fn]||{k:'none'};let near=null;
    if(w.k==='none'){const nt=toks(p.name),ct=toks(p.contractor);let best=0;mm.C.forEach(x=>{const s=jac(nt,x.nt)+jac(ct,x.ct)*0.5;if(s>best){best=s;near=x.c;}});if(best<0.2)near=null;}
    return {p,fn,w,near};});
  const fund=p=>(window.AnbarReg&&AnbarReg.fundCanon?AnbarReg.fundCanon(p.fund||''):p.fund)||'غير محدد';const by={};
  S.projects.forEach(p=>{const f=fund(p),o=by[f]=by[f]||{n:0,ok:0};o.n++;if(mm.byFn[String(p.fileNo)])o.ok++;});
  return {L,by,fund};}
function gapsDlg(){const g=gaps();if(!g)return;const old=document.getElementById('plGapOv');if(old)old.remove();
  const cn=c=>c?`«${esc(c.name)}» <span class="co">(${esc(c.sheet)}، الصف ${c.row}${c.contractNo?'، عقد '+esc(c.contractNo):''}${c.company?'، '+esc(c.company):''})</span>`:'';
  const why=x=>x.w.k==='tie'?`يشبه مكوّنين بالدرجة نفسها فلم يُختر أحدهما: ${cn(x.w.a)} و${cn(x.w.b)}`:x.w.k==='taken'?`أقرب مكوّن ${cn(x.w.a)} مرتبط باضبارة أخرى أقرب إليه (${esc(x.w.by)}) — قد يكون المشروعان مكرّرين في الموقف أو مكوّنين لعقد واحد`
    :`لا يوجد في ملف التخطيط رقم العقد نفسه ولا اسم مشابه${x.near?` — أقرب اسم: ${cn(x.near)}`:' — غالباً غير مدرج في ملف التخطيط (مثل مشاريع لا تموّلها الخطة)'}`;
  const F=Object.keys(g.by).sort((a,b)=>(g.by[b].n-g.by[b].ok)-(g.by[a].n-g.by[a].ok)||g.by[b].n-g.by[a].n);
  const ov=document.createElement('div');ov.className='ov';ov.id='plGapOv';
  ov.innerHTML=`<div class="dlg" style="max-width:900px;max-height:86vh;overflow:auto"><h3>مشاريع الموقف غير المرتبطة بملف التخطيط (${g.L.length})</h3>
   <p class="hint">الربط تلقائي: رقم العقد مع الشركة أو الاسم، ثم تشابه اسم المشروع والشركة. المشروع الذي لا يُربط يبقى بنوع تمويله وجهته من موقف اللجنة.</p>
   <h4>حسب نوع التمويل في موقف اللجان</h4><table><thead><tr><th>نوع التمويل</th><th>في الموقف</th><th>مرتبط بالتخطيط</th><th>غير مرتبط</th></tr></thead><tbody>${F.map(f=>{const o=g.by[f];return `<tr><td>${esc(f)}</td><td class="n">${o.n}</td><td class="n">${o.ok}</td><td class="n"${o.n>o.ok?' style="color:#b33;font-weight:700"':''}>${o.n-o.ok}</td></tr>`;}).join('')}</tbody></table>
   <h4>المشاريع وسبب عدم الربط</h4><table><thead><tr><th>الاضبارة</th><th>المشروع</th><th>العقد / الشركة</th><th>التمويل</th><th>السبب</th></tr></thead><tbody>${g.L.map(x=>`<tr><td><button class="btn sm" data-plopen="${esc(x.fn)}">${esc(x.fn)}</button></td><td>${esc(x.p.name)}</td><td>${esc(x.p.contractNo||'—')}<div class="co">${esc(x.p.contractor||'')}</div></td><td>${esc(g.fund(x.p))}</td><td style="font-size:12.5px">${why(x)}</td></tr>`).join('')||'<tr><td colspan="5">كل مشاريع الموقف مرتبطة</td></tr>'}</tbody></table>
   <p class="hint">للعلاج: صحّح رقم العقد أو اسم المشروع/الشركة في موقف اللجنة أو في ملف التخطيط ثم أعد الاستيراد؛ والمشاريع غير المدرجة في الخطة تبقى خارجها.</p>
   <div style="text-align:left"><button class="btn" data-plgx="1">إغلاق</button></div></div>`;
  document.body.appendChild(ov);ov.addEventListener('click',e=>{if(e.target===ov||e.target.closest('[data-plgx]'))ov.remove();else if(e.target.closest('[data-plopen]'))ov.remove();});}
/* نافذة التصدير: لوحتا المعلومات + توقيع القسم + القفل بكلمة سر المدير */
function exportDlg(n,mode){return new Promise(res=>{const ov=document.createElement('div');ov.className='ov';ov.id='plExpOv';
  ov.innerHTML=`<div class="dlg" style="max-width:520px"><h3>${mode==='clean'?'🧹 ملف التخطيط المنظَّم':'⬇ تصدير ملف التخطيط المحدَّث'}</h3>
   ${mode==='clean'?`<p>ملف Excel جديد مبني من ملف التخطيط بعد قراءته (الأصل لا يُمس): «الملخص»، «المشاريع والمكوّنات» (المشروع ثم مكوّناته، والأعمدة في مجموعات: التعريف، العقد، المالية، المدد، الإنجاز، الكادر والموقع)، «المنافذ وإعادة الاستقرار»، «ملاحظات جودة البيانات» بأرقام صفوف الأصل، و«دليل التوحيد».</p>
   <p>الحالة من قائمة موحّدة، و«استحداث / مكوّن مقسم / مدمج» في عمود «الاستحداث والمكونات المقسمة»، ونسبة إنجاز المشروع = معدل نسب مكوّناته.</p>
   <input type="checkbox" id="plxDash" checked hidden>
   <label style="display:block;margin:8px 0"><input type="checkbox" id="plxLock" checked> قفل الملف (قراءة وتصفية فقط) وتوقيع «إعداد قسم الشؤون الهندسية — ديوان محافظة الانبار»</label>`:`<p>${n?`تُحدَّث خلايا <b>${n}</b> مكوّناً من مشاريعنا (ملوّنة بالأصفر) مع ورقة «التغييرات».`:'لا توجد مشاريع من الموقف مرتبطة بملف التخطيط: يُصدَّر الملف كما هو مع اللوحتين.'}</p>
   <label style="display:block;margin:8px 0"><input type="checkbox" id="plxDash" checked> إضافة لوحتي المعلومات التفاعليتين: «لوحة الخطة» و«لوحة المنافذ وإعادة الاستقرار» (مرتبطتان بالجدول الأصلي)</label>
   <label style="display:block;margin:8px 0"><input type="checkbox" id="plxLock" checked> قفل لوحتي المعلومات فقط بكلمة سر المدير — جداول التخطيط الأصلية وبياناتها غير مقفلة (التوقيع «إعداد قسم الشؤون الهندسية — ديوان محافظة الانبار» يبقى في صف العنوان)</label>`}
   <label class="ml" id="plxPwL">كلمة سر المدير (تصبح كلمة سر فك القفل في Excel)<input id="plxPw" type="password" autocomplete="off"></label>
   <p id="plxErr" style="color:#b00020;min-height:1.2em"></p>
   <div class="row" style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-plx="no">إلغاء</button><button class="btn pri" data-plx="ok">تصدير</button></div></div>`;
  document.body.appendChild(ov);const q=id=>ov.querySelector('#'+id);
  const sync=()=>{const d=q('plxDash').checked;q('plxLock').disabled=!d;q('plxPwL').hidden=!(d&&q('plxLock').checked);};q('plxDash').onchange=sync;q('plxLock').onchange=sync;sync();
  const done=v=>{ov.remove();res(v);};
  ov.addEventListener('click',e=>{const b=e.target.closest('[data-plx]');if(!b)return;if(b.dataset.plx==='no')return done(null);
    const dash=q('plxDash').checked,lock=dash&&q('plxLock').checked,pw=q('plxPw').value;if(lock&&!pw){q('plxErr').textContent='اكتب كلمة سر المدير للقفل، أو ألغِ خيار القفل';return;}
    done({dash,pw:lock?pw:''});});
  setTimeout(()=>{try{q('plxPw').focus();}catch(_){}},50);});}
async function doClean(){let o=await exportDlg(0,'clean');if(!o)return;let r=await window.desktop.plan.clean(o);
  while(r&&r.error&&/كلمة سر المدير|محاولات/.test(r.error)){alert(r.error);o=await exportDlg(0,'clean');if(!o)return;r=await window.desktop.plan.clean(o);}
  if(!r)return;if(r.error){alert(r.error);return;}
  if(window.flash)window.flash(`حُفظ ملف التخطيط المنظَّم: ${r.stats.comps} مكوّناً، ${r.stats.issues} ملاحظة جودة بيانات`);
  try{if(window.desktop.showFile&&confirm(`حُفظ الملف:\n${r.file}\n\n${r.stats.comps} مكوّناً مرتبة تحت مشاريعها، و${r.stats.issues} ملاحظة في ورقة «ملاحظات جودة البيانات»${r.locked?' (الملف مقفل بكلمة سر المدير)':''}.\n\nفتح مجلد الملف؟`))window.desktop.showFile(r.file);}catch(_){}}
async function doExport(){const u=updates();
  let o=await exportDlg(u.length);if(!o)return;
  let r=await window.desktop.plan.export(u,o);
  while(r&&r.error&&/كلمة سر المدير|محاولات/.test(r.error)){alert(r.error);o=await exportDlg(u.length);if(!o)return;r=await window.desktop.plan.export(u,o);}
  if(!r)return;if(r.error){alert(r.error);return;}
  if(window.flash)window.flash(`حُفظ ملف التخطيط المحدَّث: ${r.changed} خلية في ${r.rows} مكوّناً${r.skipped?` — ${r.skipped} خلية معادلة (رابط) لم تُمس`:''}`);
  try{if(window.desktop.showFile&&confirm(`حُفظ الملف:\n${r.file}\n\n${r.changed} خلية حُدّثت (ملوّنة بالأصفر) في ${r.rows} مكوّناً، وورقة «التغييرات» فيها القديم والجديد.${r.dash&&r.dash.added&&r.dash.added.length?`\nأُضيفت: ${r.dash.added.join(' و')}${r.dash.locked?' (مقفلة بكلمة سر المدير)':''}.`:''}\n\nفتح مجلد الملف؟`))window.desktop.showFile(r.file);}catch(_){}}

/* 2.20.9: «📊 تصدير Excel»: ورقة «الخطة» (المشروع التخطيطي ثم مكوّناته) وورقة «المنافذ وإعادة الاستقرار» — بالفلاتر الظاهرة الآن.
   المبالغ تُحجب إن كانت محجوبة في البرنامج (قفل المبالغ المالية). لا يمس ملف التخطيط ولا الموقف العام. */
function xlBook(){const X=window.XLW&&XLW.S;if(!X)return null;const m=view(),mm=matchAll()||{byComp:{}},FV=finVis(),today=new Date().toLocaleDateString('en-GB');
  const N=v=>has(v)&&isFinite(num(v))?{v:num(v),s:X.int}:null,Pc=v=>has(v)?{v:Math.round(num(v)*10)/10,s:X.pct}:null,Tx=v=>v===''||v==null?null:{v:String(v),s:X.txt},M=v=>FV?N(v):(has(v)?{v:'🔒',s:X.txt}:null);
  const stopOf=fn=>{const p=stopP(fn);return p?AnbarStops.total(p):null;};
  const filt=(ui.sec==='s2'?'المنافذ وإعادة الاستقرار':'الخطة')+': '+[ui.q&&'بحث: '+ui.q,ui.plan&&'التمويل: '+ui.plan,ui.st&&'الحالة: '+STL[ui.st],ui.dist&&'القضاء: '+ui.dist,ui.min&&ui.sec!=='s2'&&'الوزارة: '+ui.min,ui.ours&&'مكوّنات لجاننا فقط',ui.src&&ui.sec==='s2'&&'المصدر: '+S2SRC[ui.src]].filter(Boolean).join(' — ')||'بلا تصفية (الكل)';const fOf=nm=>(nm==='s2')===(sv==='s2')?filt:'كامل (بلا تصفية)';
  const sheet=(name,title,H,W,body,tab)=>{const nc=H.length,L=XLW.colL(nc-1),blank=n=>Array.from({length:n-1},()=>({s:X.title}));
    const rows=[[{v:'محافظة الأنبار — قسم الشؤون الهندسية',s:X.title},...blank(nc)],[{v:title,s:X.org}],[{v:'التصفية: '+fOf(tab)+' — '+today,s:X.sub}],H.map(h=>({v:h,s:X.head}))].concat(body);
    return {name,cols:W,rows,merges:[`A1:${L}1`,`A2:${L}2`,`A3:${L}3`],freeze:4,titles:4,filter:`A4:${L}4`,heights:{1:28,2:24,4:34},footer:'إعداد قسم الشؤون الهندسية — ديوان محافظة الانبار — '+today,tab:tab==='s2'?'B08A2E':'1F5F36',zoom:90};};
  const sv=ui.sec,keep=Object.assign({},ui),CLR={q:'',plan:'',st:'',dist:'',min:'',src:'',ours:false};let main=[],s2=[];
  const as=sec=>{Object.assign(ui,sec===sv?{plan:keep.plan,st:keep.st,dist:keep.dist,min:keep.min,src:keep.src,ours:keep.ours,q:keep.q}:CLR);ui.sec=sec;};   /* التصفية الظاهرة على القسم الحالي، والقسم الآخر كاملاً */
  try{as('main');const H=['ت','المشروع التخطيطي','الترميز','الوزارة','المكوّن','الشركة','رقم العقد','الاضبارة','التمويل','الجهة المستفيدة','القضاء','الحالة','المخطط %','الإنجاز الفني %','مبلغ العقد / الكلفة','الكلفة المصادقة','المصروف','السلف المرفوعة','السلف المصروفة','مدة التوقف (يوم)','المهندس المقيم'];
    let i=0;const body=[];filtered().forEach(({p,comps})=>comps.filter(c=>c.kind!=='s2').forEach(c=>{const o=mm.byComp[c.key];body.push([{v:++i,s:X.int},Tx(p.name),Tx(codeOf(p)),Tx(c.ministry||p.ministry),Tx(c.name),Tx(c.company),Tx(c.contractNo),Tx(o&&o.fn),Tx(c.fund||p.plan),Tx(c.directorate),Tx(String(c.district||'').trim()),Tx(c.status),Pc(c.planPct),Pc(c.actPct),M(c.contractAfter||c.contract),M(c.approved),M(c.spent),M(c.advRaised),M(c.advPaid),N(stopOf(o&&o.fn)),Tx(c.resident)]);}));
    main=sheet('الخطة','مشاريع الخطة ومكوّناتها (ملف لجنة تحديث الخطة، حيّ مع الموقف العام)',H,[5,36,13,20,44,26,10,9,16,24,12,14,9,9,16,16,16,16,16,10,20],body,'main');
    as('s2');const H2=['ت','المصدر','الاضبارة','اسم المشروع','الشركة','رقم العقد','التمويل','القضاء','الجهة المستفيدة','الحالة','المخطط %','الإنجاز الفني %','مبلغ العقد','مبلغ العقد بعد أوامر التغيير','السلف المرفوعة','السلف المصروفة','مدة التوقف (يوم)','المهندس المقيم'];
    const b2=s2Rows().map((r,k)=>{const c=r.c||{},p=r.p||{};return [{v:k+1,s:X.int},Tx(S2SRC[r.src]),Tx(r.fn),Tx(c.name||p.name),Tx(c.company||p.contractor),Tx(c.contractNo||p.contractNo),Tx(s2Fund(r)),Tx(s2Dist(r)),Tx(c.directorate||p.sector),Tx(s2St(r)),Pc(has(p.planPct)?p.planPct:c.planPct),Pc(has(p.actualPct)?p.actualPct:c.actPct),M(has(c.contract)?c.contract:p.orig),M(has(c.contractAfter)?c.contractAfter:p.total),M(has(c.advRaised)?c.advRaised:p.advRaised),M(has(c.advPaid)?c.advPaid:p.advPaid),N(stopOf(r.fn)),Tx(c.resident||p.resident)];});
    s2=sheet('المنافذ وإعادة الاستقرار','مشاريع المنافذ الحدودية وإعادة الاستقرار (ملف التخطيط + الموقف العام)',H2,[5,13,9,48,28,10,16,12,24,14,9,9,16,18,16,16,10,20],b2,'s2');}
  finally{Object.assign(ui,{plan:keep.plan,st:keep.st,dist:keep.dist,min:keep.min,src:keep.src,ours:keep.ours,q:keep.q});ui.sec=sv;}
  const first=ui.sec==='s2'?[s2,main]:[main,s2];
  return {buf:XLW.book(first,{title:'مشاريع التخطيط',author:'قسم الشؤون الهندسية — محافظة الأنبار'}),n:[main.rows.length-4,s2.rows.length-4]};}
async function doXl(){if(!model()){alert('استورد ملف التخطيط أولاً');return;}const b=xlBook();if(!b){alert('تعذّر إنشاء ملف Excel');return;}
  const name='مشاريع التخطيط والمنافذ-'+new Date().toISOString().slice(0,10)+'.xlsx';
  if(window.desktop&&window.desktop.saveFile){const r=await window.desktop.saveFile(name,b.buf);if(r==='ok'&&window.flash)window.flash(`حُفظ ملف Excel: الخطة ${b.n[0]} مكوّناً، المنافذ وإعادة الاستقرار ${b.n[1]} مشروعاً`);else if(r==='error'&&window.flash)window.flash('تعذّر حفظ الملف',true);}
  else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b.buf]));a.download=name;a.click();}}
/* الأحداث */
document.addEventListener('click',e=>{const pg=$('pg-pl');if(!pg||pg.hidden)return;
  const p=e.target.closest('[data-plk]');if(p&&!e.target.closest('button')){const k=p.dataset.plk;ui.open.has(k)?ui.open.delete(k):ui.open.add(k);$('plTree').innerHTML=body();return;}
  const o=e.target.closest('[data-plopen]');if(o){window.desktop.go('sit').then(()=>setTimeout(()=>{try{window.SitOpen&&window.SitOpen(o.dataset.plopen);}catch(_){}},250));return;}
  if(e.target.closest('[data-plmore]')){ui.limit+=150;$('plTree').innerHTML=body();}
  const sb=e.target.closest('[data-plsec]');if(sb){if(ui.sec!==sb.dataset.plsec){ui.plan='';ui.dist='';ui.min='';ui.src='';}ui.sec=sb.dataset.plsec;ui.limit=150;render();return;}
  if(e.target.closest('[data-plgaps]')){e.preventDefault();gapsDlg();}});
function wire(){if(!$('plImp'))return;$('plImp').onclick=doImport;$('plExp').onclick=doExport;if($('plOp'))$('plOp').onclick=doOpExport;if($('plClean'))$('plClean').onclick=doClean;
  $('plQ').addEventListener('input',()=>{ui.q=$('plQ').value;ui.limit=150;$('plTree').innerHTML=body();});
  if($('plXl'))$('plXl').onclick=doXl;
  [['plPlan','plan'],['plSt','st'],['plDist','dist'],['plMin','min'],['plSrc','src']].filter(([id])=>$(id)).forEach(([id,k])=>$(id).addEventListener('change',()=>{ui[k]=$(id).value;ui.limit=150;$('plTree').innerHTML=body();}));
  $('plOurs').addEventListener('change',()=>{ui.ours=$('plOurs').checked;ui.limit=150;$('plTree').innerHTML=body();});
  $('plSt').innerHTML='<option value="">كل الحالات</option>'+Object.keys(STL).map(k=>`<option value="${k}">${STL[k]}</option>`).join('');}
wire();
const prev=window.onNav;window.onNav=function(s){try{if(prev)prev.apply(this,arguments);}finally{const pg=$('pg-pl');if(pg){pg.hidden=s.current!=='pl';if(s.current==='pl')load().then(render);}}};
try{window.desktop&&window.desktop.onSyncData&&window.desktop.onSyncData(s=>{if(s&&s.ds==='pl')load().then(()=>{render();try{window.SitRender&&window.SitRender();}catch(_){} });});}catch(_){}
/* تحديث تلقائي: إن تغيّر الموقف العام والصفحة ظاهرة تُعاد الرسوم بالقيم الجديدة */
setInterval(()=>{try{const pg=$('pg-pl');if(!pg||pg.hidden||!model()||!V)return;const s=liveSig();if(s&&s!==vKey)render();}catch(_){}},4000);
/* الكلفة المصادقة لكل اضبارة مرتبطة ← البرنامج (تقرؤها أوامر التغيير) */
let apSent='';function pushAp(){try{if(!window.desktop||!window.desktop.plan||!window.desktop.plan.apSet)return;const mm=matchAll();if(!mm)return;const o={};
  Object.keys(mm.byFn).forEach(fn=>{const c=mm.byFn[fn].c,pr=projOf(c.proj)||{};const v=has(c.approved)?num(c.approved):has(pr.approved)?num(pr.approved):0;
    if(v>0)o[fn]={v,src:has(c.approved)?'المكوّن':'المشروع التخطيطي',name:c.name||'',proj:pr.name||''};});
  const j=JSON.stringify(o);if(j!==apSent){apSent=j;window.desktop.plan.apSet(o);}}catch(_){}}
setInterval(pushAp,8000);
window.PlanLink={finOf,FIN_K,load,apply,section,matchAll,updates,model,view,render,gaps,data:()=>R,opData,xlBook,s2Rows,ui};
load().then(()=>{try{window.SitRender&&window.SitRender();}catch(_){}pushAp();});
})();
