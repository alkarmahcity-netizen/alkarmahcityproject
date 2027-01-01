/* 2.37.0 «⟐ خريطة الترابط» و«شريط الترابط» — للمدير فقط (بعد كلمة سر المدير، أو على حاسبة المدير المعتمدة «إظهار المبالغ دائماً»).
   تقرأ فقط ما في البرنامج أصلاً: ملخصات الأنظمة في الموقف (أوقاتها وعدد مشاريعها)، وفروق الموقف مع كل نظام (نفس «تحقق الترابط» في الموقف العام)،
   ومطابقة ملف IDMS وملف الحسابات. لا تكتب شيئاً ولا تغيّر الترابط نفسه؛ الترابط يعمل للجميع كما هو. */
(function(){
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const D=window.desktop||{};
const vis=()=>{try{return !D.viewer&&!!(D.finState&&D.finState().visible);}catch(_){return false;}};
const T=iso=>{const t=typeof iso==='number'?iso:Date.parse(iso||'');return isFinite(t)&&t>0?t:0;};
const ago=t=>{if(!t)return '—';const d=new Date(t),now=new Date(),m=Math.round((now-d)/6e4);if(m<1)return 'الآن';if(m<60)return 'قبل '+m+' دقيقة';
  if(d.toDateString()===now.toDateString())return d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});const dd=Math.round((now-d)/864e5);if(dd<=1)return 'أمس';if(dd<31)return 'قبل '+dd+' يوماً';return d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate();};
const STALE=30*864e5;
/* العقد: [المعرّف، الاسم، الوصف، x، y] — الموقف العام في المركز */
const N={reg:['الموقف العام','الموقف الشهري',500,385],co:['أوامر التغيير','',330,95],du:['المدد والتوقف','',500,95],ad:['لجنة السلف','',670,95],
  ac:['الاستلام','محاضر وشهادات',150,190],pl:['مشاريع IDMS','ملف IDMS',850,190],fin:['المالية','ملف الحسابات',150,385],cc:['مركز المتابعة','الخريطة والأقضية',850,385],
  in:['التأمينات','',330,680],fu:['مطالعة المتابعة','',670,680],mr:['تقارير المقيم الشهرية','دوائر المهندس المقيم',500,680]};
const SYSN={mr:'تقارير المقيم',co:'أوامر التغيير',du:'المدد',ad:'السلف',ac:'الاستلام',in:'التأمينات',fu:'مطالعة المتابعة',fin:'المالية'};
/* 2.43.4: تقارير دوائر المهندس المقيم الشهرية ⇄ الموقف العام — من سلسلة الإنجاز الشهرية المربوطة بالاضبارة (mr:hist، للقراءة فقط).
   تُقرأ مرة كل دقيقة على الأكثر وفقط والخريطة أو الشريط ظاهر */
let MRH=null,MRHt=0,MRHbusy=false;
function mrLoad(){if(MRHbusy||!D.mrHist||(MRH&&Date.now()-MRHt<60000))return;MRHbusy=true;Promise.resolve().then(()=>D.mrHist()).then(h=>{MRH=h||{};},()=>{MRH=MRH||{};}).then(()=>{MRHt=Date.now();MRHbusy=false;try{render();bars();}catch(_){}});}
const mEnd=m=>{const x=/^(\d{4})-(\d{2})/.exec(String(m||''));return x?new Date(+x[1],+x[2],0,12).getTime():0;};
const mTxt=m=>{const x=/^(\d{4})-(\d{2})/.exec(String(m||''));return x?(+x[2])+'/'+x[1]:String(m||'');};
function mrEdge(P){const e={id:'mr',a:'mr',b:'reg',two:true,n:0,at:0,iss:[],what:'نسب الإنجاز الفعلي والمخطط من آخر تقرير شهري للمهندس المقيم ⇄ الموقف العام (مطابقة بالاضبارة)، وسلسلتها الشهرية ← الرسم المساحي في الموقف'};
  if(!D.mrHist){e.nodata=true;e.lbl='غير متاح';return e;}if(!MRH){mrLoad();e.nodata=true;e.lbl='جارِ القراءة…';return e;}mrLoad();
  const num=v=>{const x=parseFloat(String(v==null?'':v).replace(/[%,،\s]/g,''));return isFinite(x)?x:null;};let lastM='';
  P.forEach(p=>{const H=MRH[String(p.fileNo)];if(!H||!H.length)return;e.n++;const L=H[H.length-1];if(String(L.m)>lastM)lastM=String(L.m);const t=mEnd(L.m);if(t>e.at)e.at=t;
    const a=num(L.a),s=num(p.actualPct);if(a!=null&&s!=null&&Math.abs(a-s)>=1)e.iss.push({fn:String(p.fileNo),name:p.name||'',t:`الفعلي في تقرير ${mTxt(L.m)}: ${a}% — في الموقف: ${s}%`});});
  e.lbl=e.n?e.n+' مشروعاً · آخر تقرير '+mTxt(lastM):'لا تقارير مربوطة';return e;}
/* قياس كل خط من بيانات البرنامج الحالية */
function measure(){const out={edges:[],moves:[],when:Date.now()};if(!window.AnbarReg)return out;const S=AnbarReg.state(),P=S.projects,byFn={};P.forEach(p=>byFn[String(p.fileNo)]=p);
  const iss={};const tot=p=>{const n=v=>{const x=parseFloat(String(v==null?'':v).replace(/[,،\s]/g,''));return isFinite(x)?x:0;};return n(p.total)||n(p.orig);};
  if(window.SitIssues)P.forEach(p=>{let I=[];try{I=window.SitIssues(p,S.links[p.fileNo]||{},tot(p))||[];}catch(_){}I.forEach(x=>{(iss[x[0]]=iss[x[0]]||[]).push({fn:String(p.fileNo),name:p.name||'',t:x[1]});});});
  ['co','du','ad','ac','in','fu'].forEach(s=>{let n=0,at=0;Object.entries(S.links).forEach(([fn,L])=>{const x=L&&L[s];if(!x||!byFn[fn])return;n++;const t=T(x.at);if(t>at)at=t;if(t)out.moves.push({t,s,fn,name:byFn[fn].name||''});});
    out.edges.push({id:s,a:s,b:'reg',two:true,n,at,iss:iss[s]||[],lbl:n?n+' مشروعاً':'لا ملفات مرتبطة',what:{co:'كلفة أوامر التغيير وعددها ← الموقف، وبيانات المشروع ← أوامر التغيير',du:'المدد الإضافية والتوقفات ← الموقف، وبيانات المشروع ← المدد',
      ad:'السلف المرفوعة والمصروفة ← الموقف، وبيانات المشروع ← السلف',ac:'محاضر الاستلام الأولي والنهائي ← الموقف',in:'بيانات المشروع ← التأمينات',fu:'بيانات المشروع ← مطالعة المتابعة'}[s]});});
  {let n=0,at=0;try{if(window.FinLink){const fd=FinLink.data&&FinLink.data();at=T(fd&&(fd.at||fd.loadedAt||fd.mtime));P.forEach(p=>{try{const m=FinLink.of(p.fileNo);if(m&&m.f)n++;}catch(_){}});}}catch(_){}
    out.edges.push({id:'fin',a:'fin',b:'reg',n,at,iss:iss.fin||[],lbl:n?n+' مشروعاً':'لم يُربط ملف الحسابات',what:'السلف المصروفة والمرفوعة من ملف الحسابات ← الموقف والتخطيط'});}
  {const st=T(S.projectsAt)||T(S.updated);out.edges.push({id:'cc',a:'reg',b:'cc',n:P.length,at:st,iss:[],lbl:P.length+' مشروعاً · مباشر',what:'كل مشاريع الموقف وإحداثياتها ونسبها ← مركز المتابعة'});
    let mm=null,g=null;try{mm=window.PlanLink&&PlanLink.matchAll();g=mm&&PlanLink.gaps();}catch(_){}
    const np=mm?Object.keys(mm.byFn||{}).length:0;
    out.edges.push({id:'pl',a:'reg',b:'pl',n:np,at:st,iss:g?g.L.map(x=>({fn:x.fn,name:x.p.name||'',t:'غير مطابق في ملف IDMS'+(x.w&&x.w.k&&x.w.k!=='none'?'':' — لا مشروع مقابل')})):[],
      lbl:mm?np+' مشروعاً مطابقاً'+(()=>{const v=Object.values(mm.byFn||{}),b=v.filter(h=>h&&h.c&&h.c.kind==='s2').length;return b?` (الخطة ${v.length-b} · المنافذ وإعادة الاستقرار ${b})`:'';})():'افتح «مشاريع IDMS» لقراءة الملف',nodata:!mm,what:'بيانات المشروع ونسبه وسلفه من الموقف ← ملف IDMS: الخطة التشغيلية والمنافذ وإعادة الاستقرار (ملء النواقص)'});
    let na=0,aat=0;if(mm)Object.keys(mm.byFn||{}).forEach(fn=>{const x=S.links[fn]&&S.links[fn].ac;if(x&&x.records&&x.records.length){na++;const t=T(x.at);if(t>aat)aat=t;}});
    out.edges.push({id:'acpl',a:'ac',b:'pl',n:na,at:aat,iss:[],lbl:mm?na+' مشروعاً':'—',nodata:!mm,what:'محاضر الاستلام وتواريخها ← موقف الخطة التشغيلية'});
    out.edges.push({id:'finpl',a:'fin',b:'pl',n:0,at:0,iss:[],lbl:'',faint:true,what:'السلف المصروفة من ملف الحسابات ← ملف IDMS'});}
  out.edges.push(mrEdge(P));
  out.edges.forEach(e=>{e.st=e.nodata||(!e.n&&!e.faint)?'none':e.iss.length?'warn':e.at&&Date.now()-e.at>(e.id==='mr'?2*STALE:STALE)?'bad':'ok';});
  out.moves.sort((x,y)=>y.t-x.t);out.moves=out.moves.slice(0,8);return out;}
let last=null,prevSig={},selE='co',pulseT=0;
const sigOf=e=>e.n+'|'+e.at+'|'+e.iss.length;
function svg(m){const W=1000,H=780,w=158,h=58,ns=[];
  const clip=(A,B)=>{const dx=B[0]-A[0],dy=B[1]-A[1],s=Math.min(Math.abs((w/2+8)/(dx||1e-9)),Math.abs((h/2+8)/(dy||1e-9)));return [A[0]+dx*s,A[1]+dy*s];};
  const ST={ok:'var(--lk-ok)',warn:'var(--lk-warn)',bad:'var(--lk-bad)',none:'var(--lk-mu)'};
  let E='';m.edges.forEach((e,i)=>{const A=[N[e.a][2],N[e.a][3]],B=[N[e.b][2],N[e.b][3]],p=clip(A,B),q=clip(B,A),mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2,nx=-(q[1]-p[1]),ny=q[0]-p[0],L=Math.hypot(nx,ny)||1,bd=e.id==='acpl'?-46:14;
    const cx=mx+nx/L*bd,cy=my+ny/L*bd,d=`M${p[0].toFixed(1)},${p[1].toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${q[0].toFixed(1)},${q[1].toFixed(1)}`,on=e.id===selE,pl=e.pulse?' pulse':'';
    E+=`<g class="lke${on?' on':''}${e.faint?' faint':''}${pl}" data-e="${e.id}" style="--c:${ST[e.st]}"><path class="hit" d="${d}"/><path class="ln" d="${d}" marker-end="url(#lkA)"${e.two?' marker-start="url(#lkA)"':''}/>`+
      (e.faint?'':`<circle class="dot" r="5" cx="${(0.25*p[0]+0.5*cx+0.25*q[0]).toFixed(1)}" cy="${(0.25*p[1]+0.5*cy+0.25*q[1]).toFixed(1)}"/><text x="${(0.25*p[0]+0.5*cx+0.25*q[0]).toFixed(1)}" y="${(0.25*p[1]+0.5*cy+0.25*q[1]-10).toFixed(1)}">${esc(e.lbl+(e.iss.length?' · '+e.iss.length+' اختلاف':''))}</text>`)+'</g>';});
  const nst={};m.edges.forEach(e=>{[e.a,e.b].forEach(k=>{const r={none:0,ok:1,bad:2,warn:3}[e.st];if(k!=='reg'&&(nst[k]==null||r>nst[k]))nst[k]=r;});});
  Object.entries(N).forEach(([k,[t,s,x,y]])=>{const hub=k==='reg',ww=hub?196:w,hh=hub?72:h,dot=['var(--lk-mu)','var(--lk-ok)','var(--lk-bad)','var(--lk-warn)'][hub?1:nst[k]||0];
    ns.push(`<g class="lkn${hub?' hub':''}" data-n="${k}"><rect x="${x-ww/2}" y="${y-hh/2}" width="${ww}" height="${hh}" rx="14"/><text x="${x}" y="${y+(s?-3:5)}" class="t">${esc(t)}</text>${s?`<text x="${x}" y="${y+16}" class="s">${esc(hub&&window.AnbarReg?AnbarReg.state().projects.length+' مشروعاً':s)}</text>`:''}<circle cx="${x+ww/2-12}" cy="${y-hh/2+12}" r="4.5" fill="${dot}"/></g>`);});
  return `<svg viewBox="0 0 ${W} ${H}" class="lksvg" role="img" aria-label="خريطة ترابط الأنظمة"><defs><marker id="lkA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>${E}${ns.join('')}</svg>`;}
function panel(m){const e=m.edges.find(x=>x.id===selE)||m.edges[0];if(!e)return '';const lab={ok:'● محدَّث ومتطابق',warn:'● يوجد اختلاف',bad:'● لم يُحدَّث منذ أكثر من 30 يوماً',none:'● لا بيانات'}[e.st];
  const I=e.iss.slice(0,60);
  return `<h3>${esc(N[e.a][0])} ${e.two?'⇄':'←'} ${esc(N[e.b][0])}</h3><div class="lksub">${esc(e.what||'')}</div>
   <div class="lkkv"><div><b>${e.n||0}</b><span>مشروعاً في هذا الربط</span></div><div><b>${esc(ago(e.at))}</b><span>آخر تحديث</span></div><div><b class="${e.iss.length?'w':''}">${e.iss.length}</b><span>اختلافات تحتاج مراجعة</span></div><div><b>${Math.max(0,(e.n||0)-new Set(e.iss.map(x=>x.fn)).size)}</b><span>متطابق</span></div></div>
   <span class="lkst ${e.st}">${lab}</span>
   ${I.length?`<div class="lkrows">${I.map(x=>`<div><b>${esc(x.fn)}</b><span>${esc(x.name)}<small>${esc(x.t)}</small></span><button class="btn sm" data-lkopen="${esc(x.fn)}" data-lkpg="${e.id==='pl'?'pl':'sit'}">فتح</button></div>`).join('')}${e.iss.length>I.length?`<p class="lkmu">و${e.iss.length-I.length} غيرها…</p>`:''}</div>`:`<p class="lkmu">${e.nodata?(e.id==='mr'?'لم تُقرأ التقارير الشهرية بعد — انتظر لحظة أو افتح «التقارير الشهرية».':'لم يُقرأ ملف IDMS بعد في هذه الجلسة — افتح «مشاريع IDMS» مرة ثم عد.'):'لا اختلافات في هذا الربط.'}</p>`}
   <div class="lkact">${e.id==='pl'||e.id==='acpl'?'<button class="btn pri" data-lkgo="pl">فتح مشاريع IDMS</button>':''}<button class="btn" data-lkgo="sit">فتح الموقف العام</button>${e.id==='cc'?'<button class="btn" data-lkgo="cc">فتح مركز المتابعة</button>':''}${e.id==='mr'?'<button class="btn pri" data-lkgo="mr">فتح التقارير الشهرية</button>':''}</div>
   <h4>آخر الحركات</h4><div class="lkrows tl">${m.moves.map(x=>`<div><b>${esc(ago(x.t))}</b><span>${esc(SYSN[x.s]||x.s)} ← الموقف العام<small>${esc(x.fn)} — ${esc(x.name)}</small></span></div>`).join('')||'<p class="lkmu">لا حركات مسجّلة بعد</p>'}</div>`;}
function render(){const pg=$('pg-lk');if(!pg||pg.hidden)return;if(!vis()){pg.innerHTML='<div class="wrap"><p class="lkmu">🔒 خريطة الترابط للمدير فقط.</p></div>';return;}
  const m=measure();m.edges.forEach(e=>{const s=sigOf(e);if(prevSig[e.id]!=null&&prevSig[e.id]!==s)e.pulse=true;prevSig[e.id]=s;});last=m;
  pg.innerHTML=`<div class="lkw"><div class="lkhd"><div><h1>⟐ خريطة ترابط الأنظمة</h1><p>كل خط تغذية بين نظامين: عدد المشاريع وآخر تحديث والاختلافات. الخط ينبض لحظة وصول بيانات جديدة. <b>للمدير فقط</b></p></div>
   <div class="lkhr">${D.tg?'<button class="btn" data-tgopen title="إشعارات يومية للمدير والقسم واللجان في مساحات Google Chat">🔔 الإشعارات (واتساب / Google Chat)</button>':''}<div class="lklg"><span><i class="ok"></i>محدَّث ومتطابق</span><span><i class="warn"></i>فيه اختلاف</span><span><i class="bad"></i>لم يُحدَّث منذ مدة</span><span><i class="none"></i>لا بيانات</span></div></div></div>
   <div class="lkbody"><div class="lkmap">${svg(m)}</div><aside class="lkpan" id="lkPan">${panel(m)}</aside></div></div>`;
  clearTimeout(pulseT);pulseT=setTimeout(()=>document.querySelectorAll('#pg-lk .lke.pulse').forEach(g=>g.classList.remove('pulse')),3200);}
/* شريط الترابط أعلى الموقف العام ومشاريع IDMS ومركز المتابعة — للمدير فقط */
const BAR={sit:{src:['co','du','ad','ac','fin','mr'],out:['pl','cc']},pl:{src:['pl','acpl','fin'],out:[]},cc:{src:['cc'],out:[]}};
function bars(){const v=vis();const showing=Object.keys(BAR).some(k=>$('pg-'+k)&&!$('pg-'+k).hidden);if(v&&!showing)return;const m=v?measure():null;   /* يُقاس فقط والصفحة ظاهرة: لا عمل في الخلفية */
  Object.entries(BAR).forEach(([pg,cfg])=>{const host=$('pg-'+pg);if(!host)return;let b=host.querySelector(':scope > .lkbar, :scope .lkbar[data-pg]');
    if(!v){if(b)b.remove();return;}
    if(!b){b=document.createElement('div');b.className='lkbar';b.dataset.pg=pg;const tgt=host.querySelector('.wrap,.cc')||host;tgt.insertBefore(b,tgt.firstChild);}
    const E=id=>m.edges.find(e=>e.id===id);const chip=e=>e?`<span class="lkchip" data-lksel="${e.id}"><i class="${e.st}"></i>${esc(e.id==='cc'||e.id==='pl'?N[e.a][0]:e.id==='acpl'?'الاستلام':N[e.a][0])} <small>${esc(ago(e.at))}${e.iss.length?' · '+e.iss.length+' اختلاف':''}</small></span>`:'';
    b.innerHTML=`<b>يتغذى من:</b>${cfg.src.map(id=>chip(E(id))).join('')}<span class="sp"></span>${cfg.out.length?`<span class="lkout">يغذي: ${cfg.out.map(k=>esc(N[k][0])).join(' · ')}</span>`:''}<button class="btn sm" data-lkgo="lk">⟐ خريطة الترابط</button><small class="lkonly">للمدير فقط</small>`;});}
function tab(){const t=document.querySelector('.tab[data-go="lk"]');const v=vis();if(t)t.hidden=!v;return v;}
document.addEventListener('click',e=>{const g=e.target.closest('#pg-lk .lke[data-e]');if(g){selE=g.dataset.e;render();return;}
  const s=e.target.closest('[data-lksel]');if(s){selE=s.dataset.lksel==='acpl'?'acpl':s.dataset.lksel;D.go&&D.go('lk');return;}
  const go=e.target.closest('[data-lkgo]');if(go){D.go&&D.go(go.dataset.lkgo);return;}
  const op=e.target.closest('[data-lkopen]');if(op){const fn=op.dataset.lkopen;if(op.dataset.lkpg==='pl'){D.go('pl');return;}D.go('sit');setTimeout(()=>{try{window.SitOpen&&window.SitOpen(fn);}catch(_){}},220);}});
const prevNav=window.onNav;window.onNav=function(s){try{if(prevNav)prevNav.apply(this,arguments);}finally{const pg=$('pg-lk');tab();if(pg){pg.hidden=s.current!=='lk';if(s.current==='lk')render();}if(s.current==='sit'||s.current==='pl'||s.current==='cc')setTimeout(bars,60);}};
const prevData=window.onData;let dT=0;window.onData=function(){try{if(prevData)prevData.apply(this,arguments);}finally{clearTimeout(dT);dT=setTimeout(()=>{render();bars();},400);}};
try{D.onFin&&D.onFin(()=>{const v=tab();bars();const pg=$('pg-lk');if(!v&&pg&&!pg.hidden)D.go&&D.go('home');else render();});}catch(_){}
setTimeout(()=>{tab();bars();},800);
window.LinkMap={measure,render,bars,visible:vis};
})();
